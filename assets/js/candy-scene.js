/* ==========================================================================
   Candy Graphics — candy-scene.js
   One procedural Three.js set piece used by the opening and the hero.
   The official logo is a texture on the candy's core and is occluded by
   the foil shells until they peel away. No model or texture requests beyond
   the local logo file are needed.
   ========================================================================== */

import * as THREE from "../../vendor/three@0.170.0/three.module.min.js";

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function footerLogoURL() {
  return new URL("../img/logo.webp", import.meta.url).href;
}

/* ---------- Textures built in the browser (zero extra downloads) ---------- */
function makeFoilTexture(renderer) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");

  const base = g.createLinearGradient(0, 0, 1024, 512);
  base.addColorStop(0, "#ff4f87");
  base.addColorStop(0.45, "#ff6a73");
  base.addColorStop(0.72, "#ff7a45");
  base.addColorStop(1, "#ff4f87");
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 512);

  function stripe(center, width, color, phase = 0, alpha = 1) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.beginPath();
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const y = (i / steps) * 512;
      const x = center * 1024 + Math.sin((y / 512) * TAU * 2 + phase) * 9 + Math.sin((y / 512) * TAU * 5) * 2.5 - width * 512;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const y = (i / steps) * 512;
      const x = center * 1024 + Math.sin((y / 512) * TAU * 2 + phase) * 9 + Math.sin((y / 512) * TAU * 5) * 2.5 + width * 512;
      g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.restore();
  }

  // Broad vanilla stripe, lemon pinstripes and blueberry accents: a bold
  // three-colour wrap that echoes the official blue mark on the core.
  stripe(0.105, 0.032, "#fff1d8", 0.2, 0.98);
  stripe(0.155, 0.010, "#ffd84a", 0.2, 1);
  stripe(0.395, 0.014, "#2342e8", 0.9, 0.95);
  stripe(0.425, 0.008, "#fff1d8", 0.9, 0.95);
  stripe(0.695, 0.030, "#fff1d8", 1.6, 0.97);
  stripe(0.742, 0.010, "#2342e8", 1.6, 0.9);
  stripe(0.93, 0.008, "#ffd84a", 2.3, 0.95);

  // Soft foil highlights and tiny crinkle speckles.
  const shine = g.createLinearGradient(0, 0, 0, 512);
  shine.addColorStop(0, "rgba(255,255,255,.26)");
  shine.addColorStop(0.25, "rgba(255,255,255,0)");
  shine.addColorStop(0.6, "rgba(255,255,255,.12)");
  shine.addColorStop(1, "rgba(90,13,44,.16)");
  g.fillStyle = shine;
  g.fillRect(0, 0, 1024, 512);
  let seed = 17;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 150; i++) {
    const x = rnd() * 1024;
    const y = rnd() * 512;
    const l = 3 + rnd() * 16;
    g.strokeStyle = `rgba(255,255,255,${0.04 + rnd() * 0.12})`;
    g.lineWidth = 0.7 + rnd();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 4, y + l);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function makeBumpTexture(renderer) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 256, 256);
  let seed = 91;
  const rnd = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 520; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const light = rnd() > 0.5;
    g.strokeStyle = light ? "rgba(255,255,255,.24)" : "rgba(0,0,0,.22)";
    g.lineWidth = 0.7 + rnd() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 5, y + 4 + rnd() * 26);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function makeEnvMap(renderer) {
  const env = new THREE.Scene();
  const disposables = [];
  const add = (mesh) => {
    env.add(mesh);
    disposables.push(mesh.geometry, mesh.material);
  };
  add(new THREE.Mesh(new THREE.BoxGeometry(28, 18, 28), new THREE.MeshBasicMaterial({ color: 0x7a68ff, side: THREE.BackSide })));
  const panel = (w, h, color, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.rotation.set(...rot);
    add(m);
  };
  panel(14, 8, 0xfff6e6, [0, 8, 0], [Math.PI / 2, 0, 0]); // overhead softbox
  panel(7, 10, 0xff5a8c, [-13, 2, 2], [0, Math.PI / 2, 0]); // strawberry wall
  panel(6, 9, 0xffd84a, [13, 1, -2], [0, -Math.PI / 2, 0]); // lemon wall
  panel(8, 5, 0x2342e8, [0, 2, -13], [0, 0, 0]); // blueberry back
  panel(5, 3, 0xffffff, [2, 2, 13], [0, Math.PI, 0]); // white front flash
  panel(3, 6, 0x72e4c1, [6, 0, 10], [0, Math.PI, 0]); // mint kicker
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.035);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose && d.dispose());
  return rt.texture;
}

