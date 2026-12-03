# Completion pass — 2026-12-03

Base: main `65d6f3daed9294da28a0aa4f3aca09a011682a37` (PR 29). Production URL: https://a1fashion.pages.dev/ . This source report records implementation and validation scope; the release PR records candidate/production deployment IDs and browser observations after the build.

## Problems addressed

- A settled segmentation inference error prevented usable landmark-only body analysis. Retry exactly once only after that inference has actually rejected, using a new non-segmentation engine. Initialization, timeout, cancellation and replaced-photo states do not fabricate results or start overlapping unresolved inference. Visible output explains when the clothing outline was unavailable.
- Stylist follow-up now preserves accepted clothing conditions and excludes shown products. The other-product button preserves the user's draft. Internal discovery retries also update displayed-product history, with loading and cleared-conversation guards covered by regressions.
- The reviewed black Wikimedia T-shirt had only a Small observation although its official product JSON lists seven actual options. The seven exact variant IDs and prices are retained. Filtering by size precedes family deduplication; the same garment is not displayed seven times.
- Royal-blue T-shirt Medium now has a separately licensed, unchanged original photo. Blue remains distinct from navy and light blue. A blue shirt request does not substitute a blue T-shirt or white shirt.
- Public global shopping reads were incorrectly dependent on protected member APIs and could return a DB service error. A constrained browser-local adapter now reads the existing public observed catalog for search and source comparison. It runs only within the existing public/preview scope. Member/paid operations remain separate and unchanged.
- Changed entrypoint references and dynamically loaded photo tools use `completion-20261203-1`. Changed scripts and public catalog manifests require cache revalidation.

## Product and image evidence

`wikimedia-black-variants.json` records the official product JSON observation. `wikimedia-royal-review.json` records the official exact option, Commons attribution/license metadata, unchanged source hashes, direct visual comparison, limitations and a rejected mismatching V-neck candidate.

The resulting public data has **19 option records across 13 distinct product families**. Eight image entries use **two distinct original photographs**, not eight garment designs. The black photo is dated 2013 and the blue photo 2012. Photographed size, current manufacturing dimensions and exact current cut remain unverified and are stated in the visible credits. These photographs cannot establish a size or physical-fit guarantee.

Royal keeps a manual outline. The automatic contour is permitted only for the exact reviewed black family and photograph hash. Source licenses, reviewed bytes, expiry and matching option constraints remain enforced in browser validation and build packaging.

## Verification scope

The repository's full CI-listed Node tests, static build, public-artifact exposure checks and whitespace checks are run against this change. The final count and command results are in `local-gates.json`. Separate review checked option URLs, price/size filtering, family deduplication, image provenance, contour identity, body cancellation guards and retry synchronization.

Automated body tests use controlled Pose fixtures and real ratio calculations. They are not evidence of actual MediaPipe inference, iPad/Safari compatibility, a personal 3D reconstruction or generated garment synthesis. Candidate observations and conservatively graded TinyFish results are in `browser-verification.json`; the release PR records final candidate and production verification. GPU-dependent analysis may be checked through the connected TinyFish browser using only the site's public example image; no personal photo or account data is needed.

## Still not proven or delivered by this patch

- A working external GPT conversation in the production site. Server readiness, approved credentials/budget and the protected backend dependencies must be verified separately.
- FASHN actual model inference, natural fitting quality, production GPU serving or a user's exact reconstructed 3D body. Existing offline scripts do not make these features live.
- Real iPad/Safari behavior for the segmentation-error recovery path.
- Multiple current comparable offers sufficient to establish a genuine lowest total price for these exact options. The UI reports insufficient comparison data rather than inventing a minimum.

No production membership DB migration, Firebase account change, billing activation, paid AI mode change, automated top-up or user-photo external processing is included.

## Next executable task

Use [`docs/CODEX-COMPLETION-HANDOFF-20261203.md`](../../CODEX-COMPLETION-HANDOFF-20261203.md) in the actual A1 project environment. It specifies the existing local GPU commands, exact prerequisite checks, immutable public inputs, actual-inference receipt and visual quality gates, then the separate server connection and production checks. It does not direct another agent to redo these completed site fixes.
