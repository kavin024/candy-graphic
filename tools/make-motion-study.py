"""
Build the original, silent 8-second "Flavour Issue" motion study for the
Video Production section, plus its poster frame.

Usage: python tools/make-motion-study.py
Outputs:
  assets/video/motion-study.mp4          (1280x720, 24fps, H.264, no audio)
  assets/video/motion-study-poster.webp  (scene 4 title card)

Everything is generated from scratch with PIL + FFmpeg: no client footage,
no third-party imagery, no licensed music.
"""

import math
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "video"
FRAMES_DIR = Path(os.environ.get("TEMP", ".")) / "cg-motion-study-frames"

# Design space is 1280x720; we draw at 2x for crisp anti-aliasing.
S = 2
W, H = 1280, 720
FPS = 24
DUR = 8.0
N_FRAMES = int(DUR * FPS)

# Palette (matches tokens.css)
VANILLA = (255, 243, 222)
COCOA = (36, 21, 29)
BLUEBERRY = (35, 66, 232)
STRAWBERRY = (255, 79, 135)
TANGERINE = (255, 107, 44)
LEMON = (255, 216, 74)
MINT = (114, 228, 193)
GRAPE = (123, 87, 246)
CREAM_90 = (255, 243, 222, 235)

FONT_DISPLAY = r"C:\Windows\Fonts\bahnschrift.ttf"
FONT_BODY = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_BODY_R = r"C:\Windows\Fonts\segoeui.ttf"


# --------------------------------------------------------------------------
# Easing
# --------------------------------------------------------------------------
def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


def seg(t, start, end):
    if end <= start:
        return 1.0 if t >= end else 0.0
    return clamp((t - start) / (end - start))


def ease_out(p):
    p = clamp(p)
    return 1 - (1 - p) ** 3


def ease_in(p):
    p = clamp(p)
    return p ** 3


def ease_in_out(p):
    p = clamp(p)
    return 4 * p ** 3 if p < 0.5 else 1 - (-2 * p + 2) ** 3 / 2


def ease_out_back(p, s=1.70158):
    p = clamp(p)
    return 1 + (s + 1) * (p - 1) ** 3 + s * (p - 1) ** 2


def ease_out_expo(p):
    p = clamp(p)
    return 1.0 if p >= 1 else 1 - 2 ** (-10 * p)


def mix(a, b, p):
    return tuple(int(round(a[i] + (b[i] - a[i]) * p)) for i in range(len(a)))


def rgba(c, a=255):
    return (c[0], c[1], c[2], a)


# --------------------------------------------------------------------------
# Fonts
# --------------------------------------------------------------------------
_font_cache = {}


def display(size, style="Bold Condensed"):
    key = ("d", size, style)
    if key not in _font_cache:
        f = ImageFont.truetype(FONT_DISPLAY, int(size * S))
        try:
            f.set_variation_by_name(style)
        except Exception:
            pass
        _font_cache[key] = f
    return _font_cache[key]


def body(size, bold=True):
    key = ("b", size, bold)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(FONT_BODY if bold else FONT_BODY_R, int(size * S))
    return _font_cache[key]


def text_w(draw, text, font):
    box = draw.textbbox((0, 0), text, font=font)
    return (box[2] - box[0]) / S


