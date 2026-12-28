# The Flavour Issue — QA Report

**Site:** Candy Graphics single-page site (`index.html`, `assets/`, `vendor/`)  
**Build under test:** working tree on `master` (uncommitted redesign on top of `279fd90`)  
**Companion docs:** `creative-direction.md`, `implementation.md`  
**Date of final run:** 27 December 2026 (Flavour Issue build; see §1-§11) · refinement pass re-run **28 December 2026** (see §12) · Services scroll-stack pass **28 December 2026** (see §13; supersedes the tabbed Flavour Index described in §4.1)

---

## 1. Environment & method

| Item | Detail |
| --- | --- |
| Server | `python -m http.server 9317 --bind 127.0.0.1` serving the repo root; `http://127.0.0.1:9317/` |
| Browser | Google Chrome (headless `new` mode) driven by `puppeteer-core` (global npm module) |
| WebGL | SwiftShader software rasteriser via `--enable-unsafe-swiftshader --use-angle=swiftshader` |
| Viewports | Desktop **1440×900**, mobile **390×844** (`isMobile`, `hasTouch`), tablet **768×1024**, wide **1920×1080** |
| Artifacts | Screenshots in the OS temp folder `cg-shots/` (≈ 110 PNGs); QA harnesses `cg-*.cjs` alongside (kept out of the repo) |
| Tools | Node v26.13.1, Python 3.15.2 (Pillow, numpy), FFmpeg 9.0.2 |

**Method:** scripted Puppeteer runs assert DOM, ARIA, focus, scroll and network state; every screenshot listed below was then opened and reviewed visually. Chromium flags used: `--no-sandbox --disable-dev-shm-usage --hide-scrollbars --force-device-scale-factor=1`. Where a test only needed layout/behaviour, WebGL was stubbed out (`HTMLCanvasElement.prototype.getContext` returns `null` for `webgl*`) to keep SwiftShader from slowing CSS transitions; those runs are labelled **no-WebGL**. The full 3D unwrap was exercised separately with real SwiftShader WebGL.

**Known caveat of the environment:** SwiftShader is slow, so CSS transitions can take 1–2 s longer than on a real GPU; all animation assertions waited ≥ 2.5 s (or until a state predicate was true) before reading computed styles. Frame-rate/thermal behaviour on real GPUs and phones was **not** measured here (see §10).

---

## 2. Result summary

| Area | Result |
| --- | --- |
| Signature 3D unwrap (desktop + mobile, real WebGL) | **PASS** |
| Skip / Escape / `?intro=0` / `?skipintro` / hash bypass / replay from 3 places | **PASS** |
| Keyboard & touch operation, focus trap, focus return | **PASS** |
| Flavour Index (8 services — scroll stack since §13; originally 8 tabs), Print Studio (4 groups / 15 products), process, FAQ, video, form, WhatsApp handoff | **PASS** |
| Reduced motion, no-JS, WebGL-blocked, GSAP-blocked | **PASS** |
| Responsive layout 390 / 768 / 1440 / 1920 | **PASS** (no horizontal overflow, no clipped content) |
| HTML / ARIA / accessibility audit | **PASS** (1 minor note, §7) |
| Console errors, uncaught exceptions, failed requests, 404s (normal + all fallback paths) | **0** |
| Post-cleanup regression (after removing legacy files) | **PASS** — 0 failed requests, 0 errors |

---

## 3. Signature moment — the 3D unwrap

### 3.1 Desktop, real WebGL (`cg-qa-recheck.cjs`, `cg-qa-func2.cjs`, `cg-qa-intro3.cjs`, `cg-smoke.cjs`)

| Check | Observed | Verdict |
| --- | --- | --- |
| Sealed state | `#intro` has `.is-visible` (not `.is-loading`), page has `.intro-lock`, focus on `#introOpen`, `#main` inert | PASS |
| Trigger via button | `.is-opening` added → GSAP timeline runs → opened candy held → veil opens → handoff | PASS |
| Canvas handoff geometry | End rect **587×533** inside hero stage **591×537** (the 4 px is the 2 px stage border on each side) | PASS |
| Handoff cleanup | `intro.hidden === true`, `intro-handoff` removed, `intro-lock` removed, `<main>` no longer inert, focus lands inside `<main>`, canvas reparented into `#heroStage` and `.has-3d` set | PASS |
| Only real 3D candy visible during handoff | `html.intro-handoff` hides `.hero__fallback` and hero stickers; opening screenshot (`recheck-intro-opening.png`) shows the opened stage alone, decor/copy/skip faded out | PASS |
| Decoration/copy gone | Computed opacity of decor, skip and copy at the opened stage: `0`; veil panels translated out (`recheck-intro-opening.png`) | PASS |
| Post-intro state | Canvas in hero with hero-idle pose; `focus` in `main`; `inert` remains only on the five collapsed FAQ answers | PASS |
| Full playthrough | `full-playthrough-handoff` PASS | PASS |
| Replay from header, hero, footer | `replay-from-footer` PASS (scrolled to top, hero scene disposed first, single canvas) | PASS |
| Replay via keyboard `Enter` | `introOpen` focused, intro re-armed and reachable | PASS |
| `Escape` during handoff | `escape-skips-handoff` PASS — intro closes, hero takes over | PASS |
| WebGL context loss | `onLost` → intro bypass / hero scene disposed → static fallback; covered by code path and no-WebGL run | PASS (code-reviewed) |
| Console/network | 0 logs, 0 failed requests in `cg-smoke.cjs` INTRO+SCROLL | PASS |

### 3.2 Mobile 390×844, real WebGL (`cg-qa-mobile-intro.cjs`, `cg-qa-intro3.cjs`)

| Check | Observed | Verdict |
| --- | --- | --- |
| Sealed → opening → hero | Screenshots `m-intro-sealed.png`, `m-intro-opening.png`, `m-hero-after.png` reviewed; stage fills the phone, copy fades, opened candy reads clearly | PASS |
| Canvas handoff geometry | **346×314** inside hero stage **350×318** (same 4 px border inset) | PASS |
| Touch swipe on sealed stage | Opens the candy (swipe > 20 px) | PASS |
| Mobile replay → Skip | `#introSkip` works after replay; hero re-created | PASS |

### 3.3 Bypass & input matrix

