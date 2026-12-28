# The Flavour Issue — Creative Direction & Motion

**Client:** Candy Graphics (Edmonton, Alberta) · **Format:** single-page static site  
**Deliverable:** redesign and animation of `index.html` + `assets/` + `vendor/`  
**Status:** implemented and QA'd (see `qa-report.md`, `implementation.md`)

---

## 1. The brief in one line

Turn Candy Graphics' site into a premium, colourful, animation-rich experience whose signature moment is **physically opening a candy wrapper to reveal the real Candy Graphics logo inside**.

Non-negotiables carried through the whole build:

- Use the **actual logo files unchanged**; in the signature moment the logo must live *inside* the 3D candy and be occluded by wrapper geometry until it opens — never a DOM overlay fading in.
- Keep every verified fact, service, process step, FAQ, contact detail, WhatsApp handoff and form field. **Invent nothing**: no testimonials, case studies, client logos, statistics or client footage.
- Stay on static HTML/CSS/vanilla ES modules with local vendor files — no React, package manager, build step, or smooth-scroll hijacking.

## 2. Concept: “The Flavour Issue”

The site is art-directed like a collectible candy magazine — a printed, warm, slightly cheeky editorial object that happens to move. Candy graphics are bright, flat and graphic; the packaging world gives us permission to be loud, playful and physical without falling into generic SaaS gradients.

**Editorial devices used consistently:**

- **Issue furniture** — “The Flavour Issue · Vol. 01”, “Edmonton · Est. 2025”, “FIG. 01”, “SHIFT 01”, numbered pillars, hairline rules and label chips. Small, quiet typographic moments that make the loud sections feel curated.
- **A paper-and-foil palette** — vanilla paper as the base, cocoa ink for structure, and candy flavour colours used as full-chapter backgrounds or accents — never as decoration scattered at random.
- **Physical objects, not cards** — wrapper, stickers, tickets, print sheets, brochures, tote, labels. Every visual is built from CSS/DOM geometry with ink outlines and offset hard shadows, so the page feels printed and handled.
- **Kinetic type with restraint** — display headlines are huge, tight and condensed (Bricolage Grotesque), with italic serif-like swashes on the key phrase. Animation is reserved for entrances and state changes, not continuous noise.

## 3. Visual system

### 3.1 Palette (`assets/css/tokens.css`)

| Role | Token | Hex | Where |
| --- | --- | --- | --- |
| Paper | `--vanilla` | `#FFF3DE` | Page base, intro veil, light sections |
| Paper shade | `--vanilla-2` | `#FFE9C9` | Gradients, wells |
| Card | `--cream` | `#FFFAF0` | Cards, tickets, phone screens |
| Ink | `--cocoa` | `#24151D` | Type, outlines, dark sections |
| Primary action | `--blueberry` | `#2342E8` | Primary buttons, Web stage, Optimize art |
| Action hover | `--blueberry-deep` | `#162FA9` | Link hover, focus |
| Chapter | `--strawberry` | `#FF4F87` | About section background, foil, search accent |
| Chapter | `--tangerine` | `#FF6B2C` | Print studio background, SEO |
| Chapter | `--lemon` | `#FFD84A` | CTA background, Design, highlights |
| Chapter | `--mint` | `#72E4C1` | Stickers, Ads accent, growth |
| Chapter | `--aqua` | `#5EDDE0` | Print accent, cool accents |
| Chapter | `--grape` | `#7B57F6` | Branding accent |

Every service item and its index link carry one accent (`data-accent`) that paints the stage background, chip and active index row, so the Flavour Index reads as eight distinct flavours sharing one layout.

### 3.2 Type

- **Display — Bricolage Grotesque** (variable 200–800, self-hosted `vendor/google-fonts/bricolage-latin.woff2`). Big weights 740–830 for headlines, tight tracking (`-0.04em` to `-0.065em`), tight leading. Italic accents in `em` create the “editorial wink” inside otherwise blunt headlines.
- **Body — Plus Jakarta Sans** (variable 400–800, self-hosted latin subset). Open, warm, legible at 0.95–1.2rem.
- **Eyebrow / labels** — uppercase 0.68–0.8rem, 0.12–0.16em tracking, always paired with a small dot or chip.
- **Outlined display type** is used exactly twice — the CTA's “UNFORGETTABLE.” and the intro's swash — so the device stays special.

### 3.3 Objects & surface language

