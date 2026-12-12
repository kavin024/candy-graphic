import { initForms } from "./forms.js";
import { initCursor, initMagnetism } from "./cursor.js";
import { initCarousel, initMarquee } from "./carousel.js";
import { showPreloader } from "./preloader.js";
import { initScroll } from "./scroll.js";
import { initExpertise } from "./morph.js";
import { initProcess } from "./process.js";
import { initProduction, initPrintAndProof } from "./production.js";
import { initFaq } from "./faq.js";

const controller = new AbortController();
const { signal } = controller;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function initMenu() {
  const header = document.getElementById("header");
  const button = header.querySelector(".menu-toggle");
  const isOpen = () => button.getAttribute("aria-expanded") === "true";
  header.dataset.menuReady = "";

  const setOpen = (open, restoreFocus = false) => {
    header.toggleAttribute("data-menu-open", open);
    button.setAttribute("aria-expanded", open);
    button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (restoreFocus) button.focus();
  };

  button.addEventListener("click", () => setOpen(!isOpen()), { signal });
  header.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link || !isOpen()) return;
    setOpen(false);
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !link.hash) return;
    const section = document.getElementById(link.hash.slice(1));
    if (!section) return;
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  }, { signal });
  document.addEventListener("click", (event) => {
    if (!isOpen() || (event.target !== header && header.contains(event.target))) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false, true);
  }, { capture: true, signal });
  document.addEventListener("focusin", (event) => {
    if (isOpen() && !header.contains(event.target)) setOpen(false);
  }, { signal });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) setOpen(false, true);
  }, { signal });
  matchMedia("(max-width: 860px)").addEventListener("change", () => setOpen(false), { signal });
}

window.addEventListener("pagehide", (event) => {
  if (!event.persisted) controller.abort();
}, { signal });

initMenu();
initCarousel({ signal });
initForms({ reduceMotion, signal });
initFaq({ reduceMotion, signal });
document.getElementById("year").textContent = new Date().getFullYear();
await showPreloader(reduceMotion);
if (!signal.aborted) {
  const motion = initScroll({ reduceMotion, signal });
  initCursor({ ...motion, reduceMotion, signal });
  initMagnetism({ ...motion, reduceMotion, signal });
  initMarquee({ ...motion, reduceMotion, signal });
  initExpertise({ ...motion, reduceMotion, signal });
  initProcess({ ...motion, reduceMotion, signal });
  initProduction({ ...motion, reduceMotion, signal });
  initPrintAndProof({ ...motion, reduceMotion, signal });
  if (!reduceMotion) enhanceHero(motion.gsap);
}

function enhanceHero(gsap) {
  const large = matchMedia("(min-width: 1024px)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const title = document.querySelector(".hero__title");
  const atPageStart = scrollY === 0 && !location.hash;

  if (atPageStart && gsap && large && finePointer) {
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    title.setAttribute("aria-label", title.innerText.replace(/\s+/g, " ").trim());

    for (const node of textNodes) {
      const fragment = document.createDocumentFragment();
      for (const word of node.textContent.split(/(\s+)/)) {
        if (!word.trim()) {
          fragment.append(word);
          continue;
        }
        const mask = document.createElement("span");
        mask.className = "hero__word";
        for (const character of word) {
          const letter = document.createElement("span");
          letter.className = "hero__letter";
          letter.textContent = character;
          mask.append(letter);
        }
        fragment.append(mask);
      }
      node.replaceWith(fragment);
    }
    const intro = gsap.from(".hero__letter", { yPercent: 115, opacity: 0, duration: .74, stagger: .009, ease: "power3.out", clearProps: "transform,opacity" });
    signal.addEventListener("abort", () => intro.kill(), { once: true });
  } else if (atPageStart) {
    title.closest(".hero").classList.add("hero--intro");
  }

  if (large && canAttemptWebGL()) {
    const load = () => {
      const start = () => {
        if (signal.aborted || !matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)").matches) return;
        if (document.hidden) {
          document.addEventListener("visibilitychange", load, { once: true, signal });
          return;
        }
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("webgl2", { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
        if (context) import("./hero3d.js").then(({ mountHero }) => mountHero({ signal, canvas, context })).catch(() => {});
      };
      if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 1200 });
      else setTimeout(start, 100);
    };
    if (document.readyState === "complete") load();
    else window.addEventListener("load", load, { once: true, signal });
  }

  if (!finePointer && "DeviceOrientationEvent" in window) {
    const visual = document.querySelector(".hero__visual");
    const tilt = ({ gamma, beta }) => {
      if (gamma == null || beta == null) return;
      const x = Math.max(-8, Math.min(8, gamma / 4));
      const y = Math.max(-5, Math.min(5, (beta - 40) / 7));
      visual.style.rotate = `${y} ${x} 0 ${Math.hypot(x, y)}deg`;
    };
    const enableTilt = () => window.addEventListener("deviceorientation", tilt, { passive: true, signal });
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      visual.addEventListener("pointerdown", async () => {
        try {
          if (await DeviceOrientationEvent.requestPermission() === "granted") enableTilt();
        } catch {
          // The still illustration remains visible if permission is unavailable.
        }
      }, { once: true, signal });
    } else {
      enableTilt();
    }
  }
}

function canAttemptWebGL() {
  return "WebGL2RenderingContext" in window &&
    navigator.hardwareConcurrency > 4 &&
    !navigator.connection?.saveData;
}
