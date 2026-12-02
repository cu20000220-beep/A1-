# Body analysis and avatar recovery · 2026-12-03 KST

This change continues production main `666387a9a99116e27930df3cb547f04070f60225` (PR #25). It does not replace the site, enable a paid service, or change accounts, Firebase, the database or production API authorization.

## Fixed behavior

- **Analysis retry:** body and optional garment pose inference share an initialization gate. A cancelled MediaPipe loader must finish before another initialization can overwrite the vendor's shared WebAssembly factories. Cancelled queued requests never start. Waiting, loading and failure stages have distinct messages.
- **Public example check:** an explicit button loads the existing credited `assets/photos/man.jpg` from the same origin and runs the actual photo decoder and analysis controller. Nothing is fetched when the disclosure merely opens. Replacing an existing photo with the example clears personal-photo consent. Clear/replacement aborts an in-flight example load and ignores late responses.
- **Failure guidance:** a WebGL or runtime failure does not tell the user to retake a valid photo. Only a pose-quality rejection shows recapture guidance. Manual face-cropped 2D placement remains available without inventing body landmarks.
- **Estimated body shape:** joint lengths and clothing-outline widths use one approximate normalization basis. Reanalysis on the same canvas refreshes the copied photo and removes stale side photos and manual corrections. Manual corrections can be compared with the original estimate on the same scale. Unsupported numbers are rejected; extreme supported shapes remain in frame.
- **Visibility:** the standalone studio previously hid the entire personal workbench in analysis mode and also hid its estimated-avatar mount. Analysis now shows the observed estimate. Returning from fitting restores it. The unrelated MODEL A/B correction form is hidden in that analysis view; on the home page its different target is named explicitly.
- **Delivery:** the new CSS is included on all three relevant pages and in the static asset allowlist. Changed analysis/avatar modules revalidate their browser cache. Main-page script versions are updated.

The body panel remains an **estimated 2D silhouette**, with per-region provenance for photo observations, entered widths/lengths and default proportions. A clothed photo does not provide an exact body surface, circumference or verified garment size. The stock 3D and MODEL A/B references remain separate.

## Local inference preparation

`scripts/local-tryon/` provides a pinned-source preparation step, offline preflight, a bounded inference worker, original-file hashes and a result manifest. Its narrowly restricted flat-lay/maskless adapter does not initialize the human parser. Source-path verification is distinct from an inference/output-parity test.

The present environment has no required model checkpoints and no exposed NVIDIA device. No natural try-on image was generated, no inference time was measured, and no generation endpoint or completed-result placeholder was added to the public site. See [FASHN local evaluation](FASHN-LOCAL-EVALUATION.md).

## Validation record

- The workflow's 65 Node test files completed locally: **543 passed, 0 failed**. The local try-on wrapper includes its separate 14-test Python suite; these are not browser inference tests.
- Targeted routing, body, cancellation, photo decode, garment-pose and estimate checks passed. New retry regression cases failed against the previous controller before the fix.
- Static build: **144 public files**, plus the generated build marker. Public-artifact inspection passed. `git diff --check` passed.
- Real browser, official site: an explicit black-T-shirt request returned the Wikimedia and Musinsa candidates. The reviewed Wikimedia image opened in the 2D fitting view; product, Black/Small variant and purchase link remained the same. This was original-image placement on a stock studio portrait, not generated try-on.
- Real browser, candidate build: the public-example button decoded the real local JPEG, then reported that this remote browser had no WebGL. No fabricated analysis result appeared. Clear reduced photo canvases to 1×1 and removed the reference. This does **not** establish an inference success on the candidate build or a failure on the user's device.
- Native iPad Safari, personal-photo inference, real side-photo accuracy, natural generated garment fidelity and exact personal 3D reconstruction remain unverified.

The pull request records the checked revision and deployment outcome. The intended production address remains <https://a1fashion.pages.dev/>; a preview alone is not production completion.