| Case | Test | Result |
| --- | --- | --- |
| `?intro=0` | `cg-qa-intro3.cjs` | Intro skipped, hero starts directly |
| `?skipintro` | `cg-qa-states.cjs`, `cg-qa-drawer.cjs`, `cg-smoke.cjs` | Intro skipped, `heroHas3d: true` |
| Deep link `#panel-video` (legacy) | `cg-smoke.cjs` HASH | Intro skipped; `video` service activated; hash rewritten to `#services`; `#services` top = 100 px (header offset) |
| Legacy `#expertise` | earlier func run | Maps to `#services`; top = 100 px after 300 ms |
| Keyboard `Space` / `Enter` while sealed | `cg-qa-intro3.cjs` | Opens the candy |
| Focus trap | Tab cycles `introOpen → introSkip`; `Shift+Tab` reverses; focus never leaves the dialog | PASS |
| Mouse wheel / touch swipe | wheel `deltaY > 8`, swipe > 20 px | Opens |
| Replay while already open / mid-replay | ignored | PASS (code + run) |
| Reduced motion or no WebGL | intro never opens; replay buttons `hidden` + `display:none` | PASS |

---

## 4. Section behaviour

### 4.1 Flavour Index — 8 service tabs (`cg-qa-func.cjs`, `cg-qa-states.cjs`, screenshots `svc-*.png`)

> **Superseded 28 December 2026:** the tabbed Flavour Index described below was replaced by a continuous scroll stack; see **§13** for the current behaviour and evidence. The record here is kept for the 27 December build.

- All eight tabs (`web, seo, social, brand, design, video, ads, print`) activate by click and by `ArrowLeft/Right/Up/Down`, `Home`, `End`; `aria-selected`, roving `tabIndex`, `hidden` on inactive panels, `aria-hidden` on inactive scenes and `data-accent` on the stage all track the active tab.
- Counter `[data-flavour-count]` updates to `Flavour NN / 08` and `[data-flavour-name]` to the active service's label (e.g. `Branding`).
- All eight stage screenshots (`svc-1-web.png` … `svc-8-print.png`) reviewed individually for layout collisions — PASS.
- `#panel-*` hashes route to the matching service and normalise to `#services` (legacy compatibility).

### 4.2 Print Studio — 4 groups (`cg-qa-states.cjs` final run)

| Group | Note shown | Active prop | Product list | Items |
| --- | --- | --- | --- | --- |
| `sheets` | “Paper with a point of view — sheets lift, stack and land.” | `sheets` | `sheets` | 5 |
| `cards` | “Folded, stacked and ready to hand over.” | `cards` | `cards` | 4 |
| `brand` | “Big, bold and built to be seen from across the room.” | `brand` | `brand` | 4 |
| `pack` | “The unboxing starts before the first word.” | `pack` | `pack` | 2 |

15 products total, matching the source list. Screenshots `pt-sheets.png`, `pt-cards.png`, `pt-brand.png`, `pt-pack.png` reviewed.

### 4.3 Process (`cg-debug-proc.cjs`, `cg-qa-proc.cjs`)

Rewritten to pick the step nearest a reading line at 46% viewport height in a rAF-throttled scroll/resize/load handler. Clicking each step and jumping through the page activates the expected step on desktop and mobile (observed sequences `[2,0,3,1]` desktop and `[1,3,2]` mobile across the probe sequence); the sticky art board, `data-active`, `Stage NN / 04` count and caption all follow. Re-checked in `func2` (`process-step3.png`).

### 4.4 FAQ (`cg-qa-states.cjs`, `recheck-faq-open.png`)

- Single-open accordion: clicking a question closes the previous one; `aria-expanded` and panel `inert`/`aria-hidden` update.
- Collapsed panels measure height **0**; the opened panel measures **102 px** after settle.
- **Fix verified:** open icon now shows a horizontal minus on the lemon coin (the earlier parent-rotation bug that rendered an × was removed).
- First item open by default; keyboard operates the native buttons.

### 4.5 Contact form & WhatsApp (`cg-debug-form.cjs`, `cg-qa-states.cjs`, `recheck-form-invalid.png`)

| Check | Observed | Verdict |
| --- | --- | --- |
| Empty submit | `name, email, service, message` get `.is-invalid` + `aria-invalid="true"`; `phone` stays valid (optional) | PASS |
| Status alert | `.alert.alert--error.is-visible` with “Almost there — please check the highlighted fields above and try again.” | PASS |
| Focus management | Focus moves to `#name` (first invalid) | PASS |
| Endpoint path | `data-endpoint=""` default → composes `https://wa.me/15879362194?text=…`, opens window and shows success + WhatsApp / SMS / phone fallbacks; POST path wired for a real endpoint | PASS (code + earlier run) |
| Phone validation | Optional; ≥ 7 digits when provided | PASS |
| Confetti | Skipped under reduced motion; removed after 1.8 s | PASS |
| No-JS | `<noscript>` note offers phone/WhatsApp; form is not hidden | PASS |

### 4.6 Motion study video (`#production`)

- Native `<video controls preload="none" poster="assets/video/motion-study-poster.webp">` with `assets/video/motion-study.mp4` (H.264, 1280×720, 24 fps, 8.0 s, silent, `+faststart`).
- Play overlay `[data-video-play]` starts playback; `.is-playing` hides the overlay and focus moves to the video; `ended` restores it; a rejected `play()` shows a caption message.
- Labelled twice as original, non-client footage; screenshots `d-production.png`, `recheck-screening.png` reviewed after darkening the overlay for caption contrast.

### 4.7 Navigation, drawer, footer

- Header gains `.is-scrolled` after 10 px; progress bar tracks scroll (GSAP ScrollTrigger or passive-listener fallback).
- Mobile drawer (`cg-smoke.cjs` SKIP+DRAWER, `cg-debug-drawer.cjs`, `m-drawer.png`): opens with `aria-expanded="true"`, scrim visible, `html.menu-open`, background (`skip-link`, `#main`, `#siteFooter`, header brand/actions) marked `inert` via a `data-menu-inert` marker so closing never clears an inert set by the intro; focus moves into the nav; `Tab` cycles nav links → phone → WhatsApp → CTA → toggle; `Escape` closes and returns focus to `#menuToggle`; clicking the scrim (at a point outside the nav panel) closes and returns focus; clicking a nav link closes without refocus; opening the intro closes the drawer first; crossing 1121 px closes it.
- **Fix verified:** `cg-smoke.cjs` `s3` — with the drawer open, replay closes the drawer while `#main` stays inert for the intro, `#introOpen` is focused; `s4` after Skip: `mainInert: false`, `lock: false`, `handoff: false`, `hero3d: true`.
- Footer year is dynamic (`#year` rendered `2026`).

---

## 5. Resilience & preference states

Final run of `cg-qa-states.cjs` (no-WebGL for speed):