# --------------------------------------------------------------------------
# Scaled drawing helpers
# --------------------------------------------------------------------------
class Frame:
    def __init__(self, bg=VANILLA):
        self.img = Image.new("RGBA", (W * S, H * S), rgba(bg))
        self.d = ImageDraw.Draw(self.img, "RGBA")

    # --- primitives (design-space coordinates) ---
    def rect(self, x, y, w, h, fill, r=0, outline=None, width=0):
        box = [x * S, y * S, (x + w) * S, (y + h) * S]
        if r > 0:
            self.d.rounded_rectangle(box, radius=r * S, fill=fill, outline=outline, width=int(width * S))
        else:
            self.d.rectangle(box, fill=fill, outline=outline, width=int(width * S))

    def ellipse(self, cx, cy, rx, ry=None, fill=None, outline=None, width=0):
        ry = rx if ry is None else ry
        box = [(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S]
        self.d.ellipse(box, fill=fill, outline=outline, width=int(width * S))

    def circle(self, cx, cy, r, fill=None, outline=None, width=0):
        self.ellipse(cx, cy, r, r, fill, outline, width)

    def poly(self, pts, fill=None, outline=None):
        self.d.polygon([(x * S, y * S) for x, y in pts], fill=fill, outline=outline)

    def line(self, pts, fill, width):
        self.d.line([(x * S, y * S) for x, y in pts], fill=fill, width=max(1, int(width * S)), joint="curve")

    def text(self, x, y, s, font, fill, anchor="la", spacing=4):
        self.d.text((x * S, y * S), s, font=font, fill=fill, anchor=anchor, spacing=spacing)

    def paste(self, layer, dx=0, dy=0):
        """Composite an RGBA layer built at S-scale."""
        if dx == 0 and dy == 0:
            self.img.alpha_composite(layer)
        else:
            self.img.alpha_composite(layer, (int(dx * S), int(dy * S)))

    def layer(self):
        lay = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
        return lay, ImageDraw.Draw(lay, "RGBA")


def new_layer():
    lay = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    return lay, ImageDraw.Draw(lay, "RGBA")


def paste_rotated(fr, shape_img, cx, cy, angle=0.0, alpha=1.0):
    """Paste a full-frame RGBA layer centred at (cx, cy) rotated by angle degrees."""
    img = shape_img
    if angle:
        img = img.rotate(angle, resample=Image.BICUBIC, center=(cx * S, cy * S))
    if alpha >= 0.999:
        fr.img.alpha_composite(img)
    elif alpha > 0.001:
        a = img.getchannel("A").point(lambda v: int(v * alpha))
        img = img.copy()
        img.putalpha(a)
        fr.img.alpha_composite(img)


def reveal_text(fr, text, x, y, font, fill, p, anchor="la", rise=None, lines=1, line_gap=0):
    """Slide text up from behind an invisible horizontal mask."""
    p = clamp(p)
    if p <= 0:
        return
    size = font.size / S
    box = fr.d.textbbox((0, 0), text, font=font)
    h_text = (box[3] - box[1]) / S
    rise = rise if rise is not None else size * 1.15
    offset = (1 - ease_out(p)) * rise
    # Build a full-size layer, draw text, then keep only the band under the mask.
    lay, ld = new_layer()
    ld.text((x * S, (y + offset) * S), text, font=font, fill=fill, anchor=anchor)
    band_top = y - 6
    band_h = h_text + 18 + (lines - 1) * (line_gap)
    # Soft wipe-in from the bottom: clip anything that has not yet risen past the band.
    mask = Image.new("L", (W * S, H * S), 0)
    md = ImageDraw.Draw(mask)
    md.rectangle([0, band_top * S, W * S, (band_top + band_h) * S], fill=255)
    # Fade the top edge of the band so the glyph ascenders don't pop.
    fade = max(0.0, 1 - ease_out(p) * 1.15)
    if fade > 0.01:
        # dim the top slice of the band proportional to remaining travel
        top_slice = int(clamp(offset / max(rise, 1)) * min(h_text, size) * S)
        if top_slice > 0:
            grad = Image.new("L", (W * S, top_slice), 0)
            gd = ImageDraw.Draw(grad)
            for yy in range(top_slice):
                gd.line([(0, yy), (W * S, yy)], fill=int(255 * yy / top_slice))
            region = mask.crop((0, int(band_top * S), W * S, int(band_top * S) + top_slice))
            # take the darker of the existing mask and gradient
            from PIL import ImageChops

            mask.paste(ImageChops.multiply(region, grad), (0, int(band_top * S)))
    lay.putalpha(Image.composite(lay.getchannel("A"), Image.new("L", lay.size, 0), mask))
    fr.img.alpha_composite(lay)


def grain(fr, seed=1, alpha=7):
    """Very light deterministic speckle so flat colour fields feel printed."""
    import random

    rnd = random.Random(seed)
    d = fr.d
    for _ in range(230):
        x = rnd.random() * W
        y = rnd.random() * H
        r = rnd.choice([0.8, 0.8, 1.1, 1.4])
        d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], fill=(36, 21, 29, alpha))


