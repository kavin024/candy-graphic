/* ==========================================================================
   Candy Graphics — icons3d.js
   Mini WebGL scenes for the 8 service cards and the 7 Expertise panels.

   Every icon is built from procedural geometry (boxes, cylinders, spheres,
   tori and extruded star/triangle/nib prisms) using only the classes exported
   by vendor/three@0.170.0/hero-three.mjs. No textures, no external assets.

   Public API:
     import { mountServiceIcons, mountPanelIcons } from "./icons3d.js";
     const ico = mountServiceIcons();     // [data-icon3d] service-card icons
     ico.refresh();                       // re-measure canvases
     const panels = mountPanelIcons();    // [data-panel-icon] Expertise icons
     panels.dispose();
   Expertise icons are created lazily while their panel is near the viewport
   and disposed when it leaves, so the page never holds more than a handful
   of WebGL contexts at once. Falls back gracefully: if WebGL is unavailable
   every canvas stays hidden and the CSS/font icons defined in the markup
   remain visible.
   ========================================================================== */

import * as THREE from "../../vendor/three@0.170.0/hero-three.mjs";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---- Geometry constructors from the limited bundle ---- */
let BufGeo = null;
let BufAttr = null;
function ensureCtors() {
  if (BufGeo) return;
  const probe = new THREE.SphereGeometry(1, 4, 4);
  BufGeo = Object.getPrototypeOf(probe).constructor;
  BufAttr = probe.attributes.position.constructor;
  probe.dispose();
}

/* ---- Material cache ---- */
const matCache = new Map();
function mat(hex, opts) {
  const key = hex + (opts ? JSON.stringify(opts) : "");
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshPhysicalMaterial(
    Object.assign(
      {
        color: hex,
        roughness: 0.26,
        metalness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.14
      },
      opts || {}
    )
  );
  matCache.set(key, m);
  return m;
}
function glow(hex, intensity) {
  return mat(hex, { roughness: 0.22, emissive: hex, emissiveIntensity: intensity || 0.28 });
}

