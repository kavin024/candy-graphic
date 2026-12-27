/* ==========================================================================
   Candy Graphics — tools/build-candy-glb.mjs  (optional dev tool)

   Regenerates assets/3d/candy-wrapper.glb from the procedural wrapper in
   assets/js/candy.js so the shipped .glb and the fallback stay pixel-identical.

   Requirements (dev only — NOT needed to run the site):
     · the preview server running on http://127.0.0.1:9317
     · Node + puppeteer-core + a local Chrome install

   Usage:
     node tools/build-candy-glb.mjs [http://127.0.0.1:9317]

   Output:
     assets/3d/candy-wrapper.glb  — seven parts (halfL, halfR, tailL, tailR,
     pinchL, pinchR, bow) with vertex colours and PBR/clearcoat materials.
   ========================================================================== */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const puppeteer = require("C:/Users/kavin/AppData/Roaming/npm/node_modules/puppeteer-core");

const BASE = process.argv[2] || "http://127.0.0.1:9317";
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "assets", "3d", "candy-wrapper.glb");
const PART_NAMES = ["halfL", "halfR", "pinchL", "pinchR", "tailL", "tailR", "bow"];

const pad4 = (n) => (n + 3) & ~3;

async function extract() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  try {
    const page = await browser.newPage();
    await page.goto(BASE + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
    return await page.evaluate(async (partNames) => {
      const THREE = await import("/vendor/three@0.170.0/hero-three.mjs");
      const { createCandyWrapper } = await import("/assets/js/candy.js");
      const wrapper = createCandyWrapper(THREE);
      wrapper.group.updateMatrixWorld(true);
      const rgba8 = (rgb) => {
        const out = new Uint8Array((rgb.length / 3) * 4);
        for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
          out[j] = Math.round(Math.min(1, Math.max(0, rgb[i])) * 255);
          out[j + 1] = Math.round(Math.min(1, Math.max(0, rgb[i + 1])) * 255);
          out[j + 2] = Math.round(Math.min(1, Math.max(0, rgb[i + 2])) * 255);
          out[j + 3] = 255;
        }
        return out;
      };

      const materials = [];
      const materialIndex = new Map();
      const matId = (m) => {
        if (materialIndex.has(m.name)) return materialIndex.get(m.name);
        const idx = materials.length;
        materialIndex.set(m.name, idx);
        materials.push({
          name: m.name,
          vertexColors: !!m.vertexColors,
          color: [m.color.r, m.color.g, m.color.b],
          roughness: m.roughness,
          metalness: m.metalness,
          clearcoat: m.clearcoat,
          clearcoatRoughness: m.clearcoatRoughness,
          emissive: [m.emissive.r * (m.emissiveIntensity == null ? 1 : m.emissiveIntensity),
                     m.emissive.g * (m.emissiveIntensity == null ? 1 : m.emissiveIntensity),
                     m.emissive.b * (m.emissiveIntensity == null ? 1 : m.emissiveIntensity)],
          doubleSided: m.side === THREE.DoubleSide,
          transparent: !!m.transparent,
          opacity: m.opacity == null ? 1 : m.opacity
        });
        return idx;
      };

      const parts = [];
      for (const name of partNames) {
        const part = wrapper.parts[name];
        const primitives = [];
        for (const child of part.children) {
          child.updateMatrix();
          const geo = child.geometry.clone();
          geo.applyMatrix4(child.matrix);
          const pos = geo.attributes.position;
          const nor = geo.attributes.normal;
          const col = geo.attributes.color;
          const index = geo.index;
          primitives.push({
            material: matId(child.material),
            position: Array.from(pos.array),
            normal: Array.from(nor.array),
            // 8-bit RGBA is plenty for vertex colours and keeps the GLB small
            color: col ? Array.from(rgba8(col.array)) : null,
            index: index ? Array.from(index.array) : null,
            vertexCount: pos.count
          });
          geo.dispose();
        }
        parts.push({ name, primitives });
      }
      wrapper.dispose();
      return { parts, materials };
    }, PART_NAMES);
  } finally {
    await browser.close();
  }
}

