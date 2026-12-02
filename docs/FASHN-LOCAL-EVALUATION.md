# FASHN VTON v1.5 local evaluation · 2026-12-03 KST

## Execution record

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

## Inputs for the first real comparison

Start with a public A1 studio avatar with no user-derived data. The current reviewed garment input is the original licensed Commons Wikimedia Black / Small T-shirt, variant `330289193`. The [source review](validation/real-products/wikimedia-144573623.json) records the design comparison and use limits. The black GROOVEND jacket has an observed listing but no reviewed fitting image. A jacket trial requires an exact-option image with fitting rights.

Compare the actual generated front view with the input avatar and unchanged garment original. Inspect body proportions, color, logo, shoulders, sleeves, underarms, edges and occlusion before exposing any generated result. Repeat with a second verified garment and body shape. Desktop evaluation is distinct from an iPad Safari deployment.