/* ---- Box geometry (24 verts / 36 indices) ---- */
function boxGeo(w, h, d) {
  ensureCtors();
  const x = w / 2, y = h / 2, z = d / 2;
  const faces = [
    { n: [0, 0, 1], v: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
    { n: [0, 0, -1], v: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
    { n: [1, 0, 0], v: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] },
    { n: [-1, 0, 0], v: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]] },
    { n: [0, 1, 0], v: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]] },
    { n: [0, -1, 0], v: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]] }
  ];
  const pos = [];
  const nor = [];
  const idx = [];
  faces.forEach((f, fi) => {
    f.v.forEach((p) => {
      pos.push(p[0], p[1], p[2]);
      nor.push(f.n[0], f.n[1], f.n[2]);
    });
    const o = fi * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new BufGeo();
  g.setAttribute("position", new BufAttr(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufAttr(new Float32Array(nor), 3));
  g.setIndex(idx);
  return g;
}

/* ---- Extruded prism from a 2D star-shaped outline around (0,0) ---- */
function prismGeo(points, depth) {
  ensureCtors();
  const z = depth / 2;
  const n = points.length;
  const pos = [];
  const idx = [];
  // front fan (center + ring)
  pos.push(0, 0, z);
  points.forEach((p) => pos.push(p[0], p[1], z));
  // back fan
  const backCenter = 1 + n;
  pos.push(0, 0, -z);
  points.forEach((p) => pos.push(p[0], p[1], -z));
  for (let i = 0; i < n; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % n);
    idx.push(0, a, b);
    const ba = backCenter + 1 + i;
    const bb = backCenter + 1 + ((i + 1) % n);
    idx.push(backCenter, bb, ba);
    // sides
    const f0 = 1 + i, f1 = 1 + ((i + 1) % n);
    const b0 = backCenter + 1 + i, b1 = backCenter + 1 + ((i + 1) % n);
    idx.push(f0, b0, b1, f0, b1, f1);
  }
  const g = new BufGeo();
  g.setAttribute("position", new BufAttr(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function starPoints(outer, inner, count) {
  const pts = [];
  const total = (count || 5) * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / total) * TAU + Math.PI / 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
function trianglePoints(r) {
  return [0, 1, 2].map((i) => {
    const a = (i / 3) * TAU + Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}
function heartPoints(s) {
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * TAU;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([(x / 17) * s, (y / 17) * s]);
  }
  return pts;
}

/* ---- Tiny mesh helpers ---- */
function mesh(geo, material, x, y, z, rx, ry, rz) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x || 0, y || 0, z || 0);
  if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
  return m;
}
function box(w, h, d, material, x, y, z, rx, ry, rz) {
  return mesh(boxGeo(w, h, d), material, x, y, z, rx, ry, rz);
}
function ball(r, material, x, y, z, sx, sy, sz) {
  const m = mesh(new THREE.SphereGeometry(r, 22, 16), material, x, y, z);
  if (sx !== undefined) m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
  return m;
}
function cyl(rTop, rBottom, h, material, x, y, z, seg, rx, ry, rz) {
  return mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg || 28), material, x, y, z, rx, ry, rz);
}
function ring(r, tube, material, x, y, z, rx, ry, rz, arc) {
  return mesh(new THREE.TorusGeometry(r, tube, 16, 56, arc || TAU), material, x, y, z, rx, ry, rz);
}
function group(...children) {
  const g = new THREE.Group();
  children.forEach((c) => c && g.add(c));
  return g;
}

/* ---- Palette materials ---- */
const M = {
  pink: glow("#ff78b0", 0.2),
  pinkDeep: glow("#ff4f8f", 0.18),
  cream: mat("#fff3d6", { roughness: 0.32 }),
  white: mat("#ffffff", { roughness: 0.3 }),
  yellow: glow("#ffe074", 0.2),
  orange: glow("#ffb172", 0.16),
  aqua: glow("#75e8e0", 0.2),
  teal: glow("#3bb8c9", 0.16),
  violet: glow("#c1a9ff", 0.18),
  lime: glow("#c8eb85", 0.18),
  coral: glow("#ff998e", 0.16),
  navy: mat("#0b1c48", { roughness: 0.34, clearcoat: 0.7 }),
  navyDeep: mat("#071330", { roughness: 0.4, clearcoat: 0.5 }),
  ink: mat("#16264f", { roughness: 0.3 })
};

/* ==========================================================================
   ICON BUILDERS — each returns a Group filling roughly a 3.2 unit cube.
   ========================================================================== */
const builders = {
  /* 01 — Website Design: glossy monitor with a chart on screen */
  web() {
    const g = new THREE.Group();
    // bezel + screen
    g.add(box(2.0, 1.34, 0.16, M.pink, 0, 0.3, 0));
    g.add(box(1.62, 0.98, 0.1, M.navy, 0, 0.34, 0.11));
    g.add(box(2.0, 0.1, 0.2, M.cream, 0, 0.93, 0.02));
    // browser dots
    const dotGeo = new THREE.SphereGeometry(0.055, 12, 10);
    g.add(mesh(dotGeo, M.yellow, -0.68, 0.78, 0.18));
    g.add(mesh(dotGeo, M.aqua, -0.5, 0.78, 0.18));
    g.add(mesh(dotGeo, M.pinkDeep, -0.32, 0.78, 0.18));
    // chart bars on the screen
    g.add(box(0.2, 0.3, 0.08, M.aqua, -0.48, 0.14, 0.17));
    g.add(box(0.2, 0.46, 0.08, M.violet, -0.22, 0.22, 0.17));
    g.add(box(0.2, 0.62, 0.08, M.yellow, 0.04, 0.3, 0.17));
    g.add(box(0.2, 0.8, 0.08, M.pink, 0.3, 0.39, 0.17));
    // growth swoosh dot
    g.add(ball(0.09, M.cream, 0.56, 0.66, 0.18));
    g.add(mesh(new THREE.TorusGeometry(0.22, 0.035, 10, 28, Math.PI * 0.9), M.cream, 0.52, 0.55, 0.18, 0, 0, 0.5));
    // stand + base
    g.add(box(0.34, 0.4, 0.16, M.violet, 0, -0.52, 0));
    g.add(box(1.05, 0.12, 0.56, M.pinkDeep, 0, -0.76, 0.08));
    g.add(box(0.86, 0.05, 0.4, M.yellow, 0.1, -0.69, 0.12, 0, 0, -0.06));
    // floating browser chip
    const chip = group(
      box(0.78, 0.5, 0.12, M.aqua, 0, 0, 0),
      box(0.56, 0.08, 0.07, M.white, 0, 0.11, 0.08),
      box(0.4, 0.08, 0.07, M.navy, -0.07, -0.05, 0.08),
      ring(0.13, 0.045, M.yellow, 0.22, -0.12, 0.1)
    );
    chip.position.set(1.08, 0.62, 0.45);
    chip.rotation.set(0.1, -0.5, -0.16);
    g.add(chip);
    g.userData.floaters = [chip];
    return g;
  },

  /* 02 — SEO: golden magnifying glass over a rising search chart */
  seo() {
    const g = new THREE.Group();
    const lens = new THREE.Group();
    lens.add(ring(0.68, 0.135, M.yellow, 0, 0, 0));
    lens.add(ring(0.7, 0.04, M.cream, 0, 0, 0.11));
    const glass = ball(0.62, mat("#9ff3ee", { roughness: 0.08, transparent: true, opacity: 0.36, clearcoat: 1.2 }), 0, 0, 0.02, 1, 1, 0.2);
    lens.add(glass);
    lens.add(cyl(0.13, 0.18, 0.96, M.orange, 0.66, -0.72, 0, 22, 0, 0, -0.76));
    lens.add(ring(0.165, 0.055, M.pink, 0.28, -0.31, 0, 0, 0, -0.76));
    lens.add(ball(0.17, M.yellow, 0.95, -1.05, 0));
    lens.rotation.set(0.08, -0.18, 0.06);
    lens.position.set(-0.1, 0.1, 0.2);
    g.add(lens);
    // chart bars underneath, glossy
    const bars = group(
      box(0.28, 0.42, 0.3, M.pink, -0.5, -0.92, -0.25),
      box(0.28, 0.72, 0.3, M.aqua, -0.13, -0.77, -0.25),
      box(0.28, 1.02, 0.3, M.violet, 0.24, -0.62, -0.25)
    );
    g.add(bars);
    // rising arrow above chart
    const arrow = group(
      box(0.42, 0.14, 0.16, M.lime, 0, 0, 0),
      mesh(prismGeo(trianglePoints(0.24), 0.16), M.lime, 0.33, 0.02, 0, 0, 0, -Math.PI / 2)
    );
    arrow.position.set(0.86, -0.1, -0.1);
    arrow.rotation.z = 0.62;
    g.add(arrow);
    // sparkle star
    const star = mesh(prismGeo(starPoints(0.24, 0.11, 4), 0.1), M.cream, -0.86, 0.78, 0.3, 0.1, 0.2, 0.2);
    g.add(star);
    g.userData.floaters = [star, arrow];
    g.userData.spinners = [{ obj: star, axis: "z", speed: 0.8 }];
    return g;
  },

  /* 03 — Social Media: layered chat bubbles with hearts + notification dot */
  social() {
    const g = new THREE.Group();
    // main aqua bubble
    const b1 = new THREE.Group();
    b1.add(ball(0.86, M.aqua, 0, 0, 0, 1.16, 0.86, 0.6));
    b1.add(ball(0.56, mat("#a8fff8", { roughness: 0.2 }), -0.28, 0.26, 0.42, 0.95, 0.52, 0.3));
    b1.add(mesh(new THREE.CylinderGeometry(0.0, 0.3, 0.52, 22), M.aqua, -0.68, -0.62, 0, 0, 0, -0.55));
    // typing dots
    const dg = new THREE.SphereGeometry(0.095, 16, 12);
    b1.add(mesh(dg, M.white, -0.42, 0.02, 0.53));
    b1.add(mesh(dg, M.white, -0.12, 0.02, 0.56));
    b1.add(mesh(dg, M.white, 0.18, 0.02, 0.56));
    b1.position.set(-0.22, 0.22, 0.1);
    b1.rotation.set(0.08, 0.16, 0.04);
    g.add(b1);
    // pink reply bubble with heart
    const b2 = new THREE.Group();
    b2.add(ball(0.6, M.pink, 0, 0, 0, 1.08, 0.9, 0.56));
    b2.add(mesh(new THREE.CylinderGeometry(0.0, 0.22, 0.4, 20), M.pink, 0.52, -0.42, 0, 0, 0, 0.55));
    b2.add(mesh(prismGeo(heartPoints(0.3), 0.12), M.white, 0.02, 0.02, 0.36, 0, 0, 0));
    b2.position.set(0.78, -0.42, 0.48);
    b2.rotation.set(0.04, -0.25, -0.08);
    g.add(b2);
    // yellow heart reaction chip
    const chip = group(
      cyl(0.3, 0.3, 0.16, M.yellow, 0, 0, 0, 28, Math.PI / 2, 0, 0),
      mesh(prismGeo(heartPoints(0.19), 0.08), M.pinkDeep, 0, 0, 0.11)
    );
    chip.position.set(-0.92, -0.62, 0.5);
    chip.rotation.set(0.1, 0.35, 0.2);
    g.add(chip);
    // violet notification bell-ish dot
    const badge = group(
      ball(0.26, M.violet, 0, 0, 0),
      cyl(0.08, 0.08, 0.24, M.cream, 0, 0, 0.22),
      ball(0.065, M.cream, 0, 0, 0.33)
    );
    badge.position.set(0.78, 0.78, 0.42);
    g.add(badge);
    g.userData.floaters = [chip];
    return g;
  },

  /* 04 — Branding: award medal with star, ribbon tails + orbit ring */
  brand() {
    const g = new THREE.Group();
    // ribbons behind
    g.add(box(0.34, 1.15, 0.12, M.pink, -0.24, -0.72, -0.08, 0, 0, 0.3));
    g.add(box(0.34, 1.05, 0.12, M.violet, 0.26, -0.68, -0.08, 0, 0, -0.32));
    g.add(mesh(prismGeo(trianglePoints(0.24), 0.12), M.pinkDeep, -0.41, -1.27, -0.08, 0, 0, Math.PI + 0.3));
    // medal disc
    const medal = new THREE.Group();
    medal.add(cyl(0.78, 0.82, 0.26, M.yellow, 0, 0, 0, 40, Math.PI / 2, 0, 0));
    medal.add(ring(0.82, 0.11, M.orange, 0, 0, 0.06));
    medal.add(ring(0.6, 0.035, M.cream, 0, 0, 0.15));
    medal.add(mesh(prismGeo(starPoints(0.46, 0.2, 5), 0.18), M.pink, 0, 0, 0.17));
    medal.add(ball(0.11, M.cream, 0, 0, 0.29));
    // tiny dots around rim
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39;
      const dot = ball(0.045, M.cream, Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.16);
      medal.add(dot);
    }
    medal.position.set(0, 0.32, 0.1);
    medal.rotation.set(-0.1, -0.18, 0.06);
    g.add(medal);
    // pink star charm top right
    const charm = mesh(prismGeo(starPoints(0.28, 0.12, 5), 0.12), M.aqua, 0.95, 0.92, 0.3, 0.1, 0.4, -0.3);
    g.add(charm);
    // small ring bottom left
    const bubble = ring(0.22, 0.075, M.pink, -0.95, -0.82, 0.3, 0.2, 0.3, 0);
    g.add(bubble);
    g.userData.floaters = [charm, bubble];
    g.userData.spinners = [{ obj: charm, axis: "y", speed: 1.2 }];
    return g;
  },

  /* 05 — Graphic Design: vector pen nib with colour swatches + bezier loop */
  graphic() {
    const g = new THREE.Group();
    const pen = new THREE.Group();
    // nib body (diamond prism)
    const nibPts = [[0, 0.82], [0.5, 0.08], [0.34, -0.72], [0, -0.92], [-0.34, -0.72], [-0.5, 0.08]];
    pen.add(mesh(prismGeo(nibPts, 0.42), M.violet, 0, 0, 0, 0, 0, 0.08));
    pen.add(mesh(prismGeo([[0, 0.6], [0.26, 0.06], [0, -0.5], [-0.26, 0.06]], 0.44), M.cream, 0, 0.02, 0.02, 0, 0, 0.08));
    pen.add(ball(0.17, M.violet, 0, 0.1, 0.24));
    pen.add(ball(0.07, M.navyDeep, 0, 0.1, 0.39));
    pen.add(cyl(0.05, 0.05, 0.42, M.cream, 0, -0.66, 0.02, 12, 0, 0, 0.08));
    pen.add(ball(0.13, M.pink, 0, -0.94, 0.02));
    pen.add(ring(0.36, 0.1, M.pink, 0, 0.66, 0.02, Math.PI / 2, 0, 0.08));
    pen.position.set(-0.22, 0.12, 0.2);
    pen.rotation.set(0.12, -0.28, -0.34);
    g.add(pen);
    // colour swatch fan
    const fan = new THREE.Group();
    fan.add(box(0.5, 0.78, 0.09, M.pink, -0.36, -0.04, 0, 0, 0, 0.3));
    fan.add(box(0.5, 0.78, 0.09, M.yellow, -0.12, 0.02, 0.06, 0, 0, 0.1));
    fan.add(box(0.5, 0.78, 0.09, M.aqua, 0.12, -0.02, 0.12, 0, 0, -0.12));
    fan.add(box(0.5, 0.78, 0.09, M.pinkDeep, 0.36, -0.1, 0.18, 0, 0, -0.34));
    fan.add(ball(0.07, M.cream, -0.36, 0.2, 0.07));
    fan.add(ball(0.07, M.cream, 0.36, 0.08, 0.25));
    fan.position.set(0.78, -0.44, 0.42);
    fan.rotation.set(0.18, -0.42, -0.1);
    g.add(fan);
    // orbiting bezier ring with nodes
    const orbit = new THREE.Group();
    orbit.add(ring(1.05, 0.045, M.yellow, 0, 0, 0, 1.25, 0.2, 0.3));
    orbit.add(ball(0.12, M.aqua, -1.02, 0.18, 0.2));
    orbit.add(ball(0.1, M.pink, 0.92, -0.42, 0.32));
    orbit.position.set(0.06, 0.08, -0.15);
    g.add(orbit);
    g.userData.floaters = [orbit];
    g.userData.spinners = [{ obj: orbit, axis: "z", speed: 0.45 }];
    return g;
  },

  /* 06 — Video Editing: clapperboard with a glowing play button */
  video() {
    const g = new THREE.Group();
    const board = new THREE.Group();
    board.add(box(1.86, 1.14, 0.22, M.navy, 0, -0.2, 0));
    board.add(box(1.86, 0.16, 0.26, M.lime, 0, -0.68, 0));
    board.add(box(0.13, 1.14, 0.26, M.lime, -0.72, -0.2, 0.01));
    board.add(box(0.13, 1.14, 0.26, M.aqua, 0.72, -0.2, 0.01));
    // play disc
    board.add(cyl(0.5, 0.5, 0.14, M.pink, 0, -0.18, 0.14, 36, Math.PI / 2, 0, 0));
    board.add(ring(0.5, 0.07, M.cream, 0, -0.18, 0.18));
    board.add(mesh(prismGeo(trianglePoints(0.27), 0.14), M.white, 0.045, -0.18, 0.2, 0, 0, -Math.PI / 2));
    // top clap bar, rotated open
    const clap = new THREE.Group();
    clap.add(box(1.9, 0.3, 0.3, M.pink, 0, 0.15, 0));
    for (let i = 0; i < 5; i++) {
      clap.add(box(0.2, 0.32, 0.33, i % 2 === 0 ? M.cream : M.yellow, -0.74 + i * 0.37, 0.15, 0.01, 0, 0, i % 2 === 0 ? -0.45 : 0.45));
    }
    clap.position.set(0, 0.47, 0.02);
    clap.rotation.z = 0.2;
    board.add(clap);
    board.position.set(0, 0.02, 0);
    board.rotation.set(-0.16, 0.28, -0.05);
    g.add(board);
    // floating film sprocket tile
    const tile = group(
      box(0.46, 0.68, 0.12, M.violet, 0, 0, 0),
      box(0.26, 0.2, 0.14, M.navyDeep, 0, 0.12, 0.01),
      box(0.26, 0.2, 0.14, M.navyDeep, 0, -0.14, 0.01),
      ball(0.08, M.yellow, 0, -0.02, 0.13)
    );
    tile.position.set(1.15, 0.86, 0.52);
    tile.rotation.set(0.1, -0.35, -0.28);
    g.add(tile);
    g.userData.floaters = [tile, clap];
    g.userData.clap = { obj: clap, base: 0.2 };
    return g;
  },

  /* 07 — Google & YouTube Ads: concentric target struck by an arrow */
  ads() {
    const g = new THREE.Group();
    const target = new THREE.Group();
    target.add(cyl(0.92, 0.98, 0.18, M.pink, 0, 0, 0, 44, Math.PI / 2, 0, 0));
    target.add(ring(0.96, 0.1, M.pinkDeep, 0, 0, 0.04));
    target.add(cyl(0.71, 0.73, 0.07, M.cream, 0, 0, 0.11, 40, Math.PI / 2, 0, 0));
    target.add(cyl(0.5, 0.52, 0.06, M.coral, 0, 0, 0.16, 36, Math.PI / 2, 0, 0));
    target.add(cyl(0.3, 0.32, 0.06, M.cream, 0, 0, 0.2, 32, Math.PI / 2, 0, 0));
    target.add(cyl(0.16, 0.17, 0.07, M.navy, 0, 0, 0.235, 26, Math.PI / 2, 0, 0));
    target.add(cyl(0.085, 0.085, 0.09, M.yellow, 0, 0, 0.26, 20, Math.PI / 2, 0, 0));
    target.position.set(-0.16, -0.12, 0);
    target.rotation.set(0.14, -0.36, 0.06);
    g.add(target);
    // arrow entering bullseye from upper-right
    const arrow = new THREE.Group();
    arrow.add(cyl(0.055, 0.055, 1.5, M.yellow, 0, 0.55, 0, 14));
    arrow.add(cyl(0.0, 0.16, 0.34, M.cream, 0, -0.28, 0, 18));
    // fletching
    const f1 = box(0.3, 0.44, 0.05, M.aqua, 0.13, 1.28, 0);
    const f2 = box(0.3, 0.44, 0.05, M.pink, -0.13, 1.28, 0);
    const f3 = box(0.3, 0.44, 0.05, M.violet, 0, 0, 0.13);
    f3.rotation.set(0.6, 0, 0);
    f3.position.set(0, 1.28, 0.13);
    arrow.add(f1, f2, f3);
    arrow.position.set(0.6, 0.56, 0.72);
    arrow.rotation.set(-0.62, 0.18, -0.82);
    arrow.scale.setScalar(0.86);
    g.add(arrow);
    // floating click tag
    const tag = group(
      cyl(0.32, 0.32, 0.16, M.aqua, 0, 0, 0, 28, Math.PI / 2, 0, 0),
      ball(0.12, M.navy, 0, 0.02, 0.12),
      box(0.1, 0.3, 0.1, M.white, 0.16, -0.12, 0.1, 0, 0, -0.7)
    );
    tag.position.set(0.98, -0.78, 0.5);
    tag.rotation.set(0.2, -0.4, 0.2);
    g.add(tag);
    g.userData.floaters = [tag];
    return g;
  },

  /* 08 — Printing: printer with popping paper sheets and rollers */
  printing() {
    const g = new THREE.Group();
    const body = new THREE.Group();
    // main chassis
    body.add(box(1.78, 0.86, 1.02, M.pink, 0, -0.1, 0, 0, 0, 0));
    body.add(box(1.82, 0.2, 1.06, M.pinkDeep, 0, 0.36, 0));
    body.add(box(1.4, 0.34, 0.06, M.navyDeep, 0, -0.06, 0.52));
    body.add(box(1.0, 0.12, 0.07, M.aqua, -0.1, -0.06, 0.55));
    body.add(ball(0.085, M.lime, 0.72, 0.08, 0.52));
    body.add(ball(0.085, M.yellow, 0.48, 0.08, 0.52));
    // top rollers
    body.add(cyl(0.13, 0.13, 0.78, M.yellow, 0.52, 0.5, 0.2, 22, 0, 0, Math.PI / 2));
    body.add(cyl(0.13, 0.13, 0.78, M.violet, 0.52, 0.5, -0.25, 22, 0, 0, Math.PI / 2));
    // print head on rail
    body.add(box(0.42, 0.34, 0.5, M.violet, -0.42, 0.58, -0.02));
    body.add(box(0.12, 0.38, 0.54, M.navy, -0.42, 0.58, -0.02));
    body.add(box(0.16, 0.1, 0.54, M.aqua, -0.42, 0.36, -0.02));
    // output tray with printed sheet
    body.add(box(1.36, 0.08, 0.76, M.navy, 0, -0.5, 0.58, 0.32, 0, 0));
    const sheetOut = group(
      box(1.02, 0.05, 0.62, M.cream, 0, 0, 0),
      box(0.66, 0.055, 0.1, M.pink, -0.1, 0.006, 0.14),
      box(0.8, 0.055, 0.08, M.yellow, 0, 0.006, -0.02),
      box(0.44, 0.055, 0.08, M.aqua, -0.22, 0.006, -0.18)
    );
    sheetOut.position.set(0, -0.34, 0.78);
    sheetOut.rotation.x = 0.24;
    body.add(sheetOut);
    // paper feed stack popping out top
    const feed = group(
      box(0.92, 0.04, 0.7, M.white, 0, 0, 0),
      box(0.92, 0.04, 0.7, M.cream, 0, 0.055, 0),
      box(0.92, 0.04, 0.7, M.yellow, 0, 0.11, 0)
    );
    feed.position.set(-0.05, 0.95, 0.02);
    feed.rotation.set(0.08, 0.12, 0.06);
    body.add(feed);
    body.rotation.set(0.16, -0.42, 0.04);
    body.position.set(-0.08, -0.16, 0);
    g.add(body);
    // floating sticker sheet
    const sticker = group(
      box(0.52, 0.52, 0.07, M.aqua, 0, 0, 0),
      mesh(prismGeo(starPoints(0.2, 0.09, 5), 0.09), M.yellow, 0, 0, 0.05)
    );
    sticker.position.set(1.22, 0.36, 0.42);
    sticker.rotation.set(0.2, -0.45, 0.34);
    g.add(sticker);
    g.userData.floaters = [sticker, feed];
    return g;
  }
};

