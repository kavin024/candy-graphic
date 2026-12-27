/* ==========================================================================
   Candy Graphics — candy.js
   Procedural candy-wrapper builder. This is the fallback for the hero
   3D asset (assets/3d/candy-wrapper.glb): candy3d.js paints it immediately,
   then swaps in the .glb when it loads and keeps this wrapper if the file
   is missing or cannot be parsed.

   No textures, no external files — geometry comes from the handful of
   primitives exported by vendor/three@0.170.0/hero-three.mjs and colour is
   stored as vertex colours on physical materials.

   The wrapper is split into seven independently animated parts sharing the
   same node names as the .glb:
     halfL, halfR        left / right wrapper shells (with inner foil + rim)
     tailL, tailR        twisted candy-wrapper tails with ruffles
     pinchL, pinchR      golden pinch rings where the tails are gathered
     bow                 bow on top of the wrapper

   Public API:
     import { createCandyWrapper, createCandy } from "./candy.js";
     const wrapper = createCandyWrapper(THREE);  // { group, parts, dispose }
     wrapper.parts.halfL.rotation.y = 0.5;
     const group = createCandy(THREE);           // legacy convenience
   ========================================================================== */

const TAU = Math.PI * 2;

function hexToLinear(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
}

/* ---- Palette (same candy accents as the rest of the site) ---- */
const C = {
  pink: hexToLinear("#ff78b0"),
  hot: hexToLinear("#ff4f8f"),
  cream: hexToLinear("#fff3d6"),
  yellow: hexToLinear("#ffe074"),
  orange: hexToLinear("#ffb172"),
  aqua: hexToLinear("#75e8e0"),
  violet: hexToLinear("#c1a9ff"),
  lime: hexToLinear("#c8eb85"),
  coral: hexToLinear("#ff998e")
};

/* ---- Vertex colour functions ---- */
const shellColor = (x, y, z) => {
  const lon = Math.atan2(z, x) / TAU + 0.5;
  const lat = Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5;
  const swirl = Math.sin((lon * 3.15 + lat * 2.35) * TAU);
  if (swirl > 0.34) return C.yellow;
  if (swirl > 0.02) return C.cream;
  if (swirl > -0.42) return C.pink;
  return C.coral;
};
const innerFoilColor = (x, y, z) => {
  const lon = Math.atan2(z, x) / TAU + 0.5;
  const lat = Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI + 0.5;
  const rib = Math.sin((lon * 18 + lat * 6) * TAU);
  return rib > 0.1 ? C.yellow : hexToLinear("#d78a2f");
};
const tailColor = (x, y, z) => {
  const lon = Math.atan2(z, x) / TAU + 0.5;
  const band = (lon * 9) % 1;
  if (band < 0.3) return C.yellow;
  if (band < 0.5) return C.cream;
  if (band < 0.8) return C.pink;
  return C.coral;
};

