# FASHN VTON v1.5 local evaluation · 2026-12-03 KST

## Current result and executable tools

**Offline source preparation and preflight work. Actual model inference has not started, and no new generated try-on image or generation-time measurement exists.** The executable tools, input/result schema and Windows commands are in [scripts/local-tryon/README.md](../scripts/local-tryon/README.md).

| Current check | Observed result |
| --- | --- |
| Present development container | Linux, Python 3.12.16, 9 logical CPUs, 10,451,402,752 bytes reported host memory, no `/dev/nvidia0`. A current cgroup memory limit was not exposed at the inspected paths. These are container observations, not the user's Windows PC specifications. |
| Source preparation | All 21 official source/license files matched their pinned Git blob hashes at `7c0f10af3f91ad4048fe9729c470a13ef905d25a`. A separate parser-free source copy was prepared and verified successfully. |
| Required weights | All three model files are absent from this evaluation. The earlier CONNECT 403 was not retried, and no alternate route or proxy change was attempted. |
| Present Python interpreter | PyTorch, torchvision, safetensors, einops, OpenCV, tqdm and ONNX Runtime are missing. The full model stack was not installed. |
| Preflight | `status: blocked`, `generated: false`, `actualInference: false`, with concrete missing-file/dependency codes. [Recorded report](validation/local-tryon/preflight.json). |
| Regression checks | 14 Python cases and the Node wrapper passed. They test file integrity, actual process termination, unsupported-mode rejection, offline guards and truthful failure states. They are not model inference or natural-fitting QA. |

The earlier environment record below is historical; it does not describe the present interpreter.

## Earlier execution record

| Check | Observed result |
| --- | --- |
| Cloud runner | Debian 13, Python 3.12.14, 5 logical CPUs, 16 GiB cgroup memory limit. This describes the Codex container. |
| GPU | No exposed NVIDIA or DRM render device and no NVIDIA utility. Usable GPU memory is unavailable. |
| Python dependencies | CPU ONNX Runtime 1.32.0 and safetensors 0.8.0 installed and imported in a disposable virtual environment. The PyTorch CPU wheel index returned HTTP 200. PyTorch and the full pipeline were not installed. |
| Required garment model | The official `model.safetensors` URL returned proxy CONNECT 403, HTTP 000. Required weights are absent locally. |
| Generation and timing | No inference started. There is no generated image or measured duration. |

The [pinned upstream revision](https://github.com/fashn-AI/fashn-vton-1.5/tree/7c0f10af3f91ad4048fe9729c470a13ef905d25a) documents a virtual environment, CPU/GPU dependencies, and a weight-download script. It requires the try-on checkpoint, two DWPose ONNX models and additional human-parser weights. It accepts a front-facing person image and a flat-lay garment image. CPU is supported upstream in float32. Upstream recommends a dedicated GPU and reports approximately 8 GB of GPU memory for inference. That figure has not been measured here.

## Deployment decision

The top-level FASHN release is Apache 2.0. The stock pipeline still initializes and calls the human parser in its default segmentation-free mode. The [parser model card](https://huggingface.co/fashn-ai/fashn-human-parser) identifies the [NVIDIA SegFormer license](https://github.com/NVlabs/SegFormer/blob/master/LICENSE), which limits use of the covered work to non-commercial research or evaluation in section 3.3. A production shopping feature needs compatible permission for that component or a compatible replacement validated with the pipeline.

Cloudflare Pages serves browser assets. The upstream Python/PyTorch pipeline has no verified browser execution path in A1. Public-input research can run in an isolated local runtime if the dependencies and model files are available. A personal-avatar production path requires separately verified device-local inference, including local deletion and a usable latency and memory budget. There is no in-app generation endpoint, paid call or placeholder success response from this evaluation.

## Narrow parser-free path added in this revision

The [pinned stock pipeline](https://github.com/fashn-AI/fashn-vton-1.5/blob/7c0f10af3f91ad4048fe9729c470a13ef905d25a/src/fashn_vton/pipeline.py) calls the human parser for both images even in segmentation-free mode. There is a separable case: `segmentation_free=True` plus `garment_photo_type="flat-lay"`. In the pinned [preprocessing functions](https://github.com/fashn-AI/fashn-vton-1.5/blob/7c0f10af3f91ad4048fe9729c470a13ef905d25a/src/fashn_vton/preprocessing/agnostic.py), both masking functions then return the input image unchanged. No segmentation prediction or label affects those returned arrays.

The A1 adapter removes those unused parser imports, initialization and predictions; retains unchanged image arrays before the original resize/tensor/sampling path; and rejects every other mode before inference. Its checkpoint loader accepts only an existing local `.safetensors` file, with no remote or pickle fallback. No human-parser code, weights, cache or fake parser are used. The Apache license is bundled, original attribution is retained, and [NOTICE.md](../scripts/local-tryon/NOTICE.md) records the modifications.

[Source-separation evidence](validation/local-tryon/source-separation.json) verifies the exact original hashes, executes both original masking functions with a prediction object that raises on access, and confirms that the sampling function AST is unchanged. This establishes the narrow source/data-path equivalence. **End-to-end image parity, garment fidelity, body preservation, speed and memory use remain unmeasured.**

The [FASHN model card](https://huggingface.co/fashn-ai/fashn-vton-1.5) and [FASHN-hosted DWPose model card](https://huggingface.co/fashn-ai/DWPose) identify Apache 2.0 for those models. The official metadata for the three required files supplies the SHA-256 values fixed in [upstream-lock.json](../scripts/local-tryon/upstream-lock.json), alongside source and patch hashes. This does not grant rights to arbitrary photographs or product marks.

`prepare` verifies upstream source and writes a separate copy. `preflight` checks exact source/model bytes, installed distributions and runtime providers without downloads. `run` preserves input bytes outside the repository, runs a single real worker under a time limit, and writes the `a1.local-tryon.v1` manifest. Only actual successful sampling and a validated PNG receipt can set `completed`, `generated: true` and `actualInference: true`. Every successful result still has `qualityReview: required` and `productionApproved: false`. Failures, cancellation and timeout never substitute an input or fixture image as a successful result.

The first-run input record accepts public non-personal avatars and flat-lay originals only. Python socket operations are blocked and offline/no-telemetry flags are set; these are application guards, not a claim of operating-system sandboxing of every native library. There is no server, tunnel, paid API or upload. Local source/models/results are excluded from the website artifact. No completed-generation image or button was added to the site by this evaluation.

## Inputs for the first real comparison

Start with a public A1 studio avatar with no user-derived data. The current reviewed garment input is the original licensed Commons Wikimedia Black / Small T-shirt, variant `330289193`. The [source review](validation/real-products/wikimedia-144573623.json) records the design comparison and use limits. The black GROOVEND jacket has an observed listing but no reviewed fitting image. A jacket trial requires an exact-option image with fitting rights.

Compare the actual generated front view with the input avatar and unchanged garment original. Inspect body proportions, color, logo, shoulders, sleeves, underarms, edges and occlusion before exposing any generated result. Repeat with a second verified garment and body shape. Desktop evaluation is distinct from an iPad Safari deployment.