| State | Observed | Verdict |
| --- | --- | --- |
| **Reduced motion** | `html` class = `js ui-ready` (no `motion-ready`); `#intro` hidden and `display:none`; `heroHas3d:false`; 0 hidden `[data-reveal]`; marquee `animation-name: none`; all 3 replay buttons `hidden` + `display:none` | PASS |
| **No WebGL** | `introHidden:true`, `heroHas3d:false`, fallback `<img>` visible (`display:block`, opacity 1, loaded 219×150), canvas hidden, replay buttons `display:none` | PASS |
| **No JavaScript** | 8/8 service panels visible, 6/6 FAQ answers visible, 4/4 print groups visible, 0 hidden reveals, intro and replay hidden, static fallback hero shown, no horizontal overflow at 1440 | PASS |
| **GSAP blocked** (`window.gsap` deleted before modules) | Intro snaps open and still hands off; reveals not hidden; tabs, drawer, FAQ, print, form all function; 0 errors | PASS |
| **JS error isolation** | every `init*` wrapped in `safe()`; logs `[candy] <name> failed to initialise` and continues | Code-reviewed |
| **Intro > 10 s** | `armTimeout` → `bypassIntro()` with a console note | Code-reviewed |

Fresh screenshots after `[hidden]` rule and cleanup: `final-reduced.png`, `final-fallback.png` reviewed — header/hero show no stray replay buttons; fallback illustration renders the opened candy with the real logo embedded; no layout shift versus the 3D hero.

---

## 6. Responsive & visual review

| Viewport | Screenshots reviewed | Overflow (`scrollWidth` vs `clientWidth`) | Clipped elements |
| --- | --- | --- | --- |
| 1920×1080 | `w-top`, `w-about`, `w-services`, `w-why`, `w-process`, `w-production`, `w-printing`, `w-proof`, `w-faq`, `w-cta`, `w-contact`, `w-siteFooter` | equal (1920) | `[]` |
| 1440×900 | `d-*` for every section incl. `d-production-b`, `d-why-b`, `d-siteFooter` | equal | — |
| 768×1024 | `t-top`, `t-services`, `t-why`, `t-process`, `t-production`, `t-printing`, `t-proof`, `t-contact` | equal (768) | `[]` |
| 390×844 | `m-*` for every section + `m-intro-sealed/opening`, `m-hero-after`, `m-drawer` | equal (390) | `[]` |

Visual issues found and fixed during this pass:

1. **Mobile CTA outlined line overflow** — `.cta__line--outline { font-size: 0.78em; }`; re-measured `recheck-m-cta.png`: `.cta__line` spans left 26 → right 364 inside a 390 px viewport.
2. **Screening overlay legibility** — darkened the radial gradient behind the video caption (`recheck-screening.png`).
3. **Print scene overlap on small screens** — `.scene-ads__card--social` bottom 9% → 23% (mobile 12% → 27%).
4. **Hero sticker collisions** — moved stickers to top 15% / right 17% and bottom 17% / left 19%.
5. **FAQ open icon** — removed inherited 90° rotation; shows a minus.
6. **Process step sync** — geometry-based nearest reading line.

---

## 7. Accessibility & HTML audit (`cg-audit.cjs`, final run)

| Check | Result |
| --- | --- |
| `lang`, `<title>`, meta description, viewport | `en`; “Candy Graphics \| Creative Digital Marketing Agency in Edmonton”; 158-char description; `width=device-width, initial-scale=1.0` |
| Duplicate `id`s | **0** |
| `h1` count | **1** (“Creativity that attracts. Marketing that delivers.”) |
| Heading hierarchy | **0** jumps; one `h2` per section, `h3` for cards/items |
| Images | 4/4 have `alt`, explicit `width`/`height`; **0** broken; 2 lazy (`creative-desk.webp`, poster) |
| Links / buttons | 60 links, 27 buttons; **0** empty `href`; **0** unnamed links; all `target="_blank"` carry `rel="noopener"`; all hash targets exist |
| Unnamed button | 1 — `#navScrim` (decorative scrim, `aria-hidden="true"`, `tabindex="-1"`; keyboard users close via `Esc`) — accepted |
| Form controls | **0** unlabelled |
| Tabs | All tab lists `role="tablist"`, tabs `aria-selected` + `aria-controls`, panels `role="tabpanel"` |
| Replay buttons when 3D unavailable | `hidden: true`, computed `display: none` (re-verified after `[hidden]` rule) |
| Small targets | 19 inline text links measure 21–23 px high (footer/legal/contact lists). WCAG 2.5.8 exempts links inline in a sentence/block of text; optional padding can be added later. Not a failure. |

Also verified manually: `:focus-visible` styles on all interactive controls, `aria-live` status regions for intro and form, `role="img"` labels on stage scenes, colour contrast reviewed on vanilla/cocoa/strawberry/tangerine/lemon chapters via screenshots.

---

## 8. Asset integrity & post-cleanup verification

After removing the legacy runtime (old navy build JS, Lenis, Draco, GLB wrapper, old icon/font subsets and unused images) and the test harness:

| Check | Result |
| --- | --- |
| `cg-refs.cjs` — every `href`/`src`/`poster` in `index.html`, every `url()` in `assets/css/*.css`, every `import`/`new URL()` in `assets/js/*.js` | **All resolve** (five “missing” hits are `<meta content>` text false positives) |
| `assets/img/candy-open.svg` | Contains embedded `data:image/webp` logo (standalone fallback) |
| `assets/js/` | `candy-scene.js`, `contact-form.js`, `interactions.js`, `intro.js` only |
| `cg-smoke.cjs` after cleanup | INTRO+SCROLL, SKIP+DRAWER, HASH: **0 console logs/warnings/errors, 0 failed requests, 0 HTTP ≥ 400** |
| `cg-qa-states.cjs` after cleanup | All print/FAQ/form/reduced/no-JS states re-passed; `LOGS []` |
| `cg-qa-recheck.cjs` after cleanup | Fallback, mobile CTA, intro mid/end states unchanged; `LOGS []` |
| `cg-audit.cjs` after cleanup | Clean (see §7) |

---

## 9. Defects found during QA and resolved