function buildGLB({ parts, materials }) {
  const chunks = [];
  let byteLength = 0;
  const bufferViews = [];
  const accessors = [];

  const pushView = (typedArray, target) => {
    const bytes = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const start = pad4(byteLength);
    if (start > byteLength) {
      chunks.push(Buffer.alloc(start - byteLength));
      byteLength = start;
    }
    chunks.push(bytes);
    byteLength += bytes.length;
    bufferViews.push({ buffer: 0, byteOffset: start, byteLength: bytes.length, target });
    return bufferViews.length - 1;
  };

  const addAccessor = (typedArray, type, componentType, target, withMinMax, normalized) => {
    const view = pushView(typedArray, target);
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    const count = typedArray.length / comps;
    const acc = { bufferView: view, componentType, count, type };
    if (normalized) acc.normalized = true;
    if (withMinMax) {
      let min = [Infinity, Infinity, Infinity];
      let max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < 3; c++) {
          const v = typedArray[i * 3 + c];
          if (v < min[c]) min[c] = v;
          if (v > max[c]) max[c] = v;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    accessors.push(acc);
    return accessors.length - 1;
  };

  const gltfMaterials = materials.map((m) => {
    const mat = {
      name: m.name,
      pbrMetallicRoughness: {
        baseColorFactor: m.vertexColors ? [1, 1, 1, m.opacity] : [m.color[0], m.color[1], m.color[2], m.opacity],
        metallicFactor: m.metalness,
        roughnessFactor: m.roughness
      }
    };
    if (m.doubleSided) mat.doubleSided = true;
    if (m.transparent && m.opacity < 1) mat.alphaMode = "BLEND";
    if (m.emissive.some((v) => v > 0.0001)) mat.emissiveFactor = m.emissive;
    mat.extensions = {
      KHR_materials_clearcoat: {
        clearcoatFactor: m.clearcoat || 0,
        clearcoatRoughnessFactor: m.clearcoatRoughness || 0
      }
    };
    return mat;
  });

  const meshes = [];
  const nodes = [];

  for (const part of parts) {
    const primitives = part.primitives.map((p) => {
      const pos = new Float32Array(p.position);
      const nor = new Float32Array(p.normal);
      const attrs = {
        POSITION: addAccessor(pos, "VEC3", 5126, 34962, true),
        NORMAL: addAccessor(nor, "VEC3", 5126, 34962, false)
      };
      if (p.color) attrs.COLOR_0 = addAccessor(new Uint8Array(p.color), "VEC4", 5121, 34962, false, true);
      let indices;
      if (!p.index) {
        indices = new Uint32Array(p.vertexCount);
        for (let i = 0; i < p.vertexCount; i++) indices[i] = i;
      } else if (p.vertexCount < 65536) {
        indices = new Uint16Array(p.index);
      } else {
        indices = new Uint32Array(p.index);
      }
      return {
        attributes: attrs,
        indices: addAccessor(indices, "SCALAR", indices instanceof Uint16Array ? 5123 : 5125, 34963, false),
        material: p.material,
        mode: 4
      };
    });
    meshes.push({ name: part.name, primitives });
    nodes.push({ name: part.name, mesh: meshes.length - 1 });
  }

  const json = {
    asset: { version: "2.0", generator: "Candy Graphics procedural exporter" },
    scene: 0,
    scenes: [{ name: "CandyWrapper", nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials: gltfMaterials,
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
    extensionsUsed: ["KHR_materials_clearcoat"]
  };

  const bin = Buffer.concat(chunks);
  const binPad = pad4(bin.length) - bin.length;
  const binChunk = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin;
  json.buffers[0].byteLength = binChunk.length;

  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jsonPad = pad4(jsonBuf.length) - jsonBuf.length;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binChunk.length, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunk.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binChunk]);
}

const data = await extract();
const glb = buildGLB(data);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, glb);
const prims = data.parts.reduce((n, p) => n + p.primitives.length, 0);
const verts = data.parts.reduce((n, p) => n + p.primitives.reduce((m, q) => m + q.vertexCount, 0), 0);
console.log("wrote", OUT, glb.length, "bytes |", data.parts.length, "parts |", prims, "primitives |", verts, "verts |", data.materials.length, "materials");
