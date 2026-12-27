# The Flavour Issue — Technical Summary

Companion to `creative-direction.md` (why) and `qa-report.md` (proof). This document explains **how** the site is built, where each behaviour lives, and how to safely change it.

---

## 1. Stack and constraints

| Concern | Choice |
| --- | --- |
| Page | One static `index.html`, semantic HTML, progressive enhancement |
| Styling | Hand-written CSS (4 files, no preprocessor, no framework) |
| Behaviour | ES modules (`interactions.js`, `intro.js`, `contact-form.js`, `candy-scene.js`) + two deferred classic scripts (GSAP, ScrollTrigger) |
| 3D | Three.js `0.170.0` ES module build (`vendor/three@0.170.0/three.module.min.js`), **one** procedural scene |
| Motion | GSAP 3.12.5 + ScrollTrigger when present; CSS keyframes/transitions everywhere else; WAAPI fallback for the intro handoff |
| Fonts / icons | Self-hosted: Bricolage Grotesque variable, Plus Jakarta Sans variable, Bootstrap Icons subset (woff2) |
| Build step | None. No package.json, no bundler, no runtime network requests |
| Browser target | Evergreen Chrome / Edge / Firefox / Safari (ES modules, dynamic `import()`, `inert`, WebGL 2 for the 3D piece — Three.js r170 requires WebGL 2; anything less shows the static fallback) |

Design **"progressive enhancement via document classes"**:

| Class on `<html>` | Added by | Meaning |
| --- | --- | --- |
| `js` | Inline script in `<head>` (line 28) | Scripts can run. With JS off this class is absent and `html:not(.js)` rules keep everything visible. |
| `ui-ready` | `interactions.js` (line 17) | Interactive components initialised; CSS may now hide inactive tabs, collapsed answers, non-active print props, etc. Before this class (or with JS off) every panel/answer/prop is visible. |
| `motion-ready` | `interactions.js` (line 18, only when `prefers-reduced-motion` is not `reduce`) | Reveal pre-states (`[data-reveal]` hidden/offset) and entrance animations apply. |
| `intro-lock` | `intro.js` while the intro dialog is active | `overflow: hidden` on the page. |
| `intro-handoff` | `intro.js` from the moment the intro is armed until it closes | Hides the hero's static fallback/stickers so only the real 3D candy is visible during the unwrap. |
| `menu-open` | `interactions.js` drawer | Page scroll lock. |

Global safety net in `base.css`: `[hidden] { display: none !important; }` — the `hidden` attribute always beats component display rules (intro dialog, replay buttons, flavour panels).

---

## 2. Load order and runtime topology

```text
index.html
 ├─ inline: html.classList.add("js")
 ├─ stylesheets: candy-icons.css → tokens.css → base.css → sections.css → motion.css
 ├─ <script defer> gsap.min.js
 ├─ <script defer> ScrollTrigger.min.js
 ├─ <script type="module"> interactions.js   ─┬─ imports contact-form.js (eager)
 │                                             └─ runs on DOMContentLoaded (modules are deferred)
 └─ <script type="module"> intro.js          ── dynamic import("./candy-scene.js") when the intro is armed
                                                └─ candy-scene.js statically imports three.module.min.js
```

- Modules execute **after** deferred classic scripts, so `window.gsap` / `window.ScrollTrigger` are available to both `interactions.js` and `intro.js` in the normal case. Both modules read them defensively (`window.gsap || null`) and degrade when absent.
- `three.module.min.js` (675 KB) is only fetched when the intro needs its scene (first load with WebGL, or a direct hero start with `?skipintro` etc.). Everything below the fold (desk image, video) is lazy.
- No globals are exposed; communication between `intro.js` and `interactions.js` happens through custom events on `document`:
  - `cg:intro-open` — dispatched when the intro is armed; the drawer closes.
  - `cg:intro-finished` — dispatched after focus returns to `<main>` when the intro completes or is skipped.