- 2px cocoa outlines, radii mixed between soft cards (24–38px) and pill buttons, offset hard shadows (3–10px) instead of blur, except on big stage cards.
- **Sticker chips** (rotated pills with 2px outline + 3px shadow) label stages and scenes: “UNWRAPPED”, “Made in Edmonton”, “100% unwrapped”, “Hello, label!”.
- The **hero stage** is an organic blob-shaped window (`border-radius: 46% 54% 55% 45% / 47% 43% 57% 53%`) containing a lemon disc, a striped ribbon corner and the 3D/fallback candy.
- Chapters alternate paper, strawberry, cocoa, cocoa, tangerine, paper, lemon, cocoa so scrolling has real tonal rhythm (light → saturated → dark → warm → light → yellow → dark).

## 4. Signature moment — the unwrap

The opening is a **fixed, opt-in dialog**, not a forced 3–8 second intro: the visitor chooses when to open the candy, and Skip is always one click/Esc away.

### 4.1 What is on screen

- **Left:** issue line, the headline *“Big ideas come wrapped.”*, one line of help text, and the single blue primary action **Open the candy →**.
- **Right:** the Three.js stage — a wrapped candy built procedurally in `candy-scene.js`: pleated foil shells textured from an in-browser canvas (strawberry/tangerine foil with vanilla, lemon and blueberry stripes), twisted tails, gold band, a cream core, ribbon and sprinkle confetti orbiting it.
- **Chrome:** two cream veil panels that split open, a few big ring/ribbon/dot decorations, and a persistent **Skip intro →** link at the top right.
- The rest of the site is inert and visually behind the vanilla veil.

### 4.2 The choreography (time, eased)

| Beat | Duration | Motion | Purpose |
| --- | --- | --- | --- |
| **Enter** | 0.95 s `power2.out` | Candy scales/rises from small, settles with a wobble; foil glints | Says “this is an object, touch it” |
| **Sealed idle** | loop | Slow float, subtle yaw, sprinkle drift, pointer parallax | Alive without demanding attention |
| **Trigger** | instant | Click/tap stage, button, `Enter`, `Space`, wheel or swipe | User owns the moment |
| **Twist** | 0.62 s starting at 0.12 s (`power2.inOut`) | Tails and band counter-twist | Anticipation — something is about to give |
| **Peel** | 1.42 s starting at 0.42 s (`power2.inOut`) | Foil shells rotate/lift away like petals, tails and band follow, logo core turns to face camera | The reveal: the **real logo texture** on the core becomes visible only as the geometry uncovers it |
| **Camera push** | 1.58 s starting at 0.42 s | Camera moves in while the candy opens; confetti bursts outward | Intimacy + celebration |
| **Hold** | 420 ms | Opened candy floats, logo clearly readable, status text announces the reveal | Let the reveal land before moving |
| **Veil + handoff** | 0.92 s `power3.inOut` (0.56 s when fast-forwarded) | `.is-revealing` splits the cream veil panels and fades intro chrome; `#introStage` is frozen at its rect and tweened to the hero stage's inner rect; the canvas is then reparented into `#heroStage` (`#heroCanvas`), the intro closes, focus moves to `<main>` | One continuous object — the candy you opened now lives in the hero |
| **Idle** | continuous | Gentle float, slow yaw, pointer-driven camera parallax, sprinkle drift | Keeps the hero alive; pauses offscreen and disposes its context when scrolled away |

Skipping snaps the candy to its open pose and shortens the handoff; skipping during loading aborts the scene and goes straight to the hero. The opened state is the canonical state — the hero never shows a closed candy.

### 4.3 Why a real 3D object

- The logo is a texture (`TextureLoader` on `assets/img/logo.webp`) on the core mesh, parented under the same rotation rig as the foil. It cannot appear before the shells physically rotate out of the way — occlusion is geometry, not timing.
- The intro and hero share **one** WebGL context and **one** scene: no duplicate candy, no cross-fade between two renderers, no second context.
- If WebGL is missing, the page does not mime the trick with a CSS animation: it shows the honest static opened-candy illustration (`candy-open.svg`) and hides replay controls.

## 5. Section-by-section direction

