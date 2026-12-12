import * as THREE from "../../vendor/three@0.170.0/hero-three.mjs";
import { createCandy } from "./candy.js";

const modelUrl = new URL("../3d/hero.glb", import.meta.url);
const decoderUrl = new URL("../../vendor/three@0.170.0/draco/", import.meta.url);

export async function mountHero({ signal, canvas, context }) {
  if (signal.aborted) return;
  const visual = document.querySelector(".hero__visual");
  const mount = visual.querySelector(".hero__model");
  const image = visual.querySelector(".hero__img");

  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 40);
  camera.position.set(0, .16, 7.55);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight("#fff2ff", "#252956", 2.55));

  const key = new THREE.DirectionalLight("#fff0dd", 3.2);
  const rim = new THREE.DirectionalLight("#9ab4ff", 4);
  key.position.set(-3, 4, 5);
  rim.position.set(4, 1, -3);
  scene.add(key, rim);

  const candy = new THREE.Group();
  const placeholder = createCandy(THREE);
  candy.add(placeholder);
  scene.add(candy);

  function disposeModel(model) {
    model.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) {
        for (const value of Object.values(material)) {
          if (value?.isTexture) value.dispose();
        }
        material.dispose();
      }
    });
  }

  const size = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  });
  size.observe(mount);
  let visible = false;
  let frame = 0;
  let x = 0;
  let y = 0;
  const inView = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  inView.observe(visual);

  function render(time) {
    frame = 0;
    candy.rotation.x += (-.28 + y * .3 - candy.rotation.x) * .075;
    candy.rotation.y += (.35 + x * .5 - candy.rotation.y) * .075;
    candy.rotation.z = .35 + Math.sin(time * .0012) * .065;
    candy.position.x += (x * .3 - candy.position.x) * .075;
    candy.position.y += (-y * .24 + Math.sin(time * .0016) * .15 - candy.position.y) * .075;
    renderer.render(scene, camera);
    if (!mount.contains(canvas)) {
      mount.append(canvas);
      visual.classList.add("is-webgl-active");
    }
    sync();
  }

  function sync() {
    if (!visible || document.hidden || signal.aborted || context.isContextLost()) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    if (!frame) frame = requestAnimationFrame(render);
  }

  const hero = document.getElementById("top");
  hero.addEventListener("pointermove", (event) => {
    const bounds = visual.getBoundingClientRect();
    x = THREE.MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
    y = THREE.MathUtils.clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -1, 1);
    image.style.translate = `${x * 9}px ${y * 6}px`;
  }, { passive: true, signal });
  hero.addEventListener("pointerleave", () => {
    x = y = 0;
    image.style.translate = "";
  }, { signal });
  document.addEventListener("visibilitychange", sync, { signal });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    mount.replaceChildren();
    visual.classList.remove("is-webgl-active");
    sync();
  }, { signal });
  canvas.addEventListener("webglcontextrestored", sync, { signal });
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    inView.disconnect();
    size.disconnect();
    disposeModel(candy);
    renderer.dispose();
    canvas.remove();
    visual.classList.remove("is-webgl-active");
    image.style.translate = "";
  }, { once: true });

  const decoder = new THREE.DRACOLoader().setDecoderPath(decoderUrl.href);
  try {
    const response = await fetch(modelUrl, { signal });
    if (!response.ok) return;
    const loader = new THREE.GLTFLoader().setDRACOLoader(decoder);
    const { scene: model } = await loader.parseAsync(await response.arrayBuffer(), modelUrl.href);
    if (signal.aborted) {
      disposeModel(model);
      return;
    }
    const bounds = new THREE.Box3().setFromObject(model);
    const extent = bounds.getSize(new THREE.Vector3());
    if (bounds.isEmpty() || !Number.isFinite(extent.length()) || extent.length() === 0) {
      disposeModel(model);
      return;
    }
    const scale = 3.55 / Math.max(extent.x, extent.y, extent.z);
    model.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
    model.scale.setScalar(scale);
    candy.remove(placeholder);
    disposeModel(placeholder);
    candy.add(model);
    mount.dataset.model = "glb";
  } catch {
    // The procedural candy already occupies the scene.
  } finally {
    decoder.dispose();
  }
}
