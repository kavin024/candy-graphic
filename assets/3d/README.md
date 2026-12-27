# 3D assets - Candy Graphics

The hero wrapping candy ships as a real GLB **and** as a procedural Three.js builder; all icons are procedural. Everything runs from local files using the named-export subset at `vendor/three@0.170.0/hero-three.mjs`.

| Placement | Used by | Loaded automatically? |
| --- | --- | --- |
| `assets/3d/candy-wrapper.glb` | Hero sealed → unwrapped candy (260 KB, 7 parts, vertex colours) | Yes - requested by `candy3d.js`; the procedural `candy.js` wrapper is shown instantly and stays if the GLB fails |

Total `assets/3d/` is ~0.26 MB.

## How the runtime works

- `assets/js/candy.js` builds the procedural wrapper from primitive geometry + vertex colours: `createCandyWrapper(THREE)` → `{ group, parts, dispose }`. Parts share the GLB node names: `halfL`, `halfR` (shell + foil + rim), `tailL`, `tailR` (cone + ruffle), `pinchL`, `pinchR` (gold ring), `bow` (two loops + knot). The wrapper is hollow - there is no core sphere; the logo shown inside is the HTML `#flightLogo` overlay.
- `assets/js/candy3d.js` creates the scene: `createCandyScene(canvas, { onSource })` returns `{ setOpen(0..1), setScroll(0..1), setActive(bool), resize(), dispose(), source }`, or `null` when WebGL is unavailable.
- **GLB swap (race-proof):** `createCandyScene` starts from the procedural wrapper, paints it on the first frame, and before the renderer compiles shaders kicks off `loadWrapperGLB()` — one cached promise for the page lifetime with **no timeout**. When the promise resolves, `applyWrapperGLB(gltf)` checks that all seven named parts exist, swaps the procedural wrapper out (disposing its geometry/materials) and calls `onSource("glb")`. Until then — and forever if the file is missing, fails to parse or lacks a part — the procedural wrapper stays and `source` remains `"procedural"`. The `.glb` is generated from `candy.js`, so the two look identical and the swap is invisible.
- `setOpen(1)` removes every piece (it scales to 0 and `visible = false` before 1) and the page also fades the whole canvas to opacity 0. Scroll progress is converted to `open` in `scroll-reveal.js` (`smoothstep(0.02, 0.6, progress)`), which also drives the logo reveal and header docking.
- Camera framing is aspect-aware: the camera distance is computed from `tan(fov/2)` so the full closed wrapper (half-width ~3.9 incl. tails, height ~2.8 with the bow) stays inside the canvas at any aspect. The scene adds halo torus rings and orbiting sprinkle meshes as decoration; those dissolve with the wrapper.
- `assets/js/icons3d.js` builds service and panel icons from boxes, cylinders, spheres, tori and extruded star/triangle/nib prisms with shared `MeshPhysicalMaterial`s and animates idle tumble + entrance pop + hover tilt. `mountServiceIcons()` upgrades every `[data-icon3d]` host (adds `.has-3d`, hiding the icon-font fallback). `mountPanelIcons()` lazily creates an `IconStage` for each `[data-panel-icon]` host while its panel is near the viewport (IntersectionObserver with a 32% root margin, one context per animation frame, released before new ones are created) and disposes geometry + renderer/context when it leaves, so the page never exceeds the browser's WebGL context budget. Shared materials are cached and never disposed.
- **Fallbacks:** `#heroVisual[data-candy-source]` reports `"glb"` or `"procedural"`. The CSS candy (`.hero__fallback`) covers the first paint before WebGL boots. Every icon has an icon-font fallback (`.service-card__icon`, `.expertise-panel__glyph`). If the module fails to import or WebGL context creation fails, the CSS fallback stays visible and the page keeps working; `icons3d.js` logs a warning and keeps CSS glyphs.
- **Reduced motion** (`prefers-reduced-motion: reduce`) skips WebGL entirely: the hero shows the static official wordmark (`.hero__static-wordmark`) in the hero band on every viewport, the canvas/seal/flight logo are hidden, and content is fully visible without scroll effects. No-JS and no-libraries modes show the same static wordmark.
- The 3D palette uses the site's candy accents (`#ff78b0`, `#ffe074`, `#75e8e0`, `#ffb172`, `#c1a9ff`, `#c8eb85`, `#ff998e`, cream `#fff3d6`) on the `#071330` navy.

