# Wikimedia CPU cloth evaluation

This is an offline evaluation for the Wikimedia Store Black / Small option `330289193`. The application continues to use its existing 2D fitting path.

[Source, neutral input, front and oblique simulation](original-input-and-solved-views.webp) · [Same garment on two test bodies](two-public-bodies.webp)

## Execution

Blender 4.3.2 on the Debian 13 Codex Cloud runner calculated 26 frames with cloth gravity, self-collision and mannequin contact on 2,034 garment vertices. The refined run used 4 CPU threads and took 26.72 seconds to solve, and 64.0 seconds including the neutral input and both rendered views under concurrent CPU load. Its median vertex displacement was 8.27 mm. The initial comparison run took 2.87 seconds to solve and 38.94 seconds including both views. A second run on a synthetic body with a wider waist and narrower shoulders took 3.09 seconds to solve and 40.78 seconds including both views with 3 threads and 36 render samples.

The body meshes were fixed during each simulation. In the second run, the reference body geometry was adjusted before simulation while the same garment reconstruction, image and simulation settings were retained. No photo-derived measurements or customer images were used. Initial-to-final nearest-normal vertex probes changed from 15 to 0 in the refined run and 17 to 0 on the second body. These probes do not rule out final intersections after smoothing and thickness are added.

Run the refined test from this checkout with Blender installed:

```sh
A1_CLOTH_OUTPUT=/tmp/a1-refined-cloth blender -b --factory-startup -t 4 --python-exit-code 1 --python docs/validation/cpu-cloth-wikimedia/render.py
```

The script verifies the source image SHA-256, reads the existing licensed assets, and writes a scene and three images under the specified output directory. The packaged script was rerun successfully in 35.13 seconds, including 2.99 seconds for the solver.

## Visual assessment and release decision

The refined projection preserves the source logo geometry better than the initial row-based projection. Some collar gaps, a visible matte boundary, approximate underarm and cuff shapes, and wrinkles from the flat photograph remain. The reverse side, cloth construction and material parameters are approximations. This is an actual front and oblique render of the simulated mesh. It does not establish the current product's dimensions, natural fit on a customer's shape, or a device-local browser runtime. No generated output is wired into the site. A jacket trial needs an exact product-option image with verified fitting and adaptation rights.

## Separate local FASHN attempt

The latest main already includes a [pinned, parser-free flat-lay evaluator](../../../scripts/local-tryon/README.md). I prepared its official source revision, verified the source separation, and installed its CPU dependencies in an isolated Python environment. Preflight confirmed PyTorch 2.15.0+cpu and ONNX Runtime 1.32.0 with no runtime blocker. Running with the public mannequin and exact garment original returned exit 2 and reported exactly these missing files:

- `model.safetensors`
- `dwpose/yolox_l.onnx`
- `dwpose/dw-ll_ucoco_384.onnx`

The run recorded `actualInference: false`, `generated: false`, and no output image. The managed environment's confirmation for allowing the model-download host did not complete. Blender ran independently of the FASHN weights, paid inference services and GPU access.

## Sources and attribution

- Wikimedia front photograph, Daniel Furon under contract for the Wikimedia Foundation. Source SHA-256 is `fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6`. The renders adapt the photo through a background matte and a projected texture. Comparison images are CC BY-SA 3.0. [Original file](https://commons.wikimedia.org/wiki/File:GlobeTeeBlack.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [Exact purchase option](https://store.wikimedia.org/products/black-wikipedia-globe-t-shirt-with-wikipedia-written-in-multiple-languages?variant=330289193)
- Neutral MakeHuman-based figure and generic shirt topology from the existing A1 reference asset under CC0. [A1 asset manifest](../../../assets/gltf-proof/asset-manifest.json) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
