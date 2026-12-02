# Modified for A1 FASHION (2026-12-03): flat-lay + segmentation-free only.
# Human-parser code, weights and calls are not used. See ../NOTICE.md.
# Based on FASHN AI Apache-2.0 source pinned in upstream-lock.json.
"""Local safetensors only; no pickle loading or remote fallback."""

from pathlib import Path
from safetensors.torch import load_file


def load_checkpoint(checkpoint_path: str, device: str = "cpu") -> dict:
    path = Path(checkpoint_path)
    if not path.is_file() or path.suffix != ".safetensors":
        raise ValueError("a1_local_safetensors_required")
    return load_file(str(path), device=device)