| Section | Art direction | Motion |
| --- | --- | --- |
| **Header** | Vanilla bar, logo, uppercase links (9 including **Work**), phone, blue pill **Start a project** CTA, circular replay button | Gains solid background/shadow on scroll; underline draw on nav hover; drawer slides in on mobile |
| **Hero** | Paper with warm peach glow; huge four-line headline with strawberry/blueberry marker slabs; organic candy window; skewed dark marquee strip above | Headline lines rise in sequence; stage floats in; strip scrolls infinitely |
| **About** | Full strawberry chapter with a promise card (dark cocoa with lemon quote coin); framed desk illustration with tape and a “CG Creative Dept.” badge; three pillars Wrapped / Unwrapped / Tasted | Columns reveal upward; pillars slide; stagger by `--d` |
| **Services — Flavour Index** | **Continuous scroll stack**: a sticky “Jump to a flavour” index card on the left (numbered anchor links; the active row becomes a dark slab with accent hard shadow and tracks the service crossing the reading line) beside a stack of eight service rows on the right, each with a big stage card in its own flavour accent plus description panel, checklist and CTA. Above 1180 px each row is stage + text side by side; below that the stage sits above the text. At ≤960 px the index moves above the stack as a compact two-column grid. Nothing is hidden behind a click | Each scene keeps its own small loop — browser/phone bob (Web), search lens sweeping results (SEO), phone + floating likes (Social), swatch/logo cards (Brand), poster + spinning asterisk (Design), film strip with sweeping playhead (Video), orbit of ad cards around a hub (Ads), folding print sheets (Print) — and each row reveals as it scrolls into view. Index links jump to `#panel-*`; loops pause per row when that service leaves the viewport |
| **Selected Work** | Paper chapter after Services: editorial header with a "The Concept Shelf" tag, honest disclosure line and star note; four cream study cards (issue cover, Sweet Delivery box, motion poster, SERP art) with "Conceptual study" badges, index numbers, summary, bullet points and service tag links; a filter bar generated by JS with live result count | Filter buttons swap the visible studies with a light re-reveal; cards re-enter with their staggered reveal; hover lifts card art |
| **Why Us** | Cocoa chapter; headline with lemon emphasis; four cream shift cards with dashed “Hidden → Visible” style cross-out lines and before/after mini scenes | Micro-stories play when in view: search result types in, posts pop, chart bars grow, quick-list ticks |
| **Process** | Paper chapter; numbered steps left with icon tiles; sticky dark art board right showing a yellow “Discover” board, chart art, creation tiles, blue growth bars | Board and active step cross-fade as the reader's line crosses each step; the art board is sticky, so the section feels like turning pages while the left column scrolls |
| **Production** | Cocoa chapter; film-poster motion study in a framed 16:9 player with strawberry shadow and five service lines with coloured number coins; the play button and lime "Original motion study" badge sit in an editorial control bar **below** the frame, with the caption beneath | The button starts playback and hides itself while native controls take over; poster visible before play (no autoplay); nothing overlays the picture |
| **Printing** | Tangerine gradient chapter; four tab cards, big cream dotted stage with paper grain, dark product index card | Tabs swap prop scenes (fanning sheets, brochures, cards, tote, labels, packaging) and highlight the matching product group; props animate in with a soft scale |
| **Proof** | Paper chapter; three big stat stickers (2025, **8**, Local & Global) with coloured shadows; industry ticker on a dark strip | Stats stagger-rotate in; ticker runs continuously (paused offscreen / tab hidden) |
| **FAQ** | Paper chapter; large question type, left intro with “Still curious?” card | Accordion opens with a grid-row transition; plus turns to a lemon minus coin |
| **Final CTA** | Lemon chapter with a diagonal striped ribbon crossing behind outlined “UNFORGETTABLE.”; confetti strip at the base | Title reveals; marquee-free, just generous type + two clear actions |
| **Contact** | Cocoa chapter; left contact facts with coloured icon coins and an outlined WhatsApp card; right cream "ticket" with a dashed tear line and "CG" seal; the submit button reads **Continue to WhatsApp** (or **Send project request** with an endpoint) and a quiet route note says nothing is sent from the page | Ticket reveals; field focus ring; confetti burst on handoff / success |
| **Footer** | Deeper cocoa; white logo, three link columns, legal row | Back-to-top focus states only |

## 6. Motion system

### 6.1 Principles