/* ==========================================================================
   Mini stage — one WebGL renderer per icon canvas
   ========================================================================== */
const stages = new Set();
let tickerRunning = false;
let lastFrame = 0;

function tickAll(now) {
  if (!stages.size) {
    tickerRunning = false;
    return;
  }
  requestAnimationFrame(tickAll);
  if (document.hidden) return;
  if (now - lastFrame < 15) return; // ~60fps ceiling
  const dt = Math.min(0.05, lastFrame ? (now - lastFrame) / 1000 : 0.016);
  lastFrame = now;
  const t = now / 1000;
  stages.forEach((stage) => stage.update(dt, t));
}
function ensureTicker() {
  if (tickerRunning) return;
  tickerRunning = true;
  lastFrame = 0;
  requestAnimationFrame(tickAll);
}

function makeRenderer(canvas) {
  const attrs = { antialias: true, alpha: true, powerPreference: "high-performance" };
  const gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs);
  if (!gl) throw new Error("WebGL unavailable");
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  return renderer;
}

function addLights(scene, accentHex) {
  scene.add(new THREE.HemisphereLight(0xfff0f8, 0x182b5e, 1.5));
  const key = new THREE.DirectionalLight(0xfff6ef, 3.1);
  key.position.set(3.2, 5.2, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xff9ac9, 1.35);
  fill.position.set(-5.5, 1.2, 4.2);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(accentHex || 0x7ff5ee, 1.7);
  rim.position.set(-2.2, -3.2, -4.5);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0xffe074, 1.25);
  rim2.position.set(4.5, -1.5, -3.5);
  scene.add(rim2);
}