---

## 3. The 3D candy — `assets/js/candy-scene.js`

### 3.1 What it builds (all procedural, zero model downloads)

| Part | Built from | Notes |
| --- | --- | --- |
| Foil shells (2) | Lathe/cylinder sections with pleats, custom vertex deformation | Textured with a canvas-generated foil texture (1024×512): strawberry→tangerine gradient with wavy vanilla, lemon and blueberry stripes; matching bump map |
| Twisted tails (2) + pinch rings | Lathe/cone/torus clusters | Pull away and rotate during peel |
| Gold band | Torus/cylinder | Counter-twists during the wind-up |
| Core + logo | Capsule/cylinder core, cream material; `logo.webp` loaded via `TextureLoader` and mapped as a planar front decal texture | The **real official logo**; its alpha contains the wordmark and spiral mark. It is occluded by the shells until they rotate away. |
| Ribbon + sprinkles | Tubes/planes + small instanced capsules/spheres | Confetti drifts and bursts outward on open |
| Environment + lights | PMREM from a procedural gradient room; key/fill/rim lights | Gives foil a glossy, toy-like highlight |

### 3.2 Pose parameters

Animation is a set of clamped scalars interpolated every frame in `applyPose()`:

- `entry` 0→1 — the candy rises and settles on arrival.
- `twist` 0→1 — tails/band wind up before the peel.
- `peel` 0→1 — shells, tails and band rotate/lift away; the core turns to face the camera, uncovering the logo.
- `cam` 0→1 — camera push-in.
- `hero` 0→1 — blend between the intro framing and the hero idle framing.
- Continuous: time-based float, slow yaw, pointer-driven tilt (`pointerX`/`pointerY` eased), sprinkle drift.

### 3.3 Public API (`createCandyScene(canvas, { onLost })`)

| Method | Behaviour |
| --- | --- |
| `setActive(bool)`, `setInView(bool)` | Gate the `requestAnimationFrame` loop; it only runs when active **and** in view **and** the tab is visible. |
| `setMode("intro" \| "hero")` | Refits the camera for the stage aspect. |
| `playEnter(duration = 0.95)` | GSAP tween of `entry` (snaps to 1 when GSAP is absent). |
| `playOpen()` → `Promise` | GSAP timeline: `entry` 0.45 s from 0; `twist` 0.62 s from 0.12 s; `peel` 1.42 s from 0.42 s; `cam` 1.58 s from 0.42 s (≈2.0 s total). Resolves when complete; snaps immediately without GSAP. |
| `snapOpen()` | Jumps pose to fully opened (used by Skip and fast-forward). |
| `reset()` | Back to sealed pose (used before `playEnter`). |
| `setHeroIdle()` | Opened pose + `hero = 1`; starts the loop. |
| `dispose()` | Cancels timeline/RAF, removes all listeners (`pointermove`, `visibilitychange`, `webglcontextlost`, `resize`), disconnects `ResizeObserver`/`IntersectionObserver`, disposes geometries, materials and textures, disposes the PMREM environment, calls `renderer.dispose()` and `renderer.forceContextLoss()`. Idempotent. |

### 3.4 Renderer and sizing

- `WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" })`, `ACESFilmicToneMapping`, exposure 1.08, sRGB output — no shadows (fake contact shadow under the candy instead).
- `resize()` measures `canvas.getBoundingClientRect()` (not the window), which is what lets the same scene survive being reparented from `#introStage` to `#heroStage` mid-handoff. DPR is capped at **1.75** (1.4 on low-power devices: `navigator.hardwareConcurrency <= 4` or viewport ≤ 720 px), and the low-power path halves the sprinkle count (12 vs 24). `ResizeObserver` on the canvas handles reflow, device rotation and handoff resizes.
- An internal `IntersectionObserver` on the canvas tracks `inView`; `visibilitychange` tracks tab visibility. `renderer.setAnimationLoop`-free custom RAF loop stops when either is false.
- WebGL context loss: `onLost` callback → intro active ⇒ bypass the intro; otherwise `disposeHeroScene()` so the static fallback shows.