1. **One authored 3D moment, everything else CSS/DOM.** WebGL belongs to the candy. Every other scene is DOM + CSS transforms/keyframes so the page keeps a single context and stays smooth on mid-range hardware.
2. **Entrances, not decoration loops.** Loops are slow (2.6-12 s), low amplitude and confined to stage scenes, tickers and idle floats. Text never bobs. Loops never burn cycles offscreen: an `IntersectionObserver` pauses all CSS animations inside sections — and inside each individual Flavour Index service row — that leave the viewport, the tab being hidden pauses everything, and the hero's resting 3D loop is capped at ~30 fps (full rate during the intro timeline).
3. **Scroll is respected.** No scroll hijacking or smoothing. Reveals are one-shot `IntersectionObserver` transitions (`motion-ready [data-reveal]` → `.is-inview`), with `--d` for stagger. Scroll progress is a thin top bar; the header reacts to scroll position.
4. **Geometry over deltas.** The Process section picks the step nearest a reading line at 46% viewport height on every frame it handles, so jumps, resizes, keyboard End/Home and hash links land correctly.
5. **Content is shown, not gated.** The Flavour Index is a scroll stack, not a tab widget: all eight services live in normal flow, the index only reflects position and offers shortcuts, and Print Studio remains the one place where tabs swap props.

### 6.2 Tokens

- `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)` — entrances, reveals
- `--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1)` — playful icon/coin hovers
- `--ease-soft: cubic-bezier(0.4, 0, 0.2, 1)` — scene loops
- `--speed-fast: 180ms`, `--speed-mid: 420ms`

### 6.3 Libraries

- **Three.js 0.170** — procedural candy scene only.
- **GSAP 3.12.5 + ScrollTrigger** — intro open timeline, stage handoff tween, small panel/FAQ entrance tweens, scroll progress (ScrollTrigger when present; passive scroll fallback when not). Section reveals are CSS transitions driven by `IntersectionObserver` (the `motion-ready` / `.is-inview` pair), so they survive without GSAP.
- **No Lenis, no Framer Motion, no animation CSS framework.** Removed from the repo in this redesign.

### 6.4 Reduced motion

`prefers-reduced-motion: reduce` is honoured at three layers:

1. **JavaScript** — intro is bypassed entirely (no WebGL scene, no replay buttons); `motion-ready` is never added; GSAP-free paths; live change listener disposes the hero scene and bypasses the intro if the preference flips while the page is open.
2. **CSS media query** — all animations/transitions collapse to 0.001 ms, marquees/tickers stop, the video playhead sits still, the about image clip-path is removed, reveal transforms are neutralised, and native `scroll-behavior: auto` is forced.
3. **Content** — everything is readable in its final state; no information is gated behind motion.

## 7. The motion study (Video Production)

Because no approved client footage exists, the Video Production section plays an **original, silent, illustrative motion study** built for this page. It is labelled in the UI by a badge in the control bar beneath the frame (“Original motion study”) and the caption below (“It is not client footage.”). The play button and badge live **below** the frame (`.screening__bar`) rather than over the picture, so captions and controls stay legible and nothing covers the video.

- **Format:** 8.0 s, 1280×720, 24 fps, H.264 High yuv420p, CRF 21, `+faststart`, no audio track, `preload="metadata"` with poster.
- **Visual language:** the same paper palette, bold condensed display type, ticket chips, sticker badges and flat illustration as the site — it should feel like a title sequence for *The Flavour Issue*, not stock motion graphics.
- **Storyboard:**

| Time | Scene | What moves |
| --- | --- | --- |
| 0.00 – 2.25 s | **A — “Ideas, unwrapped.”** | Vanilla paper with studio stamp; a wrapped candy pops in with a “NEW!” badge, unwraps to reveal the open core, then a dark marquee strip slides across with “WRAPPED IDEAS · UNWRAPPED RESULTS · EDMONTON MADE · BUILT FOR GROWTH” |
| 2.30 – 4.60 s | **B — “Pick a flavour.”** | Cocoa background; four flavour cards (Web/Design/Video/Print) spring up in sequence, each with a sticker chip and “CANDY GRAPHICS” footer |
| 4.70 – 6.60 s | **C — “Make it memorable.”** | Full-bleed video-editor card: sunset poster art, timeline with clips, moving playhead, timecode; headline lands in two beats |
| 6.70 – 8.00 s | **D — end card** | Vanilla; centred “Candy Graphics”, “Brand · Design · Video · Print · Web”, colour dot row, “candygraphics.com” chip, rotating sticker chips |

- **Generator:** `tools/make-motion-study.py` (Pillow + FFmpeg) draws at 2× and encodes the MP4; re-run to regenerate video and poster.

## 8. Content integrity

Verified facts used verbatim or condensed without changing meaning:

