/* ==========================================================================
   Candy Graphics — intro.js
   The unwrap: a click/key/scroll controlled Three.js moment. The intro's
   canvas is reparented into the hero stage at the end of a FLIP-style
   handoff, so the very same candy the visitor opened becomes the hero piece.
   Everything degrades to the static illustration if WebGL or motion is off.
   ========================================================================== */

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

const root = document.documentElement;
const intro = $("#intro");
const introOpen = $("#introOpen");
const introSkip = $("#introSkip");
const introStage = $("#introStage");
const introStatus = $("#introStatus");
const heroStage = $("#heroStage");
const heroSection = $("#top");
const header = $("#siteHeader");
const mainEl = $("#main");
const footerEl = $("#siteFooter");
const navScrim = $("#navScrim");

if (intro && introOpen && introSkip && introStage && heroStage) {
  init();
}

function init() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const can3D = supportsWebGL() && !prefersReduced.matches;

  let phase = "idle"; // idle | loading | sealed | opening | holding | revealing | done
  let introToken = 0;
  let introActive = false;
  let scene = null;
  let liveCanvas = null;
  let sceneModulePromise = null;
  let heroIO = null;
  let disposeTimer = 0;
  let heroCreating = false;
  let heroCreateToken = 0;
  let timers = [];
  let lastFocused = null;
  let touchStartY = null;

  /* ---------- Small helpers ---------- */
  function armTimeout(fn, ms) {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
  }
  function setStatus(text) {
    if (introStatus) introStatus.textContent = text;
  }
  function loadSceneModule() {
    if (!sceneModulePromise) sceneModulePromise = import("./candy-scene.js");
    return sceneModulePromise;
  }
  function supportsWebGL() {
    try {
      const test = document.createElement("canvas");
      const gl = test.getContext("webgl2") || test.getContext("webgl") || test.getContext("experimental-webgl");
      if (!gl) return false;
      const lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      return true;
    } catch (err) {
      return false;
    }
  }
  function jumpToTop() {
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = prev;
  }
  function setPageInert(on) {
    const targets = [$(".skip-link"), header, mainEl, footerEl, navScrim].filter(Boolean);
    for (const el of targets) {
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    }
  }
  function lockScroll(on) {
    root.classList.toggle("intro-lock", on);
  }
  function focusMain() {
    if (!mainEl) return;
    mainEl.setAttribute("tabindex", "-1");
    mainEl.style.outline = "none";
    try {
      mainEl.focus({ preventScroll: true });
    } catch (err) {
      mainEl.focus();
    }
    mainEl.addEventListener(
      "blur",
      () => {
        mainEl.removeAttribute("tabindex");
        mainEl.style.outline = "";
      },
      { once: true }
    );
  }
  function resetIntroStage() {
    if (!introStage) return;
    introStage.removeAttribute("style");
  }
  function removeIntroCanvas() {
    if (!introStage) return;
    $$("canvas", introStage).forEach((c) => {
      if (c !== liveCanvas) c.remove();
    });
    if (liveCanvas && introStage.contains(liveCanvas)) {
      // Only remove canvases that were created for an intro that never handed off.
      liveCanvas.remove();
    }
  }

  function placeReplayState() {
    $$("[data-replay-intro]").forEach((btn) => {
      btn.hidden = !can3D;
      if (!can3D) btn.setAttribute("aria-disabled", "true");
    });
  }

  /* ======================================================================
     Hero scene lifecycle
     ====================================================================== */
  function onContextLost() {
    // Let the page fall back gracefully to the illustration.
    if (introActive) {
      bypassIntro();
      return;
    }
    disposeHeroScene();
  }

  function disposeHeroScene() {
    window.clearTimeout(disposeTimer);
    disposeTimer = 0;
    if (scene) {
      scene.dispose();
      scene = null;
    }
    if (liveCanvas && liveCanvas.isConnected) liveCanvas.remove();
    liveCanvas = null;
    if (heroStage) heroStage.classList.remove("has-3d");
  }

  function observeHero() {
    if (!can3D) return;
    if (!("IntersectionObserver" in window)) {
      createHeroScene();
      return;
    }
    if (heroIO) heroIO.disconnect();
    heroIO = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (introActive) return;
        if (entry.isIntersecting) {
          window.clearTimeout(disposeTimer);
          disposeTimer = 0;
          if (scene && heroStage.classList.contains("has-3d")) scene.setActive(true);
          else createHeroScene();
        } else if (scene) {
          scene.setActive(false);
          window.clearTimeout(disposeTimer);
          disposeTimer = window.setTimeout(() => {
            if (!introActive && scene) disposeHeroScene();
          }, 5000);
        }
      },
      { rootMargin: "140px" }
    );
    heroIO.observe(heroStage);
  }

  async function createHeroScene() {
    if (!can3D || introActive || heroCreating) return;
    if (scene && heroStage.classList.contains("has-3d")) {
      scene.setActive(true);
      return;
    }
    heroCreating = true;
    const token = ++heroCreateToken;
    try {
      const { createCandyScene } = await loadSceneModule();
      if (token !== heroCreateToken || introActive) return;
      if (scene) return;
      const placeholder = heroStage.querySelector("#heroCanvas");
      if (placeholder) placeholder.remove();
      const canvas = document.createElement("canvas");
      canvas.className = "hero__canvas";
      canvas.id = "heroCanvas";
      canvas.setAttribute("aria-hidden", "true");
      heroStage.appendChild(canvas);
      liveCanvas = canvas;
      scene = createCandyScene(canvas, { onLost: onContextLost });
      scene.setMode("hero");
      scene.resize();
      scene.setHeroIdle();
      const rect = heroStage.getBoundingClientRect();
      const vh = window.innerHeight || 0;
      const near = rect.bottom > -160 && rect.top < vh + 160;
      scene.setActive(near);
      void canvas.offsetWidth;
      heroStage.classList.add("has-3d");
    } catch (err) {
      console.info("[candy] 3D hero unavailable; showing the static illustration instead.", err);
      if (liveCanvas && liveCanvas.isConnected) liveCanvas.remove();
      liveCanvas = null;
      if (scene) {
        scene.dispose();
        scene = null;
      }
      heroStage.classList.remove("has-3d");
    } finally {
      heroCreating = false;
    }
  }

  function startHeroDirect() {
    if (!can3D) return;
    observeHero();
  }

  /* ======================================================================
     Intro: arming, opening, revealing, handoff
     ====================================================================== */
  function setInertForIntro(on) {
    setPageInert(on);
    lockScroll(on);
  }

  function armIntro() {
    if (!can3D) return;
    if (introActive) return;
    clearTimers();
    const token = ++introToken;
    phase = "loading";
    introActive = true;
    lastFocused = document.activeElement;
    root.classList.add("intro-handoff");
    document.dispatchEvent(new CustomEvent("cg:intro-open"));

    // Stop the hero scene and return to the very top so the handoff target is
    // the hero, even when replay was pressed from the footer.
    heroCreateToken++;
    disposeHeroScene();
    jumpToTop();

    intro.hidden = false;
    intro.classList.remove("is-opening", "is-revealing", "is-skipping", "is-visible");
    resetIntroStage();
    const canvas = ensureIntroCanvas();
    liveCanvas = canvas;
    scene = null;
    setInertForIntro(true);
    intro.classList.add("is-loading");
    setStatus("Loading the unwrap…");
    window.requestAnimationFrame(() => {
      if (token === introToken) intro.classList.add("is-visible");
      try {
        introOpen.focus({ preventScroll: true });
      } catch (err) {
        introOpen.focus();
      }
    });

    // The intro only becomes openable once BOTH the scene exists and the real
    // logo texture has settled. If the logo fails (or stalls past the timeout)
    // we bypass the intro instead of opening a wrapper with an empty core.
    let api = null;
    let logoSettled = false;
    let logoOk = false;

    function trySeal() {
      if (token !== introToken || !introActive || phase !== "loading") return;
      if (!api || !logoSettled) return;
      if (!logoOk) {
        console.info("[candy] Official logo texture unavailable; continuing without the 3D intro.");
        const doomed = api;
        api = null;
        doomed.dispose();
        bypassIntro();
        return;
      }
      scene = api;
      scene.setMode("intro");
      scene.setActive(true);
      scene.playEnter(0.95);
      intro.classList.remove("is-loading");
      phase = "sealed";
      setStatus("Ready. Open the candy to reveal the Candy Graphics logo.");
    }

    createSceneOn(canvas, (ok) => {
      if (token !== introToken || !introActive) return;
      logoSettled = true;
      logoOk = !!ok;
      trySeal();
    }).then((created) => {
      if (token !== introToken || !introActive) {
        if (created) created.dispose();
        return;
      }
      if (!created) {
        bypassIntro();
        return;
      }
      api = created;
      trySeal();
    }).catch((err) => {
      if (token !== introToken) return;
      console.info("[candy] The 3D unwrap could not start; continuing without the intro.", err);
      bypassIntro();
    });

    armTimeout(() => {
      if (token === introToken && phase === "loading" && !logoSettled) {
        logoSettled = true;
        logoOk = false;
        trySeal();
      }
    }, 5000);

    armTimeout(() => {
      if (token === introToken && phase === "loading") {
        console.info("[candy] Intro loading timed out; continuing without it.");
        bypassIntro();
      }
    }, 10000);
  }

  function ensureIntroCanvas() {
    let canvas = introStage.querySelector("#introCanvas");
    if (!canvas) {
      $$("canvas", introStage).forEach((c) => c.remove());
      canvas = document.createElement("canvas");
      canvas.id = "introCanvas";
      canvas.className = "intro__canvas";
      canvas.setAttribute("aria-hidden", "true");
      introStage.appendChild(canvas);
    }
    return canvas;
  }

  async function createSceneOn(canvas, onLogo) {
    const { createCandyScene } = await loadSceneModule();
    return createCandyScene(canvas, { onLost: onContextLost, onLogo });
  }

  function openCandy() {
    if (phase !== "sealed" || !scene) return;
    phase = "opening";
    clearTimers();
    const token = introToken;
    intro.classList.add("is-opening");
    setStatus("Unwrapping the candy…");
    let opened;
    try {
      opened = scene.playOpen();
    } catch (err) {
      opened = Promise.resolve();
    }
    Promise.resolve(opened).then(() => {
      if (token !== introToken || phase !== "opening") return;
      phase = "holding";
      setStatus("There it is — the real Candy Graphics mark, inside the wrapper.");
      armTimeout(() => {
        if (token !== introToken || phase !== "holding") return;
        beginReveal(false);
      }, 420);
    });
  }

  function skipIntro() {
    if (!introActive) return;
    if (phase === "loading") {
      // Cancel the pending scene creation and go straight to the hero.
      introToken++;
      const inflight = liveCanvas;
      liveCanvas = null;
      if (inflight && inflight.isConnected) inflight.remove();
      closeIntroNow();
      startHeroDirect();
      return;
    }
    if (phase === "sealed") {
      // Skip straight out: snap the hero to its open state and fade the veil.
      clearTimers();
      phase = "revealing";
      const token = introToken;
      intro.classList.remove("is-loading");
      intro.classList.add("is-opening");
      if (scene) scene.snapOpen();
      handoffCanvasToHero();
      intro.classList.add("is-skipping");
      setStatus("Welcome to Candy Graphics.");
      armTimeout(() => {
        if (token !== introToken) return;
        closeIntroNow();
        focusMain();
        document.dispatchEvent(new CustomEvent("cg:intro-finished"));
      }, 380);
      return;
    }
    if (phase === "opening" || phase === "holding") {
      // Fast-forward the unwrap and hand off quickly.
      beginReveal(true);
    }
  }

  function beginReveal(fast) {
    if (phase === "revealing") return;
    clearTimers();
    const token = introToken;
    phase = "revealing";
    intro.classList.remove("is-loading");
    if (scene) scene.snapOpen();
    setStatus("Welcome to Candy Graphics.");

    // Freeze the stage where it currently sits, then animate it to the hero
    // stage's inner rectangle (the canvas is absolutely inset inside the
    // hero's 2px border).
    const rect = introStage.getBoundingClientRect();
    const heroRect = heroStage.getBoundingClientRect();
    const cs = window.getComputedStyle(heroStage);
    const bl = parseFloat(cs.borderLeftWidth) || 0;
    const br = parseFloat(cs.borderRightWidth) || 0;
    const bt = parseFloat(cs.borderTopWidth) || 0;
    const bb = parseFloat(cs.borderBottomWidth) || 0;
    const target = {
      left: heroRect.left + bl,
      top: heroRect.top + bt,
      width: Math.max(40, heroRect.width - bl - br),
      height: Math.max(40, heroRect.height - bt - bb)
    };

    introStage.style.position = "fixed";
    introStage.style.zIndex = "9";
    introStage.style.left = rect.left + "px";
    introStage.style.top = rect.top + "px";
    introStage.style.width = rect.width + "px";
    introStage.style.height = rect.height + "px";
    introStage.style.margin = "0";
    introStage.style.pointerEvents = "none";

    intro.classList.add("is-revealing");
    const duration = fast ? 0.56 : 0.92;

    const finish = () => {
      if (token !== introToken || phase !== "revealing") return;
      handoffCanvasToHero();
      closeIntroNow();
      focusMain();
      document.dispatchEvent(new CustomEvent("cg:intro-finished"));
    };

    animateStage(target, duration, finish);
    // Safety net if the tween is interrupted or completed without its callback.
    armTimeout(() => {
      if (token === introToken && phase === "revealing") finish();
    }, (duration + 0.7) * 1000);
  }

  function animateStage(target, duration, done) {
    const gsap = window.gsap;
    if (gsap) {
      gsap.killTweensOf(introStage);
      gsap.to(introStage, {
        left: target.left,
        top: target.top,
        width: target.width,
        height: target.height,
        duration,
        ease: "power3.inOut",
        onComplete: done
      });
      return;
    }
    // Fallback: Web Animations API.
    try {
      const computed = window.getComputedStyle(introStage);
      const from = { left: computed.left, top: computed.top, width: computed.width, height: computed.height };
      const to = { left: target.left + "px", top: target.top + "px", width: target.width + "px", height: target.height + "px" };
      const anim = introStage.animate([from, to], {
        duration: duration * 1000,
        easing: "cubic-bezier(0.65, 0, 0.35, 1)",
        fill: "forwards"
      });
      anim.onfinish = () => {
        introStage.style.left = to.left;
        introStage.style.top = to.top;
        introStage.style.width = to.width;
        introStage.style.height = to.height;
        done();
      };
      anim.oncancel = () => done();
    } catch (err) {
      introStage.style.left = target.left + "px";
      introStage.style.top = target.top + "px";
      introStage.style.width = target.width + "px";
      introStage.style.height = target.height + "px";
      done();
    }
  }

  function handoffCanvasToHero() {
    const canvas = liveCanvas;
    if (!canvas) return;
    const placeholder = heroStage.querySelector("#heroCanvas");
    if (placeholder && placeholder !== canvas) placeholder.remove();
    canvas.removeAttribute("style");
    canvas.classList.remove("intro__canvas");
    canvas.classList.add("hero__canvas");
    canvas.id = "heroCanvas";
    heroStage.appendChild(canvas);
    resetIntroStage();
    if (scene) {
      scene.setMode("hero");
      scene.resize();
      scene.setHeroIdle();
      scene.setActive(true);
    }
    void canvas.offsetWidth;
    heroStage.classList.add("has-3d");
  }

  function closeIntroNow() {
    if (!introActive) return;
    introActive = false;
    clearTimers();
    root.classList.remove("intro-handoff");
    intro.hidden = true;
    intro.classList.remove("is-visible", "is-opening", "is-revealing", "is-skipping", "is-loading");
    resetIntroStage();
    setInertForIntro(false);
    phase = "done";
    observeHero();
  }

  function bypassIntro() {
    introToken++;
    clearTimers();
    if (scene) {
      scene.dispose();
      scene = null;
    }
    if (introActive) {
      // Remove any canvas that lives in the intro stage.
      if (liveCanvas && introStage.contains(liveCanvas)) liveCanvas.remove();
      liveCanvas = null;
      introActive = false;
      root.classList.remove("intro-handoff");
      intro.hidden = true;
      intro.classList.remove("is-visible", "is-opening", "is-revealing", "is-skipping", "is-loading");
      resetIntroStage();
      setInertForIntro(false);
      phase = "done";
    }
    startHeroDirect();
  }

  /* ---------- Focus trap ---------- */
  function trapFocus(e) {
    const focusables = $$("button:not([disabled]), a[href]", intro).filter(
      (el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !intro.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---------- Event wiring ---------- */
  intro.addEventListener("click", (e) => {
    if (e.target.closest("#introSkip")) {
      skipIntro();
      return;
    }
    if (e.target.closest("#introOpen")) {
      openCandy();
      return;
    }
    if (phase === "sealed") openCandy();
  });

  intro.addEventListener(
    "wheel",
    (e) => {
      if (phase === "sealed" && Math.abs(e.deltaY) > 8) openCandy();
    },
    { passive: true }
  );

  intro.addEventListener(
    "touchstart",
    (e) => {
      if (phase === "sealed" && e.touches && e.touches.length === 1) {
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );
  intro.addEventListener(
    "touchend",
    (e) => {
      if (phase !== "sealed" || touchStartY === null) return;
      const endY = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : touchStartY;
      if (Math.abs(endY - touchStartY) > 20) openCandy();
      touchStartY = null;
    },
    { passive: true }
  );

  document.addEventListener("keydown", (e) => {
    if (!introActive) return;
    if (e.key === "Escape") {
      e.preventDefault();
      skipIntro();
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && phase === "sealed") {
      const target = e.target;
      if (target && target.closest && target.closest("button, a, input, textarea, select")) return;
      e.preventDefault();
      openCandy();
      return;
    }
    if (e.key === "Tab") trapFocus(e);
  });

  $$("[data-replay-intro]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!can3D) return;
      if (introActive) return;
      armIntro();
    });
  });

  window.addEventListener("pagehide", () => {
    clearTimers();
    if (scene) {
      scene.dispose();
      scene = null;
    }
  });

  // If the visitor flips reduced motion on mid-session, retire the 3D piece.
  if (typeof prefersReduced.addEventListener === "function") {
    prefersReduced.addEventListener("change", () => {
      if (prefersReduced.matches) {
        if (introActive) {
          skipIntro();
        }
        disposeHeroScene();
        placeReplayState();
      }
    });
  }

  /* ---------- Start ---------- */
  placeReplayState();

  if (!can3D) {
    // Static illustration stays visible; the intro is bypassed entirely.
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const skipParam = params.has("skipintro") || params.get("intro") === "0";
  const hash = window.location.hash;
  const deepLink = Boolean(hash && hash !== "#" && hash !== "#top" && hash !== "#main");

  if (skipParam || deepLink) {
    startHeroDirect();
  } else {
    armIntro();
  }
}