---

## 4. Intro choreography — `assets/js/intro.js`

### 4.1 State machine

```text
idle → loading → sealed → opening → holding → revealing → done
         │         │         │          │
         └─────────┴─────────┴──────────┴──► (skip) → revealing/done or direct hero start
```

- Every async continuation captures `introToken`; bumping the token invalidates pending promises/timers, so a Skip can never be overwritten by a late scene-creation promise or GSAP completion.
- All timers go through `armTimeout` and are cleared on every transition (`clearTimers`).
- **`armIntro()`** (also used by replay): sets `phase = "loading"`, bumps `introToken`, adds `intro-handoff` to `<html>`, dispatches `cg:intro-open` (the drawer closes), bumps `heroCreateToken` and disposes any live hero scene, and jumps to the top so the hero is always the handoff target. It reveals the intro (`hidden = false`, `is-visible` on the next frame), makes the page inert + locks scroll, shows the loading state (`is-loading`, status “Loading the unwrap…”), focuses `#introOpen`, dynamically imports `candy-scene.js`, creates the scene on a fresh `#introCanvas`, sets mode `intro`, calls `playEnter(0.95)`, removes `is-loading`, sets `phase = "sealed"`, and announces readiness. A 10 s timeout bypasses the intro if it is still loading.
- **`openCandy()`** (sealed only): adds `is-opening` (CSS fades decor/copy/skip and reveals the stage), announces “Unwrapping the candy…”, awaits `scene.playOpen()`, then `phase = "holding"`, announces the reveal, and after **420 ms** calls `beginReveal(false)`.
- **`beginReveal(fast)`**: adds `is-revealing`, calls `scene.snapOpen()`, hands the canvas to the hero stage, waits for the bounds tween, then `closeIntroNow()`.
- **`skipIntro()`**:
  - `loading`: invalidate token, remove the pending canvas, close the intro immediately, start hero directly.
  - `sealed`: `snapOpen()`, hand off the canvas, add `is-skipping`, close after 380 ms, focus `<main>`, dispatch `cg:intro-finished`.
  - `opening`/`holding`: fast-forward to `beginReveal(true)`.
- **`closeIntroNow()`**: `intro.hidden = true`, removes phase classes and `intro-handoff`, resets the stage inline style, lifts page inert + scroll lock, `phase = "done"`, and (re)attaches the hero `IntersectionObserver`.

### 4.2 Handoff detail

`handoffCanvasToHero()` and `beginReveal(fast)`:

1. `beginReveal` snapshots `#introStage` and `#heroStage` bounding rects, subtracting the hero stage's border widths (2 px each side) to get the inner target rect.
2. It pins `#introStage` (`position: fixed`, current rect, `z-index: 9`, `pointer-events: none`), adds `.is-revealing` to the intro (veil panels split apart, decor/copy/skip fade, layer fades) and tweens the **stage element** to the hero target rect with GSAP `power3.inOut` — 0.92 s normally, 0.56 s when fast-forwarded. Without GSAP a WAAPI `element.animate()` fallback runs the same move; with neither it snaps. A safety-net timer `(duration + 0.7) s` calls `finish` if an interrupted tween never completes.
3. `finish` (guarded by `introToken` and `phase === "revealing"`) calls `handoffCanvasToHero()`: the placeholder `#heroCanvas` is removed, the live canvas has its inline styles cleared and classes/ids swapped (`.intro__canvas` → `.hero__canvas`, `#introCanvas` → `#heroCanvas`), and it is appended to `#heroStage`. The intro stage inline styles are reset, the scene switches to `setMode("hero")`, `resize()`, `setHeroIdle()`, `setActive(true)`, and `#heroStage` gets `has-3d`.
4. `closeIntroNow()` then hides the intro, removes phase classes and `intro-handoff`, lifts page `inert` + scroll lock, sets `phase = "done"` and starts the hero `IntersectionObserver`; focus moves to `<main>` and `cg:intro-finished` is dispatched.

