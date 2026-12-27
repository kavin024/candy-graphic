# Candy Graphics — The Flavour Issue

A single-page, animation-rich marketing site for **Candy Graphics**, an Edmonton digital marketing & print agency. The page is built as a warm, editorial candy-packaging world: a fixed, click-to-open introduction wraps the real Candy Graphics logo inside a physical 3D candy, opens the wrapper to reveal it, then hands the opened candy to the hero, where it stays as a live Three.js object.

No build step, no framework, **no runtime network requests** — Three.js, GSAP, fonts, icons, images and the motion study are all vendored or generated locally. Open `index.html` through any static server.

> **Design + motion rationale:** [`docs/creative-direction.md`](docs/creative-direction.md)  
> **Technical summary:** [`docs/implementation.md`](docs/implementation.md)  
> **QA report:** [`docs/qa-report.md`](docs/qa-report.md)

## Run

```powershell
python -m http.server 9317 --bind 127.0.0.1
# open http://127.0.0.1:9317/
```

Serve over HTTP, not `file://` — the page uses ES modules and `fetch()`-free dynamic imports, which browsers block on the `file:` scheme. Any static server works; port 9317 is the documented default.

## The signature moment — opening the candy

On first load the introduction is a full-screen dialog (`#intro`, `role="dialog"`, `aria-modal="true"`). A procedurally built Three.js candy — pleated foil wrapper, twisted tails, ribbon and sprinkle confetti, with the **actual `assets/img/logo.webp` mapped as a texture on the candy's core** — floats in the stage. The logo is physically occluded by the foil shells; it is not a DOM overlay that fades in.

| Stage | What happens |
| --- | --- |
| **Sealed** | The page behind is `inert`, scroll is locked, focus sits on **Open the candy** (`#introOpen`), and the stage status "Ready. Open the candy to reveal the Candy Graphics logo." is announced through `#introStatus`. |
| **Open** | Click/tap **Open the candy**, click the stage, press `Enter`/`Space`, scroll the wheel, or swipe. The wrapper twists, peels open and the camera pushes in (≈2 s, GSAP timeline). The real logo is revealed on the core. Intro decor, copy and the Skip button fade away as the stage becomes the only focus. |
| **Hold + reveal** | The opened candy holds briefly; a cream split-curtain (`intro__veil`) opens and the intro layer fades. |
| **Handoff** | The Three.js canvas is reparented into `#heroStage` (`#heroCanvas`) and its bounds are tweened to the hero stage rect, so the opened candy you just unwrapped is the same object now sitting in the hero, switching to its idle pose. Focus moves to `<main>`, the page becomes interactive and scroll unlocks. |
| **Hero idle** | `candy-scene.js` keeps the opened candy gently floating with pointer-driven camera parallax. The canvas pauses offscreen, disposes its WebGL context after leaving the viewport, and is recreated on return. |

**Escape hatches (always available):**

- **Skip intro** button (`#introSkip`) and the `Esc` key — during loading, sealed, opening or holding. Skipping in the sealed state snaps the candy open and fast-hands it to the hero; skipping during loading aborts the scene and shows the hero immediately.
- **Unwrap again** buttons (`[data-replay-intro]`) in the header, the hero and the footer re-open the intro (the hero scene is disposed first to keep one WebGL context). They are hidden whenever the 3D intro cannot run.
- **Bypasses:** `?skipintro`, `?intro=0`, any deep link with a hash other than `#` / `#top` / `#main` (for example `/#services`), a reduced-motion preference, or a browser without WebGL start directly in the hero and scroll to the target.
- **Fallback:** if WebGL is unavailable or context creation fails, the intro never blocks the page. The hero shows the static opened-candy illustration `assets/img/candy-open.svg` (with the real logo embedded inside) and all content works normally.
- **Loading timeout:** if the intro scene has not become ready within 10 s it is bypassed with a console note; nothing is permanently hidden.

Forcing the intro while already open or while another replay is running is ignored, and every async step is guarded by a token so a skip can never be overwritten by a late promise.

## Page flow

