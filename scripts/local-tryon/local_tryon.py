#!/usr/bin/env python3
"""A1 offline FASHN evaluation: prepare, preflight and bounded real inference."""

import argparse
import importlib.metadata
import json
import os
import platform
import re
import shutil
import signal
import struct
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from source_adapter import (HERE, LocalTryOnError, atomic_json, check_weights,
                            local_path, outside_repository, prepare_engine,
                            read_lock, sha256_file, verify_engine)
from worker import offline_environment

SCHEMA = "a1.local-tryon.v1"
DEPENDENCIES = {
    "torch": ("torch",), "torchvision": ("torchvision",), "pillow": ("Pillow",),
    "numpy": ("numpy",), "safetensors": ("safetensors",), "einops": ("einops",),
    "opencv": ("opencv-python-headless", "opencv-python"), "tqdm": ("tqdm",),
    "matplotlib": ("matplotlib",), "onnxruntime": ("onnxruntime", "onnxruntime-gpu")
}


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def machine_facts():
    facts = {"operatingSystem": platform.system(), "python": platform.python_version(),
             "logicalCpuCount": os.cpu_count()}
    if platform.system() == "Linux":
        try:
            lines = Path("/proc/meminfo").read_text().splitlines()
            facts["hostMemoryBytes"] = int(next(line.split()[1] for line in lines if line.startswith("MemTotal:"))) * 1024
        except (OSError, ValueError, StopIteration):
            pass
        for filename in ("/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"):
            try:
                raw = Path(filename).read_text().strip()
                if raw.isdigit():
                    facts["containerMemoryLimitBytes"] = int(raw)
                    break
            except OSError:
                pass
        facts["nvidiaDeviceExposed"] = Path("/dev/nvidia0").exists()
    return facts


def dependencies():
    found, missing = {}, []
    for name, distributions in DEPENDENCIES.items():
        installed = {}
        for distribution in distributions:
            try:
                installed[distribution] = importlib.metadata.version(distribution)
            except importlib.metadata.PackageNotFoundError:
                pass
        found[name] = installed
        if not installed:
            missing.append("dependency_missing:" + name)
        elif len(installed) > 1:
            missing.append("dependency_conflict:" + name)
    return found, missing


def runtime_probe(device):
    environment = os.environ.copy()
    environment.update(offline_environment())
    try:
        result = subprocess.run([sys.executable, "-I", "-B", str(HERE / "worker.py"),
                                 "--probe", "--device", device], capture_output=True,
                                text=True, env=environment, timeout=30, check=False)
        parsed = json.loads(result.stdout)
        if not isinstance(parsed, dict) or not isinstance(parsed.get("blockers"), list):
            raise ValueError("invalid_probe")
        return parsed
    except subprocess.TimeoutExpired:
        return {"blockers": ["runtime_probe_timed_out"]}
    except (OSError, ValueError):
        return {"blockers": ["runtime_probe_failed"]}


def preflight(engine_dir, weights_dir, device="cuda"):
    lock = read_lock()
    report = {"schema": "a1.local-tryon-preflight.v1", "checkedAt": utc_now(),
              "status": "blocked", "generated": False, "actualInference": False,
              "machine": machine_facts(), "requestedDevice": device,
              "mode": "flat-lay-maskless", "humanParserUsed": False,
              "upstream": lock["upstream"], "patchId": lock["patchId"],
              "blockers": [], "warnings": ["visual_quality_and_latency_not_verified"]}
    if sys.version_info < (3, 10):
        report["blockers"].append("python_3_10_or_newer_required")
    try:
        report["engine"] = verify_engine(engine_dir)
    except (LocalTryOnError, OSError, ValueError) as error:
        report["blockers"].append(str(error) if isinstance(error, LocalTryOnError) else "engine_check_failed")
    try:
        report["weights"], errors = check_weights(weights_dir)
        report["blockers"].extend(errors)
    except (LocalTryOnError, OSError) as error:
        report["blockers"].append(str(error) if isinstance(error, LocalTryOnError) else "weight_check_failed")
    report["dependencies"], errors = dependencies()
    report["blockers"].extend(errors)
    if not errors:
        report["runtime"] = runtime_probe(device)
        report["blockers"].extend(report["runtime"]["blockers"])
    if device == "cpu":
        report["warnings"].append("cpu_float32_memory_and_duration_unmeasured")
    if not report["blockers"]:
        report["status"] = "ready"
    return report