| # | Defect | Fix | Re-verified by |
| --- | --- | --- | --- |
| 1 | Intro decor, copy and Skip remained visible behind the opened stage during handoff | `intro-handoff` logic: `is-opening` fades decor/copy/skip; hero fallback/stickers hidden during handoff | `recheck-intro-opening.png`, `recheck-hero-after.png`, `cg-qa-recheck.cjs` |
| 2 | Legacy `#expertise` landed at the wrong scroll offset | Hash router rewrites to `#services` and scrolls after layout settles | func run: top = 100 px at +300 ms |
| 3 | FAQ open icon rendered as × | Removed parent rotation so the icon shows minus | `recheck-faq-open.png`, states run |
| 4 | Process board lagged/desynced after jumps | Geometry-driven nearest-to-reading-line rAF sync | `cg-debug-proc.cjs`, `cg-qa-proc.cjs` |
| 5 | Mobile CTA outline overflowed the viewport | `.cta__line--outline` font-size 0.78em | `recheck-m-cta.png`: left 26, right 364 in 390 |
| 6 | Replay buttons remained rendered in reduced-motion / WebGL-blocked hero | Global `[hidden] { display: none !important; }` and `html:not(.js) [data-replay-intro]` | `final-reduced.png`, `final-fallback.png`, audit |
| 7 | Closing the drawer could clear an inert set by the intro (shared targets) | Drawer tags its own inert targets with `data-menu-inert` and only clears those | `cg-smoke.cjs` SKIP+DRAWER s3/s4 |
| 8 | Screening caption contrast low over moving art | Darkened overlay gradient | `recheck-screening.png` |
| 9 | Print scene card and hero stickers overlapping at small widths | Responsive offsets adjusted | `pt-*.png`, `m-*.png`, `t-*.png` |

---

## 10. Known limitations & not-verified in this environment

- **Real-GPU performance not measured.** All WebGL runs used SwiftShader (software). Frame-rate, battery and thermals on real desktop/mobile GPUs should be spot-checked; the scene already caps DPR (1.75 / 1.4 low-power), pauses offscreen/hidden, and disposes after 5 s offscreen.
- **Assistive-technology pass.** ARIA/name/role/focus structure was audited programmatically and by keyboard; no screen-reader (NVDA/VoiceOver) session was run.
- **Safari / Firefox not executed.** Code uses `inert`, dynamic `import()`, `ResizeObserver`, CSS `translate/rotate/scale` and `:focus-visible`, all supported in current evergreen browsers, but only Chromium was run here.
- **No backend for the form.** Default path is a pre-filled WhatsApp handoff (`data-endpoint=""`); the POST branch is implemented but was not exercised against a live endpoint.
- **Content gaps are intentional** (see `README.md` §Known content limits): no approved showreel (an original motion study stands in, clearly labelled), no client logos/testimonials/case studies, no public email or social profiles. Nothing was invented.
- **Motion study generator is Windows-oriented** (`bahnschrift.ttf`); re-run on another OS after pointing `FONT_DISPLAY` at an available display face.
- **Headless timing.** Under SwiftShader some CSS transitions appear to stall for 1–2 s; the “MID” computed-style snapshot in `cg-qa-recheck.cjs` was captured before the fade finished, so the visual state at that moment is evidenced by `recheck-intro-opening.png` rather than by that snapshot.
- **Uncommitted state.** All changes are left in the working tree on `master`; nothing has been committed.

---

## 11. Reproducing the checks

QA harnesses live outside the repo in `%TEMP%\opencode\`:

```powershell
# serve the site
python -m http.server 9317 --bind 127.0.0.1

# then, in another terminal
node "$env:TEMP\opencode\cg-audit.cjs"          # HTML / a11y audit
node "$env:TEMP\opencode\cg-refs.cjs"           # asset reference integrity
node "$env:TEMP\opencode\cg-qa-states.cjs"      # print, FAQ, form, reduced motion, no-JS
node "$env:TEMP\opencode\cg-qa-recheck.cjs"     # WebGL fallback, mobile CTA, intro states
node "$env:TEMP\opencode\cg-qa-intro3.cjs"      # keyboard, touch, focus trap, bypasses
node "$env:TEMP\opencode\cg-qa-func2.cjs"       # replay, escape, disposal, full playthrough
node "$env:TEMP\opencode\cg-qa-drawer.cjs"      # mobile drawer + inert + focus trap
node "$env:TEMP\opencode\cg-smoke.cjs"          # post-cleanup full-flow smoke (real WebGL)
```

Screenshots are written to `%TEMP%\opencode\cg-shots\`.

---

## 12. Refinement pass — 28 December 2026

Second pass on top of the Flavour Issue build: **Selected Work** section, canonical 8-service taxonomy, honest contact delivery, intro logo-readiness gating, offscreen motion pausing, video control bar, and SEO/OG/sitemap work. All changes are uncommitted in the working tree.

### 12.1 Method & environment

| Item | Detail |
| --- | --- |
| Server | `python -m http.server 9317 --bind 127.0.0.1` → `http://127.0.0.1:9317/` |
| Browser | Google Chrome (headless `new`) via global `puppeteer-core`; `--no-sandbox --disable-dev-shm-usage --hide-scrollbars --enable-unsafe-swiftshader --use-angle=swiftshader` |
| Harnesses | `%TEMP%\opencode\cg-qa-new.cjs` (product behaviour, 32 checks), `tools/content-audit.mjs` (in-repo content audit, 56 checks), `%TEMP%\opencode\cg-shots-sections.cjs` + `cg-probe-work.cjs` (visual review) |
| Viewports | 360, 390, 430, 768, 1024, 1140, 1260, 1440, 1920 (responsive sweep); 1440 / 1024 / 768 / 390 / 360 for section screenshots |
| Static checks | `node tools/content-audit.mjs` → **56/56 passed** |
| Product harness | `node "$env:TEMP%\opencode\cg-qa-new.cjs"` → **SUMMARY: 32/32 passed** |

### 12.2 Results summary

