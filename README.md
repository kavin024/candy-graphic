# Candy Graphics — Creativity that attracts. Marketing that delivers.

A single-page, fully animated marketing site for **Candy Graphics**, an Edmonton digital marketing & print agency. The page is a premium navy "eye-candy" experience: a big Three.js wrapped candy hides the brand logo in the hero, then unwraps, reveals the logo and docks it into the header — purely from scroll progress, reversing when you scroll back up. Every service, Expertise panel and interaction carries its own piece of 3D or motion.

No build step, no framework, and **no runtime network requests** — Three.js subset, fonts, GSAP, ScrollTrigger, Lenis, icons, images and the `.glb` are all vendored locally.

## Run

```powershell
python -m http.server 9317 --bind 127.0.0.1
# open http://127.0.0.1:9317/
```

Serve over HTTP (not `file://`) so the ES modules, fonts and `.glb` load normally. Any static server works; port 9317 is the documented default.

## Page flow

| # | Section | What happens |
| --- | --- | --- |
| — | **Header** (`#header`) | Fixed bar. Over the hero the brand is hidden while the 3D logo is still wrapped; the floating `#flightLogo` is the only wordmark until it docks (`.is-logo-settled`), which is also when the bar background/blur switches on. Inline nav above 1120 px; a drawer menu with `inert` background, focus trap, Escape-to-close and Lenis lock at ≤1120 px. |
| 00 | **Hero** (`#top`) | Sealed Three.js candy wrapper (GLB + procedural twin) with orbiting sprinkles, halo rings and pointer camera drift. Scroll scrubs the whole beat: wrapper peels open → official logo fades in inside → wrapper dissolves → logo flies and docks into the header. The headline *“Creativity that attracts. Marketing that delivers.”* types in line by line with a blinking caret; lead, buttons and meta follow. See **Hero scroll choreography** below. |
| — | **Marquee** (`#marquee`) | Two counter-running, clipped service ribbons — “Website Design ✦ SEO ✦ …” and a ghost row of capabilities — with spinning 3D sprinkles between the items. |
| 01 | **Story** (`#about`) | “Wrapped → Unwrapped → Tasted”: the stage candy opens and the label swaps phase as each of the three pillars crosses the scroll line; the active pillar scales in with its accent. Includes the creative desk illustration and founding story. |
| 02 | **Services** (`#services`) | Eight cards — Web, SEO, Social, Branding, Graphic Design, Video Editing, Ads, Printing — each with its own live Three.js icon (`icons3d.js`). Hover pops the icon, tilts the card with the pointer (`--rx`/`--ry`) and lights the accent glow; icons fall back to icon-font glyphs if WebGL is unavailable. |
| 03 | **Expertise** (`#expertise`) | Seven panels (`#panel-web` … `#panel-ads`) fade up in sequence, each with a lazily-mounted Three.js icon orb and an accent aura. A sticky quick-jump rail (`#expertiseRail`, 7 anchor pills, `aria-current` on the active one) follows the scroll position; clicking a pill jumps to the panel with the rail offset accounted for. ≤980 px the rail becomes a horizontal scroll strip that auto-centres the active pill. |
| 04 | **Why Us** (`#why`) | Four comparison cards (`del → strong`) whose strike-through animates on reveal, a four-step process track, and a small floating 3D gift box (`.gift3d`) with idle float and scroll drift. |
| 05 | **Video Production** (`#production`) | Bento grid: a feature card with a 3D play button (ring, orbit, disc, play/pause glyphs; `aria-pressed` reel toggle switches the card to `.is-playing` with a live equaliser bar) plus four lighter bento cards with animated orb art. |
| 06 | **Printing** (`#printing`) | 15 print-product chips, and a scroll-triggered stage (`.is-live`): print layers slide in like sheets leaving a press, the delivery box opens its lid and the doorstep badge pops. |
| 07 | **Proof** (`#proof`) | “Candy Graphics in numbers”: count-ups land on **2025** (founded), **9+** (services) and the **Local & Global** wordmark, followed by two counter-running industry strips. |
| 08 | **FAQ** (`#faq`) | Six-question accordion, one open at a time, first open by default. The arrow sits in a 3D coin that rotates on open; buttons lift on hover; collapsed panels are `inert`. |
| — | **CTA** | “Ready to make your brand unforgettable?” over 26 JS-generated rising sprinkles, with a pulsing candy-pink call button. |
| 09 | **Contact** (`#contact`) | Left: phone, website, Edmonton location, WhatsApp card. Right: validated `#contactForm` with 3D-badge field icons, inline errors, a glowing candy-pink submit, a 28-piece confetti burst on success and the `#formStatus` live region. |
| — | **Footer** | Logo, nav columns, contact column, dynamic year (`#year`) and a **Back to top** control with a 3D arrow coin. |

