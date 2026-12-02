"""Verify the narrow parser-free data path against the exact upstream source.

This checks source semantics, not generated-image parity or runtime performance.
"""

import argparse
import ast
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from source_adapter import HERE, _check_file, read_lock


def verify(upstream_source):
    lock = read_lock()
    source = Path(upstream_source)
    contents = {name: _check_file(source / name, entry["gitBlobSha1"])
                for name, entry in lock["files"].items()}
    original = ast.parse(contents["src/fashn_vton/pipeline.py"].decode())
    patched = ast.parse((HERE / "patches/pipeline.py").read_text())
    methods = lambda tree: {node.name: node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef)}
    original_methods, patched_methods = methods(original), methods(patched)
    if ast.dump(original_methods["_sample"]) != ast.dump(patched_methods["_sample"]):
        raise ValueError("sampling_function_changed")
    preprocess = ast.parse(contents["src/fashn_vton/preprocessing/agnostic.py"].decode())
    wanted = {"_default", "create_clothing_agnostic_image", "create_garment_image"}
    body = [node for node in preprocess.body if isinstance(node, ast.FunctionDef) and node.name in wanted]
    namespace = {}
    exec(compile("from __future__ import annotations\n" + "\n\n".join(ast.unparse(node) for node in body),
                 "<verified-upstream-mask-functions>", "exec"), namespace)
    original_image = object()

    class UnusedPrediction:
        def __getattr__(self, _name):
            raise AssertionError("segmentation_prediction_was_used")

    common = {"img_np": original_image, "seg_pred": UnusedPrediction(),
              "labels_to_segment_indices": [], "disable_masking": True}
    assert namespace["create_garment_image"](**common) is original_image
    assert namespace["create_clothing_agnostic_image"](**common, body_coverage="upper", logger=object()) is original_image
    call = original_methods["__call__"]
    found = {}
    for node in ast.walk(call):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in wanted:
            for keyword in node.keywords:
                if keyword.arg == "disable_masking":
                    found[node.func.id] = ast.unparse(keyword.value)
    assert found == {"create_clothing_agnostic_image": "segmentation_free",
                     "create_garment_image": "garment_photo_type == 'flat-lay'"}
    # The packaged replacements contain no human-parser imports or calls.
    for replacement in lock["patches"].values():
        text = (HERE / replacement).read_text()
        assert "fashn_human_parser" not in text and "self.hp_model" not in text
    return {"schema": "a1.fashn-source-separation.v1", "upstreamRevision": lock["upstream"]["revision"],
            "patchId": lock["patchId"], "patchedSha256": lock["patchedSha256"],
            "verified": {"pinnedSourceHashes": True, "bothMaskFunctionsReturnInputUnchanged": True,
                         "segmentationPredictionsUnusedInSelectedMode": True, "samplingFunctionUnchanged": True,
                         "parserImportsAndCallsRemoved": True},
            "mode": "flat-lay-maskless", "actualInference": False,
            "generatedImageParityTested": False, "qualityAndPerformanceVerified": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream-source", required=True)
    args = parser.parse_args()
    print(json.dumps(verify(args.upstream_source), indent=2))
