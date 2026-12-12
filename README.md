# Candy Graphics

Serve this directory over HTTP and open the site in a browser. A local server is required for ES modules. No build or installation step is required.

```text
python -m http.server 8765
http://localhost:8765
```

Candy Graphics uses Fredoka for display headlines and Plus Jakarta Sans for body copy. Both are Google Fonts served locally. The site is built with HTML, CSS and JavaScript modules. GSAP and ScrollTrigger 3.12.5 and Lenis 1.1.20 are vendored for static hosting.

Compatible desktops load Three.js 0.170.0 and a Draco-compressed wrapped candy after the page loads. The renderer pauses when the hero leaves the viewport. The original WebP remains in the layout on all devices.

The static archive started from the published [Candy Graphics demo](https://demo.arttsoft.in/).

## Service accents

| Color | Hex | Service |
| --- | --- | --- |
| Candy pink | `#ff78b0` | Website Design |
| Sunshine yellow | `#ffe074` | Search Engine Optimization |
| Aqua | `#75e8e0` | Social Media Marketing |
| Orange | `#ffb172` | Branding |
| Violet | `#c1a9ff` | Graphic Design |
| Lime | `#c8eb85` | Video Editing |
| Coral | `#ff998e` | Google, YouTube and Meta Ads |

The base navy is `#071330`. Accent-colored buttons and chips use navy text.

The contact form uses the original SMS handoff when `data-endpoint` is empty. With an endpoint configured, it posts the existing fields as JSON. The site retains the phone, WhatsApp and official website links.