The canvas is never duplicated or cross-faded: one WebGL context moves from the intro stage into the hero stage, which measures its own rect so the same scene survives the reparenting.

### 4.3 Hero scene lifecycle

- `observeHero()` creates an `IntersectionObserver` on `#heroStage` (`rootMargin: "140px"`); without IO it creates the scene immediately.
- **Entering view**: clears any pending disposal timer; if the stage already has `has-3d` it just sets `setActive(true)`, otherwise `createHeroScene()` dynamically imports the scene module, creates a canvas (`#heroCanvas`, `aria-hidden`), sets mode `hero`, calls `resize()` and `setHeroIdle()`, activates it if it is near the viewport (within 160 px), and adds `has-3d` (CSS fades the canvas in / fallback out).
- **Leaving view**: calls `setActive(false)` immediately and, after a 5 s grace period, `disposeHeroScene()` disposes the scene, removes the canvas, and removes `has-3d` (so the static fallback is back while offscreen). Re-entering within the grace period resumes the same scene.
- `disposeHeroScene()` clears the timer, calls `scene.dispose()`, removes the live canvas and `has-3d` — used by replay arming, bypass, reduced-motion change, context loss and the offscreen timer.
- `bypassIntro()` / direct start: `startHeroDirect()` simply calls `observeHero()`; if WebGL cannot run, `can3D` is false and the fallback stays visible.
- `prefers-reduced-motion` change listener: if the preference flips to reduce mid-session, an open intro is skipped, the hero scene is disposed, and replay buttons are hidden (`placeReplayState()`).

### 4.4 Inputs and focus

- Open triggers: click on `#introOpen`, click anywhere on `#intro` while sealed, `wheel` with `|deltaY| > 8`, a touch swipe of more than 20 px vertical, `Enter`/`Space` on the document when focus is not on a control.
- `Escape` always skips; `Tab` is trapped between the focusable controls inside the intro (`#introSkip`, `#introOpen`, plus any links in the help copy).
- Caption `#introStatus` (`role="status" aria-live="polite"`) announces loading, ready, opening, reveal and completion. `#introStage` carries a descriptive `role="img"` `aria-label`; the canvas is `aria-hidden`.
- Replay buttons are enabled only when `supportsWebGL() && !prefersReduced.matches`; otherwise `hidden` + `aria-disabled="true"`.

### 4.5 Bypass conditions

Computed at module start and re-checked on preference change:

```js
const skipParam  = params.has("skipintro") || params.get("intro") === "0";
const deepLink   = hash && hash !== "#" && hash !== "#top" && hash !== "#main";
const can3D      = supportsWebGL() && !prefersReduced.matches;
// intro runs only when !skipParam && !deepLink && can3D
```

`supportsWebGL()` creates a throwaway canvas, tries `webgl2` → `webgl` → `experimental-webgl`, and immediately releases the probe context via `WEBGL_lose_context`.

---

## 5. Page behaviour — `assets/js/interactions.js`

Each concern is a small `init*()` function wrapped by `safe(name, fn)`, so one failure logs `[candy] <name> failed to initialise` and never blocks the rest.

