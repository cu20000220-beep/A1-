# A1 local FASHN adapter attribution

The files in `patches/` are modified derivatives of FASHN AI's FASHN VTON v1.5 source at revision `7c0f10af3f91ad4048fe9729c470a13ef905d25a`. Copyright 2025 FASHN AI. Their Apache 2.0 license is included at `third-party/FASHN-LICENSE.txt` and copied as `LICENSE` into each prepared source directory. Upstream: <https://github.com/fashn-AI/fashn-vton-1.5>.

A1 changes, 2026-12-03: restrict execution to `segmentation_free=True` plus `garment_photo_type="flat-lay"`; remove human-parser initialization, predictions and unused masking imports; retain person and garment arrays unchanged before the original resize/tensor/sampling path; use local `.safetensors` loading only. Source and replacement hashes are recorded in `upstream-lock.json`. This is an A1 adaptation, not a vendor-certified release.

The prepared source keeps the upstream DWPose attribution comments. DWPose: Zhendong Yang, Ailing Zeng, Chun Yuan and Yu Li, *Effective Whole-body Pose Estimation with Two-stages Distillation*, ICCV 2023; <https://github.com/IDEA-Research/DWPose>. YOLOX: <https://github.com/Megvii-BaseDetection/YOLOX>. The official FASHN-hosted DWPose model card declares Apache 2.0: <https://huggingface.co/fashn-ai/DWPose>.

No `fashn-human-parser` source or weights are distributed, installed or used by this adapter. The upstream stock pipeline's additional parser has separate model terms. Omitting that component here does not extend this adapter to model-worn garments or masked operation, and does not grant rights to arbitrary input photographs, clothing marks or product images.