/* ---------- Geometry ---------- */
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** A pleated half shell. side = -1 (left) or +1 (right). */
function buildShell(side) {
  const nx = 34;
  const nv = 84;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let ix = 0; ix <= nx; ix++) {
    const t = ix / nx;
    const x = side * t * 2.05;
    const pinch = smoothstep(0.66, 1.0, t);
    const ry = lerp(1.46, 0.455, pinch);
    const rz = lerp(1.12, 0.43, pinch);
    const swirl = 0.22 * pinch * t;
    for (let iv = 0; iv <= nv; iv++) {
      const v = (iv / nv) * TAU - Math.PI;
      const theta = v + side * swirl;
      const crinkle = 1 + Math.sin(theta * 18 + t * 9.5) * 0.028 * smoothstep(0.18, 0.96, t);
      const y = Math.sin(theta) * ry * crinkle;
      const z = Math.cos(theta) * rz * crinkle;
      positions.push(x, y, z);
      uvs.push(0.08 + t * 0.38 + (side < 0 ? 0.02 : 0.42), iv / nv * 2.0);
    }
  }
  for (let ix = 0; ix < nx; ix++) {
    for (let iv = 0; iv < nv; iv++) {
      const a = ix * (nv + 1) + iv;
      const b = (ix + 1) * (nv + 1) + iv;
      const c = (ix + 1) * (nv + 1) + iv + 1;
      const d = ix * (nv + 1) + iv + 1;
      if (side < 0) indices.push(a, d, b, b, d, c);
      else indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** A fluted, twisted tail extending from the shell neck (local origin). */
function buildTail(side) {
  const nx = 30;
  const nv = 96;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let ix = 0; ix <= nx; ix++) {
    const t = ix / nx;
    const flare = smoothstep(0.22, 1.0, t);
    const radius = 0.455 + flare * 0.92;
    const x = side * t * 2.13;
    for (let iv = 0; iv <= nv; iv++) {
      const v = (iv / nv) * TAU - Math.PI;
      const pleat = 1 + (0.035 + t * 0.25) * Math.cos(14 * v + t * 2.8) * smoothstep(0.08, 0.72, t);
      const theta = v + side * 0.42 * t;
      const y = Math.sin(theta) * radius * pleat;
      const z = Math.cos(theta) * radius * pleat * 0.86;
      positions.push(x, y, z);
      uvs.push(0.12 + t * 0.26, iv / nv * 2.0);
    }
  }
  for (let ix = 0; ix < nx; ix++) {
    for (let iv = 0; iv < nv; iv++) {
      const a = ix * (nv + 1) + iv;
      const b = (ix + 1) * (nv + 1) + iv;
      const c = (ix + 1) * (nv + 1) + iv + 1;
      const d = ix * (nv + 1) + iv + 1;
      if (side < 0) indices.push(a, d, b, b, d, c);
      else indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(128, 64, 4, 128, 64, 118);
  grd.addColorStop(0, "rgba(36,21,29,.48)");
  grd.addColorStop(0.45, "rgba(36,21,29,.24)");
  grd.addColorStop(1, "rgba(36,21,29,0)");
  g.save();
  g.translate(128, 64);
  g.scale(1, 0.5);
  g.translate(-128, -64);
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 128);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/* ---------- Scene factory ---------- */
export function createCandyScene(canvas, opts = {}) {
  if (!canvas) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
  } catch (err) {
    console.info("[candy] WebGL2 unavailable; using the static artwork.", err);
    return null;
  }

  const lowPower =
    (typeof navigator !== "undefined" && (navigator.hardwareConcurrency || 8) <= 4) ||
    (window.matchMedia && window.matchMedia("(max-width: 720px)").matches);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.environment = makeEnvMap(renderer);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  camera.position.set(-0.6, 0.35, 14);

  scene.add(new THREE.HemisphereLight(0xfff6e8, 0xffc7d2, 0.78));
  const key = new THREE.DirectionalLight(0xfff3df, 2.1);
  key.position.set(4.5, 6, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd84a, 1.5);
  rim.position.set(-6, 1.5, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6de, 0.6);
  fill.position.set(2, -4, 6);
  scene.add(fill);

  const root = new THREE.Group();
  scene.add(root);
  const model = new THREE.Group();
  root.add(model);

  /* Materials */
  const foilMap = makeFoilTexture(renderer);
  const bumpMap = makeBumpTexture(renderer);
  const foilMat = new THREE.MeshPhysicalMaterial({
    map: foilMap,
    bumpMap,
    bumpScale: 0.035,
    color: 0xffffff,
    metalness: 0.58,
    roughness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.35,
    side: THREE.DoubleSide
  });
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe074,
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 1,
    envMapIntensity: 1.3
  });
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff2d8,
    emissive: 0x7a4b1a,
    emissiveIntensity: 0.22,
    metalness: 0,
    roughness: 0.7,
    clearcoat: 0.12,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.18
  });

  /* Core — a plump, rounded vanilla candy with a flat printed face */
  const coreShape = roundedRectShape(3.5, 1.75, 0.72);
  const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
    depth: 0.82,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.24,
    bevelSegments: 10,
    curveSegments: 24,
    steps: 1
  });
  coreGeo.center();
  coreGeo.computeBoundingBox();
  const core = new THREE.Mesh(coreGeo, coreMat);
  model.add(core);

  // Official logo decal — the actual asset, untouched in colour or shape.
  const decalW = 2.5;
  const decalH = decalW * (263 / 800);
  const decalGeo = new THREE.PlaneGeometry(decalW, decalH, 1, 1);
  const logoMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false
  });
  const decal = new THREE.Mesh(decalGeo, logoMat);
  decal.position.set(0, 0.0, coreGeo.boundingBox.max.z + 0.012);
  decal.visible = false;
  decal.renderOrder = 3;
  core.add(decal);
  let logoReady = false;
  const logoLoader = new THREE.TextureLoader();
  logoLoader.load(
    footerLogoURL(),
    (tex) => {
      if (state.disposed) return;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(12, renderer.capabilities.getMaxAnisotropy());
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      logoMat.map = tex;
      logoMat.needsUpdate = true;
      logoReady = true;
      if (typeof opts.onLogo === "function") opts.onLogo(true);
    },
    undefined,
    () => {
      console.info("[candy] Official logo texture failed to load; text alternative remains in the page.");
      if (typeof opts.onLogo === "function") opts.onLogo(false);
    }
  );

  /* Wrapper: two pleated shells, fluted tails and collars */
  const shellL = new THREE.Group();
  const shellR = new THREE.Group();
  model.add(shellL, shellR);

  const geoShellL = buildShell(-1);
  const geoShellR = buildShell(1);
  const geoTailL = buildTail(-1);
  const geoTailR = buildTail(1);
  const shellMeshL = new THREE.Mesh(geoShellL, foilMat);
  const shellMeshR = new THREE.Mesh(geoShellR, foilMat);
  shellL.add(shellMeshL);
  shellR.add(shellMeshR);

  const tailL = new THREE.Group();
  const tailR = new THREE.Group();
  tailL.position.x = -2.035;
  tailR.position.x = 2.035;
  tailL.add(new THREE.Mesh(geoTailL, foilMat));
  tailR.add(new THREE.Mesh(geoTailR, foilMat));
  // Collars cover the join between the pleated body and the tail.
  const collarGeo = new THREE.TorusGeometry(0.46, 0.085, 12, 42);
  const collarL = new THREE.Mesh(collarGeo, collarMat);
  const collarR = new THREE.Mesh(collarGeo, collarMat);
  collarL.rotation.y = Math.PI / 2;
  collarR.rotation.y = Math.PI / 2;
  collarL.position.x = -2.045;
  collarR.position.x = 2.045;
  shellL.add(tailL, collarL);
  shellR.add(tailR, collarR);

  /* Blueberry orbit line (adds depth without a halo cliché) */
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x2342e8, transparent: true, opacity: 0.72 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.028, 8, 140), ringMat);
  ring.position.z = -1.55;
  ring.rotation.set(1.06, 0.22, 0.2);
  root.add(ring);

  /* Confectionery accents — small and secondary to the wrapper */
  const sprinkleGroup = new THREE.Group();
  root.add(sprinkleGroup);
  const sprinkleColors = [0xffd84a, 0x2342e8, 0x72e4c1, 0xfff3de, 0xff4f87, 0x7c54f6];
  const sprinkleMats = sprinkleColors.map(
    (hex) =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.26,
        metalness: 0.05,
        clearcoat: 0.8,
        clearcoatRoughness: 0.2,
        envMapIntensity: 0.9
      })
  );
  const capsuleGeo = new THREE.CapsuleGeometry(0.055, 0.22, 4, 8);
  const sphereGeo = new THREE.SphereGeometry(0.085, 12, 10);
  const sprinkles = [];
  const COUNT = lowPower ? 12 : 24;
  let seed = 4242;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < COUNT; i++) {
    const isRound = i % 5 === 0;
    const mesh = new THREE.Mesh(isRound ? sphereGeo : capsuleGeo, sprinkleMats[i % sprinkleMats.length]);
    const angle = rnd() * TAU;
    const radius = 4.1 + rnd() * 1.35;
    const y = (rnd() - 0.5) * 4.0;
    // Keep the central sightline clear for the logo reveal.
    const data = {
      mesh,
      angle,
      radius,
      y: Math.abs(y) < 1.25 && Math.abs(Math.cos(angle)) < 0.55 ? y + (y >= 0 ? 1.3 : -1.3) : y,
      speed: 0.12 + rnd() * 0.2,
      phase: rnd() * TAU,
      rot: new THREE.Vector3((rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.6),
      scale: 0.75 + rnd() * 0.55
    };
    mesh.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
    mesh.scale.setScalar(data.scale);
    sprinkleGroup.add(mesh);
    sprinkles.push(data);
  }

  /* Soft grounding shadow */
  const shadowMat = new THREE.MeshBasicMaterial({
    map: makeShadowTexture(),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0.42
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.4), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -2.28, -0.2);
  shadow.renderOrder = 1;
  root.add(shadow);

  /* Pose + lifecycle state */
  const pose = {
    entry: 0,
    twist: 0,
    peel: 0,
    cam: 0,
    hero: 0
  };
  const state = {
    active: true,
    inView: true,
    mode: "intro",
    width: 1,
    height: 1,
    fit: 14,
    time: 0,
    raf: 0,
    last: 0,
    pointerX: 0,
    pointerY: 0,
    pointerTX: 0,
    pointerTY: 0,
    disposed: false,
    timeline: null
  };

  function fitCamera() {
    const aspect = state.width / state.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const fitH = 2.85 / tan;
    const fitW = 4.65 / (tan * Math.max(aspect, 0.25));
    state.fit = Math.max(fitH, fitW, 11.2) + 1.5;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  function resize() {
    // Measure the canvas itself so the same scene survives being reparented
    // from the intro stage into the hero stage mid-handoff.
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w < 2 || h < 2) return;
    if (w === state.width && h === state.height) return;
    state.width = w;
    state.height = h;
    const cap = lowPower ? 1.4 : 1.75;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(w, h, false);
    fitCamera();
    render();
  }

  function applyPose(now) {
    const t = now;
    const peel = clamp01(pose.peel);
    const twist = clamp01(pose.twist);
    const camP = clamp01(pose.cam);
    const hero = clamp01(pose.hero);
    const entry = clamp01(pose.entry);
    const peelE = easeInOutCubic(peel);
    const twistE = easeInOutCubic(twist);
    const camE = easeInOutCubic(camP);
    const entE = easeOutCubic(entry);

    const px = state.pointerX;
    const py = state.pointerY;

    // Floating + subtle pointer tilt. The whole piece eases back a little so
    // the opened petals, tails and core all stay inside the frame.
    model.scale.setScalar(lerp(1, 0.84, peelE));
    model.position.y = Math.sin(t * 1.05) * lerp(0.09, 0.065, hero);
    model.rotation.y = (1 - peelE) * Math.sin(t * 0.42) * 0.09 + px * lerp(0.17, 0.11, hero) * peelE;
    model.rotation.x = (1 - peelE) * Math.sin(t * 0.34) * 0.025 - py * 0.05 * peelE;

    // Tails loosen first: spin about the twist axis, flare, curl back and
    // tuck behind the petals so they frame the reveal instead of crowding it.
    const tailScale = lerp(1.05, 0.52, peelE);
    const tailFlare = lerp(0.72, 0.92, twistE) * lerp(1.0, 0.72, peelE);
    for (const [tail, side] of [
      [tailL, -1],
      [tailR, 1]
    ]) {
      tail.rotation.x = side * lerp(0.62, 0.08, twistE) + side * 0.16 * Math.sin(t * 0.75 + side) * (1 - peelE);
      tail.rotation.y = side * 0.62 * peelE;
      tail.scale.set(tailScale, tailFlare, tailFlare);
      tail.position.x = side * (2.035 + 0.1 * twistE);
    }

    // Shells lift and peel like petals, leading left then right. Both swing
    // outward and slightly away from the viewer so the core stays unobscured.
    const pL = easeInOutCubic(clamp01(peel / 0.9));
    const pR = easeInOutCubic(clamp01((peel - 0.07) / 0.9));
    const spread = peelE;
    for (const [shell, p, side] of [
      [shellL, pL, -1],
      [shellR, pR, 1]
    ]) {
      shell.position.x = side * (0.1 * (1 - p) + 1.78 * p);
      shell.position.y = (side === -1 ? 0.42 : 0.28) * p;
      shell.position.z = 0.45 * p;
      shell.rotation.y = side * 0.92 * p; // outward; opens toward the viewer
      shell.rotation.z = side * 0.2 * p; // outer ends lift
      shell.rotation.x = 0.06 * p;
    }

    core.position.z = 0.16 * spread;
    core.position.y = 0.02 * spread;
    core.rotation.y = (1 - spread) * 0.2 + px * 0.1 * spread;
    core.rotation.x = -py * 0.045 * spread;
    core.scale.setScalar(lerp(1.0, 1.035, spread));

    const logoAlpha = smoothstep(0.34, 0.7, peel);
    decal.visible = logoAlpha > 0.01 && logoReady;
    logoMat.opacity = logoAlpha;

    // Orbit line recedes as the logo becomes the focus.
    ring.rotation.z = t * 0.05;
    ring.rotation.y = 0.22 + Math.sin(t * 0.3) * 0.06;
    ringMat.opacity = lerp(0.72, 0.36, spread);
    ring.scale.setScalar(lerp(1.0, 1.09, spread));

    // Sprinkles orbit slower once the candy is open.
    const energy = lerp(1.0, 0.46, spread);
    for (const s of sprinkles) {
      s.mesh.visible = !(logoAlpha > 0.5 && Math.abs(s.mesh.position.x) < 1.6 && Math.abs(s.mesh.position.y) < 1.0);
      const a = s.angle + t * s.speed * energy;
      const rad = s.radius * lerp(1.0, 0.94, spread);
      s.mesh.position.set(Math.cos(a) * rad, s.y * lerp(1.0, 0.9, spread) + Math.sin(t * 0.8 + s.phase) * 0.16, Math.sin(a) * rad * 0.5 - 0.4);
      s.mesh.rotation.x += s.rot.x * 0.0035 * energy;
      s.mesh.rotation.y += s.rot.y * 0.0035 * energy;
      s.mesh.rotation.z += s.rot.z * 0.0035 * energy;
    }
    shadowMat.opacity = lerp(0.36, 0.42, spread);

    // Camera: pulls back on arrival, arcs with the peel, settles face-on.
    const orbit = camP < 0.58 ? lerp(0, 0.95, easeInOutCubic(camP / 0.58)) : lerp(0.95, 0, easeInOutCubic((camP - 0.58) / 0.42));
    const zEntry = lerp(1.2, 1.1, entE);
    const zCam = lerp(zEntry, 0.94, camE);
    const heroZ = 0.98;
    const z = state.fit * lerp(zCam, heroZ, hero);
    camera.position.set(
      -0.95 * (1 - entE) + orbit + px * lerp(0.32, 0.22, hero),
      lerp(0.42, 0.06, camE) * (1 - hero) + py * -0.14 + 0.04 * Math.sin(t * 0.55),
      z
    );
    camera.lookAt(0, 0.02, 0.15);
    root.position.y = 0;
  }

  function render() {
    applyPose(state.time);
    renderer.render(scene, camera);
  }

  function shouldRun() {
    return state.active && state.inView && !document.hidden && !state.disposed;
  }

  let lastRender = 0;
  function tick(now) {
    if (state.disposed) return;
    state.raf = 0;
    if (!shouldRun()) return;
    state.raf = requestAnimationFrame(tick);
    // The resting hero only floats and follows the pointer; 30fps is smooth
    // for that and halves the GPU work. Timelines (intro / entrance) run at
    // display rate.
    if (state.mode === "hero" && !state.timeline && now - lastRender < 30) return;
    lastRender = now;
    const dt = Math.min(0.05, state.last ? (now - state.last) / 1000 : 0.016);
    state.last = now;
    state.time += dt;
    const k = 1 - Math.pow(0.0015, dt);
    state.pointerX = lerp(state.pointerX, state.pointerTX, k);
    state.pointerY = lerp(state.pointerY, state.pointerTY, k);
    render();
  }

  function start() {
    if (state.raf || !shouldRun()) return;
    state.last = 0;
    state.raf = requestAnimationFrame(tick);
  }
  function stop() {
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
  }
  function sync() {
    if (shouldRun()) start();
    else stop();
  }

  const onPointer = (e) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    state.pointerTX = (e.clientX / w) * 2 - 1;
    state.pointerTY = (e.clientY / h) * 2 - 1;
  };
  const onVis = () => sync();
  const onLost = (e) => {
    e.preventDefault();
    stop();
    if (typeof opts.onLost === "function") opts.onLost();
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  canvas.addEventListener("webglcontextlost", onLost, false);

  let ro = null;
  if ("ResizeObserver" in window) {
    ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }
  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) state.inView = entry.isIntersecting;
        sync();
      },
      { rootMargin: "140px" }
    );
    io.observe(canvas);
  }

  function clearTimeline() {
    if (state.timeline) {
      state.timeline.kill();
      state.timeline = null;
    }
  }

  const sceneApi = {
    canvas,
    get ready() {
      return true;
    },
    resize,
    setActive(v) {
      state.active = !!v;
      sync();
    },
    setInView(v) {
      state.inView = !!v;
      sync();
    },
    setMode(mode) {
      state.mode = mode === "hero" ? "hero" : "intro";
      fitCamera();
    },
    playEnter(duration = 0.95) {
      clearTimeline();
      pose.entry = 0;
      const gsap = window.gsap;
      if (!gsap) {
        pose.entry = 1;
        return;
      }
      state.timeline = gsap.to(pose, { entry: 1, duration, ease: "power2.out" });
      start();
    },
    playOpen() {
      clearTimeline();
      const gsap = window.gsap;
      const finish = () => {
        pose.entry = 1;
        pose.twist = 1;
        pose.peel = 1;
        pose.cam = 1;
        pose.hero = 0;
        start();
      };
      if (!gsap) {
        finish();
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        state.timeline = gsap
          .timeline({
            defaults: { overwrite: "auto" },
            onComplete: () => {
              state.timeline = null;
              resolve();
            }
          })
          .to(pose, { entry: 1, duration: 0.45, ease: "power2.out" }, 0)
          .to(pose, { twist: 1, duration: 0.62, ease: "power2.inOut" }, 0.12)
          .to(pose, { peel: 1, duration: 1.42, ease: "power2.inOut" }, 0.42)
          .to(pose, { cam: 1, duration: 1.58, ease: "power2.inOut" }, 0.42)
          .to(pose, { hero: 0.01, duration: 0.01 }, 0.42);
        start();
      });
    },
    snapOpen() {
      clearTimeline();
      pose.entry = 1;
      pose.twist = 1;
      pose.peel = 1;
      pose.cam = 1;
      pose.hero = 0;
      state.time = 1.2;
      render();
      start();
    },
    reset() {
      clearTimeline();
      pose.entry = 0;
      pose.twist = 0;
      pose.peel = 0;
      pose.cam = 0;
      pose.hero = 0;
      state.time = 0;
      state.pointerX = 0;
      state.pointerY = 0;
      state.pointerTX = 0;
      state.pointerTY = 0;
      render();
    },
    setHeroIdle() {
      clearTimeline();
      pose.entry = 1;
      pose.twist = 1;
      pose.peel = 1;
      pose.cam = 1;
      pose.hero = 1;
      render();
      start();
    },
    dispose() {
      if (state.disposed) return;
      state.disposed = true;
      clearTimeline();
      stop();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost, false);
      window.removeEventListener("resize", resize);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const arr = Array.isArray(obj.material) ? obj.material : [obj.material];
          arr.forEach((m) => {
            if (m.map) m.map.dispose();
            if (m.bumpMap) m.bumpMap.dispose();
            m.dispose();
          });
        }
      });
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
      if (renderer.forceContextLoss) renderer.forceContextLoss();
    }
  };

  resize();
  sceneApi.reset();
  state.raf = 0;
  // ResizeObserver may not fire for the first layout; render now.
  render();
  return sceneApi;
}
