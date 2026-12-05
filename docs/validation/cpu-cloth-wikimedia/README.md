# Wikimedia CPU cloth evaluation

This offline evaluation covers two Wikimedia Store products with licensed front photographs. The application continues to use its existing 2D fitting path.

- [Black / Small `330289193` source, neutral input, front and oblique simulation](original-input-and-solved-views.webp) · [Black shirt on two test bodies](two-public-bodies.webp)
- [Royal Blue / Medium `217722762` source, neutral input, front and oblique simulation](royal-blue-cloth-comparison.webp) · [Second synthetic body](royal-blue-synthetic-comparison.webp) · [Collar, sleeve, globe and hem details](royal-blue-cloth-details.webp)

## Execution

Blender 4.3.2 on the Debian 13 Codex Cloud runner calculated 26 frames with cloth gravity, self-collision and mannequin contact on 2,034 garment vertices. The refined run used 4 CPU threads and took 26.72 seconds to solve, and 64.0 seconds including the neutral input and both rendered views under concurrent CPU load. Its median vertex displacement was 8.27 mm. The initial comparison run took 2.87 seconds to solve and 38.94 seconds including both views. A second run on a synthetic body with a wider waist and narrower shoulders took 3.09 seconds to solve and 40.78 seconds including both views with 3 threads and 36 render samples.

The body meshes were fixed during each simulation. In the second run, the reference body geometry was adjusted before simulation while the same garment reconstruction, image and simulation settings were retained. No photo-derived measurements or customer images were used. Initial-to-final nearest-normal vertex probes changed from 15 to 0 in the refined run and 17 to 0 on the second body. These probes do not rule out final intersections after smoothing and thickness are added.

Run the refined test from this checkout with Blender installed:

```sh
A1_CLOTH_OUTPUT=/tmp/a1-refined-cloth blender -b --factory-startup -t 4 --python-exit-code 1 --python docs/validation/cpu-cloth-wikimedia/render.py
```

The script verifies the source image SHA-256, reads the existing licensed assets, and writes a scene and three images under the specified output directory. After the Royal Blue selector was added, the default Black option was rerun in 31.30 seconds, including 2.54 seconds for the solver.

The Royal Blue trial verifies the catalog photograph's SHA-256 and decoded size of 366 × 402. It uses the same generic garment mesh and Blender CPU cloth settings. Select the exact retail option to reproduce it.

```sh
A1_CLOTH_VARIANT=217722762 A1_CLOTH_OUTPUT=/tmp/a1-royal-cloth blender -b --factory-startup -t 4 --python-exit-code 1 --python docs/validation/cpu-cloth-wikimedia/render.py
A1_CLOTH_VARIANT=217722762 A1_CLOTH_BODY=synthetic-waist A1_CLOTH_OUTPUT=/tmp/a1-royal-cloth-waist blender -b --factory-startup -t 4 --python-exit-code 1 --python docs/validation/cpu-cloth-wikimedia/render.py
```

Each Royal Blue run calculated 26 frames with 2,034 cloth vertices on four CPU threads. The second public body models a wider and deeper waist and narrower shoulders using synthetic adjustments. Each body stays fixed during the solve.

| Royal Blue body | CPU solver | Total including 3 renders | Median cloth displacement | Initial → final probe count |
| --- | ---: | ---: | ---: | ---: |
| Neutral | 2.52 s | 30.87 s | 8.27 mm | 15 → 0 |
| Synthetic waist | 2.51 s | 30.54 s | 8.17 mm | 17 → 0 |

The vertex probes count samples on the inside of the nearby body surface before smoothing and adding thickness. Registration outside the two reviewed retail option IDs exits without rendering.

## Visual assessment and release decision

The refined projection preserves the source logo geometry better than the initial row-based projection. Some collar gaps, a visible matte boundary, approximate underarm and cuff shapes, and wrinkles from the flat photograph remain. The reverse side, cloth construction and material parameters are approximations. This is an actual front and oblique render of the simulated mesh. It does not establish the current product's dimensions, natural fit on a customer's shape, or a device-local browser runtime. No generated output is wired into the site. A jacket trial needs an exact product-option image with verified fitting and adaptation rights.

The Royal Blue mapping was adjusted after the first render repeated a fragment of the white globe near a sleeve. The final renders show a single recognizable globe. They still show collar gaps, seams at the side and cuff, original folds extending into the drape, and a lighter shade of blue under the scene lighting. The reverse is an approximate solid tint. The historical photo only shows the front. These results remain offline.

Chromium on the [production site](https://a1fashion.pages.dev/) showed zero cards on first visit. Searching for `파란 티셔츠` displayed the Royal Blue 366 × 402 photo. Tracing and applying the outline, then granting consent for the face-out-of-frame MODEL A/B target, displayed the 2D result with `wikimedia-93069306-217722762` and the same Medium purchase URL. The run made same-origin GET requests, and examined the destination link without opening the seller site. The offline render was excluded from `dist`, and no deployment was performed for this experiment.

## Separate local FASHN attempt

The latest main already includes a [pinned, parser-free flat-lay evaluator](../../../scripts/local-tryon/README.md). I prepared its official source revision, verified the source separation, and installed its CPU dependencies in an isolated Python environment. Preflight confirmed PyTorch 2.15.0+cpu and ONNX Runtime 1.32.0 with no runtime blocker. Running with the public mannequin and exact garment original returned exit 2 and reported exactly these missing files:

- `model.safetensors`
- `dwpose/yolox_l.onnx`
- `dwpose/dw-ll_ucoco_384.onnx`

The run recorded `actualInference: false`, `generated: false`, and no output image. The managed environment's confirmation for allowing the model-download host did not complete. Blender ran independently of the FASHN weights, paid inference services and GPU access.

## Sources and attribution

- Both Wikimedia front photos are by Daniel Furon under contract for the Wikimedia Foundation. The renders adapt each photo through a background matte and a projected front texture. Comparison images are distributed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- Black source SHA-256 `fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6`. [Original file](https://commons.wikimedia.org/wiki/File:GlobeTeeBlack.jpg) · [Black / Small purchase option](https://store.wikimedia.org/products/black-wikipedia-globe-t-shirt-with-wikipedia-written-in-multiple-languages?variant=330289193)
- Royal Blue source SHA-256 `95e3e76b512d683d32ac1d00bb291bf157bcca678bfab56048768384c93c0ca7`. The 2012 photograph corresponds to the current design. The photographed size is unknown. [Original file](https://commons.wikimedia.org/wiki/File:GlobeTeeRoyal.jpg) · [Source and variant review](../completion-20261203/wikimedia-royal-review.json) · [Royal Blue / Medium purchase option](https://store.wikimedia.org/products/royal-wikipedia-globe-t-shirt-with-wikipedia-written-in-multiple-languages?variant=217722762)
- Neutral MakeHuman-based figure and generic shirt topology from the existing A1 reference asset under CC0. [A1 asset manifest](../../../assets/gltf-proof/asset-manifest.json) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
