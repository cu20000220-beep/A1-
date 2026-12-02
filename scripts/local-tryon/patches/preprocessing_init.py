# Modified for A1 FASHION (2026-12-03): flat-lay + segmentation-free only.
# Human-parser code, weights and calls are not used. See ../NOTICE.md.
# Based on FASHN AI Apache-2.0 source pinned in upstream-lock.json.
"""Transforms for the A1 flat-lay, maskless-only adapter."""

from .transforms import AspectPreserveResize, PadToShape, ResizePad

__all__ = ["AspectPreserveResize", "PadToShape", "ResizePad"]
