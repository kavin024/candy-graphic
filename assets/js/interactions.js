/* ==========================================================================
   Candy Graphics — interactions.js
   Navigation, scroll UI, flavour tabs, process, video, print studio, FAQ,
   contact helpers and graceful fallbacks when GSAP/ScrollTrigger are absent.
   ========================================================================== */

import { initContactForm } from "./contact-form.js";

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const html = document.documentElement;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const gsap = window.gsap || null;
const ScrollTrigger = window.ScrollTrigger || null;

html.classList.add("ui-ready");
if (!reduceMotion) html.classList.add("motion-ready");

/* ==========================================================================
   Year
   ========================================================================== */
const yearEl = $("#year");
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

/* ==========================================================================
   Header, scroll progress
   ========================================================================== */
function initScrollUI() {
  const header = $("#siteHeader");
  const bar = $("#scrollProgress span");
  const updateHeader = () => {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 10);
  };
  updateHeader();

  if (bar) {
    if (gsap && ScrollTrigger && !reduceMotion) {
      gsap.to(bar, {
        scaleX: 1,
        ease: "none",
        scrollTrigger: { start: 0, end: "max", scrub: 0.25, invalidateOnRefresh: true }
      });
    } else {
      const updateBar = () => {
        const max = html.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
      };
      updateBar();
      window.addEventListener("scroll", updateBar, { passive: true });
      window.addEventListener("resize", updateBar);
    }
  }

  window.addEventListener("scroll", updateHeader, { passive: true });
}

/* ==========================================================================
   Scroll reveals (IntersectionObserver + CSS transitions)
   ========================================================================== */
function initReveals() {
  const items = $$("[data-reveal]");
  if (!items.length) return;
  if (reduceMotion || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-inview"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-inview");
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -7% 0px", threshold: 0.08 }
  );
  items.forEach((el) => io.observe(el));
}

/* ==========================================================================
   Mobile navigation
   ========================================================================== */
function initMenu() {
  const toggle = $("#menuToggle");
  const nav = $("#primaryNav");
  const scrim = $("#navScrim");
  if (!toggle || !nav) return;

  const desktop = window.matchMedia("(min-width: 1121px)");
  // Everything outside the open drawer becomes inert. The data-menu-inert
  // marker makes sure closing the menu never clears an inert that the intro
  // dialog put on the same element.
  const inertTargets = $$(".skip-link, #main, #siteFooter, #siteHeader .brand, #siteHeader .icon-btn, #siteHeader .header-phone, #siteHeader .site-header__cta");
  let open = false;

  function focusables() {
    const navItems = $$("a[href], button:not([disabled])", nav).filter((el) => el.getClientRects().length > 0);
    return navItems.concat(toggle);
  }
  function setOpen(next, returnFocus) {
    if (next === open) return;
    open = next;
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (scrim) scrim.classList.toggle("is-visible", open);
    html.classList.toggle("menu-open", open);
    inertTargets.forEach((el) => {
      if (open) {
        el.setAttribute("inert", "");
        el.setAttribute("data-menu-inert", "");
      } else if (el.hasAttribute("data-menu-inert")) {
        el.removeAttribute("inert");
        el.removeAttribute("data-menu-inert");
      }
    });
    if (open) {
      const first = nav.querySelector("a[href]");
      if (first) window.requestAnimationFrame(() => first.focus({ preventScroll: true }));
    } else if (returnFocus) {
      toggle.focus({ preventScroll: true });
    }
  }

  toggle.addEventListener("click", () => setOpen(!open, true));
  if (scrim) scrim.addEventListener("click", () => setOpen(false, true));
  nav.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("a[href]")) setOpen(false, false);
  });

  document.addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false, true);
      return;
    }
    if (e.key !== "Tab") return;
    const list = focusables();
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || (!nav.contains(active) && active !== toggle))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });

  document.addEventListener("cg:intro-open", () => setOpen(false, false));
  const onBreak = () => {
    if (desktop.matches) setOpen(false, false);
  };
  if (typeof desktop.addEventListener === "function") desktop.addEventListener("change", onBreak);
  else if (typeof desktop.addListener === "function") desktop.addListener(onBreak);
}