def input_record(filename):
    record_path = local_path(filename)
    if not record_path.is_file() or record_path.stat().st_size > 64 * 1024:
        raise LocalTryOnError("input_record_missing_or_too_large")
    record = json.loads(record_path.read_text(encoding="utf-8"))
    if not isinstance(record, dict) or record.get("schema") != "a1.local-tryon-inputs.v1":
        raise LocalTryOnError("invalid_input_record")
    if not isinstance(record.get("person"), dict) or not isinstance(record.get("garment"), dict):
        raise LocalTryOnError("invalid_input_record")
    if record["person"].get("kind") != "public-avatar":
        raise LocalTryOnError("first_evaluation_requires_public_avatar")
    garment = record["garment"]
    if garment.get("photoType") != "flat-lay" or garment.get("category") not in ("tops", "bottoms", "one-pieces"):
        raise LocalTryOnError("flat_lay_category_required")
    for name in ("productId", "variantId", "sourceUrl", "license", "attribution"):
        value = garment.get(name)
        if not isinstance(value, str) or not value.strip() or len(value) > 1000:
            raise LocalTryOnError("garment_provenance_incomplete")
    if not re.match(r"^https?://[^\s]+$", garment["sourceUrl"]):
        raise LocalTryOnError("garment_source_url_required")
    paths = {}
    for role in ("person", "garment"):
        entry = record[role]
        if not isinstance(entry.get("path"), str) or not isinstance(entry.get("sha256"), str):
            raise LocalTryOnError("input_path_and_hash_required")
        if not re.fullmatch(r"[0-9a-f]{64}", entry["sha256"]):
            raise LocalTryOnError("invalid_input_hash")
        candidate = local_path(entry["path"])
        if not Path(entry["path"]).is_absolute():
            candidate = local_path(record_path.parent / entry["path"])
        if candidate.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            raise LocalTryOnError("unsupported_image_extension")
        if not candidate.is_file() or not 1 <= candidate.stat().st_size <= 20 * 1024 * 1024:
            raise LocalTryOnError("input_missing_or_too_large")
        if sha256_file(candidate) != entry["sha256"]:
            raise LocalTryOnError("input_hash_mismatch")
        paths[role] = candidate
    if paths["person"] == paths["garment"]:
        raise LocalTryOnError("person_and_garment_must_differ")
    return record, paths


def preserve_inputs(folder, record, paths):
    (folder / "originals").mkdir()
    originals = {}
    for role, source in paths.items():
        relative = "originals/" + role + source.suffix.lower()
        destination = folder / relative
        with source.open("rb") as reader, destination.open("xb") as writer:
            shutil.copyfileobj(reader, writer, length=1024 * 1024)
        digest = sha256_file(destination)
        if digest != record[role]["sha256"] or sha256_file(source) != digest:
            raise LocalTryOnError("input_changed_during_copy")
        originals[role] = {"path": relative, "sha256": digest,
                           "bytes": destination.stat().st_size}
    return originals


def stop_worker(process):
    if process.poll() is not None:
        return
    if os.name == "posix":
        os.killpg(process.pid, signal.SIGTERM)
    else:
        process.terminate()
    try:
        process.wait(timeout=3)
    except subprocess.TimeoutExpired:
        if os.name == "posix":
            os.killpg(process.pid, signal.SIGKILL)
        else:
            process.kill()
        process.wait(timeout=3)


