# Real jacket benchmark: offline only

PR #21 renderer baseline: `8fdf5e8`. This check does not qualify a retail photo, test a device browser, or enable a product.

- Source: [Worn Tender Co. denim jacket photograph](https://commons.wikimedia.org/wiki/File:Worn_Tender_Co._denim_jacket.jpg), Dma132, CC0 1.0. Original SHA-256: `c8f8d0f361dfe062818ef401db5cd0fbe586bd61d8c62c97c460b26c016e2f36`. The 2017 source does not identify the exact current style, size or retail option. Excluded from the catalog. The two Uniqlo Commons photos were also excluded: nearly identical overlapping store display, unclear exact color and incomplete sleeve outline.
- Method: manually traced one exterior mask from the original photo (no color changes or model generation) at 720×538; the trimmed garment was 622×468. The same raster was rendered rigidly and by the existing Canvas mesh against the repository's pre-existing mannequin (from `docs/validation/avatar-photo/real-model-clothed.png`). The latter used manual reference marks as a diagnostic, not the website's inference. No user photo or network inference was used.
- Result: automatic `isolatedGarmentPose` returned null on the intact cutout. `makeMesh` accepted hand-marked landmarks and brought the cuffs closer to the mannequin's wrists, but visible shoulder and underarm gaps remained. The flat photo also shows the rear fabric behind the open front, which a correct layer-aware preview must distinguish from the front panels. **Natural fit is not verified.** Do not weaken the gate just to make this input pass.
- The 12 tests in `tests/garment-pose.cjs` passed. They are unit tests, not a successful MediaPipe photo run or browser UI QA.

## Photorealistic mannequin acceptance reference

The prior review describes a GROOVEND reel still showing a standing, unfeatured mannequin in an open brown jacket over a white knit. The collar stands close to the neck, the front halves cast natural shadows onto the knit, the sleeves bunch above the cuffs, and the jeans stay unchanged. The still was unavailable for direct inspection during this release.

Treat the alignment mesh and hand-marked results as fallbacks/diagnostics, not completion. Start real-product visual QA with a matched pair: an authorized, exact-option garment photo, plus an authorized photograph of that same garment and color on a mannequin in a neutral pose as ground truth. Compare the app result against both for shoulder contact, material drape and folds, cuff hang, open-front layering, mesh/mask seams, original seams/fasteners/pockets, and preservation of the unselected layers. A photographed look serves as evidence, not as a claim that a personalized runtime simulation already works.

## Current browser comparison

[Wikimedia black / Small: licensed original and MODEL A/B previews](validation/real-products/wikimedia-model-reference.webp)

Photograph by Daniel Furon under contract for the Wikimedia Foundation. [Commons file and source](https://commons.wikimedia.org/wiki/File:GlobeTeeBlack.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The comparison rescales the original photo and includes two clipped, positioned design-reference composites. The original raster remains unchanged in the catalog.

The browser check used the same local 402×388 licensed photo served by the application. Selecting the product applied an editable reviewed outline. MODEL A and MODEL B displayed the corresponding 2D result after consent. Manual outline editing, location, scale, deletion and navigation to the exact retailer option URL worked. The merchant response was intercepted. The comparison contains no customer photo.

The existing pose mesh was also tried against reviewed points on the Wikimedia short-sleeve source. Large changes in sleeve direction folded the mesh across the white globe and widened the sleeve outline. This source uses the silhouette-anchored 2D design preview to preserve the logo. It still shows the photographed shape laid over the studio model. Natural shoulder contact, cuff hang, folds, material shading and accurate layering remain unverified. The current catalog has no authorized exact jacket photo paired with a matched neutral worn reference.
