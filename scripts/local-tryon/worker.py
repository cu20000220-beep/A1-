"""Bounded subprocess target. No server, upload, download or parser fallback."""

import argparse
import json
import os
import sys
import time
from pathlib import Path

# -I ignores the current directory/PYTHONPATH. Add only this reviewed helper path.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from source_adapter import LocalTryOnError, atomic_json, check_weights, sha256_file, verify_engine


def offline_environment():
    return {"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1",
            "HF_HUB_DISABLE_TELEMETRY": "1", "DO_NOT_TRACK": "1",
            "PYTHONDONTWRITEBYTECODE": "1", "OMP_NUM_THREADS": "4",
            "MKL_NUM_THREADS": "4", "TOKENIZERS_PARALLELISM": "false"}


def enforce_offline():
    os.environ.update(offline_environment())
    sys.dont_write_bytecode = True

    def block_network(event, _arguments):
        if event in {"socket.connect", "socket.connect_ex", "socket.bind",
                     "socket.getaddrinfo", "socket.sendto", "socket.sendmsg"}:
            raise LocalTryOnError("offline_network_blocked")

    sys.addaudithook(block_network)


def probe_runtime(device):
    import torch
    import onnxruntime as ort

    cuda = bool(torch.cuda.is_available())
    providers = ort.get_available_providers()
    result = {"cudaAvailable": cuda, "onnxProviders": providers,
              "torchVersion": torch.__version__, "onnxVersion": ort.__version__,
              "requestedDevice": device, "blockers": []}
    if device == "cuda":
        if not cuda:
            result["blockers"].append("cuda_unavailable")
        if "CUDAExecutionProvider" not in providers:
            result["blockers"].append("onnx_cuda_provider_unavailable")
        if cuda:
            props = torch.cuda.get_device_properties(0)
            result["gpu"] = {"name": props.name, "memoryBytes": props.total_memory,
                             "bf16Supported": bool(torch.cuda.is_bf16_supported())}
    elif "CPUExecutionProvider" not in providers:
        result["blockers"].append("onnx_cpu_provider_unavailable")
    return result


def open_input(path):
    import warnings
    from PIL import Image, ImageOps

    Image.MAX_IMAGE_PIXELS = 20_000_000
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(path) as image:
            if image.format not in {"PNG", "JPEG", "WEBP"} or getattr(image, "n_frames", 1) != 1:
                raise LocalTryOnError("unsupported_image")
            if min(image.size) < 64 or max(image.size) > 8000:
                raise LocalTryOnError("unsupported_image_dimensions")
            oriented = ImageOps.exif_transpose(image)
            # Composite transparent flat-lay images on white without editing originals.
            if oriented.mode in {"RGBA", "LA"} or "transparency" in oriented.info:
                rgba = oriented.convert("RGBA")
                background = Image.new("RGBA", rgba.size, "white")
                return Image.alpha_composite(background, rgba).convert("RGB")
            return oriented.convert("RGB")


def run_job(job):
    from PIL import Image
    import torch

    verify_engine(job["engineDir"])
    _, blockers = check_weights(job["weightsDir"])
    if blockers:
        raise LocalTryOnError(blockers[0])
    runtime = probe_runtime(job["device"])
    if runtime["blockers"]:
        raise LocalTryOnError(runtime["blockers"][0])
    for value in job["originals"].values():
        if sha256_file(value["absolutePath"]) != value["sha256"]:
            raise LocalTryOnError("preserved_input_hash_mismatch")

    sys.path.insert(0, str(Path(job["engineDir"]) / "src"))
    from fashn_vton import TryOnPipeline

    if any(name == "fashn_human_parser" or name.startswith("fashn_human_parser.") for name in sys.modules):
        raise LocalTryOnError("human_parser_must_not_be_loaded")

    torch.set_num_threads(min(4, os.cpu_count() or 1))
    if job["device"] == "cuda":
        torch.cuda.reset_peak_memory_stats()
    person = open_input(job["originals"]["person"]["absolutePath"])
    garment = open_input(job["originals"]["garment"]["absolutePath"])
    started = time.monotonic()
    pipeline = TryOnPipeline(weights_dir=job["weightsDir"], device=job["device"])
    if job["device"] == "cuda":
        pose = pipeline.pose_model.pose_estimation
        for session in (pose.session_det, pose.session_pose):
            if "CUDAExecutionProvider" not in session.get_providers():
                raise LocalTryOnError("onnx_cuda_session_fell_back")
    result = pipeline(person_image=person, garment_image=garment,
                      category=job["category"], garment_photo_type="flat-lay",
                      segmentation_free=True, num_samples=1,
                      num_timesteps=job["steps"], seed=job["seed"])
    if job["device"] == "cuda":
        torch.cuda.synchronize()
    if len(result.images) != 1 or not isinstance(result.images[0], Image.Image):
        raise LocalTryOnError("invalid_pipeline_output")
    output = result.images[0]
    if min(output.size) < 1 or max(output.size) > 2048:
        raise LocalTryOnError("invalid_output_dimensions")
    folder = Path(job["outputDir"])
    temporary = folder / "result.png.part"
    target = folder / "result.png"
    if target.exists() or temporary.exists():
        raise LocalTryOnError("result_already_exists")
    output.convert("RGB").save(temporary, format="PNG")
    # Decode the produced bytes before declaring success.
    with Image.open(temporary) as verified:
        verified.verify()
    os.replace(temporary, target)
    receipt = {"status": "completed", "actualInference": True, "runId": job["runId"],
               "elapsedSeconds": round(time.monotonic() - started, 3),
               "runtime": runtime,
               "output": {"path": "result.png", "sha256": sha256_file(target),
                          "width": output.width, "height": output.height}}
    if job["device"] == "cuda":
        receipt["peakTorchGpuMemoryBytes"] = torch.cuda.max_memory_allocated()
    atomic_json(folder / "worker-result.json", receipt)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--probe", action="store_true")
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cuda")
    parser.add_argument("--job")
    args = parser.parse_args()
    enforce_offline()
    if args.probe:
        try:
            print(json.dumps(probe_runtime(args.device)))
            return 0
        except Exception:
            print(json.dumps({"blockers": ["runtime_import_failed"]}))
            return 2
    if not args.job:
        return 2
    job = json.loads(Path(args.job).read_text(encoding="utf-8"))
    try:
        run_job(job)
        return 0
    except Exception as error:
        code = str(error) if isinstance(error, LocalTryOnError) else "inference_failed"
        if type(error).__name__ == "OutOfMemoryError" or isinstance(error, MemoryError):
            code = "out_of_memory"
        atomic_json(Path(job["outputDir"]) / "worker-result.json",
                    {"status": "failed", "actualInference": False, "error": code,
                     "exceptionType": type(error).__name__})
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