| Area | Result | Evidence |
| --- | --- | --- |
| Responsive sweep 360 / 390 / 430 / 768 / 1024 / 1140 / 1260 / 1440 / 1920 | **PASS** — 0 horizontal overflow on every width; 9-item desktop nav fits ≥1121 px (`#menuToggle` hidden at 1140+); no Flavour tab label overflow; 4 work cards; 7 filter buttons; 8 tabs; play button never overlaps the video frame; hero 3D mounted; route note visible; 0 page errors | `cg-qa-new.cjs` responsive rows |
| Selected Work filters + keyboard | **PASS** — Branding shows 2 (`the-flavour-issue`, `sweet-delivery`), Printing 1, Video 1, All 4; `aria-pressed` tracks active; live region reads “Showing 2 concept studies for Branding.” etc.; Arrow/Enter keyboard works; 0 page errors | `cg-qa-new.cjs` work-filter rows |
| Video screening | **PASS** — `preload="metadata"`, `muted`, `loop`, native `controls`; play button lives in `.screening__bar` (`btnInBar: true`); clicking plays (`paused: false`, `currentTime > 0`), `.is-playing` hides the button; 0 errors | `cg-qa-new.cjs` video row |
| Form — default (no endpoint) | **PASS** — label `Continue to WhatsApp`; empty submit flags 4 fields (`name`, `email`, `service`, `message`; `phone` optional) and focuses `#name`; valid submit opens a prefilled WhatsApp URL via anchor click, status says “One more step… Nothing has been sent yet”, route note says nothing is sent, form keeps its values, label/disabled released | `cg-qa-new.cjs` form rows |
| Form — endpoint (mocked) | **PASS** — label `Send project request`; `ok`: one `POST` JSON body with `service: "Website Design"`, success `.alert--success`, form reset, button released; `fail` (500): error alert keeps values, one call, button released; `timeout`: while pending the button is `disabled`, `aria-busy="true"`, label `Sending…`; after ~10 s abort the error says it took too long, keeps values, releases the button | `cg-qa-new.cjs` endpoint rows |
| Intro readiness | **PASS** — `#introStatus` reads “Ready. Open the candy…” and the sealed state is only armed after logo texture settle; keyboard open hands off to hero (`hero3d: true`, `main` not inert, focus in `main`); replay + `Esc` skip; skip during loading hides intro and leaves `hero3d: false` (scene aborted, static fallback path); 0 errors | `cg-qa-new.cjs` intro rows |
| Resilience | **PASS** — reduced motion: intro hidden, all reveals visible, loops not paused, replay hidden, hero 3D off; no-JS: 4 work cards visible, filter bar hidden, intro hidden, 8 tabs/8 panels, static hero; WebGL blocked: intro hidden, hero fallback, replay hidden, 4 cards; 0 errors | `cg-qa-new.cjs` reduced / no-JS / WebGL rows |
| Mobile drawer | **PASS** — 9 links (About, Services, Work, Why Us, Process, Production, Printing, FAQ, Contact), fits 390 px viewport (scroll height = client height 768, last link bottom 662), `Esc` closes and returns focus to `#menuToggle`; 0 errors | `cg-qa-new.cjs` drawer row |
| Content audit | **PASS 56/56** — see 12.3 | `tools/content-audit.mjs` |
| Visual review | **PASS after fixes** — screenshots `sec-work-{1440,1024,768,390}`, `sec-services-{1440,390}`, `sec-production-{1440,390}`, `sec-contact-{1440,390}`, `drawer-390`, `intro-sealed`, `form-handoff-1024` reviewed; defects in 12.4 fixed and re-shot | `cg-shots-new/` |

### 12.3 `tools/content-audit.mjs` — 56/56 checks

The new zero-dependency audit passed every check:

- Unique element ids (0 duplicates).
- Flavour Index: 8 tabs with ids `panel-web … panel-print`, keys `web … print`, `data-label` and visible `.flavour__name` exactly equal to the canonical 8 services; 8 panels with matching `data-panel` and `<h3>`; 8 scenes in key order.
- Contact `<select>`: canonical 8 services + `Something else`; every `data-preselect` resolves to an option; each service panel preselects its own canonical service; footer Services column is the canonical 8.
- Counts: no stale `9+`; hero fact `8`, Proof stat `8`, services lead says eight/8.
- FAQ: 6 visible Q/A pairs; FAQ answer lists all 8 services; `FAQPage` JSON-LD present with 6 entries and matches the visible FAQ **verbatim** after only punctuation normalisation (curly quotes/dashes).
- `ProfessionalService` JSON-LD present; `hasOfferCatalog` = canonical 8 in order; `areaServed` includes Edmonton and Canada.
- Selected Work: 4 studies, unique slugs, all `data-work-status="conceptual"`, valid tokens, tag links match canonical names and declared tokens, visible badge + disclosure present.
- Print Studio: 4 tabs, 4 groups, counts 5/4/4/2 = 15 products, “15 ways to make it tangible” present.
- CTA/naming: no “Send a message” / “Free consultation”; 5 primary contact buttons all say “Start a project”; single secondary “Ask us” (FAQ mini, `.btn--sm`); default submit label “Send project request” (JS switches to WhatsApp); no “one business day”, no “on its way”, no `window.open` popup detection in `contact-form.js`.
- SEO: canonical https, `og:url` = canonical, `og:image` = `og-flavour-issue.webp` with 1200×630 meta, `twitter:card=summary_large_image` + `twitter:image`, share card file exists, `robots.txt` exists with sitemap URL, `sitemap.xml` contains the canonical origin, meta description names all 8 services.
- Intro/video: `createCandyScene(canvas, { onLost, onLogo })` + `logoOk` gating, bypass on `!logoOk`/`logoSettled`; video `preload="metadata"`; play button inside `.screening__bar`; “Original motion study / not client footage” wording present.

### 12.4 Defects found during the refinement pass and fixed

| # | Defect | Fix | Re-verified by |
| --- | --- | --- | --- |
| 1 | Play button icon rendered blank — `bi-play-fill` is not in the self-hosted icon subset | Replaced with a text `▶` glyph in `.screening__play-icon` | `sec-production-1440/390` screenshots |
| 2 | Work-note icon `bi-info-circle` was not in the subset | Used the available `bi-stars` icon | `sec-work-1440/390` screenshots |
| 3 | Selected Work “The Flavour Issue” cover grew too tall and its headline overlapped the cover footer / overflowed the frame at small widths | Cover is now absolutely positioned and fitted (`top: 9%`, `left: 50%`, `height: 82%`, `translateX(-50%) rotate(-3deg)`); probe shows cover/headline/footer inside bounds at 360–1440 | `cg-probe-work.cjs`, `sec-work-*` screenshots |
| 4 | “Search Engine Optimization” / long tab names could crowd the Flavour tab list on narrow phones | Per-tab font sizing + single-column `.flavour__list` at ≤400 px | responsive sweep `tabOverflow: false` at 360/390/430, `sec-services-390` |
| 5 | Video frame was covered by a full-frame overlay (badge/play/caption over the picture) | Overlay removed; `.screening__bar` below the frame holds play button + badge, caption under it; `preload="metadata"` | `cg-qa-new.cjs` `playOverVideo: false`, `sec-production-*` |
| 6 | Earlier harness false negative: “form endpoint ok” sampled `during.disabled` after an instantly-resolving mock had already completed and released the button | Harness assertion corrected to expect the button released after completion (the pending state is still proven by the timeout mode: `disabled: true`, `aria-busy: "true"`, `Sending…`) | 32/32 harness run |
| 7 | Intro could arm before the logo texture was ready (or hang on a missing logo) | Logo-readiness gate: `onLogo` callback + `trySeal()`, 5 s logo timeout, dispose + bypass on failure, 10 s overall timeout | `cg-qa-new.cjs` intro rows |