## Regenerating `candy-wrapper.glb`

`tools/build-candy-glb.mjs` exports the procedural wrapper to GLB so the model and fallback stay identical. It is a dev-only tool: it launches Chrome through `puppeteer-core`, imports `candy.js` from the running preview server, and writes position/normal/index buffers plus 8-bit RGBA vertex colours and physical/clearcoat materials.

```powershell
# 1. serve the site (separate terminal)
python -m http.server 9317 --bind 127.0.0.1
# 2. export (Node + puppeteer-core + Chrome required; CHROME_PATH overrides the Chrome location)
node tools/build-candy-glb.mjs
```

It prints the byte size, part/primitive/vertex/material counts. Re-run it after editing `candy.js`; delete `assets/3d/candy-wrapper.glb` to ship the procedural wrapper alone (the hero then logs one info line and runs on `candy.js`).

### GLB contract (for hand-authored or DCC replacements)

- Format: glTF 2.0 binary (`.glb`), Y-up, metres, origin at the wrapper's visual centre, front facing +Z. No external textures or buffers.
- Node names (case-sensitive, direct children of the scene are fine): `halfL`, `halfR`, `tailL`, `tailR`, `pinchL`, `pinchR`, `bow`. Each node is positioned at its own pivot (the origin); `candy3d.js` animates their `position`, `rotation` and `scale` relative to the origin. Rest transforms for tails/pinches are applied at rest (tails at x ≈ ±1.62, pinch rings at x ≈ ±1.46, bow already modelled in place over the top).
- Closed wrapper should fit roughly x ∈ [-4.1, 4.1], y ∈ [-2.2, 2.6], z ∈ [-1.9, 1.9]. The camera auto-fits ~4.05 width and 2.8 height at rest.
- Materials: `pbrMetallicRoughness` with `KHR_materials_clearcoat`; `COLOR_0` vertex colours are read as linear values (the exporter writes them with normalized 8-bit RGBA). `doubleSided` and `alphaMode: "BLEND"` where needed.
- The interior must stay hollow - `candy3d.js` draws nothing inside; the HTML logo overlay provides the centre piece.

## Replacing or compressing the wrapper

The vendored Three.js build is a **named-export subset**, not the full UMD bundle. Only these symbols are available:

```
ACESFilmicToneMapping, Box3, CylinderGeometry, DRACOLoader, DirectionalLight,
DoubleSide, GLTFLoader, Group, HemisphereLight, MathUtils, Mesh,
MeshPhysicalMaterial, PerspectiveCamera, Scene, SphereGeometry, TorusGeometry,
Vector3, WebGLRenderer
```

`BufferGeometry` and `BufferAttribute` are not exported directly; `candy.js` and `icons3d.js` grab their constructors from a throw-away `SphereGeometry`.

- A Draco-compressed replacement works too: decoder files (`draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js`, …) ship under `vendor/three@0.170.0/draco/`. In `candy3d.js` call `loader.setDRACOLoader(new THREE.DRACOLoader().setDecoderPath("vendor/three@0.170.0/draco/"))` before `loader.load(...)`. The shipped GLB is uncompressed and needs no decoder.
- Keep the total 3D payload small (goal: all of `assets/3d/` plus interactive libs comfortably under ~1.5 MB) and keep node names/axes unchanged so `applyOpen()` keeps working.
- Load asynchronously; never remove the procedural fallback path. The procedural wrapper shows immediately and the GLB swaps in when it resolves — there is no timeout to tune. Any missing part, parse error or network failure silently keeps `candy.js` (with a `console.info` note) and `#heroVisual[data-candy-source]` stays `procedural`.