| Module | Selectors | Behaviour |
| --- | --- | --- |
| `initScrollUI` | `#siteHeader`, `#scrollProgress span` | Header `.is-scrolled` after 10 px. Progress bar: GSAP `scaleX` tween with `ScrollTrigger { start: 0, end: "max", scrub: 0.25 }` when available, otherwise a passive scroll/resize listener computing `scrollY / max`. |
| `initReveals` | `[data-reveal]` | One-shot `IntersectionObserver` (`rootMargin: 0 0 -7% 0`, `threshold: 0.08`) adding `.is-inview`. Under reduced motion or without IO every item is marked immediately. |
| `initMenu` | `#menuToggle`, `#primaryNav`, `#navScrim` | Drawer at ≤1120 px: `.is-open`, `aria-expanded`, `aria-label`, scrim `.is-visible`, `html.menu-open`; background made `inert` (`.skip-link`, `#main`, `#siteFooter`, header brand/actions — tagged `data-menu-inert` so closing never clears an inert set by the intro); focus moves to the first nav link; Tab/Shift+Tab cycle through nav links + toggle; `Esc`, scrim click and toggle close (focus returns to toggle); link click closes without refocus; `cg:intro-open` closes; crossing `min-width: 1121px` closes. |
| `initFlavour` | `[data-flavour]`, `.flavour__tab`, `.flavour-panel`, `.service-scene`, `[data-flavour-stage]` | 8 tabs. `activate(index)` toggles `.is-active`, `aria-selected`, roving `tabIndex`, `hidden` on panels, `.is-active` + `aria-hidden` on scenes, `data-accent` on the stage, updates `[data-flavour-count]` (“Flavour 01 / 08”) and `[data-flavour-name]`. With motion, GSAP fades/slides the incoming panel (`y: 10 → 0`, opacity, 0.42 s). Keys: Arrow Left/Right/Up/Down move (wrapping), Home/End jump; activation follows focus. Exposes `activateByKey(key, opts)`. |
| `initProcess` | `[data-process]`, `.process__step`, `.process-art`, `[data-process-board]` | Picks the step nearest a reading line at `innerHeight * 0.46` (rAF-throttled scroll/resize/load), toggles `.is-active` on steps and art, updates `data-active` on the board, `[data-process-count]` (“Stage 03 / 04”) and `[data-process-note]` from an inline `notes` array. Geometry-driven, so jumps and resizes land correctly. |
| `initVideo` | `#motionStudy`, `[data-video-play]` | Play overlay calls `video.play()` (muted; keeps `controls`); on `play` the wrapper gets `.is-playing` (CSS hides the overlay) and focus moves to the video; `ended` removes `.is-playing`. If `play()` rejects, the caption explains and points to the service list. |
| `initPrint` | `[data-print-studio]`, `.print-tab`, `.print-prop`, `.print-group` | 4 tabs; swaps `.is-active` prop scene, `aria-hidden`, group highlight, `[data-print-stage][data-group]`, `aria-labelledby`, caption from inline `notes`; GSAP `fromTo` scale/opacity on the incoming prop. Same key handling via shared `tabLoop()`. |
| `initFaq` | `[data-faq]`, `.faq-q`, `.faq-a` | Single-open accordion. `setItem` toggles `.is-open`, `aria-expanded`, and panel `inert` + `aria-hidden`. Opening animates the inner paragraph with a small GSAP rise when available; CSS animates `grid-template-rows` 0fr↔1fr. |
| `initContactHelpers` | `[data-preselect]`, `[data-focus-form]` | Preselect links set `#service` and dispatch `change`; focus links (`Send a message`, `Free consultation` CTAs etc.) focus `#name` after the scroll settles (560 ms motion / 60 ms reduced). |
| `initHashRouting(flavour)` | `#expertise`, `#panel-*` | Legacy hash map (`#expertise` → services, `#panel-video` → activate “video”, …). Resolves on load, `hashchange` and clicks on legacy links: activates the service, scrolls `#services` into view and rewrites the URL hash to `#services` with `history.replaceState`. |
| `initContactForm` | see §6 | — |

`tabLoop(tabs, activate)` centralises roving tabindex/arrow/Home/End logic for both tab sets.

---

## 6. Contact form — `assets/js/contact-form.js`