- Candy Graphics, Edmonton, Alberta, Canada; founded **2025**; **8** creative & marketing services; **Local & Global** businesses supported.
- Phone **(587) 936-2194** (`tel:+15879362194`), WhatsApp `https://wa.me/15879362194?text=Hi%20Candy%20Graphics%2C%20I%27d%20like%20to%20talk%20about%20a%20project.`, website **candygraphics.com**.
- The **canonical 8 service lines** — Website Design; Search Engine Optimization; Social Media Marketing; Branding; Graphic Design; Video Production & Editing; Paid Advertising — Google, YouTube and Meta; Printing Services — used verbatim in the Flavour Index index links and panel headings, contact form options, FAQ answer, ProfessionalService JSON-LD offer catalogue and footer Services column, alongside their descriptions, the five Video Production service lines, the four process stages, the six FAQs, and all 15 print products listed across four groups.
- “Creativity that attracts. Marketing that delivers.”, “Where creativity builds brands and results drive success.”, “Helping brands grow, connect & stand out.”, the about paragraphs, the why-us copy, and “Let’s make something unforgettable.”
- **Selected Work** is four self-initiated **conceptual studies** (The Flavour Issue, Sweet Delivery, Motion Study 01, Search, Unwrapped) created for this site — never presented as paid engagements or client results.

