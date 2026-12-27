/* ==========================================================================
   Candy Graphics — scroll-reveal.js
   Orchestrates Lenis + GSAP ScrollTrigger, the scroll-scrubbed hero unwrap
   (closed wrapper → logo revealed → wrapper gone → logo docks in header),
   the sequential Expertise panel reveals, generic reveals, FAQ accordion,
   printing sequence, stat count-ups, CTA sprinkles and the contact form.

   Also owns all interactive UI so the page still works fully when
   prefers-reduced-motion is set or GSAP/Lenis fail to load.
   ========================================================================== */

const root = document.documentElement;
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const prefersReduced = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const header = $("#header");
const hero = $("#top");
const heroVisual = $("#heroVisual");
const flight = $("#flightLogo");
const headerBrand = $(".header__brand");
const menuToggle = $(".menu-toggle");
const mainNav = $("#mainNav");
const form = $("#contactForm");
const formStatus = $("#formStatus");
const expertise = $("#expertise");
const panels = $$(".expertise-panel");
const expertiseBlobs = expertise ? $$(".expertise__bg span", expertise) : [];
const expertiseRail = expertise ? $(".expertise__rail", expertise) : null;
const expertiseTabs = expertiseRail ? $$(".expertise__tab", expertiseRail) : [];
const faqItems = $$(".accordion-item[data-faq]");
const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const PHASE_META = {
  wrapped: { num: "Phase 01", label: "Wrapped" },
  unwrapped: { num: "Phase 02", label: "Unwrapped" },
  tasted: { num: "Phase 03", label: "Tasted" }
};

/* Shared handles — also used when motion is reduced or GSAP/Lenis fail. */
const progressBar = $("#scrollProgress span");
const navLinks = $$(".nav-link");
const navSections = navLinks
  .map((link) => {
    const id = (link.getAttribute("href") || "").slice(1);
    const el = id ? document.getElementById(id) : null;
    return el ? { link, el } : null;
  })
  .filter(Boolean);
let docMax = 1;

function headerOffset() {
  return (header ? header.offsetHeight : 84) + 12;
}
function refreshDocMax() {
  docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}

/* ==========================================================================
   Mobile menu — inert background, focus handoff, Escape + Tab trapping
   ========================================================================== */
const menuBackground = [$(".skip-link"), $("#main"), $("footer"), $(".flight-logo")].filter(Boolean);

function isMenuOpen() {
  return !!(header && header.classList.contains("nav-open"));
}
function menuFocusables() {
  if (!header) return [];
  return $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', header).filter(
    (el) => el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== "hidden"
  );
}
function closeMenu(opts = {}) {
  if (!header || !menuToggle) return;
  const wasOpen = isMenuOpen();
  header.classList.remove("nav-open");
  document.body.classList.remove("nav-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open menu");
  menuBackground.forEach((el) => el.removeAttribute("inert"));
  if (wasOpen && window.__lenis && typeof window.__lenis.start === "function") window.__lenis.start();
  if (wasOpen && opts.restoreFocus) menuToggle.focus({ preventScroll: true });
}
function openMenu() {
  if (!header || !menuToggle) return;
  header.classList.add("nav-open");
  document.body.classList.add("nav-open");
  menuToggle.setAttribute("aria-expanded", "true");
  menuToggle.setAttribute("aria-label", "Close menu");
  menuBackground.forEach((el) => el.setAttribute("inert", ""));
  if (window.__lenis && typeof window.__lenis.stop === "function") window.__lenis.stop();
  // Hand keyboard focus to the first link in the drawer. Flush the open
  // styles first so the link is focusable even if the visibility transition
  // has not painted yet (slow frames), then retry once on the next frame.
  const first = $(".header__links a", header);
  if (first) {
    void header.offsetWidth;
    first.focus({ preventScroll: true });
    if (document.activeElement !== first) {
      window.requestAnimationFrame(() => {
        if (isMenuOpen() && document.activeElement === menuToggle) first.focus({ preventScroll: true });
      });
    }
  }
}
if (menuToggle) {
  menuToggle.addEventListener("click", () => {
    if (isMenuOpen()) closeMenu({ restoreFocus: true });
    else openMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (!isMenuOpen()) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu({ restoreFocus: true });
      return;
    }
    if (e.key !== "Tab") return;
    // Fallback focus trap (also covers browsers without `inert`).
    const items = menuFocusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !header.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !header.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1120 && isMenuOpen()) closeMenu();
  });
}

/* ==========================================================================
   Anchor links — always close the drawer; smooth-scroll only when motion is
   live (window.__candyScrollTo is installed after Lenis boots). Reduced-motion
   and no-libs paths fall through to the browser's native anchor jump, using
   scroll-margin-top for header clearance.
   ========================================================================== */
document.addEventListener("click", (e) => {
  const a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
  if (!a) return;
  const href = a.getAttribute("href");
  if (!href || href === "#") return;
  let target = null;
  try {
    target = document.querySelector(href);
  } catch (err) {
    target = null;
  }
  if (!target) return;
  closeMenu();
  // Native-jump modes (reduced motion / no libs): update the rail accent
  // right away so there is no visible lag before the scroll handler catches
  // up on the next frame.
  if (target.classList && target.classList.contains("expertise-panel")) setExpertiseAccent(target);
  if (typeof window.__candyScrollTo === "function") {
    e.preventDefault();
    window.__candyScrollTo(target, href);
  }
});

