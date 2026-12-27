/* ==========================================================================
   Candy Graphics — candy3d.js
   Three.js hero set piece: a sealed candy wrapper that unwraps on scroll,
   lets the official logo appear inside, then dissolves completely so only
   the logo is left.

   Asset loading
   -------------
   1. `assets/3d/candy-wrapper.glb` is requested through the vendored
      GLTFLoader. Expected node names: halfL, halfR, tailL, tailR, pinchL,
      pinchR, bow (see assets/3d/README.md + tools/build-candy-glb.mjs).
   2. While the file loads — and whenever it is missing, slow or invalid —
      the procedural wrapper from `candy.js` is used instead. Both wrappers
      expose the same seven parts, so the scroll choreography is identical.

   Uses only the vendored Three.js bundle (vendor/three@0.170.0/hero-three.mjs):
   no textures, no external environment maps, no network requests beyond the
   optional .glb above.

   Public API:
     import { createCandyScene } from "./candy3d.js";
     const candy = createCandyScene(canvas, { onSource(source) {} });
     candy.setOpen(0..1);      // 0 sealed → 1 wrapper gone (scroll-scrubbed)
     candy.setScroll(0..1);    // hero section scroll progress (0..1)
     candy.setActive(true);    // pause / resume (optional)
     candy.source;             // "procedural" | "glb"
     candy.resize();           // re-measure the canvas
     candy.dispose();          // cleanup
   ========================================================================== */

import * as THREE from "../../vendor/three@0.170.0/hero-three.mjs";
import { createCandyWrapper } from "./candy.js";

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const WRAPPER_GLB = new URL("../3d/candy-wrapper.glb", import.meta.url).href;
const PART_NAMES = ["halfL", "halfR", "tailL", "tailR", "pinchL", "pinchR", "bow"];

/* The optional .glb is requested once, as early as possible — before the
   renderer compiles shaders — and cached for the page lifetime. There is no
   short timeout: the procedural wrapper shows instantly and the .glb swaps in
   whenever it arrives; if the file is missing or invalid we keep procedural. */
let glbPromise = null;
function loadWrapperGLB() {
  if (glbPromise) return glbPromise;
  glbPromise = new Promise((resolve) => {
    if (typeof THREE.GLTFLoader !== "function") {
      resolve(null);
      return;
    }
    try {
      new THREE.GLTFLoader().load(
        WRAPPER_GLB,
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          if (typeof console !== "undefined" && console.info) {
            console.info(
              "[candy3d] assets/3d/candy-wrapper.glb not used — keeping procedural wrapper.",
              err && err.message ? err.message : err
            );
          }
          resolve(null);
        }
      );
    } catch (err) {
      resolve(null);
    }
  });
  return glbPromise;
}

const SPRINKLE_COLORS = ["#ffe074", "#75e8e0", "#ff78b0", "#c1a9ff", "#c8eb85", "#ff998e", "#fff3d6"];

