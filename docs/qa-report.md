# The Flavour Issue — QA Report

**Site:** Candy Graphics single-page site (`index.html`, `assets/`, `vendor/`)  
**Build under test:** working tree on `master` (uncommitted redesign on top of `279fd90`)  
**Companion docs:** `creative-direction.md`, `implementation.md`  
**Date of final run:** 27 December 2026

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
| Flavour Index (8 tabs), Print Studio (4 groups / 15 products), process, FAQ, video, form, WhatsApp handoff | **PASS** |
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