/* Expertise rail keyboard support: arrows / Home / End move focus between
   pills; Enter or click follows the link and jumps to that panel. */
if (expertiseRail && expertiseTabs.length) {
  expertiseRail.addEventListener("keydown", (e) => {
    const idx = expertiseTabs.indexOf(document.activeElement);
    if (idx === -1) return;
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (idx + 1) % expertiseTabs.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (idx - 1 + expertiseTabs.length) % expertiseTabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = expertiseTabs.length - 1;
    if (next === -1) return;
    e.preventDefault();
    expertiseTabs[next].focus();
  });
}

/* ==========================================================================
   Expertise — 7 panels revealed by scroll, with a sticky quick-jump rail.
   The accent (blob, rail pill, aria-current) follows whichever panel sits on
   the viewport's centre line; rail clicks jump to a panel and sync instantly.
   ========================================================================== */
function keepTabInView(tab) {
  if (!expertiseRail || expertiseRail.scrollWidth <= expertiseRail.clientWidth + 2) return;
  const tabRect = tab.getBoundingClientRect();
  const railRect = expertiseRail.getBoundingClientRect();
  const left = expertiseRail.scrollLeft + (tabRect.left - railRect.left) - (railRect.width - tabRect.width) / 2;
  expertiseRail.scrollTo({ left: Math.max(0, left), behavior: prefersReduced() ? "auto" : "smooth" });
}

function setExpertiseAccent(panel) {
  if (!expertise || !panel) return;
  const key = panel.dataset.key || "web";
  const accent = panel.dataset.accent || "pink";
  if (
    expertise.dataset.active !== key ||
    expertise.dataset.accent !== accent ||
    !expertise.classList.contains("is-enhanced")
  ) {
    expertise.dataset.active = key;
    expertise.dataset.accent = accent;
    expertiseBlobs.forEach((blob) => blob.classList.toggle("is-active", blob.dataset.accent === accent));
    expertise.classList.add("is-enhanced");
  }
  expertiseTabs.forEach((tab) => {
    const on = tab.dataset.key === key;
    if (tab.classList.contains("is-active") === on) return;
    tab.classList.toggle("is-active", on);
    if (on) {
      tab.setAttribute("aria-current", "true");
      keepTabInView(tab);
    } else {
      tab.removeAttribute("aria-current");
    }
  });
}

// The aura/accent follows whichever panel crosses the middle of the viewport
// (scrollspy by the 50% line), so an anchored panel always owns the glow even
// though the next panel is already peeking in at the bottom of the screen.
function syncExpertiseAccent() {
  if (!panels.length) return;
  const line = window.innerHeight * 0.5;
  let current = panels[0];
  for (let i = 0; i < panels.length; i++) {
    if (panels[i].getBoundingClientRect().top <= line) current = panels[i];
    else break;
  }
  setExpertiseAccent(current);
}

function revealExpertisePanel(panel) {
  if (!panel || panel.classList.contains("is-revealed")) return;
  panel.classList.add("is-revealed");
  if (!window.gsap || prefersReduced()) {
    panel.style.opacity = "1";
    panel.style.transform = "none";
    return;
  }
  const gsap = window.gsap;
  const orb = $(".expertise-panel__orb", panel);
  const heads = $$(
    ".expertise-panel__copy > .panel__tag, .expertise-panel__copy > h3, .expertise-panel__copy > p:not(.panel__slogan)",
    panel
  );
  const items = $$(".checklist li", panel);
  const slogan = $(".panel__slogan", panel);
  const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
  tl.to(panel, { opacity: 1, y: 0, duration: 0.85, clearProps: "transform" }, 0);
  if (orb) {
    tl.fromTo(
      orb,
      { scale: 0.78, opacity: 0.25, rotate: -4 },
      { scale: 1, opacity: 1, rotate: 0, duration: 0.95, ease: "back.out(1.5)" },
      0.06
    );
  }
  if (heads.length) {
    tl.fromTo(heads, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.075 }, 0.12);
  }
  if (items.length) {
    tl.fromTo(
      items,
      { x: -14, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.45, stagger: 0.055, ease: "power2.out" },
      0.3
    );
  }
  if (slogan) tl.fromTo(slogan, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 }, 0.52);
}

/* ==========================================================================
   About phase state
   ========================================================================== */
const aboutVisual = $("#aboutVisual");
let currentPhase = null;
function setPhase(phase) {
  if (!aboutVisual || !PHASE_META[phase]) return;
  if (currentPhase === phase) return;
  currentPhase = phase;
  aboutVisual.dataset.phase = phase;
  const label = $(".story-stage__label", aboutVisual);
  if (label) {
    const span = $("span", label);
    const b = $("b", label);
    if (span) span.textContent = PHASE_META[phase].num;
    if (b) b.textContent = PHASE_META[phase].label;
  }
  $$(".pillar").forEach((p) => {
    const on = p.dataset.phase === phase;
    p.classList.toggle("is-active", on);
    if (window.gsap && !prefersReduced()) {
      if (on) {
        window.gsap.fromTo(
          p,
          { scale: 0.975, x: 0 },
          { scale: 1, x: 4, duration: 0.6, ease: "elastic.out(1, 0.55)", overwrite: "auto" }
        );
      } else {
        window.gsap.to(p, { scale: 1, x: 0, duration: 0.4, ease: "power2.out", overwrite: "auto" });
      }
    }
  });
}