def supervise(command, folder, timeout_seconds, environment):
    started = time.monotonic()
    process = None
    with (folder / "worker.log").open("xb") as log:
        try:
            process = subprocess.Popen(command, stdout=log, stderr=log, env=environment,
                                       start_new_session=os.name == "posix")
            return_code = process.wait(timeout=timeout_seconds)
            return "finished", return_code, round(time.monotonic() - started, 3)
        except subprocess.TimeoutExpired:
            stop_worker(process)
            return "timed_out", None, round(time.monotonic() - started, 3)
        except KeyboardInterrupt:
            if process:
                stop_worker(process)
            return "cancelled", None, round(time.monotonic() - started, 3)


def verified_result(folder, run_id):
    receipt_path, output = folder / "worker-result.json", folder / "result.png"
    if not receipt_path.is_file() or receipt_path.stat().st_size > 64 * 1024 or output.is_symlink():
        raise LocalTryOnError("worker_receipt_missing_or_invalid")
    receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
    if not isinstance(receipt, dict):
        raise LocalTryOnError("worker_receipt_missing_or_invalid")
    if receipt.get("status") != "completed" or receipt.get("actualInference") is not True or receipt.get("runId") != run_id:
        raise LocalTryOnError("worker_did_not_complete_inference")
    details = receipt.get("output", {})
    if not isinstance(details, dict):
        raise LocalTryOnError("generated_result_missing_or_invalid")
    if details.get("path") != "result.png" or not output.is_file() or output.stat().st_size > 20 * 1024 * 1024:
        raise LocalTryOnError("generated_result_missing_or_invalid")
    if sha256_file(output) != details.get("sha256"):
        raise LocalTryOnError("generated_result_hash_mismatch")
    with output.open("rb") as image:
        header = image.read(24)
    if len(header) != 24 or header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
        raise LocalTryOnError("generated_result_not_png")
    width, height = struct.unpack(">II", header[16:24])
    if width != details.get("width") or height != details.get("height") or not (1 <= width <= 2048 and 1 <= height <= 2048):
        raise LocalTryOnError("generated_result_dimensions_mismatch")
    return receipt