export function createCandyWrapper(THREE) {
  /* The vendored Three bundle does not export BufferAttribute directly —
     grab the constructor from a throw-away geometry. */
  const probe = new THREE.SphereGeometry(1, 4, 4);
  const BufferAttributeCtor = probe.attributes.position.constructor;
  probe.dispose();

  function paintVertices(geometry, colorFn) {
    const pos = geometry.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const c = colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), i);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
    }
    geometry.setAttribute("color", new BufferAttributeCtor(colors, 3));
    return geometry;
  }

  const group = new THREE.Group();
  group.name = "candyWrapper";
  const parts = {};

  function addPart(name, ...children) {
    const part = new THREE.Group();
    part.name = name;
    children.forEach((child) => part.add(child));
    group.add(part);
    parts[name] = part;
    return part;
  }

  const materials = [];
  const physical = (name, opts) => {
    const m = new THREE.MeshPhysicalMaterial(opts);
    m.name = name;
    materials.push(m);
    return m;
  };

  /* ---------- Shared materials ---------- */
  const shellMat = physical("candy-shell", {
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    sheen: 0.6,
    sheenRoughness: 0.45,
    sheenColor: 0xffd7ea
  });
  const foilMat = physical("candy-foil", {
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.55,
    clearcoat: 0.6,
    clearcoatRoughness: 0.3,
    sheen: 0.4,
    sheenRoughness: 0.5,
    sheenColor: 0xfff3d6,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96
  });
  const rimMat = physical("candy-rim", {
    color: 0xfff3d6,
    roughness: 0.32,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.18,
    emissive: 0xff78b0,
    emissiveIntensity: 0.18
  });
  const tailMat = physical("candy-tail", {
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.14,
    sheen: 0.6,
    sheenRoughness: 0.45,
    sheenColor: 0xffd7ea
  });
  const ruffleMat = physical("candy-ruffle", {
    color: 0xff9ac6,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    emissive: 0xff78b0,
    emissiveIntensity: 0.2
  });
  const pinchMat = physical("candy-pinch", {
    color: 0xffe074,
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    emissive: 0xffb172,
    emissiveIntensity: 0.25
  });
  const bowPinkMat = physical("candy-bow-pink", {
    color: 0xff78b0,
    roughness: 0.22,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    sheen: 0.8,
    sheenRoughness: 0.4,
    sheenColor: 0xffe0ee,
    emissive: 0x5a0f33,
    emissiveIntensity: 0.2
  });
  const bowLimeMat = physical("candy-bow-lime", {
    color: 0xffe074,
    roughness: 0.24,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    emissive: 0x7a4f0c,
    emissiveIntensity: 0.24
  });

  /* ---------- Wrapper halves (shell + inner foil + rim) ---------- */
  function makeHalf(side) {
    const hinge = new THREE.Group();
    // side -1 covers the +x half at rest (it swings left/back), side +1 the -x half.
    const phiStart = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const phiLength = Math.PI;

    const shellGeo = paintVertices(
      new THREE.SphereGeometry(1.34, 36, 28, phiStart, phiLength),
      shellColor
    );
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.name = side < 0 ? "shellL" : "shellR";
    shell.scale.set(1.14, 0.99, 0.99);
    hinge.add(shell);

    const foilGeo = paintVertices(
      new THREE.SphereGeometry(1.29, 26, 20, phiStart, phiLength),
      innerFoilColor
    );
    const foil = new THREE.Mesh(foilGeo, foilMat);
    foil.name = side < 0 ? "foilL" : "foilR";
    foil.scale.set(1.14, 0.99, 0.99);
    hinge.add(foil);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 8, 44, Math.PI), rimMat);
    rim.name = side < 0 ? "rimL" : "rimR";
    rim.scale.set(1.34, 1.16, 1);
    rim.rotation.y = Math.PI * 0.5;
    rim.position.x = side * 0.015;
    hinge.add(rim);

    return hinge;
  }
  addPart("halfL", ...makeHalf(-1).children);
  addPart("halfR", ...makeHalf(1).children);

  /* ---------- Pinch rings where the wrapper twists into tails ---------- */
  function makePinch(side) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 10, 30), pinchMat);
    ring.name = side < 0 ? "pinchMeshL" : "pinchMeshR";
    ring.rotation.y = Math.PI * 0.5;
    ring.scale.set(1, 1.42, 1);
    return ring;
  }
  addPart("pinchL", makePinch(-1));
  addPart("pinchR", makePinch(1));

  /* ---------- Twisted tails + ruffles ---------- */
  function makeTail(side) {
    const coneGeo = new THREE.CylinderGeometry(0.4, 0.84, 1.4, 18, 5, false);
    // Cylinder's axis is Y — rotate the geometry so the tail runs along X.
    coneGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    paintVertices(coneGeo, tailColor);
    const cone = new THREE.Mesh(coneGeo, tailMat);
    cone.name = side < 0 ? "tailConeL" : "tailConeR";
    cone.position.set(side * 0.72, 0, 0);
    cone.scale.set(1, 1, 0.86);

    const ruffle = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.11, 8, 30, Math.PI * 1.65),
      ruffleMat
    );
    ruffle.name = side < 0 ? "tailRuffleL" : "tailRuffleR";
    ruffle.rotation.set(0.35, Math.PI / 2, 0.4 + side * 0.2);
    ruffle.position.set(side * 1.42, 0, 0);
    ruffle.scale.set(1, 0.86, 1);

    return [cone, ruffle];
  }
  addPart("tailL", ...makeTail(-1));
  addPart("tailR", ...makeTail(1));

  /* ---------- Bow on top ---------- */
  const loopGeo = new THREE.TorusGeometry(0.42, 0.15, 12, 32, Math.PI * 1.55);
  const loopL = new THREE.Mesh(loopGeo, bowPinkMat);
  loopL.name = "bowLoopL";
  loopL.position.set(-0.48, 1.34, 0.2);
  loopL.rotation.set(0.2, 0.35, 1.35);
  loopL.scale.set(1, 0.74, 0.8);

  const loopR = new THREE.Mesh(loopGeo.clone(), bowPinkMat);
  loopR.name = "bowLoopR";
  loopR.position.set(0.48, 1.34, 0.2);
  loopR.rotation.set(0.2, -0.35, -1.35 + Math.PI);
  loopR.scale.set(1, 0.74, 0.8);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), bowLimeMat);
  knot.name = "bowKnot";
  knot.position.set(0, 1.28, 0.34);
  knot.scale.set(1, 1, 0.86);

  addPart("bow", loopL, loopR, knot);

  /* Rest transforms (applyOpen writes absolute transforms every frame) */
  parts.pinchL.position.set(-1.46, 0, 0);
  parts.pinchR.position.set(1.46, 0, 0);
  parts.tailL.position.set(-1.62, 0, 0.02);
  parts.tailR.position.set(1.62, 0, 0.02);

  return {
    group,
    parts,
    dispose() {
      group.traverse((obj) => {
        if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
      });
      materials.forEach((m) => m.dispose && m.dispose());
    }
  };
}

/* Legacy helper — returns just the THREE.Group. */
export function createCandy(THREE) {
  return createCandyWrapper(THREE).group;
}

export default createCandyWrapper;