## Hero scroll choreography

The hero is a 320 vh scroll runway on desktop (180 vh at ≤980 px, 170 vh at ≤620 px) with a `position: sticky` stage. `scroll-reveal.js` maps the hero's progress `p` (0→1) directly to state, so every scroll position is reversible and never depends on a click:

| Progress | What you see |
| --- | --- |
| `p = 0` | Sealed wrapper, halo + orbiting sprinkles, “Sealed with strategy · scroll to unwrap” pill, scroll cue, transparent header. |
| `0.02 → 0.60` | `open = smoothstep(0.02, 0.6, p)` drives `candy.setOpen()`: shells swing apart, tails/pinch rings/bow pull away; the logo fades in at the wrapper's centre (`is-open` at `open > 0.26`); header brand stays hidden while the logo is in flight. |
| `0.56 → 0.60` | Wrapper parts shrink and spin out (`open 0.62 → 0.98`); canvas fades to 0 (`0.86 → 0.995`); `is-unwrapped` at `open > 0.985`; logo-only hold. |
| `0.68 → 0.96` | `easeInOutCubic` flight: logo arcs from centre stage to the header brand's measured position, shrinking to the brand width. |
| `0.985+` | Flight settles → `.is-logo-settled` on the header: brand fades in, the header bar and blur appear and the flight logo hides. Scrolling back up runs the same states in reverse. |

Below 980 px the hero layout switches to a two-row flow band (copy, then the 3D candy band); the flight logo is hidden there and the header brand handles the docked state.

## Motion contract & fallbacks

