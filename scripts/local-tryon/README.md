# A1 offline try-on evaluation

This executable local tool prepares a pinned FASHN VTON v1.5 source copy, checks dependencies and model hashes, and runs one bounded inference when the prerequisites exist. **No generated image, measured generation speed or fitting-quality claim accompanies this release.** The current development container is blocked by missing model files and runtime dependencies. The earlier managed download returned proxy CONNECT 403; this tool does not retry it or change network restrictions.

The first comparison accepts a public, non-personal, single-person avatar and a reviewed flat-lay product original. Personal-photo production use, model-worn garment inputs, masked mode, browser/iPad inference, physical fit and 3D garment reconstruction are outside this evaluated path.

## Why the parser is absent

In pinned upstream revision `7c0f10af3f91ad4048fe9729c470a13ef905d25a`, the stock pipeline calls the human parser even with `segmentation_free=True`. For this setting plus `garment_photo_type="flat-lay"`, both downstream masking functions return the image unchanged. The adapter removes those unused parser calls and imports, retains the original image arrays and sampling function, and rejects other modes before inference. It also replaces the generic checkpoint loader with local safetensors loading only. The separate parser's model terms are not inherited as a production permission.

`verify_source_path.py` checks the exact upstream hashes, executes the original two masking functions on values that fail if a segmentation prediction is accessed, and compares the sampling function AST. This establishes the narrow source/data-path equivalence. End-to-end generated-image parity has **not** been measured. See [NOTICE.md](NOTICE.md), [upstream-lock.json](upstream-lock.json) and [the execution report](../../docs/FASHN-LOCAL-EVALUATION.md).

## Setup on a Windows PC

Use a dedicated local folder outside this website repository, such as `C:\A1Local`. These commands describe setup on that PC; they do not describe its hardware or claim the development container is that PC. Python 3.10+ is required; upstream documents 3.10–3.12.

From the A1 repository in PowerShell, create an isolated environment with an installed Python 3.12:

```powershell
py -3.12 -m venv C:\A1Local\.venv
$A1Python = 'C:\A1Local\.venv\Scripts\python.exe'
& $A1Python -m pip install -r .\scripts\local-tryon\requirements-base.txt
```

Install PyTorch and torchvision for the PC's actual platform using the [official PyTorch installer selector](https://pytorch.org/get-started/locally/). For CPU evaluation, the explicit CPU command is:

```powershell
& $A1Python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
& $A1Python -m pip install onnxruntime
```