| # | Section | What happens |
| --- | --- | --- |
| — | **Header** (`#siteHeader`) | Vanilla bar that gains a solid background and shadow after scrolling. Inline nav on desktop, replay-intro button, phone link, **Free consultation** CTA. At ≤1120 px the nav becomes a drawer (`#menuToggle`): `aria-expanded`, scrim, `inert` background, scroll lock, focus trap, `Esc` closes and returns focus, tapping a link closes it. |
| 00 | **Hero** (`#top`) | *“Creativity that attracts. Marketing that delivers.”* over the opened-candy stage, a skewed marquee strip, three verified facts (2025 / 9+ services / Local & Global) and a replay link. Without WebGL it shows the static candy illustration. |
| 01 | **About** (`#about`) | The story on strawberry: “Helping brands grow, connect & stand out.”, the brand promise card and three pillars — Wrapped → Unwrapped → Tasted. |
| 02 | **Services — The Flavour Index** (`#services`) | Eight ARIA tabs (`web, seo, social, brand, design, video, ads, print`) with roving arrow-key focus. Each tab has a matching accent, a CSS/DOM animated stage scene, a description panel and a checklist. `#panel-…` legacy hashes select the matching service. |
| 03 | **Why Us** (`#why`) | Four “shift” cards — Visible, Targeted, Measurable, Fast & reliable — each with its own CSS before/after micro-story (search result, social posts, analytics chart, quick-turnaround list) and the verified value proposition copy. |
| 04 | **Process** (`#process`) | Discover → Strategize → Create → Optimize. A sticky art board follows the step nearest the reading line, driven by scroll geometry (so clicks, jumps and resizes all land correctly). |
| 05 | **Video Production** (`#production`) | An original 8-second **motion study** in a native `<video controls preload="none" poster>` labelled *“Original motion study · not client footage”*, with a play overlay, plus the five verified service lines. |
| 06 | **Printing — The Print Studio** (`#printing`) | Four print groups as tabs (Paper & promo, Folded & cards, Brand & signage, Labels & packaging) totalling 15 products. Each group swaps a CSS prop scene, caption and highlighted group in the dark product index. |
| 07 | **Proof** (`#proof`) | “Candy Graphics in numbers.” with the verified 2025 / 9+ / Local & Global facts and a counter-running industry ticker — no invented clients, logos or testimonials. |
| 08 | **FAQ** (`#faq`) | Six-question accordion, one open at a time, first open by default. Buttons use `aria-expanded`/`aria-controls`; collapsed answers are `inert`; the icon becomes a minus on the yellow coin. |
| — | **Final CTA** (`#cta`) | *“Let’s make something unforgettable.”* over a lemon field, ribbon and confetti strip; buttons jump to the form and the phone number. |
| 09 | **Contact** (`#contact`) | Verified details only: call `(587) 936-2194`, website `candygraphics.com`, Edmonton, Alberta, Canada, WhatsApp. The form validates inline and hands off to WhatsApp or a configured endpoint. |
| — | **Footer** (`#siteFooter`) | Logo, Services / Company / Get in touch columns, dynamic year (`#year`), replay link and contact details. |

### Flavour Index accents

| Service | Tab/panel id | Accent token | Accent hex |
| --- | --- | --- | --- |
| Website Design | `panel-web` / `service-web` | blueberry | `#2342e8` |
| Search Engine Optimization | `panel-seo` / `service-seo` | tangerine | `#ff6b2c` |
| Social Media Marketing | `panel-social` / `service-social` | strawberry | `#ff4f87` |
| Branding | `panel-brand` / `service-brand` | grape | `#7b57f6` |
| Graphic Design | `panel-design` / `service-design` | lemon | `#ffd84a` |
| Video Editing | `panel-video` / `service-video` | cocoa | `#24151d` |
| Google, YouTube & Meta Ads | `panel-ads` / `service-ads` | mint | `#72e4c1` |
| Printing Services | `panel-print` / `service-print` | aqua | `#5edde0` |

## Motion contract & fallbacks

Libraries (local, `vendor/`): **Three.js 0.170.0** (ES module build) for the one hero/intro WebGL scene; **GSAP 3.12.5** + **ScrollTrigger** for the intro timeline, scroll progress and staggered reveals. There is **no Lenis / smooth-scroll hijacking** and no other animation library: every section scene is CSS/DOM. Icons are a self-hosted subset of Bootstrap Icons (`candy-icons.woff2`). Fonts are self-hosted **Bricolage Grotesque** (display) and **Plus Jakarta Sans** (body).

The page is designed to stay complete in every mode:

| Mode | Trigger | Result |
| --- | --- | --- |
| **Motion** | Default, WebGL + GSAP available | `html.js.ui-ready.motion-ready`. Intro plays, hero 3D lives, reveal pre-states animate in, CSS scenes and tickers run. |
| **Reduced motion** | `prefers-reduced-motion: reduce` | Intro and hero WebGL are bypassed; `motion-ready` is never added, so nothing is hidden waiting to reveal. All CSS animations/transitions collapse to one frame, marquees stop, FAQ and tabs still work. Replay buttons stay hidden. The page updates live if the preference changes. |
| **GSAP unavailable** | `gsap.min.js` fails to load | Intro still works with WAAPI/promise fallbacks (`playOpen()` snaps, handoff completes); reveals are not hidden; tabs, drawer, FAQ, printing and the form all continue in vanilla JS. |
| **WebGL unavailable / blocked** | No context or context lost | Intro is bypassed; hero shows `assets/img/candy-open.svg`; replay controls are hidden; all sections behave normally. |
| **Slow scene** | Intro not ready in 10 s | Intro is bypassed with a console note and the hero starts its own scene directly (or shows the static fallback if that also fails). |
| **No JavaScript** | JS disabled | `html` has no `.js` class: content is fully visible (all eight service panels, all print groups, all FAQ answers), replay buttons and intro are hidden, the static hero illustration shows. |
| **Deep link / bypass** | `?skipintro`, `?intro=0`, hashed URL | Intro is skipped; the hero scene starts directly; deep-link hash is scrolled into view after fonts/layout settle. |

Reveal pre-states live behind `.motion-ready`, and inactive panels/props behind `ui-ready`, so with scripts broken the page never hides content.

## Contact form

`#contactForm` ships with `data-endpoint=""` and `novalidate`.

- **No endpoint (default):** validates, opens WhatsApp (`https://wa.me/15879362194?text=…`) with the greeting, name, optional phone, email, service and message pre-filled, shows a success alert with a direct WhatsApp link / SMS / phone fallback, fires a small confetti burst (skipped under reduced motion) and resets the form. If the browser blocks the popup, the alert contains a manual WhatsApp link instead.
- **With an endpoint:** set e.g. `data-endpoint="https://your-domain.example/api/contact"` `. The form `POST`s JSON with `Content-Type: application/json`; any 2xx is success, anything else shows an error alert with WhatsApp/phone fallbacks. While in flight the button is disabled, `aria-busy="true"` and reads “Sending…”.

```json
{
  "name": "Alex Morgan",
  "phone": "(587) 555-0123",
  "email": "alex@yourbrand.com",
  "service": "Website Design",
  "message": "We need a new website and a brand refresh before launch."
}
```

Validation: name ≥ 2 characters; phone optional but ≥ 7 digits when provided; valid email; service selected; message ≥ 10 characters. Errors add `.is-invalid` to the `.field`, `aria-invalid="true"` to the control and update the inline `.invalid-feedback`; `#formStatus` is a live region, focus moves to the first invalid field.

## Motion study

`assets/video/motion-study.mp4` is an **original, silent, 8.0 s, 1280×720, 24 fps H.264** piece (≈720 KB, `+faststart`, no audio track) with poster `assets/video/motion-study-poster.webp`. It is labelled in the UI as *“Original motion study · not client footage”*; no client footage, stock, or licensed music exists in the repo.

Scenes: **A** “Ideas, unwrapped.” (candy reveal + marquee) → **B** “Pick a flavour.” (four flavour chapter cards) → **C** “Make it memorable.” (video slate with timeline and play head) → **D** the Candy Graphics end card.

Regenerate (needs Python 3 with Pillow, FFmpeg on PATH, and the Windows font `bahnschrift.ttf`):

```powershell
python tools/make-motion-study.py
```

## File map

```text
index.html                      Full page: SEO/OG meta, JSON-LD (ProfessionalService),
                                intro dialog, header, all sections, form, footer
assets/css/tokens.css           @font-face, palette, flavour accents, type & motion tokens
assets/css/base.css             Reset, shared UI, buttons, header/drawer, intro overlay, footer shell
assets/css/sections.css         Section layouts, scenes, props, states and responsive rules
assets/css/motion.css           Keyframes, reveal pre-states, scene/process/print/ticker motion, reduced-motion guards
assets/js/intro.js              Intro arm/open/skip/reveal/handoff, veil, focus trap, hero scene lifecycle + replay
assets/js/candy-scene.js        Procedural Three.js candy: foil texture, logo core, tails, ribbon, confetti, timeline API
assets/js/interactions.js       Header, scroll progress, reveals, drawer, Flavour Index tabs, process sync, video overlay,
                                Print Studio tabs, FAQ accordion, hash routing, helper hooks, form init
assets/js/contact-form.js       Validation, endpoint POST / WhatsApp handoff, status alerts, confetti
assets/img/logo.webp            Official Candy Graphics logo (texture on the 3D core; unchanged)
assets/img/logo-white.webp      Official reverse logo for the dark footer (unchanged)
assets/img/favicon.png          Favicon
assets/img/creative-desk.webp   About-section illustration
assets/img/candy-open.svg       Static opened-candy hero fallback (logo embedded, used without WebGL / JS)
assets/video/                   motion-study.mp4 + motion-study-poster.webp
vendor/three@0.170.0/           three.module.min.js + LICENSE
vendor/gsap@3.12.5/             gsap.min.js + ScrollTrigger.min.js
vendor/bootstrap-icons@1.11.3/  candy-icons.css + candy-icons.woff2 + LICENSE (self-hosted subset)
vendor/google-fonts/            bricolage-latin.woff2, Plus Jakarta Sans variable latin, OFL licences
tools/make-motion-study.py      Reproducible generator for the motion study + poster
docs/                           creative-direction.md, implementation.md, qa-report.md
archive/                        v1-dark-navy-site.zip, v2-paper-pop-site.zip (earlier design backups)
```