/* ==========================================================================
   Services — The Flavour Index
   ========================================================================== */
function initFlavour() {
  const root = $("[data-flavour]");
  if (!root) return null;

  const tabs = $$(".flavour__tab", root);
  const panels = $$(".flavour-panel", root);
  const scenes = $$(".service-scene", root);
  const stage = $("[data-flavour-stage]", root);
  const countEl = $("[data-flavour-count]", root);
  const nameEl = $("[data-flavour-name]", root);
  if (!tabs.length) return null;

  const total = tabs.length;
  let current = tabs.findIndex((t) => t.classList.contains("is-active"));
  if (current < 0) current = 0;

  function activate(index, opts = {}) {
    const { focus = false, animate = true } = opts;
    if (typeof index !== "number") return;
    index = ((index % total) + total) % total;
    const tab = tabs[index];
    const key = tab.dataset.service;

    tabs.forEach((t, i) => {
      const on = i === index;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });

    panels.forEach((p) => {
      const on = p.dataset.panel === key;
      p.classList.toggle("is-active", on);
      if (on) p.removeAttribute("hidden");
      else p.setAttribute("hidden", "");
    });

    scenes.forEach((s) => {
      const on = s.dataset.scene === key;
      s.classList.toggle("is-active", on);
      s.setAttribute("aria-hidden", String(!on));
    });

    if (stage) stage.dataset.accent = tab.dataset.accent || "blue";
    if (countEl) {
      countEl.textContent = "Flavour " + String(index + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0");
    }
    if (nameEl) {
      const label = tab.dataset.label || (tab.querySelector(".flavour__name") || tab).textContent.trim();
      nameEl.textContent = label;
    }
    current = index;
    if (focus) tab.focus({ preventScroll: true });

    if (animate && !reduceMotion && gsap) {
      const panel = panels.find((p) => p.dataset.panel === key);
      const scene = scenes.find((s) => s.dataset.scene === key);
      if (panel) {
        gsap.fromTo(
          panel,
          { y: 14, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.45, ease: "power2.out", clearProps: "transform,opacity" }
        );
      }
      if (scene) {
        gsap.fromTo(
          scene,
          { y: 12, opacity: 0.35 },
          { y: 0, opacity: 1, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" }
        );
      }
    }
  }

  function activateByKey(key, opts = {}) {
    const idx = tabs.findIndex((t) => t.dataset.service === key);
    if (idx >= 0) activate(idx, opts);
  }

  tabLoop(tabs, (i, opts) => activate(i, opts));
  activate(current, { animate: false });

  return { activateByKey };
}

/* Shared roving-tabindex helper for tablists */
function tabLoop(tabs, onActivate) {
  const total = tabs.length;
  const nextKeys = ["ArrowRight", "ArrowDown"];
  const prevKeys = ["ArrowLeft", "ArrowUp"];
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => onActivate(i, { animate: true }));
    tab.addEventListener("keydown", (e) => {
      let next = null;
      if (nextKeys.includes(e.key)) next = i + 1;
      else if (prevKeys.includes(e.key)) next = i - 1;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = total - 1;
      if (next === null) return;
      e.preventDefault();
      onActivate(next, { focus: true, animate: true });
    });
  });
}

/* ==========================================================================
   Process — active step follows the reader
   ========================================================================== */