def run_evaluation(args):
    record, paths = input_record(args.inputs)
    folder = outside_repository(args.output_dir)
    if folder.exists():
        raise LocalTryOnError("output_directory_already_exists")
    folder.mkdir(parents=True, exist_ok=False)
    run_id = str(uuid.uuid4())
    lock = read_lock()
    manifest = {"schema": SCHEMA, "runId": run_id, "createdAt": utc_now(),
                "status": "blocked", "generated": False, "actualInference": False,
                "mode": "flat-lay-maskless", "humanParserUsed": False,
                "upstreamRevision": lock["upstream"]["revision"], "patchId": lock["patchId"],
                "output": None, "qualityReview": "required", "productionApproved": False,
                "garment": {key: value for key, value in record["garment"].items() if key != "path"},
                "personKind": "public-avatar", "blockers": []}
    try:
        manifest["originals"] = preserve_inputs(folder, record, paths)
        report = preflight(args.engine_dir, args.weights_dir, args.device)
        atomic_json(folder / "preflight.json", report)
        manifest["blockers"] = report["blockers"]
        if report["status"] != "ready":
            manifest["finishedAt"] = utc_now()
            atomic_json(folder / "manifest.json", manifest)
            return manifest, 2
        job = {"runId": run_id, "engineDir": str(local_path(args.engine_dir)),
               "weightsDir": str(local_path(args.weights_dir)), "outputDir": str(folder),
               "device": args.device, "category": record["garment"]["category"],
               "seed": args.seed, "steps": args.steps,
               "originals": {role: {**entry, "absolutePath": str(folder / entry["path"])}
                             for role, entry in manifest["originals"].items()}}
        atomic_json(folder / "job.json", job)
        manifest["status"] = "running"
        manifest["parameters"] = {"seed": args.seed, "steps": args.steps,
                                  "device": args.device, "timeoutSeconds": args.timeout_seconds}
        atomic_json(folder / "manifest.json", manifest)
        environment = os.environ.copy()
        environment.update(offline_environment())
        state, return_code, elapsed = supervise(
            [sys.executable, "-I", "-B", str(HERE / "worker.py"), "--job", str(folder / "job.json")],
            folder, args.timeout_seconds, environment)
        manifest["wallSeconds"] = elapsed
        if state != "finished":
            manifest["status"] = state
            manifest["blockers"] = ["worker_" + state]
        elif return_code != 0:
            manifest["status"] = "failed"
            manifest["blockers"] = ["worker_failed"]
            # Detailed fixed error code stays local, without a stack trace or private path.
            receipt_path = folder / "worker-result.json"
            if receipt_path.is_file() and receipt_path.stat().st_size <= 64 * 1024:
                receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
                code = receipt.get("error") if isinstance(receipt, dict) else None
                if isinstance(code, str) and re.fullmatch(r"[a-z0-9_:/.-]{1,150}", code):
                    manifest["blockers"] = [code]
        else:
            receipt = verified_result(folder, run_id)
            for role, entry in manifest["originals"].items():
                if sha256_file(folder / entry["path"]) != entry["sha256"] or sha256_file(paths[role]) != entry["sha256"]:
                    raise LocalTryOnError("original_changed_during_inference")
            manifest.update(status="completed", generated=True, actualInference=True,
                            output=receipt["output"], runtime=receipt["runtime"],
                            modelLoadAndInferenceSeconds=receipt["elapsedSeconds"])
            if "peakTorchGpuMemoryBytes" in receipt:
                manifest["peakTorchGpuMemoryBytes"] = receipt["peakTorchGpuMemoryBytes"]
    except KeyboardInterrupt:
        manifest.update(status="cancelled", generated=False, actualInference=False, output=None,
                        blockers=["worker_cancelled"])
    except (LocalTryOnError, OSError, ValueError) as error:
        manifest.update(status="failed", generated=False, actualInference=False, output=None)
        manifest["blockers"] = [str(error) if isinstance(error, LocalTryOnError) else "local_run_failed"]
    if manifest["status"] != "completed":
        for name in ("result.png", "result.png.part"):
            (folder / name).unlink(missing_ok=True)
    manifest["finishedAt"] = utc_now()
    atomic_json(folder / "manifest.json", manifest)
    return manifest, 0 if manifest["status"] == "completed" else 1


def bounded_integer(minimum, maximum):
    def parse(value):
        try:
            number = int(value)
        except ValueError as error:
            raise argparse.ArgumentTypeError("integer_required") from error
        if not minimum <= number <= maximum:
            raise argparse.ArgumentTypeError("value_outside_supported_range")
        return number
    return parse


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    prepare = commands.add_parser("prepare", help="Verify a local upstream tree and make an isolated parser-free copy")
    prepare.add_argument("--upstream-source", required=True)
    prepare.add_argument("--destination", required=True)
    for name in ("preflight", "run"):
        command = commands.add_parser(name)
        command.add_argument("--engine-dir", required=True)
        command.add_argument("--weights-dir", required=True)
        command.add_argument("--device", choices=["cuda", "cpu"], default="cuda")
        if name == "run":
            command.add_argument("--inputs", required=True)
            command.add_argument("--output-dir", required=True)
            command.add_argument("--steps", type=bounded_integer(10, 50), default=30)
            command.add_argument("--seed", type=bounded_integer(0, 2**32 - 1), default=42)
            command.add_argument("--timeout-seconds", type=bounded_integer(30, 1800), default=600)
    args = parser.parse_args()
    try:
        if args.command == "prepare":
            result = {"status": "prepared", **prepare_engine(args.upstream_source, args.destination)}
            code = 0
        elif args.command == "preflight":
            result = preflight(args.engine_dir, args.weights_dir, args.device)
            code = 0 if result["status"] == "ready" else 2
        else:
            result, code = run_evaluation(args)
        print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))
        return code
    except (LocalTryOnError, OSError, ValueError) as error:
        print(json.dumps({"status": "failed", "generated": False, "actualInference": False,
                          "error": str(error) if isinstance(error, LocalTryOnError) else "local_operation_failed"}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