const ACCENT_HEX = {
  pink: 0xff78b0,
  yellow: 0xffe074,
  aqua: 0x75e8e0,
  orange: 0xffb172,
  violet: 0xc1a9ff,
  lime: 0xc8eb85,
  coral: 0xff998e
};

class IconStage {
  constructor(canvas, host, name, accent) {
    this.canvas = canvas;
    this.host = host || canvas.parentElement;
    this.name = name;
    this.inView = true;
    this.hover = 0;
    this.hoverTarget = 0;
    this.px = 0;
    this.py = 0;
    this.tx = 0;
    this.ty = 0;
    this.time = 0;
    this.appear = 0;
    this.disposed = false;
    this.builtAt = performance.now();

    this.renderer = makeRenderer(canvas);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    this.camera.position.set(0, 0.08, 6.05);
    this.camera.lookAt(0, -0.02, 0);
    addLights(this.scene, ACCENT_HEX[accent] || ACCENT_HEX.pink);

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.group = null;

    this.resize();
    this._observe();
  }

  _observe() {
    if ("ResizeObserver" in window) {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(this.host || this.canvas.parentElement || this.canvas);
    } else {
      this._onWinResize = () => this.resize();
      window.addEventListener("resize", this._onWinResize, { passive: true });
    }
    if ("IntersectionObserver" in window) {
      this.io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) this.inView = e.isIntersecting;
        },
        { rootMargin: "90px" }
      );
      this.io.observe(this.canvas);
    }
  }

  resize() {
    if (this.disposed) return;
    const box = this.canvas.parentElement || this.host;
    const rect = box ? box.getBoundingClientRect() : { width: 240, height: 200 };
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Keep icons inside frame on tall/narrow canvases
    this.camera.position.z = aspect < 1.15 ? lerp(6.05, 7.2, clamp((1.15 - aspect) / 0.5, 0, 1)) : 6.05;
    this.camera.updateProjectionMatrix();
  }

  setGroup(group) {
    if (this.group) this.root.remove(this.group);
    this.group = group;
    this.root.add(group);
    this.apply(0, 0, true);
    this.renderer.render(this.scene, this.camera);
  }

  bindPointer(host) {
    if (!host) return;
    this._onMove = (e) => {
      const r = host.getBoundingClientRect();
      this.tx = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
      this.ty = clamp(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1, -1, 1);
      this.hoverTarget = 1;
    };
    this._onLeave = () => {
      this.hoverTarget = 0;
      this.tx = 0;
      this.ty = 0;
    };
    this._onEnter = () => {
      this.hoverTarget = 1;
    };
    host.addEventListener("pointermove", this._onMove, { passive: true });
    host.addEventListener("pointerenter", this._onEnter, { passive: true });
    host.addEventListener("pointerleave", this._onLeave, { passive: true });
    host.addEventListener("focusin", this._onEnter);
    host.addEventListener("focusout", this._onLeave);
    this._pointerHost = host;
  }

  apply(dt, t, force) {
    const g = this.group;
    if (!g) return;
    if (!force) {
      this.hover = lerp(this.hover, this.hoverTarget, 1 - Math.pow(0.002, dt));
      this.px = lerp(this.px, this.tx, 1 - Math.pow(0.004, dt));
      this.py = lerp(this.py, this.ty, 1 - Math.pow(0.004, dt));
      this.time += dt;
      this.appear = Math.min(1, this.appear + dt * 2.3);
    }
    const tt = this.time;
    const h = this.hover;
    const ap = 1 - Math.pow(1 - this.appear, 3);
    const pop = ap * (1 + Math.sin(this.appear * Math.PI) * 0.16);

    // Gentle idle tumble + lively hover tilt / lift, with a pop-in on first sight
    g.rotation.y = Math.sin(tt * 0.55) * 0.24 + h * 0.55 + this.px * 0.5 + (1 - ap) * -1.35;
    g.rotation.x = Math.sin(tt * 0.48 + 1) * 0.08 - this.py * 0.32 + h * 0.06;
    g.rotation.z = Math.sin(tt * 0.4 + 0.6) * 0.045 - this.px * 0.08;
    g.position.y = Math.sin(tt * 1.35) * 0.07 + h * 0.1;
    const s = Math.max(0.001, pop * (1 + h * 0.1 + Math.sin(tt * 1.9) * 0.012));
    g.scale.setScalar(s);

    // Floating accessories
    const floaters = g.userData.floaters || [];
    floaters.forEach((f, i) => {
      if (!f.userData.base) {
        f.userData.base = { x: f.position.x, y: f.position.y, z: f.position.z, ry: f.rotation.y, rz: f.rotation.z };
      }
      const b = f.userData.base;
      f.position.y = b.y + Math.sin(tt * 1.7 + i * 1.9) * (0.065 + h * 0.05);
      f.rotation.y = b.ry + Math.sin(tt * 0.7 + i * 2.1) * 0.2 + h * 0.3;
      f.rotation.z = b.rz + Math.sin(tt * 0.9 + i) * 0.07;
    });
    const spinners = g.userData.spinners || [];
    spinners.forEach((sp) => {
      if (!sp.obj) return;
      sp.obj.rotation[sp.axis] += dt * sp.speed * (1 + h * 1.6);
    });
    if (g.userData.clap) {
      const c = g.userData.clap;
      c.obj.rotation.z = c.base + h * -0.34 + Math.sin(tt * 1.6) * 0.05 + (h > 0.5 ? Math.sin(tt * 9) * 0.025 : 0);
    }
  }

  update(dt, t) {
    if (this.disposed || !this.inView) return;
    this.apply(dt, t, false);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    stages.delete(this);
    if (this.ro) this.ro.disconnect();
    if (this.io) this.io.disconnect();
    if (this._onWinResize) window.removeEventListener("resize", this._onWinResize);
    const host = this._pointerHost;
    if (host) {
      host.removeEventListener("pointermove", this._onMove);
      host.removeEventListener("pointerenter", this._onEnter);
      host.removeEventListener("pointerleave", this._onLeave);
      host.removeEventListener("focusin", this._onEnter);
      host.removeEventListener("focusout", this._onLeave);
    }
    // Geometries are created per icon, so they can be released with the stage.
    // Materials live in the shared matCache and are intentionally kept.
    this.scene.traverse((obj) => {
      if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
    });
    try {
      this.renderer.dispose();
      if (this.renderer.forceContextLoss) this.renderer.forceContextLoss();
    } catch (err) {
      /* ignore */
    }
  }
}