Footprint: `index.html` ≈ 80 KB, `assets/` ≈ 1.2 MB (≈ 0.76 MB of that the motion study), `vendor/` ≈ 0.96 MB (≈ 0.68 MB Three.js, ≈ 0.11 MB GSAP, ≈ 0.15 MB fonts). The initial view loads the HTML, four CSS files, two fonts, the icon font, GSAP + ScrollTrigger, two ES modules, Three.js and `logo.webp`; everything below the fold — the desk illustration, the video and the poster — is lazy/`preload="none"`.

## Accessibility

- Skip link, semantic landmarks (`header`, `nav`, `main`, `footer`, labelled sections), one `h1`, ordered headings, `lang="en"`, descriptive title and meta description.
- Intro: `role="dialog"`, `aria-modal="true"`, labelled/described, page made `inert`, focus trapped on Skip/Open, `Esc` skip, status announced via `#introStatus` (`role="status"`), focus handed to `main` afterwards.
- Drawer: `aria-expanded`/`aria-controls`, `inert` background, focus trap, `Esc` + focus return, closes on link click and on resize to desktop.
- Flavour Index and Print Studio are honest ARIA tab sets (`role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, roving `tabindex`, Arrow/Home/End keys). Panels hidden with `hidden` + `inert`-equivalent removal from tab order.
- FAQ: `aria-expanded`/`aria-controls`, collapsed answers `inert`.
- Form: every control labelled, errors linked with `aria-describedby`, `aria-invalid`, focus moved to first error, live status region.
- All images have `alt` + intrinsic `width`/`height` (decorative ones `alt=""`). Video has controls and an `aria-describedby` caption.
- `:focus-visible` rings throughout; `prefers-reduced-motion` respected; contrast checked against vanilla/cocoa/candy chapter backgrounds.

## Editing content

- **Copy, links, phone/WhatsApp, FAQ, service options:** edit `index.html`.
- **Palette, fonts, spacing, eases:** edit `:root` in `assets/css/tokens.css`.
- **Flavour Index:** keep the tab ids (`panel-web … panel-print`), `data-service`, `data-accent`, `data-label` in sync with the matching scene (`data-scene`), panel (`data-panel`) and panel id (`service-…`). Scenes use the accent via `[data-accent]` on `.flavour__stage`.
- **Print Studio:** each `.print-tab[data-print-group]` must match a `.print-prop[data-prop]`, a `.print-group[data-print-list]` and an entry in the `notes` object inside `initPrint()` in `assets/js/interactions.js` (the stage caption).
- **Process:** the `notes` array inside `initProcess()` in `assets/js/interactions.js` supplies the sticky-board caption for each of the four `.process__step` elements; art layers use `.process-art` in order.
- **3D candy:** `assets/js/candy-scene.js` builds everything procedurally (foil canvas texture, logo texture from `logo.webp`, geometry, GSAP timeline). Change palette there for the foil colours; the logo file itself should stay untouched.
- **Motion study:** edit scene functions in `tools/make-motion-study.py`, re-run it, then update the poster/video references if filenames change.

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari): ES modules, dynamic `import()`, CSS `clamp()`/`aspect-ratio`/`:focus-visible`/`overflow: clip`, `inert`, WebGL 2 (the 3D piece; without it the static fallback is shown), `matchMedia`, CSS `translate`/`rotate`/`scale` properties in keyframes. Without JavaScript, WebGL, GSAP or with reduced motion the page degrades to the complete static/functional layout described above.

## Known content limits (deliberately not invented)

- No client showreel, client logos, testimonials, case studies or additional statistics exist in the repo; the video is an original motion study and is labelled as such, and proof uses only the verified facts (founded 2025, 9+ services, Local & Global, Edmonton).
- No verified public email address or social profiles are published; contact is phone, WhatsApp, and the form.
- No form backend is configured (`data-endpoint=""`); delivery defaults to a pre-filled WhatsApp handoff.
#   c a n d y - g r a p h i c  
 