### 12.5 Changed and added files (refinement pass)

| File | State | What changed |
| --- | --- | --- |
| `index.html` | modified | SEO/OG/Twitter meta + canonical; expanded `ProfessionalService` JSON-LD; updated `FAQPage` JSON-LD; 9-link header nav (Work); Start a project CTAs; hero/Proof `8`; canonical 8 Flavour tabs/panels/preselects; Selected Work section; video markup (`.screening__bar`, `preload="metadata"`); FAQ copy; contact select/options + route note + default submit label; footer links/CTA |
| `assets/css/sections.css` | modified | Selected Work section + artwork styles; long tab label sizing; ≤400 px single-column Flavour list; `.screening__bar` redesign; `.contact__route` style |
| `assets/css/base.css` | modified | Footer social links 38 px → 44 px touch targets |
| `assets/css/motion.css` | modified | Offscreen/background pause rules (`.is-loops-paused`, `.is-page-hidden`) |
| `assets/js/interactions.js` | modified | `WORK_SERVICES`, `initWork()` filters/live region, `initLoopPause()`; registrations via `safe()` |
| `assets/js/contact-form.js` | modified/rewritten | Honest default label + route note, anchor-click WhatsApp handoff, in-flight lock, 10 s AbortController timeout, keep data on failure, endpoint success/failure/timeout alerts |
| `assets/js/intro.js` | modified | Logo-readiness gating (`onLogo`, `trySeal`, 5 s logo timeout), dispose + bypass on logo failure, handles null scene |
| `assets/js/candy-scene.js` | modified | Hero idle ~30 fps cap when no timeline is active |
| `assets/img/og-flavour-issue.webp` | added | 1200×630 WebP social share card (66,690 bytes), generated from a custom HTML card and visually reviewed |
| `robots.txt` | added | Allow all + sitemap pointer on the Vercel origin |
| `sitemap.xml` | added | Single-URL sitemap on the Vercel origin |
| `tools/content-audit.mjs` | added | Zero-dependency content/consistency audit (56 checks) |
| `README.md` | modified | Rewritten/cleaned (removed stray NUL bytes); documents Selected Work contract, honest form modes, SEO origin, motion changes, file map, known limits |
| `TODO.md` | modified | Updated follow-ups: backend + live delivery test, canonical domain swap, real case studies, share card done, content-audit CI |
| `docs/qa-report.md` | modified | This §12; date header updated |
| `docs/creative-direction.md` | modified | Selected Work + control-bar rows, 8-service count, offscreen pause/30 fps notes, share card, §11 refinement summary |
| `docs/implementation.md` | modified | `onLogo` API + readiness gate, hero fps cap, `initWork`/`initLoopPause`, rewritten §6 contact form, CSS/offline notes, tools/SEO files, updated limitations |

### 12.6 Known limitations & blockers from this pass

- **Real email / form delivery is unverified.** `data-endpoint=""` is still empty; the default path is the WhatsApp handoff. The POST branch (lock, 10 s timeout, failure handling) was tested only against mocked fetch responses (200 / 500 / abort), not a live backend or inbox. A real endpoint and a live test submission are required before claiming email delivery works.
- **Selected Work is conceptual only.** No genuine client projects, assets, case studies or metrics exist in the repo; the four studies are labelled concept work. Real portfolio pieces need client approval and real evidence.
- **Canonical origin pending confirmation.** `https://fully-animated-02-new.vercel.app/` is used in canonical, OG/Twitter, JSON-LD (`@id`, `url`, `image`, `logo`), `robots.txt` and `sitemap.xml`; the intended `https://candygraphics.com/` was not confirmed live/resolving during this pass. Swap the origin in those places and re-run `node tools/content-audit.mjs`.
- **Headless SwiftShader only:** real-GPU performance/thermals, real-device touch feel, and Safari/Firefox execution were not measured here. The new offscreen pause and 30 fps idle cap are verified by code + DOM state, not by hardware power measurement.
- **Uncommitted:** all edits remain uncommitted in the working tree on `master`.

---

## 13. Services scroll-stack pass — 28 December 2026

Follow-up change on top of §12: the **Flavour Index** was rebuilt from clickable tabs into a continuous scroll stack so all eight services are visible while scrolling. Everything else in §12 remains as reported. All changes remain uncommitted on `master`.

### 13.1 Method & environment

| Item | Detail |
| --- | --- |
| Server | `python -m http.server 9317 --bind 127.0.0.1` → `http://127.0.0.1:9317/` |
| Browser | Google Chrome (headless `new`) via global `puppeteer-core`; `--no-sandbox --disable-dev-shm-usage --hide-scrollbars --enable-unsafe-swiftshader --use-angle=swiftshader` |
| Harnesses | `%TEMP%\opencode\cg-flavour-qa.cjs` (responsive stack sweep, 10 widths), `cg-flavour-shots2.cjs` (settled screenshots + sticky index probe, 6 widths), `cg-flavour-qa2.cjs` (9 behaviour/resilience checks), `cg-qa-new-dom.cjs` (regression of the §12 32-check harness, navigations switched from `networkidle0` to `domcontentloaded` for the slower SwiftShader page), `tools/content-audit.mjs` (in-repo audit, 62 checks) |
| Viewports | Sweep: 360, 390, 430, 560, 768, 960, 1024, 1180, 1280, 1440; extra settled screenshot/probe pass at 360, 390, 768, 1024, 1440, 1920 |
| Static checks | `node tools/content-audit.mjs` → **62/62 passed**; `node --check assets/js/interactions.js` → clean |
| Screenshots | `%TEMP%\opencode\cg-shots-new\stack-top|mid-*.png` (first sweep) and `stack2-top-*.png` / `stack2-print-*.png` (settled, top of Services and last service item) |

### 13.2 Results summary