For CUDA, choose compatible PyTorch/CUDA packages and install `onnxruntime-gpu` instead of `onnxruntime`, following [ONNX Runtime's CUDA compatibility documentation](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html). Do not install both ONNX distributions or both OpenCV distributions in one environment. The requirements file gives compatibility ranges, not a hardware-validated frozen environment. No human-parser package is required. Do not install the stock FASHN project with all its dependencies for this adapter.

Obtain the official source through ordinary permitted access, then select the pinned revision. A previously obtained complete source archive is also accepted; no Git process or network is used by `prepare` itself.

```powershell
git clone https://github.com/fashn-AI/fashn-vton-1.5.git C:\A1Local\fashn-upstream
git -C C:\A1Local\fashn-upstream checkout 7c0f10af3f91ad4048fe9729c470a13ef905d25a
& $A1Python -B .\scripts\local-tryon\local_tryon.py prepare --upstream-source C:\A1Local\fashn-upstream --destination C:\A1Local\fashn-flat-lay
```

Preparation verifies all 21 source/license files, writes a separate source copy, includes the Apache license and an `A1-PATCH.json` record, and leaves the original source untouched. It refuses an existing destination. There is no package installer, model downloader or credential prompt in this command.

Place already authorized official model files under `C:\A1Local\weights` using their exact relative paths. Their expected SHA-256 values are fixed in `upstream-lock.json` from the official file metadata:

| Relative path | Official file metadata |
| --- | --- |
| `model.safetensors` | [FASHN model](https://huggingface.co/fashn-ai/fashn-vton-1.5/blob/main/model.safetensors) |
| `dwpose/yolox_l.onnx` | [YOLOX detector](https://huggingface.co/fashn-ai/DWPose/blob/main/yolox_l.onnx) |
| `dwpose/dw-ll_ucoco_384.onnx` | [DWPose](https://huggingface.co/fashn-ai/DWPose/blob/main/dw-ll_ucoco_384.onnx) |

There is no parser weight folder. Do not use the stock `download_weights.py` for this path: that script also initializes the separate parser. If access to a required file is denied, stop that download; do not change proxy settings or route around the denial.

Run preflight; choose `cpu` only when CPU execution is intended:

```powershell
& $A1Python -B .\scripts\local-tryon\local_tryon.py preflight --engine-dir C:\A1Local\fashn-flat-lay --weights-dir C:\A1Local\weights --device cuda
```

Exit 0 with `status: ready` means the checks passed, not that generation quality or runtime has been demonstrated. Exit 2 with `status: blocked` lists concrete missing or mismatched prerequisites. Preflight never changes files or attempts a download. It checks runtime imports/CUDA providers in a subprocess with a 30-second limit when all required distributions are installed.

`run-local.cmd` is an optional Windows launcher. Set `A1_LOCAL_PYTHON` to the dedicated environment's `python.exe`; otherwise it uses `py -3`. It does not activate environments, alter execution policy or install anything.

## Input record and real execution

Use one front-facing public avatar image, not a contact sheet or screenshot containing several models. Preserve the exact garment original. The currently reviewed A1 product original is `assets/catalog-images/wikimedia-144573623-330289193.jpg`, SHA-256 `fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6`. Its evidence is in `docs/validation/real-products/wikimedia-144573623.json`.

Create an `inputs.json` alongside the two local input files with this schema. The placeholder below is intentionally invalid until replaced with the actual SHA-256 of the chosen single-avatar image. A record identifies sources and expected bytes; it is not an automated grant of photo or trademark rights.

```json
{
  "schema": "a1.local-tryon-inputs.v1",
  "person": {
    "path": "public-avatar-front.png",
    "kind": "public-avatar",
    "sha256": "REPLACE_WITH_THE_ACTUAL_64_CHARACTER_SHA256"
  },
  "garment": {
    "path": "garment.jpg",
    "sha256": "fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6",
    "photoType": "flat-lay",
    "category": "tops",
    "productId": "wikimedia-144573623-330289193",
    "variantId": "330289193",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:GlobeTeeBlack.jpg",
    "license": "CC-BY-SA-3.0",
    "attribution": "Daniel Furon under contract for the Wikimedia Foundation"
  }
}
```

PowerShell can read a file's SHA-256 with `(Get-FileHash C:\A1Local\inputs\public-avatar-front.png -Algorithm SHA256).Hash.ToLower()`. This diagnostic does not resize or rewrite the file. If an existing contact sheet must be exported as a single avatar, record the exact exported file and its source separately; do not label the whole sheet as a validated single-person input.

```powershell
& $A1Python -B .\scripts\local-tryon\local_tryon.py run --engine-dir C:\A1Local\fashn-flat-lay --weights-dir C:\A1Local\weights --device cuda --inputs C:\A1Local\inputs\inputs.json --output-dir C:\A1Local\runs\trial-001 --steps 30 --seed 42 --timeout-seconds 600
```

The output directory must be new and outside the repository. The runner copies original input bytes, verifies their hashes, checks the source and models again, and starts a separate worker. It uses one output sample and 10–50 sampling steps. The configured 30–1800 second limit bounds the worker including model loading; Ctrl+C stops the worker and records cancellation. CPU runs use the upstream float32 path and may be slow or exceed available memory; no CPU performance measurement has been made here.

The worker sets Hugging Face offline/no-telemetry flags, blocks Python socket connections/DNS/bind/send operations, and only accepts local file paths. The adapted checkpoint loader has no remote or pickle fallback. These are application guards; they are not a claim of operating-system network sandboxing of every native library. There is no server, tunnel, browser integration, paid API or file upload.

## Result contract

`manifest.json` uses schema `a1.local-tryon.v1`. Consumers must require all of `status == "completed"`, `generated == true`, `actualInference == true`, a valid matching output hash, and the same run identifier. A zero worker exit code without a valid image and receipt is a failed run.

| Field | Meaning |
| --- | --- |
| `status` | `blocked`, `running`, `failed`, `timed_out`, `cancelled` or `completed` |
| `originals.person`, `originals.garment` | Relative original-copy path, byte count and SHA-256 |
| `garment` | Product/variant/category, source, attribution and unchanged input hash |
| `output` | `null` unless completed; then `path: result.png`, SHA-256, width and height |
| `qualityReview` | Always `required`; successful inference does not approve visual quality |
| `productionApproved` | Always `false`; this tool does not enable a shopping feature |
| `modelLoadAndInferenceSeconds` | Actual worker measurement including model initialization, when completed |
| `wallSeconds` | Worker wall time, including its input/model verification |
| `peakTorchGpuMemoryBytes` | PyTorch's peak allocated CUDA memory only; excludes other libraries' allocations |

Failed, cancelled or timed-out runs remove partial result images and keep the preserved originals. They never substitute an input photo, overlay or fixture as a successful result. `job.json` and `worker.log` can contain local paths; keep the entire run directory local. Deleting that chosen run directory removes its copies/results; the original inputs elsewhere are unaffected. The website's static build does not package these scripts, models or run directories.

Review a real completed result against the unchanged product original for color, logo, neckline, seams, shoulders, sleeves, underarms and occlusion, and against the avatar for body-proportion preservation. Repeat with a second authorized garment/body before deciding on a personal-photo feature. CC BY-SA input obligations and any other applicable source terms still matter when sharing derivatives. An image result is not a 3D garment or a verified size/physical-fit prediction.

## Checks

```text
python -B scripts/local-tryon/test_local_tryon.py
node --test tests/local-tryon.cjs
python -B scripts/local-tryon/verify_source_path.py --upstream-source /path/to/pinned/upstream
```

The 14 offline regression cases check unsupported modes, changed or missing assets, output isolation, immutable originals, truthful blocked/failure states, stale receipts, real subprocess termination and the network guard. Their tiny synthetic images test file handling only. They do not count as model execution or fitting evidence.
