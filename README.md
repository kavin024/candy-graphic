# Candy Graphics - The Flavour Issue

A single-page, animation-rich marketing site for **Candy Graphics**, an Edmonton digital marketing & print agency. The page is built as a warm, editorial candy-packaging world: a fixed, click-to-open introduction wraps the real Candy Graphics logo inside a physical 3D candy, opens the wrapper to reveal it, then hands the opened candy to the hero, where it stays as a live Three.js object.

No build step, no framework, **no runtime network requests** - Three.js, GSAP, fonts, icons, images and the motion study are all vendored or generated locally. Open `index.html` through any static server.

> **Design + motion rationale:** [`docs/creative-direction.md`](docs/creative-direction.md)
> **Technical summary:** [`docs/implementation.md`](docs/implementation.md)
> **QA report:** [`docs/qa-report.md`](docs/qa-report.md)

## Run

```powershell
python -m http.server 9317 --bind 127.0.0.1
# open http://127.0.0.1:9317/
```

Serve over HTTP, not `file://` - the page uses ES modules and `fetch()`-free dynamic imports, which browsers block on the `file:` scheme. Any static server works; port 9317 is the documented default.

Content / consistency check (zero dependencies, Node 18+):

```powershell
node tools/content-audit.mjs
```

## The signature moment - opening the candy

On first load the introduction is a full-screen dialog (`#intro`, `role="dialog"`, `aria-modal="true"`). A procedurally built Three.js candy - pleated foil wrapper, twisted tails, ribbon and sprinkle confetti, with the **actual `assets/img/logo.webp` mapped as a texture on the candy's core** - floats in the stage. The logo is physically occluded by the foil shells; it is not a DOM overlay that fades in.

| Stage | What happens |
| --- | --- |
| **Loading** | The intro opens in its loading state (`is-loading`) and waits for **both** the Three.js scene to finish entering **and** the logo texture to settle (`onLogo(true)` on the scene API). Only then does it arm the **Open the candy** button. |
| **Sealed** | The page behind is `inert`, scroll is locked, focus sits on **Open the candy** (`#introOpen`), and the stage status "Ready. Open the candy to reveal the Candy Graphics logo." is announced through `#introStatus`. |
| **Open** | Click/tap **Open the candy**, click the stage, press `Enter`/`Space`, scroll the wheel, or swipe. The wrapper twists, peels open and the camera pushes in (~2 s, GSAP timeline). The real logo is revealed on the core. Intro decor, copy and the Skip button fade away as the stage becomes the only focus. |
| **Hold + reveal** | The opened candy holds briefly; a cream split-curtain (`intro__veil`) opens and the intro layer fades. |
| **Handoff** | The Three.js canvas is reparented into `#heroStage` (`#heroCanvas`) and its bounds are tweened to the hero stage rect, so the opened candy you just unwrapped is the same object now sitting in the hero, switching to its idle pose. Focus moves to `<main>`, the page becomes interactive and scroll unlocks. |
| **Hero idle** | `candy-scene.js` keeps the opened candy gently floating with pointer-driven camera parallax, capped at ~30 fps while no timeline is playing. The canvas pauses offscreen, disposes its WebGL context after leaving the viewport, and is recreated on return. |

**Escape hatches (always available):**

- **Skip intro** button (`#introSkip`) and the `Esc` key - during loading, sealed, opening or holding. Skipping in the sealed state snaps the candy open and fast-hands it to the hero; skipping during loading aborts the scene and shows the hero immediately.
- **Unwrap again** buttons (`[data-replay-intro]`) in the header, the hero and the footer re-open the intro (the hero scene is disposed first to keep one WebGL context). They are hidden whenever the 3D intro cannot run.
- **Bypasses:** `?skipintro`, `?intro=0`, any deep link with a hash other than `#` / `#top` / `#main` (for example `/#services`), a reduced-motion preference, or a browser without WebGL start directly in the hero and scroll to the target.
- **Fallback:** if WebGL is unavailable, context creation fails, or the logo texture fails to load (`onLogo(false)`), the intro never blocks the page. The scene is disposed and the hero shows the static opened-candy illustration `assets/img/candy-open.svg` (with the real logo embedded inside); all content works normally.
- **Loading timeouts:** if the logo texture has not settled within 5 s it is treated as failed and the intro is bypassed; if the intro scene is still not ready after 10 s it is bypassed with a console note. Nothing is permanently hidden.