/* ==========================================================================
   Service icons
   ========================================================================== */
export function mountServiceIcons() {
  ensureCtors();
  const controllers = [];
  const seen = new Set();
  document.querySelectorAll("[data-icon3d]").forEach((host) => {
    const name = host.getAttribute("data-icon3d");
    if (name === "expertise" || name === "morph" || seen.has(host)) return;
    const canvas = host.querySelector("canvas.icon3d");
    if (!canvas || !builders[name]) return;
    seen.add(host);
    try {
      const accent = host.getAttribute("data-accent") || "pink";
      const stage = new IconStage(canvas, host, name, accent);
      stages.add(stage);
      const group = builders[name]();
      group.userData.floaters = group.userData.floaters || [];
      stage.setGroup(group);
      stage.bindPointer(host.closest(".service-card") || host);
      host.classList.add("has-3d");
      controllers.push(stage);
    } catch (err) {
      console.warn("[icons3d] falling back to CSS icon for", name, err);
      host.classList.remove("has-3d");
    }
  });
  if (stages.size) ensureTicker();
  return {
    has3d: controllers.length > 0,
    count: controllers.length,
    refresh() {
      controllers.forEach((s) => s.resize());
    },
    dispose() {
      controllers.forEach((s) => s.dispose());
    }
  };
}