| Area | Result | Evidence |
| --- | --- | --- |
| Responsive sweep 360 / 390 / 430 / 560 / 768 / 960 / 1024 / 1180 / 1280 / 1440 | **PASS** — 0 horizontal overflow at every width; 8 `.flavour-item` articles, 8 `.flavour-panel` panels and 8 visible `.service-scene` stages present and laid out in canonical order; no index link label overflows; side-by-side stage + panel at 1280/1440; single-column item below 1180; sticky index at 1024–1440 (and 1920); at ≤960 the index sits above the stack as a 2-column grid; active link is `web` at load and follows to `ads` when scrolled; 0 page errors | `cg-flavour-qa.cjs` |
| Settled screenshots + last-item probe 360 / 390 / 768 / 1024 / 1440 / 1920 | **PASS** — after scrolling to `#services` and then to `#panel-print`, active link = `print` at every width; index `position: sticky` with `top: 102px` at 1024/1440/1920 and `relative` (scrolled away, as designed) at 360/390/768; overflow 0 | `cg-flavour-shots2.cjs`, `stack2-top-*.png`, `stack2-print-*.png` |
| Index click jump | **PASS** — clicking the Print index link moves `#panel-print` to `top: 108px` (just under the 83 px header, `scroll-margin-top: 8px`), sets `location.hash = "#panel-print"`, marks Print active with `aria-current="true"` and exactly one `.is-active` | `cg-flavour-qa2.cjs` |
| Keyboard | **PASS** — focusing the Video index link and pressing `Enter` jumps to `#panel-video` (`top: 108px`), hash updates, focus stays on the link, Video becomes active | `cg-flavour-qa2.cjs` |
| Scrollspy | **PASS** — scrolling each of the 8 items to the reading line in turn marks exactly that service active (`web → seo → social → brand → design → video → ads → print`) | `cg-flavour-qa2.cjs` |
| Per-item loop pausing | **PASS** — at the top of the page all 8 `.flavour-item` articles (none on screen) carry `.is-loops-paused`; on-screen items resume and offscreen items pause | `cg-flavour-qa2.cjs` |
| Deep link | **PASS** — loading `/?intro=0#panel-seo` lands on SEO (`top: 108px`) with `#panel-seo` active and the hash preserved | `cg-flavour-qa2.cjs` |
| No-JS | **PASS** — with JavaScript disabled all 8 items, 8 panels and 8 scenes are visible with full text, intro hidden, 0 horizontal overflow | `cg-flavour-qa2.cjs` |
| Reduced motion | **PASS** — all 8 items at opacity 1 immediately, no paused-loop scopes, scrollspy still marks `ads` active after scrolling to it, index jumps land instantly | `cg-flavour-qa2.cjs` |
| Page errors | **PASS** — 0 page errors in the click/keyboard/reduced-motion, pause/scrollspy and sweep runs | `cg-flavour-qa2.cjs`, `cg-flavour-qa.cjs` |
| §12 regression harness | **PASS 32/32** — responsive sweep 360–1920 (9 widths), Selected Work filters + keyboard, video, form default/endpoint ok/fail/timeout, intro logo gate/replay/skip, reduced motion, no-JS, WebGL-blocked, drawer | `cg-qa-new-dom.cjs` → `SUMMARY: 32/32 passed` |
| Content audit | **PASS 62/62** — see 13.3 | `tools/content-audit.mjs` |
| Visual review | **PASS** — settled 1440 / 1024 / 768 / 390 / 360 top and last-item views and 1920 top/last views reviewed: header, lead copy, sticky index, stage scenes, panels, side-by-side and stacked layouts all render correctly; the earlier blank `stack-top-*` captures were pre-reveal timing, not layout | `stack2-*.png` |

### 13.3 `tools/content-audit.mjs` — 62/62 checks

The six new checks (56 → 62) cover the scroll-stack contract:

- `.flavour__index` holds 8 `a.flavour__tab` anchors with `href="#panel-<key>"`, `data-service`, `data-accent`, `data-label` and visible `.flavour__name` matching the canonical 8 services / order / accents.
- 8 unique `article.flavour-item` rows with ids `panel-web … panel-print`, matching `data-panel` and `data-service`, `aria-labelledby` pointing at an existing heading; each contains a `.flavour__stage` with all 8 `.service-scene[data-scene]` scenes in key order and a `.flavour-panel` with its canonical `<h3>` heading and matching preselect link.
- The Services markup contains **no** `role="tab"`, `aria-selected` or `hidden` toggling inside the service items — all eight read in normal flow.
- `sections.css` contains no `.ui-ready` rule hiding `.flavour-panel` or `.service-scene`, so panels and scenes remain visible with or without JS.

The original 56 checks (unique ids, canonical service names across preselects/select/footer/FAQ/JSON-LD, hero and Proof `8`, FAQ JSON-LD parity, Selected Work conceptual contract, Print Studio 4 groups / 15 products, CTA naming, honest-form copy checks, SEO/OG/sitemap/share card, intro logo gate, video metadata + control bar) still pass unchanged.

### 13.4 Defects found during this pass and fixed

| # | Defect | Fix | Re-verified by |
| --- | --- | --- | --- |
| 1 | Index jumps landed ~78 px lower than intended: `.flavour-item` combined `scroll-margin-top: calc(var(--header-h) + 26px)` with the global `scroll-padding-top`, double-counting the header | `.flavour-item { scroll-margin-top: 8px; }` so header `scroll-padding-top` + 8 px lands the item at ~108 px at 1440 | `cg-flavour-qa2.cjs` click / keyboard / deep-link rows |
| 2 | Scrollspy could lag during scripted/rapid scroll when syncing was deferred to `requestAnimationFrame` | `initFlavour` now runs `syncFromScroll` directly on passive `scroll`/`resize` (still cheap for 8 items); `ResizeObserver` still uses rAF | scrollspy sweep 8/8 pass, `cg-probe-spy.cjs` |
| 3 | `cg-flavour-qa2.cjs` false failures: smooth scrolling not finished within the 1.6 s wait under SwiftShader, and no-JS overflow sampled before fonts/layout settled | Harness: emulated reduced motion (instant jumps) for click/keyboard checks, 700 ms settle in sweep, 900 ms settle for no-JS | 9/9 checks pass |
| 4 | Earlier blank `stack-top-1440/768.png` captures looked like missing content | Timing only — screenshots were taken before the in-view reveal transition finished; settled probe and re-shoot (`stack2-*`) show header/items at opacity 1 | `cg-probe-stack2.cjs`, `stack2-top-*.png` |

### 13.5 Changed files since §12

