# Optional next steps

The navy “Creativity that attracts. Marketing that delivers.” build is complete and runs as-is. These are optional production follow-ups.

- **Contact form backend** — set `data-endpoint="https://…"` on `#contactForm` in `index.html` to POST JSON (`name`, `phone`, `email`, `service`, `message`). With no endpoint the form validates, then hands off to WhatsApp (`https://wa.me/15879362194`) with everything pre-filled and shows WhatsApp / phone fallbacks. See `README.md`.
- **Production reel footage** — the feature card's 3D play button toggles `.is-playing` on the card (pause glyph, reel equaliser bar, label + `aria-pressed`). To play real footage, add a muted looping WebM/MP4 under `assets/video/` and extend the `[data-reel-toggle]` handler in `assets/js/scroll-reveal.js` to play/pause a `<video>` inside `.bento--feature`.
- **Real client proof** — the stats (founded 2025, 9+ services, Local & Global) and the “Trusted across industries” marquee are real, non-fabricated facts/sectors. Swap in approved client logos or testimonials when available; keep each `.logo-row` balanced (the marquee translates by −50%) or add a matching second row.
- **Share card image** — `og:image` currently points at `assets/img/logo.webp` (relative). For best results on social platforms, add an absolute 1200×630 share card (e.g. `assets/img/og-navy.jpg`) and update the `og:image` meta in `index.html` once the production domain is fixed.
- **3D asset compression** — `assets/3d/candy-wrapper.glb` is 260 KB uncompressed (well under budget). If it grows, Draco-compress it and wire `DRACOLoader` as described in `assets/3d/README.md`.
- **Optional QA polish** — run a Lighthouse/axe pass on real hardware (the headless SwiftShader checks cover behaviour, not frame-rate profiling), and add privacy-friendly analytics only if required (none is bundled today — the page makes no third-party requests).
- **Archive cleanup** — `archive/v1-dark-navy-site.zip` and `archive/v2-paper-pop-site.zip` are reference backups of earlier directions; delete them once they are no longer needed. `tools/build-candy-glb.mjs` is dev-only and is not loaded by the page.