Forcing the intro while already open or while another replay is running is ignored, and every async step is guarded by a token so a skip can never be overwritten by a late promise.

## Page flow

| # | Section | What happens |
| --- | --- | --- |
| - | **Header** (`#siteHeader`) | Vanilla bar that gains a solid background and shadow after scrolling. Inline nav on desktop (9 links: About, Services, Work, Why Us, Process, Production, Printing, FAQ, Contact), replay-intro button, phone link, **Start a project** CTA. At ≤1120 px the nav becomes a drawer (`#menuToggle`): `aria-expanded`, scrim, `inert` background, scroll lock, focus trap, `Esc` closes and returns focus, tapping a link closes it. |
| 00 | **Hero** (`#top`) | *"Creativity that attracts. Marketing that delivers."* over the opened-candy stage, a skewed marquee strip, three verified facts (2025 / **8** services / Local & Global) and a replay link. Without WebGL it shows the static candy illustration. |
| 01 | **About** (`#about`) | The story on strawberry: "Helping brands grow, connect & stand out.", the brand promise card and three pillars - Wrapped → Unwrapped → Tasted. |
| 02 | **Services - The Flavour Index** (`#services`) | A continuous **scroll stack**: all eight services (`web, seo, social, brand, design, video, ads, print`) are visible one after another as the reader scrolls - each with its accent stage, CSS/DOM animated scene, description panel, checklist and CTA. A sticky "Jump to a flavour" index follows the reader (active link tracks the service crossing the reading line, its hard shadow takes the active flavour's accent, and a gradient **progress meter** fills 1/8 per flavour reached) and jumps smoothly to `#panel-*`; at ≤960 px the index becomes a two-column grid above the stack. Each service rises into place as it enters the viewport: the stage settles from a slight tilt/scale while its inner scene drifts up, the panel slides in, and the moment a service becomes active its stage gets a one-shot **light-sweep sheen**. Nothing is hidden behind a click. Labels and panel headings use the **canonical 8 service names** (see below). |
| 03 | **Selected Work** (`#work`) | Four clearly labelled **conceptual studies** (The Flavour Issue, Sweet Delivery, Motion Study 01, Search, Unwrapped), each with a CSS artwork, summary, points and service tag links. A JS-generated single-select filter bar (`All work` + the six services used) filters the cards and announces counts through a live region; without JS the filters stay hidden and all four cards show. |
| 04 | **Why Us** (`#why`) | Four "shift" cards - Visible, Targeted, Measurable, Fast & reliable - each with its own CSS before/after micro-story (search result, social posts, analytics chart, quick-turnaround list) and the verified value proposition copy. |
| 05 | **Process** (`#process`) | Discover → Strategize → Create → Optimize. A sticky art board follows the step nearest the reading line, driven by scroll geometry (so clicks, jumps and resizes all land correctly). |
| 06 | **Video Production** (`#production`) | An original 8-second **motion study** in a native `<video controls preload="metadata" poster>` labelled *"Original motion study · not client footage"*. The play button and "Original motion study" badge sit in a control bar (`.screening__bar`) below the frame, never on top of the video. Plus the five verified service lines. |
| 07 | **Printing - The Print Studio** (`#printing`) | Four print groups as tabs (Paper & promo, Folded & cards, Brand & signage, Labels & packaging) totalling 15 products. Each group swaps a CSS prop scene, caption and highlighted group in the dark product index. |
| 08 | **Proof** (`#proof`) | "Candy Graphics in numbers." with the verified 2025 / **8** / Local & Global facts and a counter-running industry ticker - no invented clients, logos or testimonials. |
| 09 | **FAQ** (`#faq`) | Six-question accordion, one open at a time, first open by default. Buttons use `aria-expanded`/`aria-controls`; collapsed answers are `inert`; the icon becomes a minus on the yellow coin. A small "Ask us" button in the left intro is a secondary prompt to the form. |
| - | **Final CTA** (`#cta`) | *"Let's make something unforgettable."* over a lemon field, ribbon and confetti strip; primary button **Start a project** jumps to the form and the phone number is beside it. |
| 10 | **Contact** (`#contact`) | Verified details only: call `(587) 936-2194`, website `candygraphics.com`, Edmonton, Alberta, Canada, WhatsApp. The form validates inline and either hands off to WhatsApp (default) or POSTs to a configured endpoint. See **Contact form**. |
| - | **Footer** (`#siteFooter`) | Logo, Services / Company / Get in touch columns, dynamic year (`#year`), replay link and contact details. Primary footer button is **Start a project**. |

### Canonical 8 service names

Used verbatim in the Flavour Index index links and panel headings, contact `<select>`, service `data-preselect` links, FAQ answer, ProfessionalService JSON-LD `hasOfferCatalog`, and the footer Services column:

1. Website Design
2. Search Engine Optimization
3. Social Media Marketing
4. Branding
5. Graphic Design
6. Video Production & Editing
7. Paid Advertising — Google, YouTube and Meta
8. Printing Services

`tools/content-audit.mjs` fails if any of these lists drift out of sync.

### Flavour Index accents

Each service is an `<article class="flavour-item" id="panel-…">` in the stack, while the index link uses the same id as its `href="#panel-…"`.

| Service | Item / panel id | Accent token | Accent hex |
| --- | --- | --- | --- |
| Website Design | `panel-web` / `service-web` | blueberry | `#2342e8` |
| Search Engine Optimization | `panel-seo` / `service-seo` | tangerine | `#ff6b2c` |
| Social Media Marketing | `panel-social` / `service-social` | strawberry | `#ff4f87` |
| Branding | `panel-brand` / `service-brand` | grape | `#7b57f6` |
| Graphic Design | `panel-design` / `service-design` | lemon | `#ffd84a` |
| Video Production & Editing | `panel-video` / `service-video` | cocoa | `#24151d` |
| Paid Advertising — Google, YouTube and Meta | `panel-ads` / `service-ads` | mint | `#72e4c1` |
| Printing Services | `panel-print` / `service-print` | aqua | `#5edde0` |

Long names ("Search Engine Optimization", "Video Production & Editing", "Paid Advertising — Google, YouTube and Meta") use per-service font sizing. On desktop the index is sticky beside the stack; at ≤1180 px each item becomes one column (stage above text); at ≤960 px the index moves above the stack as a two-column grid; at ≤400 px the grid stays two columns with slightly smaller type so the list stays compact and no label clips. `scroll-margin-top: 8px` on `.flavour-item` combines with the global header `scroll-padding-top` so jumps land just under the fixed header.

### Selected Work data contract

Each study is a plain `<article>` in `#work`:

```html
<article class="work-card"
         data-project
         data-work-slug="the-flavour-issue"
         data-work-status="conceptual"
         data-work-services="brand web design"
         data-reveal>
  ...
  <div class="work-card__tags" aria-label="Services explored">
    <a href="#panel-brand">Branding</a>
    ...
  </div>
</article>
```

- `data-work-services` holds space-separated filter tokens from the fixed map in `initWork()` (`brand → Branding`, `web → Website Design`, `design → Graphic Design`, `print → Printing Services`, `video → Video Production & Editing`, `seo → Search Engine Optimization`). Tag links (`#panel-*`) must use the canonical service name and be declared in that attribute - enforced by `tools/content-audit.mjs`.
- `data-work-status="conceptual"` is required on every study and paired with the visible **Conceptual study** badge and section disclosure. Do not add invented clients, metrics or results.
- Filters are generated by JavaScript from the tokens actually present, as `aria-pressed` buttons inside `[data-work-filters]` (hidden in HTML until JS runs). Re-shown cards get `.is-inview` so reveal transitions never leave them stuck invisible. The `[data-work-live]` status region announces counts.
- Adding a study: add the `<article>` with a unique slug, a CSS artwork variant in `sections.css` (or reuse `.work-art` styles), and valid tokens/tag links. No JS change is needed unless a new token is introduced.

## Motion contract & fallbacks

Libraries (local, `vendor/`): **Three.js 0.170.0** (ES module build) for the one hero/intro WebGL scene; **GSAP 3.12.5** + **ScrollTrigger** for the intro timeline, scroll progress and staggered reveals. There is **no Lenis / smooth-scroll hijacking** and no other animation library: every section scene is CSS/DOM. Icons are a self-hosted subset of Bootstrap Icons (`candy-icons.woff2`). Fonts are self-hosted **Bricolage Grotesque** (display) and **Plus Jakarta Sans** (body).

The page is designed to stay complete in every mode:

| Mode | Trigger | Result |
| --- | --- | --- |
| **Motion** | Default, WebGL + GSAP available | `html.js.ui-ready.motion-ready`. Intro plays, hero 3D lives, reveal pre-states animate in, CSS scenes and tickers run. |
| **Reduced motion** | `prefers-reduced-motion: reduce` | Intro and hero WebGL are bypassed; `motion-ready` is never added, so nothing is hidden waiting to reveal. All CSS animations/transitions collapse to one frame, marquees stop, the Flavour Index still tracks the active service on scroll, and index jumps land instantly. Print tabs and FAQ still work. Replay buttons stay hidden. The page updates live if the preference changes. Offscreen-loop pausing is not set up. |
| **GSAP unavailable** | `gsap.min.js` fails to load | Intro still works with WAAPI/promise fallbacks (`playOpen()` snaps, handoff completes); reveals are not hidden; the Flavour Index links still jump and track scroll, and drawer, FAQ, printing and the form all continue in vanilla JS. |
| **WebGL unavailable / blocked** | No context or context lost | Intro is bypassed; hero shows `assets/img/candy-open.svg`; replay controls are hidden; all sections behave normally. |
| **Logo texture fails** | `onLogo(false)` or 5 s logo timeout | Scene is disposed and the intro is bypassed; hero shows the static fallback; all content works. |
| **Slow scene** | Intro not ready in 10 s | Intro is bypassed with a console note and the hero starts its own scene directly (or shows the static fallback if that also fails). |
| **No JavaScript** | JS disabled | `html` has no `.js` class: content is fully visible (all four work studies, all eight service items/panels/scenes, all print groups, all FAQ answers), filter bar, replay buttons and intro are hidden, the static hero illustration shows. Service index links are plain anchors and still jump. |
| **Offscreen / background tab** | Section or single service item leaves the viewport (`IntersectionObserver`, `rootMargin: 120px`) or tab hidden (`visibilitychange`) | `.is-loops-paused` on sections and `.flavour-item` articles / `.is-page-hidden` on `<html>` pauses all descendant CSS animations with `animation-play-state: paused !important`. The 3D hero already stops outside the viewport and caps its idle loop at ~30 fps. |

Reveal pre-states live behind `.motion-ready`, and inactive print props and collapsed FAQ answers behind `ui-ready`, so with scripts broken the page never hides content.

## Contact form

`#contactForm` ships with `data-endpoint=""` and `novalidate`. The submit label is set by `contact-form.js` to match what will actually happen:

- **No endpoint (default - honest WhatsApp handoff):** the button reads **Continue to WhatsApp** and the static route note says nothing is sent from the page. On submit the form validates, then opens a prefilled `https://wa.me/15879362194?text=…` chat (greeting, name, optional phone, email, service, message) via a real anchor click (`target="_blank" rel="noopener noreferrer"`). The status message says **"One more step… WhatsApp should now be open… Nothing has been sent yet"** with a direct WhatsApp link and phone fallback. The form is **not reset** so the visitor can retry; there is no "sent" claim, no delivery-time promise and no "one business day" SLA. A small confetti burst fires (skipped under reduced motion).
- **With an endpoint:** set e.g. `data-endpoint="https://your-domain.example/api/contact"`; the button reads **Send project request**. The form `POST`s JSON with `Content-Type: application/json` and `Accept: application/json`, with an in-flight lock (`isSubmitting`), disabled button, `aria-busy="true"` and "Sending…" label. A 10 s `AbortController` timeout aborts slow requests. Any 2xx → success alert + confetti + reset; non-2xx, network failure or timeout → honest error alert (keeps form data) with phone and prefilled WhatsApp fallbacks. Double submits during the request are ignored.

```json
{
  "name": "Alex Morgan",
  "phone": "(587) 555-0123",
  "email": "alex@yourbrand.com",
  "service": "Website Design",
  "message": "We need a new website and a brand refresh before launch."
}
```

Validation: name ≥ 2 characters; phone optional but ≥ 7 digits when provided; valid email; service selected; message ≥ 10 characters. Errors add `.is-invalid` to the `.field`, `aria-invalid="true"` to the control and update the inline `.invalid-feedback`; `#formStatus` is a live region (`role="status" aria-live="polite"`), focus moves to the first invalid field.

## SEO & sharing

- **Title / description:** rewritten; the meta description names all eight canonical services.
- **Canonical / Open Graph / Twitter:** currently set to `https://fully-animated-02-new.vercel.app/` with a dedicated **1200×630** share card `assets/img/og-flavour-issue.webp` (`og:image:width/height`, `twitter:card=summary_large_image`, `twitter:image`). **When the primary domain is confirmed, swap the origin** in `index.html` (`<link rel="canonical">`, `og:url`, `og:image`, `twitter:image`, and the JSON-LD `@id` / `url` / `image` / `logo`), `robots.txt` (`Sitemap:`) and `sitemap.xml` (`<loc>`) - `node tools/content-audit.mjs` checks that canonical, `og:url` and the sitemap origin agree.
- **JSON-LD:** two valid blocks - `ProfessionalService` (with `@id`, image/logo, `areaServed` Edmonton / Alberta / Canada, `hasOfferCatalog` listing the canonical 8 services) and `FAQPage` whose six Q/A pairs match the visible FAQ verbatim (enforced by the audit script).
- **`robots.txt` / `sitemap.xml`:** added at the site root; the sitemap lists the single canonical URL.
- **CTA naming:** primary calls to action are unified as **Start a project** (header, hero, CTA band, footer); service panels keep their descriptive `link-arrow` links that preselect the matching service in the form.

## Motion study

`assets/video/motion-study.mp4` is an **original, silent, 8.0 s, 1280x720, 24 fps H.264** piece (~720 KB, `+faststart`, no audio track) with poster `assets/video/motion-study-poster.webp`. It is labelled in the UI as *"Original motion study · not client footage"*; no client footage, stock, or licensed music exists in the repo. The `<video>` uses `preload="metadata"`; the play button and badge live in the `.screening__bar` below the frame so they never cover the picture.

Scenes: **A** "Ideas, unwrapped." (candy reveal + marquee) → **B** "Pick a flavour." (four flavour chapter cards) → **C** "Make it memorable." (video slate with timeline and play head) → **D** the Candy Graphics end card.

Regenerate (needs Python 3 with Pillow, FFmpeg on PATH, and the Windows font `bahnschrift.ttf`):

```powershell
python tools/make-motion-study.py
```

## File map

```text
index.html                      Full page: SEO/OG/Twitter meta, JSON-LD (ProfessionalService, FAQPage),
                                intro dialog, header, all sections incl. Selected Work, form, footer
robots.txt                      Crawler rules + sitemap pointer
sitemap.xml                     Single-URL sitemap on the current canonical origin
assets/css/tokens.css           @font-face, palette, flavour accents, type & motion tokens
assets/css/base.css             Reset, shared UI, buttons, header/drawer, intro overlay, footer shell
assets/css/sections.css         Section layouts, scenes, props, Selected Work art, screening bar, responsive rules
assets/css/motion.css           Keyframes, reveal pre-states, scene/process/print/ticker motion, offscreen pause, reduced-motion guards
assets/js/intro.js              Intro arm/open/skip/reveal/handoff, logo-readiness gate, veil, focus trap, hero scene lifecycle + replay
assets/js/candy-scene.js        Procedural Three.js candy: foil texture, logo core + onLogo callback, tails, ribbon, confetti, timeline API, idle fps cap
assets/js/interactions.js       Header, scroll progress, reveals, drawer, Flavour Index scroll-spy + jumps, Selected Work filters, offscreen loop pause,
                                process sync, video play bar, Print Studio tabs, FAQ accordion, hash routing, helper hooks
assets/js/contact-form.js       Validation, honest WhatsApp handoff / endpoint POST with lock + 10 s timeout, status alerts, confetti
assets/img/logo.webp            Official Candy Graphics logo (texture on the 3D core; unchanged)
assets/img/logo-white.webp      Official reverse logo for the dark footer (unchanged)
assets/img/favicon.png          Favicon
assets/img/creative-desk.webp   About-section illustration
assets/img/candy-open.svg       Static opened-candy hero fallback (logo embedded, used without WebGL / JS)
assets/img/og-flavour-issue.webp 1200x630 social share card (WebP, generated from the site's own art direction)
assets/video/                   motion-study.mp4 + motion-study-poster.webp
vendor/three@0.170.0/           three.module.min.js + LICENSE
vendor/gsap@3.12.5/             gsap.min.js + ScrollTrigger.min.js
vendor/bootstrap-icons@1.11.3/  candy-icons.css + candy-icons.woff2 + LICENSE (self-hosted subset)
vendor/google-fonts/            bricolage-latin.woff2, Plus Jakarta Sans variable latin, OFL licences
tools/make-motion-study.py      Reproducible generator for the motion study + poster
tools/content-audit.mjs         Zero-dependency consistency audit for services, FAQ/JSON-LD parity, work contract, print count, SEO tags
docs/                           creative-direction.md, implementation.md, qa-report.md
archive/                        v1-dark-navy-site.zip, v2-paper-pop-site.zip (earlier design backups)
```

Footprint: `index.html` ≈ 80 KB, `assets/` ≈ 1.2 MB (≈ 0.76 MB of that the motion study), `vendor/` ≈ 0.96 MB (≈ 0.68 MB Three.js, ≈ 0.11 MB GSAP, ≈ 0.15 MB fonts). The initial view loads the HTML, four CSS files, two fonts, the icon font, GSAP + ScrollTrigger, two ES modules, Three.js and `logo.webp`; everything below the fold - the desk illustration, the video and the poster - is lazy/`preload="metadata"`.

## Accessibility

- Skip link, semantic landmarks (`header`, `nav`, `main`, `footer`, labelled sections), one `h1`, ordered headings, `lang="en"`, descriptive title and meta description.
- Intro: `role="dialog"`, `aria-modal="true"`, labelled/described, page made `inert`, focus trapped on Skip/Open, `Esc` skip, status announced via `#introStatus` (`role="status"`), focus handed to `main` afterwards.
- Drawer: `aria-expanded`/`aria-controls`, `inert` background, focus trap, `Esc` + focus return, closes on link click and on resize to desktop.
- Flavour Index is a scroll stack, not a tab widget: every service is a heading + content article in document order (so screen readers and search engines see all eight without interaction), while the index is a labelled `<nav aria-label="Service index">` of plain anchor links (`href="#panel-…"`). The link for the service crossing the reading line gets `aria-current="true"` and `.is-active`; index links jump smoothly (instantly under reduced motion) and update the URL hash to the `#panel-…` target. Every decorative scene is `aria-hidden="true"`.
- Print Studio remains an honest ARIA tab set (`role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, roving `tabindex`, Arrow/Home/End keys), with inactive props hidden from tab order.
- Selected Work filters are native `<button type="button" aria-pressed>` toggles inside a labelled `role="group"`; filtered cards use the `hidden` attribute; results are announced in a `role="status" aria-live="polite"` region; tag links jump to the matching service item.
- FAQ: `aria-expanded`/`aria-controls`, collapsed answers `inert`.
- Form: every control labelled, errors linked with `aria-describedby`, `aria-invalid`, focus moved to first error, live status region, disabled/in-flight state exposed with `aria-busy`.
- All images have `alt` + intrinsic `width`/`height` (decorative ones `alt=""`); work art is `aria-hidden` where it is purely illustrative; video has controls and an `aria-describedby` caption.
- `:focus-visible` rings throughout; `prefers-reduced-motion` respected; 44 px footer social targets; contrast checked against vanilla/cocoa/candy chapter backgrounds.

## Editing content

- **Copy, links, phone/WhatsApp, FAQ, service options:** edit `index.html`, then run `node tools/content-audit.mjs`. Keep the FAQ JSON-LD answer text identical to the visible answers.
- **Palette, fonts, spacing, eases:** edit `:root` in `assets/css/tokens.css`.
- **Flavour Index:** each service is one `<article class="flavour-item" id="panel-…" data-panel="…" data-service="…" data-accent="…">` in `.flavour__stack` holding a `.flavour__stage` (accent + `.service-scenes` + `.service-scene[data-scene]`) and a `.flavour-panel` (kicker, `<h3 id="service-title-…">`, lead, checklist, slogan, CTA). The matching index link in `.flavour__list` is `<a class="flavour__tab" href="#panel-…" data-service="…" data-accent="…" data-label="…">`. Keep ids, keys, accents, labels and scene/panel keys in sync, keep `data-label`, visible `.flavour__name` and headings on the canonical 8 names, and never re-introduce `role="tab"` or `hidden` panels here - the whole point is that all eight read in normal flow. `tools/content-audit.mjs` checks this contract.
- **Selected Work:** follow the data contract above; keep every study `data-work-status="conceptual"` and disclosed as conceptual.
- **Print Studio:** each `.print-tab[data-print-group]` must match a `.print-prop[data-prop]`, a `.print-group[data-print-list]` and an entry in the `notes` object inside `initPrint()` in `assets/js/interactions.js` (the stage caption).
- **Process:** the `notes` array inside `initProcess()` in `assets/js/interactions.js` supplies the sticky-board caption for each of the four `.process__step` elements; art layers use `.process-art` in order.
- **3D candy:** `assets/js/candy-scene.js` builds everything procedurally (foil canvas texture, logo texture from `logo.webp`, geometry, GSAP timeline). Change palette there for the foil colours; the logo file itself should stay untouched. The `onLogo(ok)` callback must be called after the logo texture resolves/rejects so `intro.js` can gate readiness.
- **Motion study:** edit scene functions in `tools/make-motion-study.py`, re-run it, then update the poster/video references if filenames change.
- **OG share card:** `assets/img/og-flavour-issue.webp` is a 1200×630 WebP. If the headline changes, regenerate it from the same design tokens.

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari): ES modules, dynamic `import()`, CSS `clamp()`/`aspect-ratio`/`:focus-visible`/`overflow: clip`, `inert`, WebGL 2 (the 3D piece; without it the static fallback is shown), `matchMedia`, CSS `translate`/`rotate`/`scale` properties in keyframes, `AbortController`. Without JavaScript, WebGL, GSAP or with reduced motion the page degrades to the complete static/functional layout described above.

## Known content limits (deliberately not invented)

- **Selected Work is conceptual only.** No client logos, names, testimonials, case studies or performance metrics exist in the repo; the four studies are self-initiated design pieces labelled "Conceptual study" and disclosed in the section intro. Replace only with real, approved work.
- No client showreel exists; the video is an original motion study and is labelled as such. Proof uses only the verified facts (founded 2025, 8 services, Local & Global, Edmonton).
- No verified public email address or social profiles are published; contact is phone, WhatsApp, and the form.
- **No form backend is configured** (`data-endpoint=""`); delivery defaults to a pre-filled WhatsApp handoff where the visitor presses send. Real email/inbox delivery has not been verified. Setting an endpoint has been verified only against mocked 200/500/timeout responses in the QA harness.
- **Canonical origin pending confirmation:** the SEO tags currently use the Vercel deployment URL `https://fully-animated-02-new.vercel.app/`; switch to `https://candygraphics.com/` once it resolves and is confirmed.