Libraries (local): GSAP 3.12.5 + ScrollTrigger, Lenis 1.1.20 (fed by GSAP's ticker), Three.js 0.170.0 (named-export subset) and a Bootstrap Icons subset.

The page is designed to stay complete in four modes:

| Mode | Trigger | Result |
| --- | --- | --- |
| **Motion** | Default | `html.is-motion-ready` once init completes; Lenis smooth scroll, GSAP scrub/reveals, Three.js hero and icons. |
| **Reduced motion** | `prefers-reduced-motion: reduce` | `html.is-reduced`. No Lenis/GSAP init, no WebGL: hero collapses to one viewport with the static official wordmark, headline/reveals/panels/FAQ are fully visible, printing stage is shown, marquees and sprinkles stop. Shared scroll UI (header bar, progress bar, active nav, story phase, Expertise accent + rail) still tracks native scroll; rail links use native anchor jumps with `scroll-margin-top` clearing the sticky rail. Simple CSS fades only. |
| **No libraries** | GSAP/ScrollTrigger/Lenis fail to load | `html.no-motion`, same static layout and native scroll UI as reduced motion. |
| **No JS** | JavaScript off | No `.js` class: the `html:not(.js)` rules reveal everything, show the static hero wordmark, keep FAQ answers open, hide scrub-only chrome and the dead menu toggle. |
| **GLB missing** | `candy-wrapper.glb` fails or is invalid | `#heroVisual[data-candy-source="procedural"]`; the procedural wrapper from `candy.js` carries the identical choreography. |

If motion init throws, the `.catch` handler removes `is-motion-ready`, adds `no-motion`, reveals all reveal/panel/card elements, marks the printing stage live and keeps the lightweight scroll UI running.

## 3D assets

- `assets/3d/candy-wrapper.glb` (260 KB, 7 named parts, vertex colours, clearcoat PBR) is the hero wrapper; `assets/js/candy.js` builds an identical procedural wrapper that is shown on the first frame and stays if the GLB is absent or invalid. The GLB request is kicked off at the start of `createCandyScene` before shader compilation, cached for the page lifetime, and swaps in whenever it arrives — no timeout race.
- `assets/js/icons3d.js` builds all 8 service icons and 7 Expertise panel icons procedurally from boxes, cylinders, spheres, tori and extruded prisms with shared cached materials. Panel icons are mounted lazily near the viewport and disposed as they leave, so only a handful of WebGL contexts exist at once.
- Total `assets/3d/` is ~0.26 MB; all 3D is procedural or one small GLB — well under the ~1.5 MB budget.
- `tools/build-candy-glb.mjs` regenerates the GLB from `candy.js` (dev-only; needs Node + puppeteer-core + Chrome). See `assets/3d/README.md` for the GLB contract, loader flow and replacement notes.

## Design system

- **Surfaces:** navy base `#071330`, deep `#040b1e`, soft `#0b1b40`, cards `#0e1d40` / `#142650`; ink `#fff0f8`, body `#d6def2`, muted `#9fafd1`.
- **Candy accents:** pink `#ff78b0`, yellow `#ffe074`, aqua `#75e8e0`, orange `#ffb172`, violet `#c1a9ff`, lime `#c8eb85`, coral `#ff998e`. Set per element with `data-accent="pink|yellow|aqua|orange|violet|lime|coral"`; `--accent` resolves in `assets/css/tokens.css`.
- **Type (local, `vendor/google-fonts/`):** Fredoka (variable 300–700) for display, Plus Jakarta Sans for body.
- **Motion tokens:** `--ease` (`cubic-bezier(.22,1,.36,1)`), `--ease-spring`, `--ease-soft`, plus shared colour/radius/spacing/header variables in `tokens.css`.
- **Brand art:** only the official logo files are used — `logo-white.webp` on navy, `logo.webp` for social/OG and `favicon.png`. The logo is never redrawn or recoloured.

## Accessibility

- Skip link, semantic landmarks, one `h1`, ordered headings, labelled sections; the decorative marquee is `aria-hidden`.
- Menu button carries `aria-expanded`/`aria-controls`; the drawer moves focus to the first link, traps Tab, closes on Escape returning focus to the toggle, applies `inert` to `#main`, footer, skip link and flight logo, and locks Lenis.
- Expertise rail is an honest `<nav>` of anchor links (not fake tabs): `aria-current="true"` marks the active pill, links jump to real panel ids, and Arrow keys / Home / End move focus between pills; Enter activates natively.
- FAQ buttons use `aria-expanded` + `aria-controls`; collapsed panels are `inert` so hidden content is never focusable.
- Reel toggle uses `aria-pressed` and swaps its label between “Play / Pause brand reel preview”.
- Form: every field labelled, errors linked with `aria-describedby`, invalid fields get `aria-invalid="true"`, error class + inline message, and `#formStatus` is a `role="status"` live region.
- Visible `:focus-visible` rings throughout; reduced-motion behaviour described above.

## Contact form

`#contactForm` ships with `data-endpoint=""`.

- **No endpoint (default):** after validation the script opens WhatsApp (`https://wa.me/15879362194`) with the greeting, name, optional phone, email, service and message pre-filled, shows the success alert with direct WhatsApp / phone fallbacks, fires the confetti burst and resets the form.
- **With an endpoint:** set e.g. `data-endpoint="https://your-domain.example/api/contact"`. The form `POST`s JSON and treats any 2xx as success; anything else shows an error alert. The button disables, gets `aria-busy` and reads “Sending…” while in flight.

```json
{
  "name": "Alex Morgan",
  "phone": "780-555-0134",
  "email": "alex@example.com",
  "service": "Search Engine Optimization",
  "message": "We need a new website and a brand refresh before launch."
}
```

Validation: name ≥ 2 characters; phone optional but ≥ 7 digits when given; valid email; service selected; message ≥ 10 characters.

## File map

```text
index.html                    Full page: SEO/OG meta, JSON-LD (ProfessionalService + FAQPage),
                              header, hero, marquee, story, services, expertise + rail + 7 panels,
                              why, production bento, printing, proof, FAQ, CTA, contact, footer
assets/css/tokens.css         @font-face, palette, accents, fonts, radii, spacing, eases, [data-accent]
assets/css/base.css           Reset, type helpers, buttons, header/drawer, scroll progress, skip link
assets/css/sections.css       Section layout, illustrations, states and responsive rules
assets/css/motion.css         Motion-only hidden/scrub states, keyframes, reduced-motion guards
assets/js/scroll-reveal.js    Orchestration: Lenis + ScrollTrigger, hero scrub, reveals, menu, rail,
                              FAQ, form, count-ups, CTA sprinkles, shared scroll UI, mode fallbacks
assets/js/candy3d.js          Hero Three.js scene (GLB loader + procedural swap, open choreography)
assets/js/candy.js            Procedural wrapper geometry shared by the hero fallback and GLB builder
assets/js/icons3d.js          Procedural Three.js icons for 8 service cards + 7 Expertise panels
assets/3d/candy-wrapper.glb   Hero wrapper model (7 parts, 260 KB) + assets/3d/README.md
assets/img/                   logo.webp, logo-white.webp, favicon.png, creative-desk.webp,
                              hero-character.webp, printing.webp
tools/build-candy-glb.mjs     Dev-only GLB exporter (not needed to run the site)
vendor/                       three@0.170.0 (subset + GLTFLoader + draco), gsap@3.12.5 (+ ScrollTrigger),
                              lenis@1.1.20, bootstrap-icons subset, google-fonts (woff2 + licences)
archive/                      v1-dark-navy-site.zip and v2-paper-pop-site.zip backups
```

Footprint: `assets/` ≈ 0.77 MB (0.26 MB of it the GLB), `vendor/` ≈ 1.66 MB (of which Three.js subset 0.57 MB and fonts/icons ≈ 0.18 MB), `index.html` ≈ 78 KB.

## Editing content

- **Copy, links, phone/WhatsApp, FAQ, service options:** edit `index.html`.
- **Colours, fonts, spacing, eases:** edit `:root` in `assets/css/tokens.css`; per-element accent via `data-accent`.
- **Hero runway:** the `.hero` height in `assets/css/sections.css` (320 vh desktop / 180 vh ≤980 px / 170 vh ≤620 px) sets how many pixels the unwrap + flight take. The scrub mapping lives in `applyHeroProgress()` in `scroll-reveal.js`.
- **Expertise panels:** keep the seven ids in order (`#panel-web`, `#panel-seo`, `#panel-social`, `#panel-brand`, `#panel-graphic`, `#panel-video`, `#panel-ads`), each with `data-key` and `data-accent` matching its `#expertiseRail` pill and the `data-icon3d` name in `icons3d.js`; footer/CTA links jump to `#panel-…`.
- **Service cards:** each `[data-icon3d]` stage names its icon (`web`, `seo`, `social`, `brand`, `graphic`, `video`, `ads`, `print`); the icon-font `<span>` inside is the fallback.
- **Stats:** `.stat__num[data-total]` drives the count-up; the static text already holds the final value for reduced/no-JS modes.
- **Industry strips:** each `.logo-track` holds one `.logo-row`; the CSS marquee duplicates it visually and translates −50%, so keep the row balanced.
- **3D model:** after editing `candy.js`, re-run `node tools/build-candy-glb.mjs` with the server running; or delete the `.glb` to ship procedural-only.

## Verification

Checked with headless Chrome (Puppeteer) against `http://127.0.0.1:9317/`:

- **Desktop 1440×900** — 41-check functional audit: GLB hero boot, scroll scrub at 0 / 30 / 62 / 98.5 % with reverse and header gating, pointer camera drift, 8 service 3D icons with hover tilt/reset, 7 rail pills + all panel jumps (including lazy 3D icons) + keyboard + scrollspy, gift float, reel play toggle, printing sequence, stat count-ups, industry strip, FAQ inert/keyboard, CTA sprinkles/pulse, contact validation + WhatsApp + confetti, hero type-in. Zero console errors, zero failed requests.
- **Desktop 1920×1080** — same audit at the primary target resolution, with screenshots reviewed per section.
- **Mobile 390×844** — hero hero band (no copy/candy overlap, fits first viewport), drawer open/focus/trap/Escape/anchor-close, rail horizontal scroll + auto-centre + landing under the sticky rail, hero scrub states, zero horizontal overflow, zero console errors.
- **Viewport matrix** — 1280×800, 1024×768, 768×1024, 390×844, 360×800: no horizontal overflow, drawer vs inline nav breakpoint (1120 px), rail one-row vs scroll strip (980 px), hero copy/visual non-overlap, boot source `glb`.
- **Modes** — `prefers-reduced-motion` (static wordmark, fully revealed content, native scroll UI, accent sync, native rail jump under the rail, working FAQ), GSAP/Lenis blocked (`no-motion` fallback), GLB blocked (procedural wrapper runs the full scroll choreography), JavaScript disabled (static page, no overflow, all content visible).
- **Static audit** — unique ids, alt text on images, labelled inputs, accessible names for buttons/links, valid heading order, JSON-LD parses, all local `href`/`src`/CSS `url()` resolve, no external resource requests.

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari): `clamp()`, `aspect-ratio`, `:focus-visible`, `overflow: clip`, `inert`, WebGL2 with a WebGL1 fallback, ES modules with top-level dynamic `import()`, `matchMedia`. Without JavaScript or WebGL the page degrades to the complete static layout described above.
