import { initForms } from "./forms.js";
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
initForms({ signal });
document.getElementById("year").textContent = new Date().getFullYear();
await showPreloader(reduceMotion);
if (!signal.aborted) initScroll({ reduceMotion, signal });
