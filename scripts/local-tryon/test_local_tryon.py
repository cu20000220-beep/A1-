"""Offline regression tests. Synthetic bytes never stand in for a real inference."""

import ast
import base64
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import local_tryon as runner
import source_adapter as source
import worker


class LocalTryOnTests(unittest.TestCase):
    def setUp(self):
        self.scratch = tempfile.TemporaryDirectory(prefix="a1-local-tryon-TEST-")
        self.addCleanup(self.scratch.cleanup)
        self.root = Path(self.scratch.name)
        # Tiny non-human test PNG. It is not suitable for inference and is never a result.
        png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jMZkAAAAASUVORK5CYII=")
        self.person = self.root / "person.png"
        self.garment = self.root / "garment.png"
        self.person.write_bytes(png)
        self.garment.write_bytes(png)
        self.record = {"schema": "a1.local-tryon-inputs.v1",
                       "person": {"path": "person.png", "sha256": source.sha256_file(self.person), "kind": "public-avatar"},
                       "garment": {"path": "garment.png", "sha256": source.sha256_file(self.garment),
                                   "photoType": "flat-lay", "category": "tops", "productId": "SYNTHETIC-TEST",
                                   "variantId": "TEST", "sourceUrl": "https://example.test/test-only",
                                   "license": "SYNTHETIC TEST ONLY", "attribution": "No real product or rights claim"}}
        self.record_path = self.root / "inputs.json"
        self.save_record()
        self.args = Namespace(inputs=str(self.record_path), engine_dir=str(self.root / "missing-engine"),
                              weights_dir=str(self.root / "missing-weights"), device="cpu", steps=30,
                              seed=42, timeout_seconds=30, output_dir=str(self.root / "run"))

    def save_record(self):
        self.record_path.write_text(json.dumps(self.record))

    def test_patched_source_hashes_compile_and_exclude_parser(self):
        lock = source.read_lock()
        for relative, replacement in lock["patches"].items():
            data = (source.HERE / replacement).read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(), lock["patchedSha256"][relative])
            compile(data, replacement, "exec")
            self.assertNotIn(b"fashn_human_parser", data)
        self.assertIn("Apache License", (source.HERE / "third-party/FASHN-LICENSE.txt").read_text())

    def test_unsupported_modes_rejected_before_any_inference(self):
        tree = ast.parse((source.HERE / "patches/pipeline.py").read_text())
        method = next(node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef) and node.name == "__call__")
        method.decorator_list = []
        namespace = {}
        exec("from __future__ import annotations\n" + ast.unparse(method), namespace)
        fake_self = Namespace(CATEGORY_TO_LABEL={"tops": 1})
        for kwargs in ({"garment_photo_type": "model"}, {"segmentation_free": False}):
            with self.assertRaisesRegex(ValueError, "a1_flat_lay_maskless_only"):
                namespace["__call__"](fake_self, object(), object(), "tops", **kwargs)
        with self.assertRaisesRegex(ValueError, "a1_unsupported_category"):
            namespace["__call__"](fake_self, object(), object(), "unknown")

    def test_preflight_missing_files_is_read_only_and_never_ready(self):
        before = sorted(self.root.rglob("*"))
        with patch.object(runner, "runtime_probe", return_value={"blockers": []}):
            result = runner.preflight(self.args.engine_dir, self.args.weights_dir, "cpu")
        self.assertEqual(result["status"], "blocked")
        self.assertFalse(result["actualInference"])
        self.assertFalse(result["generated"])
        self.assertIn("engine_not_prepared", result["blockers"])
        self.assertEqual(len([code for code in result["blockers"] if code.startswith("weight_missing:")]), 3)
        self.assertEqual(before, sorted(self.root.rglob("*")))
        self.assertNotIn(str(self.root), json.dumps(result))

    def test_weight_files_need_official_hash_not_just_a_filename(self):
        folder = self.root / "weights"
        folder.mkdir()
        (folder / "model.safetensors").write_bytes(b"not a downloaded model")
        files, blockers = source.check_weights(folder)
        self.assertIn("weight_hash_mismatch:model.safetensors", blockers)
        self.assertFalse(files[0]["matched"])

    def test_prepare_does_not_overwrite_or_write_on_missing_source(self):
        destination = self.root / "destination"
        with self.assertRaises(source.LocalTryOnError):
            source.prepare_engine(self.root / "missing-source", destination)
        self.assertFalse(destination.exists())
        destination.mkdir()
        marker = destination / "KEEP.txt"
        marker.write_text("keep me")
        with self.assertRaisesRegex(source.LocalTryOnError, "destination_already_exists"):
            source.prepare_engine(self.root / "missing-source", destination)
        self.assertEqual(marker.read_text(), "keep me")

    def test_originals_preserved_and_repository_output_rejected(self):
        record, paths = runner.input_record(self.record_path)
        folder = self.root / "copies"
        folder.mkdir()
        originals = runner.preserve_inputs(folder, record, paths)
        for role, entry in originals.items():
            self.assertEqual((folder / entry["path"]).read_bytes(), paths[role].read_bytes())
        with self.assertRaisesRegex(source.LocalTryOnError, "outside_repository"):
            source.outside_repository(source.REPOSITORY / "test-output")

    def test_input_changes_and_nonpublic_first_run_fail_closed(self):
        self.person.write_bytes(b"replaced original")
        with self.assertRaisesRegex(source.LocalTryOnError, "input_hash_mismatch"):
            runner.input_record(self.record_path)
        self.record["person"]["kind"] = "private-photo"
        self.save_record()
        with self.assertRaisesRegex(source.LocalTryOnError, "public_avatar"):
            runner.input_record(self.record_path)

    def test_remote_paths_and_symlinks_rejected(self):
        for value in ("https://example.test/image.png", "//remote/share/image.png", "\\\\remote\\image.png"):
            with self.assertRaisesRegex(source.LocalTryOnError, "local_path_required"):
                source.local_path(value)
        link = self.root / "link.png"
        try:
            link.symlink_to(self.person)
        except (OSError, NotImplementedError):
            self.skipTest("symlinks unavailable on this test OS")
        with self.assertRaisesRegex(source.LocalTryOnError, "symlink_not_allowed"):
            source.local_path(link)

    def test_blocked_run_records_truth_and_preserves_inputs(self):
        with patch.object(runner, "runtime_probe", return_value={"blockers": []}):
            manifest, code = runner.run_evaluation(self.args)
        self.assertEqual(code, 2)
        self.assertEqual(manifest["status"], "blocked")
        self.assertFalse(manifest["generated"])
        self.assertFalse(manifest["actualInference"])
        self.assertIsNone(manifest["output"])
        folder = Path(self.args.output_dir)
        self.assertFalse((folder / "result.png").exists())
        self.assertFalse((folder / "job.json").exists())
        self.assertEqual((folder / "originals/person.png").read_bytes(), self.person.read_bytes())
        self.assertEqual(json.loads((folder / "manifest.json").read_text())["status"], "blocked")

    def test_worker_exit_zero_without_real_output_is_failure(self):
        with patch.object(runner, "preflight", return_value={"status": "ready", "blockers": []}), \
             patch.object(runner, "supervise", return_value=("finished", 0, 0.01)):
            manifest, code = runner.run_evaluation(self.args)
        self.assertEqual(code, 1)
        self.assertEqual(manifest["status"], "failed")
        self.assertFalse(manifest["generated"])
        self.assertIsNone(manifest["output"])

    def test_timeout_and_cancel_never_leave_success_images(self):
        for state in ("timed_out", "cancelled"):
            self.args.output_dir = str(self.root / state)

            def interrupted(_command, folder, _timeout, _environment):
                (folder / "result.png").write_bytes(b"incomplete SYNTHETIC TEST ONLY")
                (folder / "result.png.part").write_bytes(b"partial SYNTHETIC TEST ONLY")
                return state, None, 0.1

            with patch.object(runner, "preflight", return_value={"status": "ready", "blockers": []}), \
                 patch.object(runner, "supervise", side_effect=interrupted):
                manifest, code = runner.run_evaluation(self.args)
            self.assertEqual(code, 1)
            self.assertEqual(manifest["status"], state)
            self.assertFalse(manifest["actualInference"])
            self.assertFalse((Path(self.args.output_dir) / "result.png").exists())
            self.assertFalse((Path(self.args.output_dir) / "result.png.part").exists())
            self.assertTrue((Path(self.args.output_dir) / "originals/person.png").exists())

    def test_subprocess_timeout_actually_terminates_worker(self):
        state, code, elapsed = runner.supervise([sys.executable, "-c", "import time; time.sleep(30)"],
                                               self.root, 0.15, os.environ.copy())
        self.assertEqual(state, "timed_out")
        self.assertIsNone(code)
        self.assertLess(elapsed, 6)

    def test_stale_or_forged_receipts_cannot_complete(self):
        for receipt in ([], {"status": "completed", "actualInference": False},
                        {"status": "completed", "actualInference": True, "runId": "wrong-run"}):
            (self.root / "worker-result.json").write_text(json.dumps(receipt))
            with self.assertRaises(source.LocalTryOnError):
                runner.verified_result(self.root, "expected-run")

    def test_offline_guard_blocks_connect_before_network_use(self):
        script = "import sys;sys.path.insert(0,sys.argv[1]);import worker;worker.enforce_offline();import socket;socket.socket().connect(('127.0.0.1',9))"
        completed = subprocess.run([sys.executable, "-B", "-c", script, str(source.HERE)], capture_output=True, text=True, timeout=10)
        self.assertNotEqual(completed.returncode, 0)
        self.assertIn("offline_network_blocked", completed.stderr)
        self.assertEqual(worker.offline_environment()["HF_HUB_OFFLINE"], "1")


if __name__ == "__main__":
    unittest.main(verbosity=2)