def dots_grid(fr, x0, y0, cols, rows, gap, r, fill):
    for i in range(cols):
        for j in range(rows):
            fr.circle(x0 + i * gap, y0 + j * gap, r, fill=fill)


def burst_points(cx, cy, r_out, r_in, n, rot=0.0):
    pts = []
    for i in range(n * 2):
        ang = rot + i * math.pi / n
        r = r_out if i % 2 == 0 else r_in
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    return pts


def star_points(cx, cy, r_out, r_in, n=5, rot=-math.pi / 2):
    pts = []
    for i in range(n * 2):
        ang = rot + i * math.pi / n
        r = r_out if i % 2 == 0 else r_in
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    return pts


# --------------------------------------------------------------------------
# Scene A — "Ideas, unwrapped." (0.00 – 2.25)
# --------------------------------------------------------------------------
def render_a(t):
    fr = Frame(VANILLA)
    grain(fr, 3)
    dots_grid(fr, 1010, 40, 9, 4, 26, 3.2, (36, 21, 29, 42))

    # Top label pill
    p_pill = ease_out_back(seg(t, 0.05, 0.5))
    if p_pill > 0:
        w, h = 372, 46
        x, y = 80, 58
        sc = 0.86 + 0.14 * p_pill
        fr.rect(x, y, w * sc, h, LEMON, r=23, outline=COCOA, width=2.5)
        if p_pill > 0.75:
            fr.circle(x + 26, y + h / 2, 7, fill=COCOA)
            fr.text(x + 44, y + h / 2 - 1, "CANDY GRAPHICS  /  MOTION STUDY 001", body(15), COCOA, anchor="lm")

    # Decorative rotating candy cluster, upper right
    p_dec = ease_out_back(seg(t, 0.25, 0.85))
    if p_dec > 0:
        cx, cy = 1108, 196
        r = 94 * p_dec
        spin = (t * 16) % 360
        # dotted orbit ring
        for k in range(16):
            ang = math.radians(k * 22.5 + spin)
            fr.circle(cx + math.cos(ang) * (r + 34), cy + math.sin(ang) * (r + 34), 4.2, fill=COCOA)
        fr.circle(cx, cy, r + 8, fill=COCOA)
        fr.circle(cx, cy, r, fill=STRAWBERRY)
        fr.circle(cx, cy, r * 0.66, outline=VANILLA, width=7)
        # little face-like arcs inside the candy core (playful, abstract)
        fr.circle(cx - r * 0.24, cy - r * 0.12, 7.5, fill=COCOA)
        fr.circle(cx + r * 0.24, cy - r * 0.12, 7.5, fill=COCOA)
        arc_pts = []
        for k in range(15):
            a = math.radians(20 + k * 10)
            arc_pts.append((cx + math.cos(a) * r * 0.34, cy + 4 + math.sin(a) * r * 0.34))
        fr.line(arc_pts, COCOA, 6)

        # lemon star peeking out
        rot = math.radians(t * 42)
        sx, sy = cx - r * 0.92, cy - r * 0.86
        fr.poly(star_points(sx, sy, 38, 17, 5, rot), fill=LEMON, outline=COCOA)
        # mint squiggle tag lower right
        pts = []
        for k in range(26):
            u = k / 25
            pts.append((cx - 40 + u * 190, cy + r + 42 + math.sin(u * math.pi * 3 + t * 3) * 8))
        fr.line(pts, MINT, 10)

        # small tangerine capsule
        fr.rect(cx + r * 0.52, cy + r * 0.24, 108, 40, TANGERINE, r=20, outline=COCOA, width=2.5)
        fr.text(cx + r * 0.52 + 54, cy + r * 0.24 + 19, "NEW!", body(17), COCOA, anchor="mm")

    # Headline
    reveal_text(fr, "Ideas,", 74, 142, display(186, "Bold Condensed"), COCOA, seg(t, 0.22, 0.82))
    reveal_text(fr, "unwrapped.", 74, 312, display(186, "Bold Condensed"), BLUEBERRY, seg(t, 0.4, 1.02))

    # Supporting line
    p_sub = ease_out(seg(t, 0.95, 1.35))
    if p_sub > 0:
        fr.text(86, 548 + (1 - p_sub) * 14, "A motion study in flavour, rhythm and brand.", body(25, False), (36, 21, 29, int(255 * p_sub)), anchor="la")

    # Flavour swatch row animating in
    swatches = [STRAWBERRY, TANGERINE, LEMON, MINT, GRAPE, BLUEBERRY]
    for i, col in enumerate(swatches):
        p = ease_out_back(seg(t, 1.0 + i * 0.06, 1.4 + i * 0.06))
        if p > 0:
            x = 86 + i * 46
            y = 600
            r = 15 * p
            bob = math.sin(t * 4 + i * 0.7) * 2.5
            fr.circle(x, y + 10 + bob, r, fill=col, outline=COCOA, width=2)

    # Bottom marquee strip
    strip_y = 648
    fr.rect(0, strip_y, W, 72, COCOA)
    strip_text = "BRAND"
    items = ["BRAND", "DESIGN", "VIDEO", "PRINT", "WEB", "SOCIAL", "ADS"]
    f = display(40, "Bold Condensed")
    unit_w = 0.0
    for it in items:
        unit_w += text_w(fr.d, it, f) + 78
    scroll = (t * 170) % unit_w
    x_cursor = -scroll
    while x_cursor < W:
        for it in items:
            fr.text(x_cursor, strip_y + 35, it, f, VANILLA, anchor="lm")
            iw = text_w(fr.d, it, f)
            sx, sy = x_cursor + iw + 38, strip_y + 36
            col = LEMON if (int(x_cursor) // 90) % 2 else STRAWBERRY
            fr.poly(star_points(sx, sy, 11, 4.6, 4, (t * 2.2) + x_cursor * 0.01), fill=col)
            x_cursor += iw + 78
    return fr


# --------------------------------------------------------------------------
# Scene B — "Pick a flavour." (2.30 – 4.60)
# --------------------------------------------------------------------------
CARDS = [
    ("01", "Brand", STRAWBERRY, COCOA, -3.2),
    ("02", "Design", LEMON, COCOA, 2.4),
    ("03", "Video", MINT, COCOA, -2.0),
    ("04", "Print", GRAPE, VANILLA, 3.0),
]


def draw_icon(fr, kind, cx, cy, col):
    if kind == "Brand":
        fr.circle(cx, cy, 44, outline=col, width=9)
        fr.circle(cx, cy, 14, fill=col)
    elif kind == "Design":
        fr.poly(burst_points(cx, cy, 50, 20, 4, 0.0), fill=col)
        fr.circle(cx, cy, 10, fill=VANILLA)
    elif kind == "Video":
        fr.poly([(cx - 24, cy - 32), (cx + 38, cy), (cx - 24, cy + 32)], fill=col)
    else:
        fr.rect(cx - 44, cy - 38, 88, 26, col, r=8)
        fr.rect(cx - 32, cy - 4, 88, 26, col, r=8)
        fr.rect(cx - 44, cy + 30, 70, 20, col, r=8)


def render_b(t):
    fr = Frame(BLUEBERRY)
    grain(fr, 7, alpha=9)
    # concentric dashed arcs in corner
    for k in range(3):
        rr = 130 + k * 70
        fr.circle(1180, 60, rr, outline=(255, 243, 222, 26), width=2)

    p_title = ease_out(seg(t, 2.36, 2.78))
    if p_title > 0:
        fr.text(74, 58 + (1 - p_title) * 24, "Pick a", display(80, "Bold Condensed"), (255, 243, 222, int(255 * p_title)), anchor="la")
        fr.text(254, 58 + (1 - p_title) * 24, "flavour.", display(80, "Bold Condensed"), (255, 216, 74, int(255 * p_title)), anchor="la")
        fr.text(1210, 104, "(04)", body(24), (255, 243, 222, int(200 * p_title)), anchor="ra")

    # Card geometry
    cw, ch = 268, 378
    gap = 26
    left = (W - (cw * 4 + gap * 3)) / 2
    top = 186

    for i, (num, label, col, ink, tilt) in enumerate(CARDS):
        p = ease_out_back(seg(t, 2.42 + i * 0.09, 2.9 + i * 0.09), 1.25)
        if p <= 0:
            continue
        cx = left + i * (cw + gap) + cw / 2
        cy = top + ch / 2 + (1 - p) * 150
        float_y = math.sin((t - 2.3) * 2.4 + i * 0.9) * 4
        cy += float_y
        ang = tilt + math.sin((t - 2.3) * 1.6 + i) * 0.7

        lay, ld = new_layer()
        # shadow slab
        ox, oy = 8 * S, 10 * S
        ld.rounded_rectangle([(left + i * (cw + gap)) * S + ox, top * S + oy, (left + i * (cw + gap) + cw) * S + ox, (top + ch) * S + oy], radius=26 * S, fill=rgba(COCOA, 190))
        # card
        x0 = (left + i * (cw + gap)) * S
        y0 = top * S
        ld.rounded_rectangle([x0, y0, x0 + cw * S, y0 + ch * S], radius=26 * S, fill=rgba(col), outline=rgba(COCOA), width=int(2.5 * S))
        # top row number + dot
        ld.text((x0 + 24 * S, y0 + 24 * S), num, font=body(20), fill=rgba(ink))
        dot_col = rgba(ink)
        ld.ellipse([x0 + (cw - 38) * S, y0 + 28 * S, x0 + (cw - 24) * S, y0 + 42 * S], fill=dot_col)
        # icon disc
        ccx, ccy = cx, top + 158
        ld.rounded_rectangle([(ccx - 84) * S, (ccy - 84) * S, (ccx + 84) * S, (ccy + 84) * S], radius=84 * S, fill=rgba(VANILLA, 240))
        icon_fr = Frame.__new__(Frame)
        icon_fr.img = lay
        icon_fr.d = ld
        draw_icon(icon_fr, label, ccx, ccy, col if label != "Print" else GRAPE)
        # label
        ld.text(((left + i * (cw + gap) + cw / 2) * S, (top + ch - 84) * S), label, font=display(62, "Bold Condensed"), fill=rgba(ink), anchor="mm")
        # small flavour bar
        ld.text(((left + i * (cw + gap) + cw / 2) * S, (top + ch - 34) * S), "CANDY GRAPHICS", font=body(13), fill=rgba(ink, 170), anchor="mm")
        paste_rotated(fr, lay, cx, cy, angle=ang, alpha=clamp(p * 1.4))

    # corner sparkles
    for i, (sx, sy, col, ph) in enumerate([(70, 640, LEMON, 0.0), (1220, 650, STRAWBERRY, 1.3), (640, 636, VANILLA, 2.1)]):
        s = 0.6 + 0.4 * math.sin((t - 2.3) * 5 + ph)
        p = ease_out(seg(t, 2.7, 3.2))
        if p > 0:
            fr.poly(burst_points(sx, sy, 20 * s * p, 7 * s * p, 4, (t - 2.3) * 1.2 + ph), fill=col)
    return fr


# --------------------------------------------------------------------------
# Scene C — "Make it memorable." (4.70 – 6.60)
# --------------------------------------------------------------------------
def render_c(t):
    fr = Frame(COCOA)
    grain(fr, 11, alpha=10)
    lt = t - 4.7

    # Big flavour blob on the right with orbiting dots
    p_blob = ease_out_back(seg(t, 4.74, 5.2), 1.1)
    if p_blob > 0:
        bx, by = 1042, 428
        r = 196 * p_blob
        fr.circle(bx, by, r + 12, fill=GRAPE)
        fr.circle(bx, by, r, fill=TANGERINE)
        fr.circle(bx, by, r * 0.76, outline=VANILLA, width=6)
        # stripes inside
        for k in range(-3, 4):
            yy = by + k * 34
            half = math.sqrt(max(0, (r * 0.72) ** 2 - (k * 34) ** 2))
            if half > 8:
                fr.line([(bx - half, yy), (bx + half, yy)], (36, 21, 29, 70), 5)
        # rotating badge
        ang = lt * 55
        for k in range(10):
            a = math.radians(k * 36 + ang)
            fr.circle(bx + math.cos(a) * (r + 44), by + math.sin(a) * (r + 44), 5.5, fill=MINT if k % 2 else LEMON)

    # Kicker
    p_kick = ease_out(seg(t, 4.78, 5.1))
    if p_kick > 0:
        fr.rect(84, 62, 330 * p_kick, 42, MINT, r=21)
        if p_kick > 0.8:
            fr.text(104, 82, "FLAVOUR 03  /  VIDEO & MOTION", body(15), COCOA, anchor="lm")

    # Kinetic headline
    reveal_text(fr, "Make it", 74, 142, display(172, "Bold Condensed"), VANILLA, seg(t, 4.84, 5.36))
    reveal_text(fr, "memorable.", 74, 310, display(172, "Bold Condensed"), LEMON, seg(t, 5.02, 5.56))

    # Hand-drawn underline drawing on
    p_line = ease_out(seg(t, 5.3, 5.9))
    if p_line > 0:
        pts = []
        n = 70
        for k in range(int(n * p_line) + 1):
            u = k / n
            pts.append((86 + u * 720, 542 + math.sin(u * math.pi * 5) * 10 - u * 6))
        if len(pts) > 1:
            fr.line(pts, STRAWBERRY, 11)

    # Flavour dots bouncing
    cols = [STRAWBERRY, TANGERINE, LEMON, MINT, GRAPE]
    for i, col in enumerate(cols):
        p = ease_out_back(seg(t, 5.25 + i * 0.07, 5.6 + i * 0.07))
        if p > 0:
            x = 104 + i * 52
            bounce = abs(math.sin((t - 4.7) * 4.2 + i * 0.6)) * 16
            fr.circle(x, 632 - bounce, 16 * p, fill=col, outline=VANILLA, width=2)

    # Asterisk top right
    p_as = ease_out_back(seg(t, 4.9, 5.3))
    if p_as > 0:
        ax, ay = 1178, 110
        ang = lt * 1.6
        for k in range(3):
            a = ang + k * math.pi / 3
            dx, dy = math.cos(a) * 46 * p_as, math.sin(a) * 46 * p_as
            fr.line([(ax - dx, ay - dy), (ax + dx, ay + dy)], STRAWBERRY, 13)
        fr.circle(ax, ay, 12 * p_as, fill=LEMON)
    return fr


# --------------------------------------------------------------------------
# Scene D — end card (6.70 – 8.00)
# --------------------------------------------------------------------------
def render_d(t):
    fr = Frame(VANILLA)
    grain(fr, 19)
    lt = t - 6.7

    # Decorative corner shapes
    dots_grid(fr, 54, 48, 6, 4, 24, 3.4, (36, 21, 29, 46))
    dots_grid(fr, 1082, 606, 6, 4, 24, 3.4, (36, 21, 29, 46))
    # corner quarter circles
    p_q = ease_out(seg(t, 6.75, 7.15))
    if p_q > 0:
        r = 120 * p_q
        fr.d.pieslice([(W - r) * S, -r * S, (W + r) * S, r * S], 90, 180, fill=rgba(LEMON), outline=rgba(COCOA), width=int(2.5 * S))
        fr.d.pieslice([(-r) * S, (H - r) * S, r * S, (H + r) * S], 270, 360, fill=rgba(STRAWBERRY), outline=rgba(COCOA), width=int(2.5 * S))

    # Location pill
    p_pill = ease_out_back(seg(t, 6.82, 7.2))
    if p_pill > 0:
        label = "EDMONTON  ·  ALBERTA  ·  CANADA"
        f = body(18)
        tw = text_w(fr.d, label, f) / p_pill if p_pill > 0.02 else 0
        pw = min(420, tw + 76)
        x = (W - pw) / 2
        y = 84
        fr.rect(x, y, pw, 48, LEMON, r=24, outline=COCOA, width=2.5)
        if p_pill > 0.8:
            fr.circle(x + 26, y + 24, 6.5, fill=COCOA)
            fr.circle(x + pw - 26, y + 24, 6.5, fill=COCOA)
            fr.text(W / 2, y + 23, label, f, COCOA, anchor="mm")

    # Wordmark
    p_title = seg(t, 6.88, 7.36)
    if p_title > 0:
        reveal_text(fr, "Candy Graphics", W / 2, 196, display(176, "Bold Condensed"), COCOA, p_title, anchor="ma")

    # Blueberry underline + tagline
    p_bar = ease_out(seg(t, 7.16, 7.5))
    if p_bar > 0:
        bw = 660 * p_bar
        fr.rect(W / 2 - bw / 2, 396, bw, 20, BLUEBERRY, r=10)
        # sprinkles on the bar
        for k in range(7):
            if p_bar > 0.3 + k * 0.07:
                sx = W / 2 - 300 + k * 100
                fr.circle(sx, 406, 6, fill=[STRAWBERRY, LEMON, MINT, VANILLA, TANGERINE, LEMON, STRAWBERRY][k])

    p_tag = ease_out(seg(t, 7.22, 7.58))
    if p_tag > 0:
        fr.text(W / 2, 456 + (1 - p_tag) * 14, "Brand  ·  Design  ·  Video  ·  Print  ·  Web", body(30), (36, 21, 29, int(235 * p_tag)), anchor="ma")

    # Swatch dots
    for i, col in enumerate([STRAWBERRY, TANGERINE, LEMON, MINT, GRAPE, BLUEBERRY]):
        p = ease_out_back(seg(t, 7.3 + i * 0.05, 7.6 + i * 0.05), 1.4)
        if p > 0:
            x = W / 2 - 5 * 30 + i * 60
            bob = math.sin(lt * 4 + i * 0.8) * 3
            fr.circle(x, 536 + bob, 19 * p, fill=col, outline=COCOA, width=2.5)

    # URL pill
    p_url = ease_out(seg(t, 7.42, 7.78))
    if p_url > 0:
        label = "candygraphics.com"
        f = body(24)
        pw = 300
        x = (W - pw) / 2
        y = 600 + (1 - p_url) * 16
        fr.rect(x, y, pw, 54, COCOA, r=27)
        fr.text(W / 2, y + 26, label, f, VANILLA, anchor="mm")

    # Soft confetti burst during the first 0.7s of the card
    pb = seg(t, 6.7, 7.45)
    if 0 < pb < 1:
        import random

        rnd = random.Random(42)
        for i in range(38):
            ang = rnd.random() * math.pi * 2
            dist = 120 + rnd.random() * 420
            col = [STRAWBERRY, TANGERINE, LEMON, MINT, GRAPE, BLUEBERRY][i % 6]
            px = W / 2 + math.cos(ang) * dist * ease_out(pb)
            py = 330 + math.sin(ang) * dist * 0.62 * ease_out(pb) + 190 * pb * pb
            rot = rnd.random() * 360 + pb * 420
            size = 9 + rnd.random() * 9
            a = int(255 * (1 - pb) ** 1.4)
            if a <= 4:
                continue
            lay, ld = new_layer()
            cx, cy = px, py
            if i % 3 == 0:
                ld.ellipse([(cx - size / 2) * S, (cy - size / 2) * S, (cx + size / 2) * S, (cy + size / 2) * S], fill=rgba(col, a), outline=rgba(COCOA, a), width=int(1.5 * S))
            else:
                box_w, box_h = size * 1.6, size * 0.75
                ld.rounded_rectangle([(cx - box_w / 2) * S, (cy - box_h / 2) * S, (cx + box_w / 2) * S, (cy + box_h / 2) * S], radius=2 * S, fill=rgba(col, a), outline=rgba(COCOA, a), width=int(1.5 * S))
            paste_rotated(fr, lay, cx, cy, angle=rot)
    return fr


# --------------------------------------------------------------------------
# Timeline with transitions
# --------------------------------------------------------------------------
def render(t):
    # A -> B: A slides up off the top as B arrives underneath (2.18 – 2.44)
    if t < 2.18:
        return render_a(t).img
    if t < 2.46:
        b = render_b(t)
        a = render_a(t)
        p = ease_in_out(seg(t, 2.18, 2.46))
        b.img.alpha_composite(a.img, (0, int(-p * H * S)))
        return b.img
    # B -> C: B slides left off, C enters (4.46 – 4.74)
    if t < 4.46:
        return render_b(t).img
    if t < 4.74:
        c = render_c(t)
        b = render_b(t)
        p = ease_in_out(seg(t, 4.46, 4.74))
        c.img.alpha_composite(b.img, (int(-p * W * S), 0))
        return c.img
    if t < 6.56:
        return render_c(t).img
    # C -> D: circular iris reveal from the middle (6.56 – 6.86)
    if t < 6.86:
        d = render_d(t)
        c = render_c(t)
        p = ease_in_out(seg(t, 6.56, 6.86))
        max_r = math.hypot(W / 2, H / 2) + 30
        r = p * max_r
        mask = Image.new("L", (W * S, H * S), 255)
        md = ImageDraw.Draw(mask)
        md.ellipse([(W / 2 - r) * S, (H / 2 - r) * S, (W / 2 + r) * S, (H / 2 + r) * S], fill=0)
        d.img.paste(c.img, (0, 0), mask)
        return d.img
    return render_d(t).img


def out_frame(t):
    img = render(t)
    return img.convert("RGB").resize((W, H), Image.LANCZOS)


def main():
    if FRAMES_DIR.exists():
        shutil.rmtree(FRAMES_DIR)
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Rendering {N_FRAMES} frames at {W}x{H}, {FPS}fps …")
    for i in range(N_FRAMES):
        t = i / FPS
        img = out_frame(t)
        img.save(FRAMES_DIR / f"frame_{i:04d}.png", compress_level=1)
        if i % 24 == 0:
            print(f"  frame {i}/{N_FRAMES}  t={t:.2f}s")

    # Poster frame — settled end card
    poster = out_frame(7.72)
    poster_path = OUT_DIR / "motion-study-poster.webp"
    poster.save(poster_path, "WEBP", quality=88, method=6)
    print("Poster:", poster_path)

    mp4 = OUT_DIR / "motion-study.mp4"
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-framerate",
        str(FPS),
        "-i",
        str(FRAMES_DIR / "frame_%04d.png"),
        "-c:v",
        "libx264",
        "-profile:v",
        "high",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "21",
        "-preset",
        "slow",
        "-movflags",
        "+faststart",
        "-an",
        str(mp4),
    ]
    subprocess.run(cmd, check=True)
    print("Video:", mp4, f"({mp4.stat().st_size / 1024:.0f} KB)")
    shutil.rmtree(FRAMES_DIR, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