/* ==========================================================================
   Expertise panel icons — one canvas per panel, mounted lazily while the
   panel is near the viewport and disposed once it scrolls away. This keeps
   the number of live WebGL contexts low (hero + 8 service icons + a few
   visible panels) so the browser never drops the hero context.
   ========================================================================== */
export function mountPanelIcons() {
  ensureCtors();
  const hosts = Array.from(document.querySelectorAll("[data-panel-icon]"));
  const live = new Map(); // host -> IconStage
  const inRange = new Set();
  const retried = new Set();
  const queue = [];
  let pumping = false;
  let disposed = false;

  // A canvas can only ever hand out one WebGL context. Disposing a stage calls
  // forceContextLoss(), so re-entering panels get a brand-new canvas element
  // (fresh context) instead of trying to revive the lost one.
  function freshCanvas(host) {
    const old = host.querySelector("canvas.icon3d");
    if (!old) return null;
    const c = old.cloneNode(false);
    old.replaceWith(c);
    return c;
  }

  function create(host) {
    if (disposed || live.has(host)) return;
    const name = host.getAttribute("data-panel-icon");
    const canvas = host.querySelector("canvas.icon3d");
    const build = builders[name];
    if (!canvas || !build) return;
    let stage = null;
    try {
      const panel = host.closest("[data-accent]");
      const accent = host.getAttribute("data-accent") || (panel && panel.getAttribute("data-accent")) || "pink";
      stage = new IconStage(canvas, host, name, accent);
      stages.add(stage);
      const group = build();
      group.userData.floaters = group.userData.floaters || [];
      stage.setGroup(group);
      stage.bindPointer(host.closest(".expertise-panel__stage") || host);
      host.classList.add("has-3d");
      live.set(host, stage);
      ensureTicker();
    } catch (err) {
      if (stage) {
        try {
          stage.dispose();
        } catch (e2) {
          /* ignore */
        }
      }
      console.warn("[icons3d] falling back to CSS glyph for expertise panel", name, err);
      host.classList.remove("has-3d");
      // Leave a clean canvas behind so a single retry can succeed.
      freshCanvas(host);
      if (!disposed && inRange.has(host) && !retried.has(host)) {
        retried.add(host);
        window.setTimeout(() => {
          if (!disposed && inRange.has(host) && !live.has(host)) enqueue(host);
        }, 500);
      }
    }
  }

  function destroy(host) {
    const stage = live.get(host);
    if (!stage) return;
    live.delete(host);
    stage.dispose();
    host.classList.remove("has-3d");
    freshCanvas(host);
  }

  function pump() {
    if (pumping || disposed) return;
    pumping = true;
    requestAnimationFrame(function step() {
      if (disposed) {
        pumping = false;
        return;
      }
      let host = queue.shift();
      while (host && (!inRange.has(host) || live.has(host))) host = queue.shift();
      if (host) create(host);
      if (queue.length) requestAnimationFrame(step);
      else pumping = false;
    });
  }

  function enqueue(host) {
    if (disposed || live.has(host) || queue.indexOf(host) !== -1) return;
    queue.push(host);
    pump();
  }

  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(
      (entries) => {
        // Release contexts that scrolled away first, then queue the newcomers
        // (one per frame) so several WebGL contexts are never created at once.
        const entering = [];
        for (const entry of entries) {
          if (entry.isIntersecting) {
            inRange.add(entry.target);
            entering.push(entry.target);
          } else {
            inRange.delete(entry.target);
            retried.delete(entry.target);
            destroy(entry.target);
          }
        }
        for (const host of entering) enqueue(host);
      },
      // A little beyond the viewport: the icon is ready by the time the panel
      // is on screen, while at most ~3 panels keep a live WebGL context.
      { rootMargin: "32% 0px 32% 0px" }
    );
    hosts.forEach((host) => io.observe(host));
  } else {
    hosts.forEach(create);
  }

  return {
    has3d: hosts.length > 0,
    get activeCount() {
      return live.size;
    },
    refresh() {
      live.forEach((stage) => stage.resize());
    },
    dispose() {
      disposed = true;
      queue.length = 0;
      if (io) io.disconnect();
      Array.from(live.keys()).forEach(destroy);
    }
  };
}

export default { mountServiceIcons, mountPanelIcons };