function initProcess() {
  const layout = $("[data-process]");
  if (!layout) return;
  const steps = $$(".process__step", layout);
  const arts = $$(".process-art", layout);
  const board = $("[data-process-board]", layout);
  const countEl = $("[data-process-count]", layout);
  const noteEl = $("[data-process-note]", layout);
  if (!steps.length) return;

  const notes = [
    "Listen first. Find the real opportunity before the brief.",
    "Turn what you learned into a clear plan — the right channels, at the right time.",
    "Design, write, film and build, with the idea kept intact at every step.",
    "Measure what matters, refine what doesn’t, and scale what works."
  ];
  let current = 0;

  function setStep(i) {
    if (i === current || i < 0 || i >= steps.length) return;
    current = i;
    steps.forEach((s, idx) => s.classList.toggle("is-active", idx === i));
    arts.forEach((a, idx) => a.classList.toggle("is-active", idx === i));
    if (board) board.dataset.active = String(i);
    if (countEl) countEl.textContent = "Stage 0" + (i + 1) + " / 0" + steps.length;
    if (noteEl) noteEl.textContent = notes[i] || "";
  }

  // The active stage is the step nearest a reading line just above the
  // viewport's middle. Measuring geometry (not scroll deltas) keeps it right
  // after jumps — hash links, End/Home keys, scrollbar drags or resizes.
  function syncFromScroll() {
    const line = window.innerHeight * 0.46;
    let idx = 0;
    let best = Infinity;
    steps.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const dist = Math.abs(r.top + r.height / 2 - line);
      if (dist < best) {
        best = dist;
        idx = i;
      }
    });
    setStep(idx);
  }

  // Geometry-driven so jumps (hash links, End/Home, scrollbar drags) always
  // land on the right stage, not only sequential scrolling.
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      ticking = false;
      syncFromScroll();
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("load", syncFromScroll);
  window.requestAnimationFrame(syncFromScroll);
  syncFromScroll();
}

/* ==========================================================================
   Production — motion study player overlay
   ========================================================================== */
function initVideo() {
  const video = $("#motionStudy");
  const btn = $("[data-video-play]");
  const wrap = btn ? btn.closest(".screening") : null;
  if (!video) return;
  const caption = $("#motionStudyDesc");

  function start() {
    video.muted = true;
    let p;
    try {
      p = video.play();
    } catch (err) {
      p = null;
    }
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        if (caption) {
          caption.textContent =
            "This browser couldn’t play the motion study here. The five production services are listed alongside.";
        }
      });
    }
  }

  if (btn) btn.addEventListener("click", start);
  video.addEventListener("play", () => {
    if (wrap) wrap.classList.add("is-playing");
    video.setAttribute("controls", "");
    window.requestAnimationFrame(() => {
      try {
        video.focus({ preventScroll: true });
      } catch (err) {
        /* noop */
      }
    });
  });
  video.addEventListener("ended", () => {
    if (wrap) wrap.classList.remove("is-playing");
  });
}

/* ==========================================================================
   Print studio
   ========================================================================== */
