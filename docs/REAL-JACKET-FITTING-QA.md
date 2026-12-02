# Real jacket benchmark: offline only

PR #21 renderer baseline: `8fdf5e8`. This check does not qualify a retail photo, test a device browser, or enable a product.

- Source: [Worn Tender Co. denim jacket photograph](https://commons.wikimedia.org/wiki/File:Worn_Tender_Co._denim_jacket.jpg), Dma132, CC0 1.0. Original SHA-256: `c8f8d0f361dfe062818ef401db5cd0fbe586bd61d8c62c97c460b26c016e2f36`. The 2017 source does not identify the exact current style, size or retail option. Excluded from the catalog. The two Uniqlo Commons photos were also excluded: nearly identical overlapping store display, unclear exact color and incomplete sleeve outline.
- Method: manually traced one exterior mask from the original photo (no color changes or model generation) at 720×538; the trimmed garment was 622×468. The same raster was rendered rigidly and by the existing Canvas mesh against the repository's pre-existing mannequin (from `docs/validation/avatar-photo/real-model-clothed.png`). The latter used manual reference marks as a diagnostic, not the website's inference. No user photo or network inference was used.
- Result: automatic `isolatedGarmentPose` returned null on the intact cutout. `makeMesh` accepted hand-marked landmarks and brought the cuffs closer to the mannequin's wrists, but visible shoulder and underarm gaps remained. The flat photo also shows the rear fabric behind the open front, which a correct layer-aware preview must distinguish from the front panels. **Natural fit is not verified.** Do not weaken the gate just to make this input pass.
- The 12 tests in `tests/garment-pose.cjs` passed. They are unit tests, not a successful MediaPipe photo run or browser UI QA.

## Codex continuation criteria

1. After PR #22 merges, fetch current main; reconcile it on the #21 draft branch only. Preserve photo cancellation, reselection and no-WebGL manual readiness. Aiden owns production.
2. Initial home, empty search, opening or adjusting the avatar and browser back navigation must not reveal generic cards. A submitted search (e.g. 검정 티셔츠) must retain its stated conditions. Keep free advice separate from a request for products.
3. Find an authorized, current exact jacket option with a clear front/cuffs and reviewed garment reference points or a suitable neutral source. Compare the same original photograph with the result on the model and on the local analyzed photo. Inspect shoulders, underarms, cuffs and hem, original branding and the right fabric layers. Verify same option at retailer, controls and deletion.
4. Use a supported real browser and only public test images for real MediaPipe model-byte and inference verification. Record actual iPad Safari separately. Mark synthetic landmarks or manually marked references as diagnostics only.

## Photorealistic mannequin acceptance reference

The owner supplied a GROOVEND reel still as a visual reference. It shows a standing, unfeatured mannequin in an open brown jacket over a white knit. The collar stands close to the neck, the front halves cast natural shadows onto the knit, the sleeves bunch above the cuffs, and the jeans stay unchanged. Do not copy the reference photo or infer its production method. Do not replace a real selected garment with a generated lookalike.

Treat the alignment mesh and hand-marked results as fallbacks/diagnostics, not completion. Start real-product visual QA with a matched pair: an authorized, exact-option garment photo, plus an authorized photograph of that same garment and color on a mannequin in a neutral pose as ground truth. Compare the app result against both for shoulder contact, material drape and folds, cuff hang, open-front layering, mesh/mask seams, original seams/fasteners/pockets, and preservation of the unselected layers. A photographed look serves as evidence, not as a claim that a personalized runtime simulation already works.