export function createCandyScene(canvas, options) {
  if (!canvas) return null;
  const opts = options || {};
  try {
    const gl =
      canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance" }) ||
      canvas.getContext("webgl", { antialias: true, alpha: true });
    if (!gl) return null;

    const glbLoad = loadWrapperGLB();
    const renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 0.3, 15);
    camera.lookAt(0, 0, 0);

    /* ---------- Lighting ---------- */
    scene.add(new THREE.HemisphereLight(0xfff0f8, 0x182a5c, 1.35));
    const key = new THREE.DirectionalLight(0xfff6ef, 3.1);
    key.position.set(4.5, 6, 7.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xff9ac9, 1.5);
    fill.position.set(-7, 1.5, 4.5);
    scene.add(fill);
    const rimAqua = new THREE.DirectionalLight(0x7ff5ee, 2.1);
    rimAqua.position.set(-3.5, -4, -6);
    scene.add(rimAqua);
    const rimGold = new THREE.DirectionalLight(0xffe074, 1.9);
    rimGold.position.set(6, -2.5, -5);
    scene.add(rimGold);

    /* ---------- Root hierarchy ---------- */
    const root = new THREE.Group();
    scene.add(root);
    const rig = new THREE.Group(); // pointer + scroll rotations
    root.add(rig);
    const floatGroup = new THREE.Group(); // bobbing
    rig.add(floatGroup);
    const model = new THREE.Group(); // holds the wrapper (procedural or .glb)
    model.rotation.set(0.12, -0.28, 0.04);
    floatGroup.add(model);

    /* ---------- Halo rings (decoration, dissolve with the wrapper) ---------- */
    const haloMatA = new THREE.MeshPhysicalMaterial({
      color: 0xffe074,
      roughness: 0.25,
      metalness: 0.2,
      emissive: 0xffe074,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.55,
      clearcoat: 1
    });
    const haloMatB = new THREE.MeshPhysicalMaterial({
      color: 0x75e8e0,
      roughness: 0.25,
      metalness: 0.2,
      emissive: 0x75e8e0,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1
    });
    const haloA = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.028, 10, 110), haloMatA);
    haloA.rotation.set(1.18, 0.2, 0.4);
    floatGroup.add(haloA);
    const haloB = new THREE.Mesh(new THREE.TorusGeometry(2.86, 0.024, 10, 120), haloMatB);
    haloB.rotation.set(1.36, -0.3, -0.35);
    floatGroup.add(haloB);
    const haloDot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), haloMatA);
    haloDot.position.set(2.42, 0.3, 0.2);
    haloB.add(haloDot);

    /* ---------- Orbiting sprinkles ---------- */
    const sprinkleGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.3, 7);
    const sprinkleGeoRound = new THREE.SphereGeometry(0.095, 10, 8);
    const sprinkleMats = SPRINKLE_COLORS.map(
      (hex) =>
        new THREE.MeshPhysicalMaterial({
          color: hex,
          roughness: 0.3,
          clearcoat: 0.9,
          clearcoatRoughness: 0.2,
          emissive: hex,
          emissiveIntensity: 0.16
        })
    );
    const sprinkles = [];
    const SPRINKLE_COUNT = 54;
    for (let i = 0; i < SPRINKLE_COUNT; i++) {
      const round = i % 5 === 0;
      const mesh = new THREE.Mesh(round ? sprinkleGeoRound : sprinkleGeo, sprinkleMats[i % sprinkleMats.length]);
      const a = Math.random() * TAU;
      const r = 2.15 + Math.random() * 1.25;
      const y = (Math.random() - 0.5) * 2.9;
      const data = {
        mesh,
        radius: r,
        angle: a,
        y,
        speed: (0.16 + Math.random() * 0.34) * (Math.random() > 0.5 ? 1 : -1),
        spin: new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).multiplyScalar(0.9),
        bob: Math.random() * TAU,
        depth: 0.55 + Math.random() * 0.55
      };
      mesh.rotation.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
      floatGroup.add(mesh);
      sprinkles.push(data);
    }

    /* ---------- Wrapper (GLB with procedural fallback) ---------- */
    let wrapperGroup = null;
    let wrapperOwned = null; // procedural wrapper handle, if in use
    let parts = null;

    const state = {
      open: 0,
      openTarget: 0,
      scroll: 0,
      pointerX: 0,
      pointerY: 0,
      targetPX: 0,
      targetPY: 0,
      time: 0,
      inView: true,
      active: true,
      raf: 0,
      last: 0,
      disposed: false,
      width: 0,
      height: 0,
      source: "procedural"
    };

    function setWrapper(group, nextParts, source) {
      if (wrapperGroup) {
        model.remove(wrapperGroup);
        if (wrapperOwned) {
          wrapperOwned.dispose();
          wrapperOwned = null;
        }
      }
      wrapperGroup = group;
      parts = nextParts;
      state.source = source;
      model.add(group);
      applyOpen(state.open, state.time);
      renderer.render(scene, camera);
    }

    const procedural = createCandyWrapper(THREE);
    wrapperOwned = procedural;
    setWrapper(procedural.group, procedural.parts, "procedural");
    if (typeof opts.onSource === "function") opts.onSource(state.source);

    function applyWrapperGLB(gltf) {
      if (!gltf || state.disposed) return;
      try {
        const gltfRoot = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        const found = {};
        PART_NAMES.forEach((name) => {
          found[name] = gltfRoot ? gltfRoot.getObjectByName(name) : null;
        });
        const missing = PART_NAMES.filter((name) => !found[name]);
        if (!gltfRoot || missing.length) {
          throw new Error("missing wrapper parts: " + missing.join(", "));
        }
        setWrapper(gltfRoot, found, "glb");
        if (typeof opts.onSource === "function") opts.onSource(state.source);
      } catch (err) {
        if (typeof console !== "undefined" && console.info) {
          console.info("[candy3d] assets/3d/candy-wrapper.glb invalid — keeping procedural wrapper.", err);
        }
        if (typeof opts.onSource === "function") opts.onSource(state.source);
      }
    }

    /* ---------- Sizing ---------- */
    function resize() {
      const parent = canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (w === state.width && h === state.height) return;
      state.width = w;
      state.height = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Frame the whole wrapper (tails, bow and halo rings included) at every
      // aspect ratio so it is fully visible when sealed.
      const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(15));
      const fitWidth = 4.05 / (tanHalfFov * camera.aspect);
      const fitHeight = 2.8 / tanHalfFov;
      camera.position.z = Math.min(30, Math.max(9.5, Math.max(fitWidth, fitHeight)));
      camera.updateProjectionMatrix();
    }

    /* ---------- Pointer ---------- */
    const onPointer = (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      state.targetPX = (e.clientX / w) * 2 - 1;
      state.targetPY = (e.clientY / h) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    /* ---------- Choreography ----------
       open 0 … 0.72  wrapper peels open (shell halves swing apart, tails and
                      bow pull away) while the logo fades in at the centre.
       open 0.62 … 0.98 every wrapper part shrinks, spins outward and fades,
                      leaving no geometry behind at open = 1.                */
    function applyOpen(open, t) {
      const swing = easeInOutCubic(clamp01(open / 0.72));
      const gone = smoothstep(0.62, 0.98, open);
      const keep = Math.max(0.001, 1 - gone);
      const alive = gone < 0.999;

      wrapperGroup.visible = alive;
      haloA.visible = alive;
      haloB.visible = alive;

      if (parts) {
        const halfPush = swing * 0.86 + gone * 2.3;
        const tiltZ = swing * 0.34;
        const hingeRotY = swing * 2.12;

        parts.halfL.rotation.set(swing * 0.16, hingeRotY, -tiltZ);
        parts.halfL.position.set(-halfPush, swing * 0.1 + gone * 0.65, swing * 0.32);
        parts.halfL.scale.setScalar(keep);

        parts.halfR.rotation.set(-swing * 0.16, -hingeRotY, tiltZ);
        parts.halfR.position.set(halfPush, -swing * 0.06 + gone * 0.65, swing * 0.32);
        parts.halfR.scale.setScalar(keep);

        const pinchOut = 1.46 + swing * 0.72 + gone * 2.2;
        const pinchScale = Math.max(0.001, (1 - swing * 0.15) * keep);
        parts.pinchL.position.set(-pinchOut, gone * 0.35, 0);
        parts.pinchR.position.set(pinchOut, gone * 0.35, 0);
        parts.pinchL.rotation.set(0, 0, -swing * 0.4 - gone * 1.4);
        parts.pinchR.rotation.set(0, 0, swing * 0.4 + gone * 1.4);
        parts.pinchL.scale.setScalar(pinchScale);
        parts.pinchR.scale.setScalar(pinchScale);

        const tailOut = 1.62 + swing * 1.18 + gone * 2.6;
        const tailScale = Math.max(0.001, (1 - swing * 0.18) * (1 - gone * 0.92));
        parts.tailL.position.set(-tailOut, swing * 0.14 + gone * 0.5, 0.02);
        parts.tailR.position.set(tailOut, -swing * 0.12 + gone * 0.5, 0.02);
        parts.tailL.rotation.set(0, gone * 1.5, -swing * 0.42 - gone * 1.3);
        parts.tailR.rotation.set(0, -gone * 1.5, swing * 0.42 + gone * 1.3);
        parts.tailL.scale.setScalar(tailScale);
        parts.tailR.scale.setScalar(tailScale);

        parts.bow.position.set(0, swing * 1.25 + gone * 1.9 + Math.sin(t * 1.4) * 0.02, swing * 0.25 + gone * 0.4);
        parts.bow.rotation.set(swing * 0.4 + gone * 0.7, gone * 3.4, swing * 0.9 + gone * 1.4);
        parts.bow.scale.setScalar(Math.max(0.001, (1 - swing * 0.35) * keep));
      }

      // Halo rings drift outward while peeling, then shrink and fade away.
      const haloScale = Math.max(0.001, 1 - gone * 0.55);
      haloA.scale.setScalar((1 + swing * 0.18 + gone * 0.5) * haloScale);
      haloB.scale.setScalar((1 + swing * 0.24 + gone * 0.6) * haloScale);
      haloA.rotation.z = t * 0.16;
      haloB.rotation.z = -t * 0.11;
      haloA.rotation.x = 1.18 + swing * 0.24;
      haloB.rotation.x = 1.36 - swing * 0.18;
      haloMatA.opacity = Math.max(0, 0.4 + swing * 0.34 + Math.sin(t * 1.8) * 0.06) * keep;
      haloMatB.opacity = Math.max(0, 0.3 + swing * 0.28 + Math.sin(t * 1.4 + 1) * 0.05) * keep;

      // Sprinkles orbit faster as the wrapper opens, then scatter and vanish.
      const orbitSpeed = 1 + swing * 2.6 + gone * 2;
      const spread = 1 + swing * 0.34 + gone * 0.8;
      for (let i = 0; i < sprinkles.length; i++) {
        const s = sprinkles[i];
        s.mesh.visible = alive;
        if (!alive) continue;
        const ang = s.angle + t * s.speed * orbitSpeed;
        const rad = s.radius * spread;
        s.mesh.position.set(
          Math.cos(ang) * rad,
          s.y * (1 + swing * 0.28) + Math.sin(t * 1.2 + s.bob) * 0.22 + gone * 0.6,
          Math.sin(ang) * rad * s.depth
        );
        s.mesh.rotation.x += s.spin.x * 0.012 * (1 + swing);
        s.mesh.rotation.y += s.spin.y * 0.012 * (1 + swing);
        s.mesh.rotation.z += s.spin.z * 0.012 * (1 + swing);
        const sc = (0.72 + s.depth * 0.4) * (1 + swing * 0.12) * Math.max(0.001, 1 - gone * 1.15);
        s.mesh.scale.setScalar(sc);
      }

      model.rotation.y = -0.28 + swing * 0.32;
      model.rotation.x = 0.12 - swing * 0.05;
    }

    function tick(now) {
      if (state.disposed) return;
      state.raf = requestAnimationFrame(tick);
      if (!state.active || !state.inView) return;
      if (state.last && now - state.last < 15) return; // cap ~60fps
      const dt = Math.min(0.05, state.last ? (now - state.last) / 1000 : 0.016);
      state.last = now;
      state.time += dt;

      // Smooth pointer + open (fast enough to track the scroll scrub live)
      state.pointerX = lerp(state.pointerX, state.targetPX, 1 - Math.pow(0.001, dt));
      state.pointerY = lerp(state.pointerY, state.targetPY, 1 - Math.pow(0.001, dt));
      state.open = lerp(state.open, state.openTarget, 1 - Math.pow(0.00002, dt));

      const t = state.time;
      const px = state.pointerX;
      const py = state.pointerY;

      rig.rotation.y = px * 0.3 + Math.sin(t * 0.35) * 0.06;
      rig.rotation.x = py * 0.16 + Math.sin(t * 0.42) * 0.03;
      rig.rotation.z = -px * 0.06 + Math.sin(t * 0.3) * 0.025;

      floatGroup.position.y = Math.sin(t * 1.15) * 0.11 + state.scroll * 0.25;
      camera.position.x = lerp(camera.position.x, px * 0.7, 0.08);
      camera.position.y = lerp(camera.position.y, 0.28 - py * 0.42, 0.08);
      camera.lookAt(0, 0, 0);

      applyOpen(state.open, t);
      renderer.render(scene, camera);
    }

    /* ---------- Visibility + observers ---------- */
    const start = () => {
      if (state.raf || state.disposed) return;
      state.last = 0;
      state.raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
    };

    let resizeObs = null;
    if ("ResizeObserver" in window) {
      resizeObs = new ResizeObserver(() => resize());
      resizeObs.observe(canvas.parentElement || canvas);
    } else {
      window.addEventListener("resize", resize, { passive: true });
    }

    let io = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) state.inView = entry.isIntersecting;
        },
        { rootMargin: "120px" }
      );
      io.observe(canvas);
    }

    const onVis = () => {
      document.hidden ? stop() : start();
    };
    document.addEventListener("visibilitychange", onVis);

    /* ---------- First paint: sealed wrapper, then swap in the .glb when ready ---------- */
    resize();
    state.open = state.openTarget;
    applyOpen(state.open, 0);
    renderer.render(scene, camera);
    start();
    glbLoad.then(applyWrapperGLB);

    /* ---------- Public controller ---------- */
    return {
      canvas,
      get source() {
        return state.source;
      },
      setOpen(v) {
        state.openTarget = clamp01(Number(v) || 0);
      },
      setScroll(v) {
        state.scroll = clamp01(Number(v) || 0);
      },
      setActive(v) {
        state.active = !!v;
      },
      resize,
      dispose() {
        state.disposed = true;
        stop();
        window.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", onVis);
        if (resizeObs) resizeObs.disconnect();
        if (io) io.disconnect();
        scene.traverse((obj) => {
          if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose && m.dispose());
            else if (obj.material.dispose) obj.material.dispose();
          }
        });
        renderer.dispose();
        if (renderer.forceContextLoss) renderer.forceContextLoss();
      }
    };
  } catch (err) {
    console.warn("[candy3d] WebGL scene unavailable, using CSS fallback:", err);
    return null;
  }
}

export default createCandyScene;
