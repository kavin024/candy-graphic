import { initForms } from "./forms.js";
import { initMagnetism } from "./cursor.js";
import { initCarousel, initMarquee } from "./carousel.js";
import { showPreloader } from "./preloader.js";
import { initScroll } from "./scroll.js";

const controller = new AbortController();
const { signal } = controller;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function initMenu() {
  const header = document.getElementById("header");
  const button = header.querySelector(".menu-toggle");
  const menu = document.getElementById("mainNav");
  header.dataset.menuReady = "";

  const setOpen = (open, restoreFocus = false) => {
    button.setAttribute("aria-expanded", open);
    button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (restoreFocus) button.focus();
  };

  button.addEventListener("click", () => setOpen(button.getAttribute("aria-expanded") !== "true"), { signal });
  menu.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link && button.getAttribute("aria-expanded") === "true") setOpen(false);
  }, { signal });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") setOpen(false, true);
  }, { signal });
  matchMedia("(max-width: 860px)").addEventListener("change", () => setOpen(false), { signal });
}

function initTabs() {
  const tabs = [...document.querySelectorAll(".expertise-tabs button")];
  function select(tab, focus = false) {
    for (const item of tabs) {
      const active = item === tab;
      item.setAttribute("aria-selected", active);
      item.classList.toggle("active", active);
      item.tabIndex = active ? 0 : -1;
      document.getElementById(item.dataset.panel).hidden = !active;
    }
    if (focus) tab.focus();
  }

  document.querySelector(".expertise-tabs").hidden = false;
  select(tabs[0]);
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab), { signal });
    tab.addEventListener("keydown", (event) => {
      const destinations = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 };
      if (!(event.key in destinations)) return;
      event.preventDefault();
      select(tabs[(destinations[event.key] + tabs.length) % tabs.length], true);
    }, { signal });
  });
  document.querySelectorAll("[data-tab]").forEach((link) => {
    link.addEventListener("click", () => select(document.getElementById(`tab-${link.dataset.tab}`)), { signal });
  });
}

window.addEventListener("pagehide", (event) => {
  if (!event.persisted) controller.abort();
}, { signal });

initMenu();
initTabs();
initCarousel({ signal });
initForms({ signal });
document.getElementById("year").textContent = new Date().getFullYear();
await showPreloader(reduceMotion);
if (!signal.aborted) {
  const motion = initScroll({ reduceMotion, signal });
  initMagnetism({ ...motion, reduceMotion, signal });
  initMarquee({ ...motion, reduceMotion, signal });
  if (!reduceMotion) enhanceHero(motion.gsap);
}

function enhanceHero(gsap) {
  const large = matchMedia("(min-width: 1024px)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const title = document.querySelector(".hero__title");

  if (gsap && large && finePointer && !scrollY && !location.hash) {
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
  }

  if (large && canAttemptWebGL()) {
    const load = () => {
      const start = () => {
        if (signal.aborted || document.hidden) return;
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