function initPrint() {
  const root = $("[data-print-studio]");
  if (!root) return;
  const tabs = $$(".print-tab", root);
  const props = $$(".print-prop", root);
  const groups = $$(".print-group", root);
  const stage = $("[data-print-stage]", root);
  const noteEl = $("[data-print-note]", root);
  if (!tabs.length) return;

  const notes = {
    sheets: "Paper with a point of view — sheets lift, stack and land.",
    cards: "Folded, stacked and ready to hand over.",
    brand: "Big, bold and built to be seen from across the room.",
    pack: "The unboxing starts before the first word."
  };
  let current = 0;

  function activate(index, opts = {}) {
    const { focus = false, animate = true } = opts;
    index = ((index % tabs.length) + tabs.length) % tabs.length;
    const tab = tabs[index];
    const key = tab.dataset.printGroup;
    current = index;

    tabs.forEach((t, i) => {
      const on = i === index;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    props.forEach((p) => {
      const on = p.dataset.prop === key;
      p.classList.toggle("is-active", on);
      p.setAttribute("aria-hidden", String(!on));
    });
    groups.forEach((g) => g.classList.toggle("is-active", g.dataset.printList === key));
    if (stage) {
      stage.dataset.group = key;
      stage.setAttribute("aria-labelledby", tab.id);
    }
    if (noteEl) noteEl.textContent = notes[key] || "";
    if (focus) tab.focus({ preventScroll: true });

    if (animate && !reduceMotion && gsap) {
      const prop = props.find((p) => p.dataset.prop === key);
      if (prop) {
        gsap.fromTo(
          prop,
          { opacity: 0, scale: 0.975 },
          { opacity: 1, scale: 1, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" }
        );
      }
    }
  }

  tabLoop(tabs, (i, opts) => activate(i, opts));
  activate(current, { animate: false });
}

/* ==========================================================================
   FAQ accordion
   ========================================================================== */
function initFaq() {
  const items = $$("[data-faq]");
  if (!items.length) return;

  function setItem(item, open) {
    const btn = item.querySelector(".faq-q");
    const panel = item.querySelector(".faq-a");
    item.classList.toggle("is-open", open);
    if (btn) btn.setAttribute("aria-expanded", String(open));
    if (panel) {
      if (open) {
        panel.removeAttribute("inert");
        panel.removeAttribute("aria-hidden");
      } else {
        panel.setAttribute("inert", "");
        panel.setAttribute("aria-hidden", "true");
      }
    }
  }

  items.forEach((item) => {
    const btn = item.querySelector(".faq-q");
    if (!btn) return;
    setItem(item, item.classList.contains("is-open"));
    btn.addEventListener("click", () => {
      const willOpen = !item.classList.contains("is-open");
      items.forEach((other) => setItem(other, other === item ? willOpen : false));
      if (willOpen && !reduceMotion && gsap) {
        const inner = item.querySelector(".faq-a__inner p");
        if (inner) {
          gsap.fromTo(
            inner,
            { y: 8, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.42, delay: 0.14, ease: "power2.out", clearProps: "transform,opacity" }
          );
        }
      }
    });
  });
}

/* ==========================================================================
   Contact helpers — preselect service, focus first field from the CTA
   ========================================================================== */
function initContactHelpers() {
  const select = $("#service");
  $$("[data-preselect]").forEach((link) => {
    link.addEventListener("click", () => {
      if (!select) return;
      const val = link.dataset.preselect || "";
      if (Array.from(select.options).some((o) => o.value === val)) {
        select.value = val;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  });

  $$("[data-focus-form]").forEach((link) => {
    link.addEventListener("click", () => {
      const target = $("#name");
      if (!target) return;
      window.setTimeout(() => {
        try {
          target.focus({ preventScroll: true });
        } catch (err) {
          target.focus();
        }
      }, reduceMotion ? 60 : 560);
    });
  });
}

/* ==========================================================================
   Legacy hash routing (#expertise, #panel-* → unified services chapter)
   ========================================================================== */
function initHashRouting(flavour) {
  const legacy = {
    "#expertise": null,
    "#panel-web": "web",
    "#panel-seo": "seo",
    "#panel-social": "social",
    "#panel-brand": "brand",
    "#panel-design": "design",
    "#panel-video": "video",
    "#panel-ads": "ads",
    "#panel-print": "print"
  };

  function resolve(hash, behavior) {
    if (!hash || !(hash in legacy)) return false;
    const key = legacy[hash];
    if (key && flavour) flavour.activateByKey(key, { animate: false });
    const services = $("#services");
    if (services) {
      try {
        services.scrollIntoView({ behavior: reduceMotion ? "auto" : behavior || "auto", block: "start" });
      } catch (err) {
        services.scrollIntoView();
      }
    }
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#services");
    }
    return true;
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest ? e.target.closest('a[href^="#panel-"], a[href="#expertise"]') : null;
    if (!link) return;
    const href = link.getAttribute("href");
    if (resolve(href, "smooth")) e.preventDefault();
  });

  window.addEventListener("hashchange", () => resolve(window.location.hash, "auto"));
  if (window.location.hash && window.location.hash in legacy) {
    window.setTimeout(() => resolve(window.location.hash, "auto"), 0);
  }
}

/* ==========================================================================
   Init
   ========================================================================== */
function safe(name, fn) {
  try {
    return fn();
  } catch (err) {
    console.error("[candy] " + name + " failed to initialise:", err);
    return null;
  }
}

const flavour = safe("Flavour Index", initFlavour);
safe("Scroll UI", initScrollUI);
safe("Reveals", initReveals);
safe("Navigation", initMenu);
safe("Process", initProcess);
safe("Motion study", initVideo);
safe("Print studio", initPrint);
safe("FAQ", initFaq);
safe("Contact helpers", initContactHelpers);
safe("Contact form", initContactForm);
safe("Hash routing", () => initHashRouting(flavour));