| File | State | What changed |
| --- | --- | --- |
| `index.html` | modified | Services rebuilt as `.flavour__index` (8 anchor links) + `.flavour__stack` (8 `article.flavour-item` services, each with `.flavour__stage` carrying all scenes, stage bar and `.flavour-panel`); lead copy updated to “Eight flavours, one team…”; stale `data-flavour-count`/`data-flavour-name` counter removed |
| `assets/css/sections.css` | modified | Services rules rewritten for the scroll stack: sticky index card, active/hover/focus states, 2-column desktop items >1180 px, single column ≤1180 px, index above as 2-column grid ≤960 px, compact 2-column tabs ≤560 px, scene heights per breakpoint, `:target` ring, `scroll-margin-top` fix; scroll-choreography polish (§13.7): index progress meter, per-flavour `--tab-accent` shadows, stage sheen base, `overflow-x: clip` on `.flavour` |
| `assets/css/motion.css` | modified | §13.7: `--p` scroll-linked stage/panel/scene transforms (`.motion-ready` only), `flavour-sheen` keyframes + `.is-sheen` trigger, reduced-motion overrides |
| `assets/js/interactions.js` | modified | `initFlavour` rewritten as scrollspy over the stack with `activateByKey`; `initHashRouting` scrolls `#panel-*` items directly and keeps the hash; `initLoopPause` also observes `.flavour-item`; §13.7: per-item `--p` settle progress, `--flavour-progress` meter, one-shot active sheen |
| `tools/content-audit.mjs` | modified | Services checks updated to the anchor-index + stack contract; 56 → 62 checks |
| `README.md` | modified | Page-flow Services row, Flavour Index accents table/notes, accessibility, fallback matrix, file map and editing contract updated for the scroll stack |
| `docs/implementation.md` | modified | `ui-ready`, `initFlavour`, `initLoopPause`, `initHashRouting`, CSS architecture, fallback matrix, performance and content-audit sections updated |
| `docs/creative-direction.md` | modified | Services row in §5, palette/loop/principle notes, content-integrity wording, new §12 describing the scroll-stack direction |
| `docs/qa-report.md` | modified | Header/summary pointers, §4.1 marked superseded, this §13 |

### 13.6 Known limitations & blockers from this pass

- All §12.6 blockers remain open unchanged: **real email/form delivery unverified** (`data-endpoint=""`, WhatsApp handoff only; endpoint POST tested only against mocked responses), **Selected Work conceptual only**, **canonical origin pending confirmation**, and **headless SwiftShader only** (no real-GPU / Safari / Firefox / real-device measurement).
- The Services section is now much taller than the tabbed version (one full stage per service). This is the intended trade-off of showing all eight; per-item loop pausing keeps only the on-screen stage(s) animating, but the scroll length itself has not been measured against real-device analytics.
- At ≤960 px the index sits above the stack rather than staying pinned, so while reading mid-stack the active state updates without a visible index (by design to avoid eating phone viewport height).

### 13.7 Scroll choreography polish and deployment fix — 28 December 2026

**Why the live preview still showed tabs:** the deployed preview (`https://fully-animated-02-new.vercel.app/`, serving GitHub `main` at `8dd39bc`) still had the old tabbed Services markup/CSS/JS (`flavour__tab` tabs, `data-flavour-count`, `role="tablist"`, no `.flavour__stack`). Everything above existed only as uncommitted working-tree changes, so the preview never changed. The work was committed as `a876d78` and pushed to `origin/main` to trigger a fresh Vercel build.

**Scroll animations added (on top of the stack):**

- **Settle (`--p`):** `initFlavour` computes a 0 → 1 progress for each service from its viewport position (item top from 96% to 30% of the viewport height, rounded to 1/500) and writes it to `--p`. Under `.motion-ready`, the stage translates 38 px, tilts −1.6° and scales 0.93 → 1, the inner `.service-scenes` drifts up 14 px while scaling 0.96 → 1, and the panel slides 30 px + 12 px into place (vertical-only 18 px at ≤1180 px where the panel sits under the stage). Default `--p: 1`, so no-JS and reduced motion show the settled layout.
- **Active sheen:** whenever the active flavour changes while its item is on screen, `.is-sheen` sweeps a soft diagonal light band across `.flavour__stage::after` (`flavour-sheen`, 1.05 s); `animationend` clears the class so it can replay on re-entry.
- **Index meter + accent shadow:** `.flavour__meter i` fills one eighth per flavour reached via `--flavour-progress` (0.55 s eased), and the active index row's hard shadow uses that flavour's accent (`--tab-accent` per `data-accent`, grape `#7b57f6` for Branding, etc.).

**Evidence:**

- `cg-anim-probe.cjs` (1440×900): at mid-enter for SEO (`--p: 0.060`) the stage matrix is scale 0.934 / rotate −1.5° / translateY 35.7 px and the panel is translated 28.2 px, 11.3 px; after an index jump to Branding `--p: 1.000` with identity stage matrix, `.is-sheen` present and `::after` computing `animation-name: flavour-sheen` (opacity 0.887 mid-sweep), `--flavour-progress: 0.5`, active shadow `rgb(123, 87, 246) 3px 3px 0`, overflow 0, 0 page errors.
- Overflow probe across 360 / 390 / 768 / 1024 / 1180 / 1440 / 1920 at `--p` ≈ 0.05 / 0.55 / 1: **0 horizontal overflow** at every width, sticky index remains `sticky` at 1024+ (`top: 102 px`), relative at ≤768.
- Defect found and fixed: at 360/390 px the offscreen panel slide (`+30 px`) pushed `.flavour-panel` 10 px past the viewport (page `scrollWidth` 370 on a 360 viewport). Fixed with `overflow-x: clip` on `.flavour` (does not create a scroll container, so sticky is unaffected) and a vertical-only panel transform at ≤1180 px; re-probe shows 0 overflow.
- Regression: `cg-flavour-qa2.cjs` → **9/9 passed** again (click/keyboard jumps land at 108 px, scrollspy 8/8, offscreen pause all 8, deep link `#panel-seo`, no-JS 8/8 visible with horizontal 0, reduced motion all visible with active tracking, 0 page errors); `tools/content-audit.mjs` → **62/62 passed**; `node --check assets/js/interactions.js` clean; HTML tags balanced; 0 U+FFFD / NUL bytes in changed files.
- Deployment: `git push origin main` → `8dd39bc..a876d78 main -> main` (docs follow-up `5ee0fa5`). **Live preview not yet updated at the time of writing:** `https://fully-animated-02-new.vercel.app/` still served the `8dd39bc` build (`Last-Modified: Mon, 28 Dec 2026 16:14:01 GMT`, `X-Vercel-Cache: HIT`, old tabbed HTML with no `flavour__stack` / `flavour__meter`) for several minutes after the push across repeated cache-busted checks, so this Vercel project does not appear to auto-deploy from `kavin024/candy-graphic@main`. A manual redeploy from the latest `main` (Vercel dashboard → Deploy, or `vercel --prod` with the project linked) is required until a Git integration or deploy hook is confirmed. Local `http://127.0.0.1:9317/` serves the new build.