- `data-endpoint=""` by default; all behaviour is delegated to one submit handler (`novalidate` on the form so the custom messages show).
- Field-level `input` (or `change` for `<select>`) clears that field's error; `blur` clears a required non-empty field.
- `validateForm()` returns the list of invalid controls; `markError` adds `.is-invalid` to the closest `.field`, sets `aria-invalid="true"` and updates its `.invalid-feedback`; `errors[0].focus()` moves focus; `#formStatus` (`role="status" aria-live="polite"`) shows an `.alert--error` summary.
- **Endpoint path:** `fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) })`; 2xx → success alert + confetti + `form.reset()`; failure → error alert with `tel:` and WhatsApp links. Button gets `.is-sending`, `disabled`, `aria-busy="true"`, label “Sending…” until settled.
- **Default path:** composes the greeting + fields into `https://wa.me/15879362194?text=…`, opens it via `window.open(url, "_blank", "noopener")`, then (after 120 ms) shows either a success alert with a manual WhatsApp link / `sms:` / `tel:` fallback, or a “message is ready” alert with direct links if the popup was blocked. Confetti bursts from the button (28 absolutely-positioned pieces animated by `@keyframes confetti-fall`, removed after 1.8 s, skipped under reduced motion). Confetti is the only DOM injected by the form; `escapeHtml()` escapes the first name interpolated into alerts.
- No data is stored or sent anywhere except the configured endpoint / WhatsApp URL.

---

## 7. CSS architecture

| File | Size | Contents |
| --- | --- | --- |
| `tokens.css` | 2 KB | `@font-face` for the two self-hosted families; `:root` palette, flavour accents, semantics, type, spacing, radii, motion tokens, `--header-h`; accent helper selectors (`[data-accent="…"]`). |
| `base.css` | 27 KB | Reset, accessibility utilities, buttons/chips/eyebrows, header + drawer, replay button, scroll progress, intro overlay (veil, decor, stage, copy, skip, transitions for `is-loading/is-opening/is-revealing/is-skipping`), footer shell. |
| `sections.css` | 119 KB | Every section layout + illustration: hero, about, the 8 Flavour Index scenes, 4 why-us “shift” micro-stories, process art layers, video screening, print props, proof stats/ticker, FAQ, CTA, contact ticket, footer, and all responsive breakpoints (1020/960/620 px etc.). |
| `motion.css` | 11 KB | All `@keyframes`, reveal pre-states (`.motion-ready [data-reveal]`), hero entrance, scene loops, process/print/shift/ticker animations, and the `prefers-reduced-motion` override block. |

Key patterns:

- **Reveals:** `.motion-ready [data-reveal] { opacity: 0; transform: translateY(22px) … }` → `.is-inview { opacity: 1; transform: none }` with `transition-delay: calc(var(--d, 0) * 70ms)`. Cards that carry their own resting rotation restore it on `.is-inview`.
- **Tabs/panels:** only under `.ui-ready` are non-active panels/props hidden; without it the content stacks.
- **Accent theming:** `.flavour__stage` receives `data-accent` from JS; `[data-accent="…"]` custom properties re-tint the stage background, chips and scene highlights.
- **Reduced motion:** one media block collapses all animation/transition durations, stops tickers/marquees, neutralises reveal transforms, removes the about image clip-path and forces `scroll-behavior: auto`. JS never adds `motion-ready` under reduced motion.
- The intro overlay uses `position: fixed; inset: 0; z-index: 200`; the header is `z-index: 90`; the drawer nav is 95 inside the sticky header and the scrim is 80.

---

## 8. Fallback and resilience matrix