function updateAboutPhase() {
  const pillars = $$(".pillar");
  if (!pillars.length) return;
  const probe = window.innerHeight * 0.58;
  let phase = "wrapped";
  for (const p of pillars) {
    if (p.getBoundingClientRect().top <= probe) phase = p.dataset.phase || phase;
  }
  setPhase(phase);
}

/* ==========================================================================
   Scroll UI — header bar state, progress bar, active nav, story phase, accent
   Bound to Lenis in motion mode and to native scroll in reduced/no-libs mode.
   ========================================================================== */
function updateScrollUI() {
  const y = window.scrollY || document.documentElement.scrollTop || 0;
  if (header) header.classList.toggle("is-scrolled", y > 24);
  if (progressBar) {
    const p = clamp(y / docMax, 0, 1);
    progressBar.style.transform = "scaleX(" + p.toFixed(4) + ")";
  }
  // active nav: last section whose top passed the probe line
  const probe = headerOffset() + window.innerHeight * 0.34;
  let current = null;
  for (const item of navSections) {
    const top = item.el.getBoundingClientRect().top;
    if (top <= probe) current = item;
  }
  if (y >= docMax - 8) current = navSections[navSections.length - 1] || current;
  navLinks.forEach((link) => {
    const on = !!current && link === current.link;
    link.classList.toggle("is-active", on);
    if (on) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  updateAboutPhase();
  syncExpertiseAccent();
}

/* ==========================================================================
   FAQ accordion — one item open at a time; collapsed panels are inert so
   hidden links can't receive keyboard focus.
   ========================================================================== */
faqItems.forEach((item) => {
  const button = $(".accordion-button", item);
  const panel = $(".accordion-panel", item);
  if (!button) return;
  const syncPanel = () => {
    if (panel) panel.toggleAttribute("inert", !item.classList.contains("is-open"));
  };
  syncPanel();
  button.addEventListener("click", () => {
    const isOpen = item.classList.contains("is-open");
    faqItems.forEach((other) => {
      if (other === item) return;
      if (other.classList.contains("is-open")) {
        other.classList.remove("is-open");
        const b = $(".accordion-button", other);
        if (b) b.setAttribute("aria-expanded", "false");
        const p = $(".accordion-panel", other);
        if (p) p.setAttribute("inert", "");
      }
    });
    item.classList.toggle("is-open", !isOpen);
    button.setAttribute("aria-expanded", String(!isOpen));
    syncPanel();
  });
});

/* ==========================================================================
   Production reel play toggle
   ========================================================================== */
const reelToggle = $("[data-reel-toggle]");
if (reelToggle) {
  reelToggle.addEventListener("click", () => {
    const card = reelToggle.closest(".bento--feature");
    if (!card) return;
    const playing = card.classList.toggle("is-playing");
    reelToggle.setAttribute("aria-pressed", String(playing));
    reelToggle.setAttribute("aria-label", playing ? "Pause brand reel preview" : "Play brand reel preview");
  });
}

/* ==========================================================================
   Contact form — validation, endpoint POST or WhatsApp/SMS handoff
   ========================================================================== */
function setStatus(type, html) {
  if (!formStatus) return;
  formStatus.className = "alert is-visible is-" + type;
  formStatus.innerHTML = html;
}
function clearStatus() {
  if (!formStatus) return;
  formStatus.className = "alert";
  formStatus.innerHTML = "";
}
function fieldWrap(input) {
  return input ? input.closest(".field") : null;
}
function markError(input, message) {
  const wrap = fieldWrap(input);
  if (!wrap) return;
  wrap.classList.add("has-error");
  input.setAttribute("aria-invalid", "true");
  wrap.classList.remove("is-shaking");
  // restart shake animation
  void wrap.offsetWidth;
  wrap.classList.add("is-shaking");
  const fb = $(".invalid-feedback", wrap);
  if (fb && message) fb.textContent = message;
}
function clearError(input) {
  const wrap = fieldWrap(input);
  if (!wrap) return;
  wrap.classList.remove("has-error", "is-shaking");
  input.removeAttribute("aria-invalid");
}
function validateForm() {
  const name = $("#name", form);
  const phone = $("#phone", form);
  const email = $("#email", form);
  const service = $("#service", form);
  const message = $("#message", form);
  const errors = [];

  if (!name.value.trim() || name.value.trim().length < 2) {
    markError(name, "Please enter your name.");
    errors.push(name);
  } else clearError(name);

  const digits = phone.value.replace(/\D/g, "");
  if (phone.value.trim() && digits.length < 7) {
    markError(phone, "Please enter a valid phone number.");
    errors.push(phone);
  } else clearError(phone);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
  if (!emailOk) {
    markError(email, "Please enter a valid email address.");
    errors.push(email);
  } else clearError(email);

  if (!service.value) {
    markError(service, "Please choose a service.");
    errors.push(service);
  } else clearError(service);

  if (message.value.trim().length < 10) {
    markError(message, "Please tell us a little more (10+ characters).");
    errors.push(message);
  } else clearError(message);

  return errors;
}

function burstConfetti(anchor) {
  if (prefersReduced() || !anchor) return;
  const rect = anchor.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ["#ff78b0", "#ffe074", "#75e8e0", "#c1a9ff", "#c8eb85", "#ff998e", "#fff3d6"];
  for (let i = 0; i < 28; i++) {
    const bit = document.createElement("i");
    const ang = Math.random() * Math.PI * 2;
    const dist = 70 + Math.random() * 160;
    bit.style.cssText =
      "position:fixed;left:" + cx + "px;top:" + cy + "px;width:" + (5 + Math.random() * 6) + "px;height:" +
      (9 + Math.random() * 9) + "px;border-radius:" + (i % 3 === 0 ? "50%" : "2px") +
      ";background:" + colors[i % colors.length] + ";z-index:2500;pointer-events:none;box-shadow:0 2px 6px rgba(2,7,20,.3);" +
      "--cx:" + Math.cos(ang) * dist + "px;--cy:" + (Math.sin(ang) * dist + 120) + "px;--cr:" + (Math.random() * 900 - 450) +
      "deg;animation:confetti-fall " + (0.9 + Math.random() * 0.6) + "s cubic-bezier(.2,.6,.3,1) forwards";
    document.body.appendChild(bit);
    window.setTimeout(() => bit.remove(), 1700);
  }
}

if (form) {
  $$(".form-control", form).forEach((input) => {
    const evt = input.tagName === "SELECT" ? "change" : "input";
    input.addEventListener(evt, () => clearError(input));
    input.addEventListener("blur", () => {
      if (input.hasAttribute("required") && input.value.trim()) clearError(input);
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearStatus();
    const errors = validateForm();
    if (errors.length) {
      setStatus("error", "Almost there — please check the highlighted fields above and try again.");
      errors[0].focus();
      return;
    }

    const submitBtn = $("button[type='submit']", form);
    const data = {
      name: $("#name", form).value.trim(),
      phone: $("#phone", form).value.trim(),
      email: $("#email", form).value.trim(),
      service: $("#service", form).value,
      message: $("#message", form).value.trim()
    };
    const endpoint = (form.dataset.endpoint || "").trim();
    const first = data.name.split(" ")[0] || "there";

    const finish = (ok, html) => {
      setStatus(ok ? "success" : "error", html);
      if (submitBtn) {
        submitBtn.classList.remove("is-sending");
        submitBtn.removeAttribute("disabled");
        submitBtn.removeAttribute("aria-busy");
      }
    };

    if (submitBtn) {
      submitBtn.classList.add("is-sending");
      submitBtn.setAttribute("disabled", "");
      submitBtn.setAttribute("aria-busy", "true");
    }

    if (endpoint) {
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data)
      })
        .then((res) => {
          if (!res.ok) throw new Error("Request failed: " + res.status);
          return res;
        })
        .then(() => {
          finish(
            true,
            "Thanks, " + first + "! Your message is on its way — we’ll get back to you within one business day. Prefer to talk now? Call <a href=\"tel:+15879362194\">(587) 936-2194</a>."
          );
          burstConfetti(submitBtn);
          form.reset();
        })
        .catch(() => {
          finish(
            false,
            "We couldn’t send that just now. Please try again, call <a href=\"tel:+15879362194\">(587) 936-2194</a>, or <a href=\"https://wa.me/15879362194\" target=\"_blank\" rel=\"noopener\">message us on WhatsApp</a>."
          );
        });
      return;
    }

    // No endpoint configured: hand off to WhatsApp with everything pre-filled.
    const lines = [
      "Hi Candy Graphics, I'd like to talk about a project.",
      "",
      "Name: " + data.name,
      "Email: " + data.email,
      data.phone ? "Phone: " + data.phone : null,
      "Service: " + data.service,
      "",
      data.message
    ].filter((l) => l !== null);
    const waUrl = "https://wa.me/15879362194?text=" + encodeURIComponent(lines.join("\n"));
    let opened = null;
    try {
      opened = window.open(waUrl, "_blank", "noopener");
    } catch (err) {
      opened = null;
    }
    window.setTimeout(() => {
      if (opened) {
        finish(
          true,
          "Thanks, " + first + "! WhatsApp should now be open with your message ready to send. If it didn’t open, <a href=\"" +
            waUrl + "\" target=\"_blank\" rel=\"noopener\">tap here</a>, text <a href=\"sms:+15879362194\">(587) 936-2194</a>, or call us."
        );
        burstConfetti(submitBtn);
        form.reset();
      } else {
        finish(
          true,
          "Your message is ready — <a href=\"" + waUrl + "\" target=\"_blank\" rel=\"noopener\">send it on WhatsApp</a> or text us at <a href=\"sms:+15879362194\">(587) 936-2194</a>. We’ll reply within one business day."
        );
        burstConfetti(submitBtn);
      }
    }, 120);
  });
}

/* Year */
const yearEl = $("#year");
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

/* ==========================================================================
   CTA rising sprinkles (generated once)
   ========================================================================== */
function buildCtaSprinkles() {
  const host = $("#ctaSprinkles");
  if (!host || host.childElementCount) return;
  const colors = ["#ff78b0", "#ffe074", "#75e8e0", "#c1a9ff", "#c8eb85", "#ff998e", "#fff3d6"];
  const count = 26;
  for (let i = 0; i < count; i++) {
    const s = document.createElement("i");
    const round = i % 4 === 0;
    s.className = "cta__sprinkle" + (round ? " cta__sprinkle--round" : "");
    s.style.setProperty("--x", (3 + Math.random() * 94).toFixed(2) + "%");
    s.style.setProperty("--b", (-4 + Math.random() * 12).toFixed(2) + "%");
    s.style.setProperty("--s", (0.42 + Math.random() * 0.55).toFixed(2) + "rem");
    s.style.setProperty("--c", colors[i % colors.length]);
    s.style.setProperty("--d", (5.5 + Math.random() * 5.5).toFixed(2) + "s");
    s.style.setProperty("--dl", (-Math.random() * 7).toFixed(2) + "s");
    s.style.setProperty("--dx", (Math.random() * 120 - 60).toFixed(0) + "px");
    s.style.setProperty("--rot", (Math.random() * 520 - 260).toFixed(0) + "deg");
    s.style.setProperty("--o", (0.55 + Math.random() * 0.4).toFixed(2));
    host.appendChild(s);
  }
}

/* ==========================================================================
   MOUNT
   ========================================================================== */
(async function init() {
  const hasLibs =
    typeof window.gsap !== "undefined" &&
    typeof window.ScrollTrigger !== "undefined" &&
    typeof window.Lenis !== "undefined";
  const reduced = prefersReduced();

  // Always-on widgets (accordion, form, menu) are already bound above.
  buildCtaSprinkles();
  setPhase("wrapped");
  setExpertiseAccent(panels[0]);
  panels.forEach((panel) => {
    if (reduced || !hasLibs) panel.classList.add("is-revealed");
  });

  if (reduced || !hasLibs) {
    root.classList.add(reduced ? "is-reduced" : "no-motion");
    const pv = $("#printingVisual");
    if (pv) pv.classList.add("is-live");
    $$(".reveal").forEach((el) => el.classList.add("is-revealed"));
    $$(".expertise-panel").forEach((el) => {
      el.classList.add("is-revealed");
      el.style.opacity = "1";
      el.style.transform = "none";
    });
    $$(".why-card").forEach((el) => el.classList.add("is-revealed"));
    const proc = $(".process");
    if (proc) proc.classList.add("is-revealed");
    // Content stays fully readable: no 3D unwraps, no scroll scrubbing.
    // Static widgets still need scroll UI (header bar, progress, nav, story
    // phase, expertise accent), so drive them from native scroll.
    refreshDocMax();
    updateScrollUI();
    let ticking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          updateScrollUI();
        });
      },
      { passive: true }
    );
    window.addEventListener("resize", () => {
      refreshDocMax();
      updateScrollUI();
    });
    window.addEventListener("load", () => {
      refreshDocMax();
      updateScrollUI();
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        refreshDocMax();
        updateScrollUI();
      }).catch(() => {});
    }
    return;
  }

  const { gsap, ScrollTrigger, Lenis } = window;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  // Expertise panels start hidden (CSS) until their scroll trigger reveals them.
  if (panels.length) gsap.set(panels, { opacity: 0, y: 46 });

  /* ---------- Optional WebGL modules (each fails soft) ---------- */
  let createCandyScene = null;
  let mountServiceIcons = null;
  let mountPanelIcons = null;
  try {
    ({ createCandyScene } = await import("./candy3d.js"));
  } catch (err) {
    console.warn("[scroll-reveal] candy3d module failed:", err);
  }
  try {
    ({ mountServiceIcons, mountPanelIcons } = await import("./icons3d.js"));
  } catch (err) {
    console.warn("[scroll-reveal] icons3d module failed:", err);
  }

  /* ---------- Hero 3D candy ---------- */
  let candy = null;
  if (createCandyScene) {
    const canvas = $("#heroCanvas");
    candy = createCandyScene(canvas, {
      onSource(source) {
        if (heroVisual) heroVisual.dataset.candySource = source;
      }
    });
  }
  if (heroVisual) {
    heroVisual.classList.toggle("has-webgl", !!candy);
    if (candy) heroVisual.dataset.candySource = candy.source;
  }
  root.classList.toggle("hero-has-3d", !!candy);

  /* ---------- Service card icons + lazy Expertise panel icons ---------- */
  const iconCtl = mountServiceIcons ? mountServiceIcons() : null;
  const panelIcons = mountPanelIcons ? mountPanelIcons() : null;

  /* ======================================================================
     LENIS SMOOTH SCROLL
     ====================================================================== */
  const lenis = new Lenis({
    duration: 1.1,
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1.6,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
  });
  window.__lenis = lenis;
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Smooth-scroll bridge used by the top-level anchor handler. Jumps to an
  // Expertise panel also account for the sticky rail so the panel title is
  // never tucked underneath it.
  function scrollToTarget(target) {
    if (!target) return;
    if (target === hero || target.id === "top") {
      lenis.scrollTo(0, { duration: 1.25 });
      return;
    }
    let offset = -headerOffset();
    if (target.classList.contains("expertise-panel")) {
      const railH = expertiseRail ? expertiseRail.offsetHeight + 16 : 0;
      offset = -(headerOffset() + railH);
      // Jump from the panel's LAYOUT position, not its transformed box: an
      // unrevealed panel sits 46px lower under translateY until its reveal
      // timeline runs, which would otherwise leave the panel tucked up behind
      // the sticky rail after the jump.
      let layoutTop = target.getBoundingClientRect().top + window.scrollY;
      const tf = window.getComputedStyle(target).transform;
      if (tf && tf !== "none" && typeof window.DOMMatrixReadOnly === "function") {
        try {
          layoutTop -= new window.DOMMatrixReadOnly(tf).m42;
        } catch (err) {
          /* ignore */
        }
      }
      lenis.scrollTo(Math.max(0, Math.round(layoutTop + offset)), { duration: 1.25 });
      return;
    }
    lenis.scrollTo(target, { offset, duration: 1.25 });
  }
  window.__candyScrollTo = (target, href) => {
    if (target && target.classList.contains("expertise-panel")) {
      // Instant feedback for rail / deep-link jumps; scrollspy keeps it in sync.
      setExpertiseAccent(target);
      revealExpertisePanel(target);
    }
    scrollToTarget(target);
    if (history.replaceState) history.replaceState(null, "", href);
  };

  /* ======================================================================
     HEADER, PROGRESS BAR, ACTIVE NAV (shared updateScrollUI, Lenis-bound)
     ====================================================================== */
  refreshDocMax();
  updateScrollUI();
  lenis.on("scroll", updateScrollUI);
  window.addEventListener("resize", () => {
    refreshDocMax();
    updateScrollUI();
  });

  /* ======================================================================
     HERO ENTRANCE (active opening — content surfaces immediately)
     ====================================================================== */
  const titleLines = $$(".hero__line > span");
  const caret = $(".hero__caret");
  const intro = gsap.timeline({ defaults: { ease: "power3.out" }, delay: 0.05 });
  intro
    .fromTo(".hero__eyebrow", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 }, 0)
    .fromTo(
      titleLines,
      { clipPath: "inset(0 100% 0 0)", y: "0.1em" },
      { clipPath: "inset(0 0% 0 0)", y: "0em", duration: 0.62, ease: "power2.out", stagger: 0.13 },
      0.1
    )
    .to(".hero__title .text-candy", { backgroundPosition: "100% 0%", duration: 1.6, ease: "power1.inOut" }, 0.1)
    .fromTo(".hero__lead", { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.65 }, 0.55)
    .fromTo(
      ".hero__actions > *",
      { y: 20, opacity: 0, scale: 0.96 },
      { y: 0, opacity: 1, scale: 1, duration: 0.6, stagger: 0.08, ease: "back.out(1.5)" },
      0.68
    )
    .fromTo(
      ".hero__meta li",
      { y: 16, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, stagger: 0.07 },
      0.82
    )
    .call(
      () => {
        if (caret) caret.classList.add("is-typing");
      },
      null,
      1.02
    );

  /* ======================================================================
     HERO SCROLL SCRUB — the wrapper is sealed around the hidden logo at
     load. Scrolling unwraps it, the logo is revealed inside, the wrapper
     dissolves completely (logo only), then the logo flies into the header.
     Every state is derived from scroll progress, so it reverses cleanly.
     ====================================================================== */
  const flightGeo = { startX: 0, startY: 0, endX: 0, endY: 0, fw: 1, fh: 1, endScale: 0.5, ready: false };
  const accumulateCenter = (el) => {
    let x = 0;
    let y = 0;
    let n = el;
    while (n) {
      x += n.offsetLeft || 0;
      y += n.offsetTop || 0;
      n = n.offsetParent;
    }
    return { x: x + (el.offsetWidth || 0) / 2, y: y + (el.offsetHeight || 0) / 2 };
  };
  function measureFlight() {
    if (!flight) return;
    const canvas = $("#heroCanvas") || heroVisual;
    if (!canvas || !headerBrand) return;
    const sc = accumulateCenter(canvas);
    const hc = accumulateCenter(headerBrand);
    const fw = flight.offsetWidth || 460;
    const fh = flight.offsetHeight || 110;
    const targetW = headerBrand.offsetWidth || 200;
    flightGeo.fw = fw;
    flightGeo.fh = fh;
    // The logo starts dead-centre on the 3D wrapper, where it is revealed.
    flightGeo.startX = sc.x;
    flightGeo.startY = sc.y + (window.innerWidth < 900 ? -6 : 2);
    flightGeo.endX = hc.x;
    flightGeo.endY = hc.y;
    flightGeo.endScale = clamp(targetW / fw, 0.3, 0.75);
    flightGeo.ready = true;
  }

  const heroCanvasEl = $("#heroCanvas");
  const heroState = { open: -1, settled: null, openCls: null, goneCls: null };
  function applyHeroProgress(p) {
    const prog = clamp(p, 0, 1);

    // 1) Wrapper peels open over p 0.02 → 0.60. Inside candy3d the last
    //    stretch (open 0.62 → 0.98) shrinks and spins every part away.
    const open = smoothstep(0.02, 0.6, prog);
    if (candy) {
      candy.setOpen(open);
      candy.setScroll(prog);
    }
    if (heroVisual) {
      const vanish = smoothstep(0.8, 1, open);
      heroVisual.style.setProperty("--unwrap", open.toFixed(4));
      heroVisual.style.setProperty("--vanish", vanish.toFixed(4));
      const openCls = open > 0.26;
      const goneCls = open > 0.985;
      if (openCls !== heroState.openCls) {
        heroState.openCls = openCls;
        heroVisual.classList.toggle("is-open", openCls);
        if (hero) hero.classList.toggle("is-open", openCls);
      }
      if (goneCls !== heroState.goneCls) {
        heroState.goneCls = goneCls;
        heroVisual.classList.toggle("is-unwrapped", goneCls);
        if (hero) hero.classList.toggle("is-unwrapped", goneCls);
      }
    }
    if (heroCanvasEl) heroCanvasEl.style.opacity = (1 - smoothstep(0.86, 0.995, open)).toFixed(3);

    // 2) Logo fades/scales in at the centre as the wrapper opens.
    const logoIn = smoothstep(0.08, 0.46, open);

    // 3) Logo-only hold (p ≈ 0.60 → 0.68), then flight into the header brand.
    const flyT = easeInOutCubic(clamp((prog - 0.68) / 0.28, 0, 1));
    const settled = flyT > 0.985;
    const lift = window.innerWidth < 900 ? 26 : 54;
    const cx = lerp(flightGeo.startX, flightGeo.endX, flyT);
    const cy =
      lerp(flightGeo.startY + (1 - logoIn) * 16, flightGeo.endY, flyT) -
      Math.sin(flyT * Math.PI) * lift;
    const s = lerp(lerp(0.72, 1, logoIn), flightGeo.endScale, flyT);

    if (flight && flightGeo.ready) {
      const visible = logoIn > 0.002 && !settled;
      gsap.set(flight, {
        x: cx - flightGeo.fw / 2,
        y: cy - flightGeo.fh / 2,
        scale: s,
        opacity: settled ? 0 : logoIn
      });
      flight.style.visibility = visible ? "visible" : "hidden";
    }

    if (settled !== heroState.settled) {
      heroState.settled = settled;
      if (header) header.classList.toggle("is-logo-settled", settled);
    }
    heroState.open = open;
    if (caret) caret.classList.toggle("is-typing", prog < 0.06);
  }

  measureFlight();
  applyHeroProgress(0);

  const heroTrigger = ScrollTrigger.create({
    trigger: hero,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self) => applyHeroProgress(self.progress),
    onRefresh: (self) => applyHeroProgress(self.progress)
  });

  /* ======================================================================
     GENERIC REVEALS (opacity + lift, staggered per element)
     ====================================================================== */
  $$(".reveal").forEach((el) => {
    const delay = Math.max(0, parseFloat(el.dataset.delay || "0")) * 0.08;
    gsap.set(el, { opacity: 0, y: 34 });
    ScrollTrigger.create({
      trigger: el,
      start: "top 90%",
      once: true,
      onEnter: () => {
        el.classList.add("is-revealed");
        gsap.to(el, {
          opacity: 1,
          y: 0,
          duration: 0.9,
          delay,
          ease: "power3.out",
          overwrite: true,
          clearProps: "transform"
        });
      }
    });
  });

  /* ======================================================================
     EXPERTISE — each of the 7 panels fades up on scroll entry with its own
     accent aura and 3D icon (no clicks, no keyboard switching needed)
     ====================================================================== */
  function setupExpertisePanel(panel) {
    const trigger = ScrollTrigger.create({
      trigger: panel,
      start: "top 74%",
      end: "bottom 26%",
      onToggle: (self) => {
        if (!self.isActive) return;
        revealExpertisePanel(panel);
      }
    });
    // Page opened/refreshed already inside this panel → reveal it right away.
    const rect = panel.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.74 && rect.bottom > 0) {
      revealExpertisePanel(panel);
    }
    return trigger;
  }
  if (panels.length) {
    setExpertiseAccent(panels[0]);
    syncExpertiseAccent();
    ScrollTrigger.create({
      trigger: expertise || panels[0].parentElement || panels[0],
      start: "top bottom",
      end: "bottom top",
      onUpdate: syncExpertiseAccent,
      onRefresh: syncExpertiseAccent
    });
  }
  panels.forEach(setupExpertisePanel);

  // Comparison strike-through + process line
  $$(".why-card").forEach((card) => {
    ScrollTrigger.create({
      trigger: card,
      start: "top 82%",
      once: true,
      onEnter: () => card.classList.add("is-revealed")
    });
  });
  const processEl = $(".process");
  if (processEl) {
    ScrollTrigger.create({
      trigger: processEl,
      start: "top 82%",
      once: true,
      onEnter: () => processEl.classList.add("is-revealed")
    });
  }

  // Gift box gentle scroll tilt
  const gift = $(".gift3d");
  if (gift) {
    gsap.to(gift, {
      y: -18,
      ease: "none",
      scrollTrigger: { trigger: gift, start: "top bottom", end: "bottom top", scrub: 0.6 }
    });
  }

  /* ======================================================================
     ABOUT — Wrapped → Unwrapped → Tasted, synced to pillar scroll
     ====================================================================== */
  const pillars = $$(".pillar");
  if (pillars.length) {
    ScrollTrigger.create({
      trigger: pillars[0].closest(".about") || pillars[0],
      start: "top bottom",
      end: "bottom top",
      onUpdate: updateAboutPhase,
      onRefresh: updateAboutPhase
    });
    updateAboutPhase();
  }

  /* ======================================================================
     SERVICE CARDS — pointer tilt (the 3D icons add pop/glow on hover)
     ====================================================================== */
  $$(".service-card").forEach((card) => {
    const inner = $(".service-card__inner", card);
    if (!inner) return;
    const onMove = (e) => {
      const r = card.getBoundingClientRect();
      const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      inner.style.setProperty("--ry", (nx * 7).toFixed(2) + "deg");
      inner.style.setProperty("--rx", (-ny * 6).toFixed(2) + "deg");
    };
    const reset = () => {
      inner.style.setProperty("--rx", "0deg");
      inner.style.setProperty("--ry", "0deg");
    };
    card.addEventListener("pointermove", onMove, { passive: true });
    card.addEventListener("pointerleave", reset, { passive: true });
    card.addEventListener("focus", reset);
    card.addEventListener("blur", reset);
  });

  /* ======================================================================
     PRODUCTION — reel bar vars + card stagger
     ====================================================================== */
  const reel = $(".reel");
  if (reel) {
    $$(".reel__bars i", reel).forEach((bar, i) => {
      bar.style.setProperty("--dl", (-(i % 7) * 0.09).toFixed(2) + "s");
    });
  }

  /* ======================================================================
     PRINTING — layers slide out, box opens, doorstep badge pops
     ====================================================================== */
  const printingVisual = $("#printingVisual");
  if (printingVisual) {
    ScrollTrigger.create({
      trigger: printingVisual,
      start: "top 74%",
      once: true,
      onEnter: () => printingVisual.classList.add("is-live")
    });
  }

  /* ======================================================================
     PROOF — stat count-ups
     ====================================================================== */
  $$(".stat__num[data-total]").forEach((numEl) => {
    const total = parseInt(numEl.dataset.total, 10);
    const suffix = numEl.dataset.suffix || "";
    if (!isFinite(total)) return;
    const from = total === 2025 ? 1995 : Math.max(0, total - 9);
    const state = { v: from };
    numEl.textContent = from + suffix;
    ScrollTrigger.create({
      trigger: numEl,
      start: "top 86%",
      once: true,
      onEnter: () => {
        gsap.to(state, {
          v: total,
          duration: total === 2025 ? 1.6 : 1.35,
          ease: "power2.out",
          onUpdate: () => {
            numEl.textContent = String(Math.round(state.v)) + suffix;
          },
          onComplete: () => {
            numEl.textContent = String(total) + suffix;
            gsap.fromTo(
              numEl,
              { scale: 1.1 },
              { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.5)", overwrite: true }
            );
          }
        });
      }
    });
  });

  /* ======================================================================
     REFRESH LIFECYCLE (fonts, load, resize, bfcache)
     ====================================================================== */
  let refreshTimer = 0;
  const scheduleRefresh = () => {
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => {
      measureFlight();
      refreshDocMax();
      ScrollTrigger.refresh();
      applyHeroProgress(heroTrigger.progress);
      if (iconCtl) iconCtl.refresh();
      if (panelIcons) panelIcons.refresh();
    }, 140);
  };
  window.addEventListener("load", scheduleRefresh);
  window.addEventListener("resize", scheduleRefresh);
  window.addEventListener("orientationchange", scheduleRefresh);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleRefresh).catch(() => {});
  }
  // Re-measure once layout settles after first paint
  requestAnimationFrame(() => {
    measureFlight();
    ScrollTrigger.refresh();
    applyHeroProgress(heroTrigger.progress);
  });

  // Pause 3D loops when tab hidden (candy handles this itself; icons share ticker)
  document.addEventListener("visibilitychange", () => {
    if (!candy) return;
    candy.setActive(!document.hidden);
  });

  root.classList.add("is-motion-ready");
})().catch((err) => {
  console.error("[scroll-reveal] init failed:", err);
  // Never leave content hidden if orchestration fails: fall back to the
  // static layout and keep the lightweight scroll UI alive.
  root.classList.remove("is-motion-ready");
  root.classList.add("no-motion");
  $$(".reveal, .expertise-panel, .why-card, .process").forEach((el) => {
    el.classList.add("is-revealed");
    el.style.opacity = 1;
    el.style.transform = "none";
  });
  const pv = $("#printingVisual");
  if (pv) pv.classList.add("is-live");
  try {
    refreshDocMax();
    updateScrollUI();
    window.addEventListener("scroll", () => requestAnimationFrame(updateScrollUI), { passive: true });
  } catch (e2) {
    /* ignore */
  }
});