Deliberately **not** included because they could not be verified: client logos or names, testimonials, case-study metrics, social profiles, a public email address, extra statistics, team names. **All illustrations, scenes, Selected Work artwork, the share card and the motion study are original** and generated in code (or rendered from this site's own art direction); the only photographic assets are the official logo files (`logo.webp`, `logo-white.webp`), the favicon and the about desk illustration (`creative-desk.webp`).

## 9. What was rejected

- **A scroll-scrubbed hero** (the previous build): tied the brand reveal to scroll distance, reversed unpredictably, and made the signature moment easy to miss. Replaced by an explicit, skippable, replayable 3D unwrap whose opened state is permanent for the visit.
- **A DOM logo fading in over a CSS-rendered wrapper:** fails the “physically inside” requirement and reads as a slide transition.
- **Lenis smooth scrolling:** fights native scroll, hurts accessibility, and was unnecessary once the hero stopped scrubbing on scroll.
- **A separate WebGL canvas per service/feature:** too many contexts, heavy on mobile, and the scenes are clearer as crisp DOM/CSS illustrations.
- **Invented social proof:** rejected outright; the proof section celebrates only verified numbers and an honest industry list.

## 10. Success criteria

- A first-time visitor understands the brand, the services and how to make contact within one scroll.
- The unwrap feels physical, completes in about three seconds including handoff, can be skipped at any instant, and can be replayed from three places.
- The site remains complete and usable with reduced motion, without WebGL, without GSAP and without JavaScript.
- Every animation earns its place by directing attention or showing a service, not by filling silence.

---

## 11. Refinement pass — 28 December 2026

A second art-direction and product-quality pass sharpened the existing Flavour Issue identity without changing its palette, typography, 3D unwrap, section order or content facts.

### 11.1 Selected Work — “The Concept Shelf”

A new paper-chapter section sits immediately after Services and before Why Us, giving the studio a portfolio moment without faking one.

- **Honest framing first:** the header says outright that there are “No client logos, borrowed case studies or invented results,” and a star note states “Conceptual work: self-initiated design studies, not paid client engagements.” Every card repeats a **Conceptual study** badge.
- **Four studies, four artworks, one language:** The Flavour Issue (a rotated magazine cover using the real logo), Sweet Delivery (a CSS shipping box with stickers), Motion Study 01 (the real motion-study poster) and Search, Unwrapped (a stylised SERP card) all reuse the site's paper, cocoa outlines, offset hard shadows and candy accents. Artwork is `aria-hidden`; the meaning lives in the card copy.
- **Filtering that respects the reader:** a single-select pill bar is generated from the service tokens on the cards (All work + Branding, Website Design, Graphic Design, Printing Services, Video Production & Editing, Search Engine Optimization). Buttons use `aria-pressed`, results are announced in a live region, filtered-out cards use `hidden`, and cards re-shown get their reveal class so they never stay invisible. Without JavaScript the bar stays hidden and all four studies show.
- **Contract:** every study is an `article[data-project][data-work-status="conceptual"][data-work-services]` with service tag links to `#panel-*`. `tools/content-audit.mjs` fails if a study is not conceptual or a token/label drifts.

### 11.2 One service vocabulary

The eight services are now a single canonical taxonomy, verbatim everywhere: Website Design; Search Engine Optimization; Social Media Marketing; Branding; Graphic Design; Video Production & Editing; Paid Advertising — Google, YouTube and Meta; Printing Services. The service count was corrected from “9+” to **8** in the hero facts, Proof stat and JSON-LD. (The original tab list described in this pass was replaced by the scroll stack in §12; long service names keep their per-item sizing and the index stays a compact two-column grid on phones.) Primary CTAs are unified as **Start a project**; the form submit is **Send project request** only when an endpoint exists, otherwise **Continue to WhatsApp**.

### 11.3 Motion pass

- Intro readiness now waits for **both** the scene and the logo texture (`onLogo`); a failed or stalled logo disposes the scene and bypasses to the static fallback (5 s logo timeout, 10 s overall timeout).
- CSS keyframe loops pause whenever their section is offscreen (`.is-loops-paused`) or the tab is hidden (`html.is-page-hidden`), and the resting hero 3D loop is capped at ~30 fps.
- The video screening control bar moved below the frame so the play button and “Original motion study” badge sit on paper instead of over the picture; the video uses `preload="metadata"`.

### 11.4 Honest contact and shareable SEO

- With `data-endpoint=""` the form validates, opens a prefilled WhatsApp chat in a new tab, says plainly that **nothing has been sent yet** and that the visitor presses send in WhatsApp, keeps the form data, and shows a manual fallback link and phone number. Endpoint mode adds an in-flight lock, a 10 s abort timeout, and keeps data on failure.
- SEO: rewritten title/description naming all eight services, canonical/OG/Twitter tags, a 1200×630 `og-flavour-issue.webp` share card, expanded `ProfessionalService` JSON-LD with the 8-service offer catalogue and Edmonton/Alberta/Canada `areaServed`, `FAQPage` JSON-LD matching the visible FAQ verbatim, plus `robots.txt` and `sitemap.xml`. Origin is `https://fully-animated-02-new.vercel.app/` pending confirmation of `https://candygraphics.com/`.

---

## 12. Services as a scroll stack — 28 December 2026

One deliberate change after the refinement pass: the **Flavour Index** no longer hides seven services behind a tab click. Visitors now see everything while scrolling.

- **Why:** the studio sells eight disciplines and the section is the page's main sales argument. A tab widget showed one flavour at a time and forced a click before the other seven existed; a scroll stack lets the reader scan the whole offer, lets the sticky index double as a table of contents, and keeps all eight service names, descriptions, checklists and CTAs in the HTML for search and assistive tech without interaction.
- **Layout:** a sticky “Jump to a flavour” index card (eyebrow, question, eight numbered anchor links, tilt/foot note) sits beside `.flavour__stack`, a vertical run of eight `article.flavour-item` services. Each item keeps the original stage card (flavour accent paint, stage bar, CSS scene loop) and pairs it with its cream `.flavour-panel` (kicker, heading, lead, checklist, slogan, CTA). Above 1180 px stage and text sit side by side; ≤1180 px the stage sits above the text; ≤960 px the index moves above the stack as a two-column grid and the active link still updates; ≤560 px type and spacing tighten while the grid stays two columns.
- **Active state:** a reading line at 42% viewport height decides which index link is `.is-active` / `aria-current="true"`; the highlighted row becomes the dark slab with an accent hard shadow, echoing the old tab treatment now used as a position indicator rather than a switch.
- **Jumps and deep links:** each index link is a plain `<a href="#panel-…">`; `initHashRouting` smooth-scrolls the matching article to just under the fixed header and keeps the `#panel-…` hash, so `#panel-seo` and friends remain shareable deep links. Without JavaScript the anchors still jump natively.
- **Motion restraint:** each row is its own `[data-reveal]` block and its own offscreen-loop-pause scope (`.flavour-item`), so only the stages actually on screen animate. The stage scenes themselves are unchanged. Reduced motion shows every item in its final state and skips scroll animation.
- **Lead copy:** “Eight flavours, one team — a full-service creative crew for businesses of every size. Scroll on to see how each one takes shape.”
- **Scroll choreography (added same day):** each service rises into place instead of just fading — the stage settles from a −1.6° tilt and 93% scale while its inner scene drifts up, and the text panel slides in beside (or below it on narrow screens) as `--p` goes 0 → 1. The sticky index carries a candy-gradient progress meter that fills one step per flavour reached, the active row's hard shadow takes that flavour's accent, and whenever a service becomes active on screen its stage gets a single diagonal light-sweep sheen. Reduced motion gets the settled layout with no transforms, sheen or meter transition.
