# A1 on-device fabric synthesis

The feature generates new folds and shading on the interior of two reviewed short-sleeved shirts. It uses a conditional variational autoencoder (CVAE) and a two-dimensional avatar projection. The body, hair, clothing boundaries and pose come from the four pre-generated, licensed studio views described in [the credits](../../assets/PHOTO-CREDITS.md). It does not generate a person's likeness, simulate the fit of a specific size or run full-image diffusion.

## Training

From the repo root with Node, sharp and NumPy available, run the following while both image options have current approval.

```sh
OPENBLAS_NUM_THREADS=1 python scripts/cloth/train.py
```

This offline command rebuilds `assets/fabric-decoder.js`. It uses no user input, downloads or server. The sampler reads only four hash-verified public frames. It extracts 16 × 16 luminance patches at four spacings from marked cloth interiors outside the print, person and background. Reflections and overlapping samples augment the data. These samples come from four views, not independent outfits. The trainer conditions on the two components of the local structure tensor. It learns twelve Gaussian latent coordinates with a reconstruction loss and a KL penalty. The export includes only the decoder with signed eight-bit weights and per-array scales. The training scripts are excluded from the public build.

## Runtime and checks

For the consented photo-based portrait, the browser samples two scales of fabric shading, conditioned by the projected torso length and waist-to-chest ratio. It combines them with the studio lighting and a swatch of the selected original. It places the original print after the avatar warp. Another draw reuses the active projection and verified swatch in memory. The app discards that state when consent, avatar or product changes. Manual photo overlays and headless examples remain separate.

```sh
node --test tests/estimated-body-avatar.cjs tests/fitting-studio.cjs tests/public-beta-bootstrap.cjs
node tests/live-avatar-browser.cjs
node tests/studio-generated-fit-browser.cjs
```

The last two checks require Playwright and Chromium. The file-picker test uses a public repository photo and the local pose model. It checks product identity, a new draw without a network request, an unchanged print center, no edits to head or legs during resampling, and deletion on withdrawal. Its timings include browser navigation between controls and are not device benchmarks.