| Failure | Detection | Result |
| --- | --- | --- |
| No JS | `html` lacks `.js`; `ui-ready`/`motion-ready` never added | Intro and replay buttons hidden by CSS; static hero illustration; all 8 service panels, 4 print groups, 6 FAQ answers and every reveal visible; form has a `<noscript>` note with phone/WhatsApp. |
| WebGL unavailable | `supportsWebGL()` probe returns false; or `createCandyScene` throws | Intro bypassed; hero fallback `candy-open.svg`; replay buttons `hidden` + `aria-disabled`. |
| WebGL context lost | `webglcontextlost` handler → `onLost` | Intro: bypass. Hero: dispose scene so the static fallback returns. |
| Reduced motion | `matchMedia("(prefers-reduced-motion: reduce)")` | Intro bypassed; `motion-ready` not added; hero scene not created; marquees/tickers still; replay hidden; live preference change tears down the running hero scene and hides replay. |
| GSAP missing | `window.gsap` null | `playEnter` sets entry=1; `playOpen()` snaps and resolves; `snapOpen()` renders; handoff uses WAAPI (or snaps); reveals still use CSS + IO; hover/scroll UI uses passive listeners; no runtime errors (verified). |
| ScrollTrigger missing | `window.ScrollTrigger` null | Progress bar uses a passive scroll/resize computation. |
| Intro slow (>10 s) or module import fails | Timeout / `.catch` | `bypassIntro()` → hero starts directly or shows fallback; console note only. |
| `candy-scene.js` or Three.js 404 | Dynamic import rejection | Same as above. |
| Video cannot play | `video.play()` rejection | Caption switches to a message pointing at the service list; nothing else depends on playback. |

---

## 9. Performance notes

- **Single WebGL context** for the entire site; disposed when the hero scrolls out of view (5 s grace) and recreated on return.
- Render loop gated by `active && inView && !document.hidden`; also stops on `dispose()`.
- DPR capped (1.75 desktop, 1.4 low-power). Textures are generated once (foil 1024×512 + bump) and disposed with the scene.
- No smooth-scroll library, no third-party requests, no analytics, no iframes.
- The renderer is `THREE.WebGLRenderer` (Three r170 requests a WebGL 2 context; if creation fails, `createCandyScene()` logs a note and returns `null`, and the caller falls back to the static artwork).
- CSS animations use `transform`, `translate`, `rotate`, `scale` and `opacity`; only the FAQ row-open and layout cues animate box geometry.
- Footprint: `index.html` ≈ 80 KB; `assets/` ≈ 1.2 MB (video 0.72 MB + poster 37 KB); `vendor/` ≈ 0.96 MB (Three.js 675 KB, GSAP+ScrollTrigger 113 KB, fonts ≈ 155 KB, icons ≈ 20 KB). Rough first-load transfer (uncompressed, with intro): ≈ 1.1 MB before the video/desk image.

---

## 10. Tools

- `tools/make-motion-study.py` — Pillow + FFmpeg generator for `assets/video/motion-study.mp4` and `motion-study-poster.webp`. Draws at 2× (1280×720 design space), 24 fps, 8.0 s (192 frames), encodes H.264 High yuv420p CRF 21 `+faststart` with `-an`; cleans its frame directory. Uses `C:\Windows\Fonts\bahnschrift.ttf` for display type (Windows) — adjust `FONT_DISPLAY` on other systems.
- QA scripts (`cg-qa-*.cjs`, `cg-audit.cjs`, etc.) live **outside the repo** in the OS temp directory; they drive the site through `puppeteer-core` + installed Chrome and are summarised in `qa-report.md`.

---

## 11. Known limitations / deliberate trade-offs

- `candy-scene.js` is procedural rather than a GLB: easier to dispose, no binary asset, logo texture always the live official file — at the cost of a 28 KB module and a one-time canvas texture generation on intro arm.
- The intro's first paint depends on loading Three.js and compiling shaders; on software rendering (QA) this takes a few seconds. The intro runs its loading state (“Loading the unwrap…”, replay disabled) and bypasses after 10 s, so the page is never blocked.
- The drawer is full-width on phones (scrim visible below it); on short viewports the nav scrolls inside `max-height: calc(100svh - var(--header-h))`.
- The video is a designed motion study, not a showreel; replace it when approved footage exists (see `TODO.md`).
- No real-device GPU frame-rate profiling was possible in the headless SwiftShader QA environment (see `qa-report.md`).
