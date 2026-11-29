#!/usr/bin/env python3
"""Draw FTW's mark, Planbandet, and every file the products ship it as.

    uv run --with pillow python brand/make.py

The mark is the word FTW over a band of the next twelve hours: 48 quarters,
gold where the battery gives, blue where it stores. Everything below is drawn
from the numbers in this file, so every copy of the mark is the same picture.
Chrome draws the PNGs (set CHROME if it is not in the usual place) and Pillow
scales them down. Output is committed; nothing in a build runs this.
"""
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
OUT = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else HERE

# --- Geometry, on H = 100 ------------------------------------------------------
# F and T are stems and bars; W is four slanted stems. The word is 300 wide.
WORD_D = ("M0 0H66V20H22V41H58V61H22V100H0Z"
          "M76 0H154V20H126V100H104V20H76Z"
          "M160 0H183L200.75 60.68L218.5 0H241.5L259.25 60.68L277 0H300"
          "L270.75 100H247.75L230 39.32L212.25 100H189.25Z")
SW = 300 / 48  # one quarter-hour

# "." rests, "g" gives (battery discharges), "s" stores (battery charges).
BRAND = "g" * 13 + "." + "gg" + "." * 12 + "s" + ".." + "s" * 5 + "." + "s" * 11
ICON = "g" * 17 + ".." + "g" + "." * 11 + "s" + "..." + "s" * 13
SHORT = "g" * 20 + "." * 8 + "s" * 20

GROUND = "#05080F"
NIGHT = dict(word="#EEF3FF", g="#FFB000", s="#18D9FF", line="#EEF3FF", line_op=0.18)
PAPER = dict(word="#0A0F1A", g="#A35700", s="#00739A", line="#0A0F1A", line_op=0.16)
MONO_W = dict(word="#EEF3FF", g="#EEF3FF", s="#EEF3FF", line="#EEF3FF", line_op=0.28)
MONO_K = dict(word="#0A0F1A", g="#0A0F1A", s="#0A0F1A", line="#0A0F1A", line_op=0.24)


def n(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s == "-0" else s


def runs(states):
    i = 0
    while i < len(states):
        j = i
        while j + 1 < len(states) and states[j + 1] == states[i]:
            j += 1
        yield states[i], i, j - i + 1
        i = j + 1


def band(states, y, p):
    """The band as shapes: a run of one or two quarters is a dot, longer runs are pills."""
    inset = max(1.4, p * 0.12)
    for c, a, length in runs(states):
        if c == ".":
            continue
        if length <= 2:
            cx = min(300 - p / 2, max(p / 2, (a + length / 2) * SW))
            yield c, ("circle", cx, y + p / 2, p / 2)
        else:
            yield c, ("pill", a * SW + inset, y, length * SW - 2 * inset, p)


def svg_shape(shape, fill):
    if shape[0] == "circle":
        _, cx, cy, r = shape
        return f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(r)}" fill="{fill}"/>'
    _, x, y, w, h = shape
    return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" rx="{n(h / 2)}" fill="{fill}"/>'


GLOW = ('<filter id="ftw-glow" x="-10%" y="-160%" width="120%" height="420%" '
        'color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" '
        'stdDeviation="2.6" result="b"/><feComponentTransfer in="b" result="b2">'
        '<feFuncA type="linear" slope="0.9"/></feComponentTransfer><feMerge>'
        '<feMergeNode in="b2"/><feMergeNode in="SourceGraphic"/></feMerge></filter>')


def band_svg(states, y, p, col, glow):
    shapes = "".join(svg_shape(s, col[c]) for c, s in band(states, y, p))
    return f'<g filter="url(#ftw-glow)">{shapes}</g>' if glow else f"<g>{shapes}</g>"


# --- The mark: word, a faint line, the band -----------------------------------
P, GAP, PAD = 14, 42, 6
BY = 100 + GAP
MARK_H = BY + P


def mark(col, glow=True, line=True, note=""):
    w, h = 300 + 2 * PAD, MARK_H + 2 * PAD
    rule = (f'<rect x="0" y="{n(BY + P / 2 - 1)}" width="300" height="2" rx="1" '
            f'fill="{col["line"]}" fill-opacity="{col["line_op"]}"/>') if line else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-PAD} {-PAD} {w} {h}" '
            f'width="{w}" height="{h}" role="img" aria-label="FTW">'
            f"<title>FTW</title>{note}"
            f'{"<defs>" + GLOW + "</defs>" if glow else ""}'
            f'<path d="{WORD_D}" fill="{col["word"]}"/>{rule}'
            f"{band_svg(BRAND, BY, P, col, glow)}</svg>\n")


def mark_auto(note=""):
    """Dark ink on light pages, light ink on dark pages, by the reader's setting."""
    w, h = 300 + 2 * PAD, MARK_H + 2 * PAD
    css = ("<style>.w{fill:#0A0F1A}.g{fill:#A35700}.s{fill:#00739A}.l{fill:#0A0F1A;fill-opacity:.16}"
           "@media (prefers-color-scheme:dark){.w{fill:#EEF3FF}.g{fill:#FFB000}.s{fill:#18D9FF}"
           ".l{fill:#EEF3FF;fill-opacity:.18}}</style>")
    shapes = "".join(svg_shape(s, "").replace(' fill=""', f' class="{c}"') for c, s in band(BRAND, BY, P))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-PAD} {-PAD} {w} {h}" '
            f'width="{w}" height="{h}" role="img" aria-label="FTW"><title>FTW</title>{note}{css}'
            f'<path class="w" d="{WORD_D}"/>'
            f'<rect class="l" x="0" y="{n(BY + P / 2 - 1)}" width="300" height="2" rx="1"/>'
            f"<g>{shapes}</g></svg>\n")


# --- The icon: the mark on the ground, three levels of detail ------------------
# full  (64 px and up): the word and the twelve-hour band
# small (32-48 px):     the word and two pills
# tiny  (16 px):        two pills, the band alone
ICON_FULL = dict(tx=212, ty=358, k=2, states=ICON, y=134, p=20)
ICON_SMALL = dict(tx=172, ty=335.2, k=2.2667, states=SHORT, y=130, p=26)
TINY = [("g", ("pill", 160, 292, 480, 200)), ("s", ("pill", 384, 532, 480, 200))]
RADIUS = 230  # the rounded square, where the platform does not round it


def icon_shapes(variant):
    """Shapes on the 1024 canvas, as (colour key, shape)."""
    if variant == "tiny":
        return TINY
    v = ICON_FULL if variant == "full" else ICON_SMALL
    out = [("word", ("path", v["tx"], v["ty"], v["k"]))]
    for c, s in band(v["states"], v["y"], v["p"]):
        k, tx, ty = v["k"], v["tx"], v["ty"]
        if s[0] == "circle":
            out.append((c, ("circle", tx + s[1] * k, ty + s[2] * k, s[3] * k)))
        else:
            out.append((c, ("pill", tx + s[1] * k, ty + s[2] * k, s[3] * k, s[4] * k)))
    return out


def icon(variant="full", col=NIGHT, radius=RADIUS, glow=False, ground=True, only=None, note=""):
    body, glowing = [], []
    for c, s in icon_shapes(variant):
        if only and c not in only:
            continue
        if s[0] == "path":
            _, tx, ty, k = s
            body.append(f'<path transform="translate({n(tx)} {n(ty)}) scale({k})" d="{WORD_D}" fill="{col["word"]}"/>')
        else:
            (glowing if glow else body).append(svg_shape(s, col[c]))
    bg = f'<rect width="1024" height="1024" rx="{radius}" fill="{GROUND}"/>' if ground else ""
    defs = ('<defs><filter id="ftw-glow" x="-10%" y="-40%" width="120%" height="180%" '
            'color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="5.2" result="b"/>'
            '<feComponentTransfer in="b" result="b2"><feFuncA type="linear" slope="0.9"/></feComponentTransfer>'
            '<feMerge><feMergeNode in="b2"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>') if glow else ""
    g = f'<g filter="url(#ftw-glow)">{"".join(glowing)}</g>' if glowing else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" '
            f'role="img" aria-label="FTW"><title>FTW</title>{note}{defs}{bg}{"".join(body)}{g}</svg>\n')


def logo(note=""):
    """A wide card for listings that ask for one, such as Home Assistant's logo.png (250 x 100)."""
    k = 0.42
    w, h = 300 * k, MARK_H * k
    tx, ty = (250 - w) / 2, (100 - h) / 2
    inner = mark(NIGHT, glow=True).split(">", 1)[1].rsplit("</svg>", 1)[0]
    inner = inner.replace("<title>FTW</title>", "")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 100" width="250" height="100" '
            f'role="img" aria-label="FTW"><title>FTW</title>{note}'
            f'<rect width="250" height="100" rx="18" fill="{GROUND}"/>'
            f'<g transform="translate({n(tx)} {n(ty)}) scale({k})">{inner}</g></svg>\n')


def social(note=""):
    """1200 x 630 for link previews."""
    k = 2.4
    w, h = 300 * k, MARK_H * k
    tx, ty = (1200 - w) / 2, (630 - h) / 2
    inner = mark(NIGHT, glow=True).split(">", 1)[1].rsplit("</svg>", 1)[0].replace("<title>FTW</title>", "")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" '
            f'role="img" aria-label="FTW"><title>FTW</title>{note}<rect width="1200" height="630" fill="{GROUND}"/>'
            f'<g transform="translate({n(tx)} {n(ty)}) scale({k})">{inner}</g></svg>\n')


# --- Android vector drawables -------------------------------------------------
def android_path(shape, k, dx, dy):
    """Path data on a dp viewport; the word keeps its own path, scaled."""
    if shape[0] == "circle":
        _, cx, cy, r = shape
        cx, cy, r = cx * k + dx, cy * k + dy, r * k
        return f"M{n(cx - r)},{n(cy)}a{n(r)},{n(r)} 0 1,0 {n(2 * r)},0a{n(r)},{n(r)} 0 1,0 {n(-2 * r)},0Z"
    _, x, y, w, h = shape
    x, y, w, h = x * k + dx, y * k + dy, w * k, h * k
    r = h / 2
    return (f"M{n(x + r)},{n(y)}H{n(x + w - r)}A{n(r)},{n(r)} 0 0,1 {n(x + w - r)},{n(y + h)}"
            f"H{n(x + r)}A{n(r)},{n(r)} 0 0,1 {n(x + r)},{n(y)}Z")


def word_path_scaled(k, dx, dy):
    """WORD_D uses only absolute M, H, V, L and Z, so scaling is arithmetic."""
    import re
    out = []
    for cmd, args in re.findall(r"([MHVLZ])([^MHVLZ]*)", WORD_D):
        v = [float(a) for a in args.split()] if args.strip() else []
        if cmd == "H":
            out.append("H" + n(v[0] * k + dx))
        elif cmd == "V":
            out.append("V" + n(v[0] * k + dy))
        elif cmd == "Z":
            out.append("Z")
        else:
            out.append(cmd + " ".join(f"{n(v[i] * k + dx)},{n(v[i + 1] * k + dy)}" for i in range(0, len(v), 2)))
    return "".join(out)


def android_icon(variant, colours, ground_radius=None, viewport=108, inset=18, size=72, note=""):
    """The icon's shapes placed in `size` dp of a `viewport` dp layer."""
    k = size / 1024
    paths = []
    if ground_radius:
        paths.append((colours["ground"], rounded_rect(inset, inset, size, size, ground_radius)))
    for c, s in icon_shapes(variant):
        if s[0] == "path":
            paths.append((colours["word"], word_path_scaled(s[3] * k, s[1] * k + inset, s[2] * k + inset)))
        else:
            paths.append((colours[c], android_path(s, k, inset, inset)))
    body = "\n".join(f'    <path\n        android:pathData="{d}"\n        android:fillColor="{fill}" />' for fill, d in paths)
    return (f'<?xml version="1.0" encoding="utf-8"?>\n{note}'
            f'<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
            f'    android:width="{viewport}dp"\n    android:height="{viewport}dp"\n'
            f'    android:viewportWidth="{viewport}"\n    android:viewportHeight="{viewport}">\n{body}\n</vector>\n')


def rounded_rect(x, y, w, h, r):
    return (f"M{n(x + r)},{n(y)}H{n(x + w - r)}A{n(r)},{n(r)} 0 0,1 {n(x + w)},{n(y + r)}"
            f"V{n(y + h - r)}A{n(r)},{n(r)} 0 0,1 {n(x + w - r)},{n(y + h)}H{n(x + r)}"
            f"A{n(r)},{n(r)} 0 0,1 {n(x)},{n(y + h - r)}V{n(y + r)}A{n(r)},{n(r)} 0 0,1 {n(x + r)},{n(y)}Z")


# --- Rasterising ---------------------------------------------------------------
def chrome():
    for c in [os.environ.get("CHROME"), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
              shutil.which("google-chrome"), shutil.which("chromium")]:
        if c and pathlib.Path(c).exists():
            return c
    sys.exit("no Chrome found; set CHROME to its path")


def raster(svg_text, w, h, dest, opaque=False):
    from PIL import Image
    scale = max(1, min(8, 2048 // max(w, h)))
    W, H = w * scale, h * scale
    with tempfile.TemporaryDirectory() as tmp:
        src = pathlib.Path(tmp) / "in.svg"
        src.write_text(svg_text)
        page = pathlib.Path(tmp) / "p.html"
        page.write_text(f'<!doctype html><html><body style="margin:0;background:transparent">'
                        f'<img src="{src.as_uri()}" width="{W}" height="{H}" style="display:block"></body></html>')
        shot = pathlib.Path(tmp) / "s.png"
        subprocess.run([chrome(), "--headless=new", "--disable-gpu", "--hide-scrollbars",
                        "--default-background-color=00000000", "--force-device-scale-factor=1",
                        f"--window-size={W},{H}", f"--user-data-dir={tmp}/profile",
                        f"--screenshot={shot}", page.as_uri()], check=True, capture_output=True)
        im = Image.open(shot).convert("RGBA").crop((0, 0, W, H))
    if scale > 1:
        im = im.resize((w, h), Image.LANCZOS)
    if opaque:
        bg = Image.new("RGB", im.size, GROUND)
        bg.paste(im, mask=im.split()[3])
        im = bg
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, optimize=True)


NOTE = "<!-- FTW's mark, Planbandet. Drawn by brand/make.py in srcfl/ftw-web; edit there. -->"


def main():
    svg = OUT / "svg"
    png = OUT / "png"
    plat = OUT / "platform"
    for d in (svg, png, plat / "ios", plat / "android"):
        d.mkdir(parents=True, exist_ok=True)

    files = {
        svg / "ftw-mark.svg": mark(NIGHT, note=NOTE),
        svg / "ftw-mark-paper.svg": mark(PAPER, glow=False, note=NOTE),
        svg / "ftw-mark-auto.svg": mark_auto(note=NOTE),
        svg / "ftw-mark-mono-light.svg": mark(MONO_W, glow=False, note=NOTE),
        svg / "ftw-mark-mono-dark.svg": mark(MONO_K, glow=False, note=NOTE),
        svg / "ftw-icon.svg": icon("full", glow=True, note=NOTE),
        svg / "ftw-icon-bleed.svg": icon("full", radius=0, glow=True, note=NOTE),
        svg / "ftw-icon-small.svg": icon("small", note=NOTE),
        svg / "ftw-icon-tiny.svg": icon("tiny", note=NOTE),
        svg / "ftw-logo-card.svg": logo(note=NOTE),
        svg / "ftw-social.svg": social(note=NOTE),
        # Icon Composer layers: the platform adds the ground, the glass and the corners.
        plat / "ios" / "word.svg": icon("full", ground=False, only={"word"}),
        plat / "ios" / "band.svg": icon("full", ground=False, only={"g", "s"}),
    }
    andr = dict(word="@color/mark_word", g="@color/mark_gives", s="@color/mark_stores", ground="@color/mark_ground")
    a_note = "<!-- FTW's mark, Planbandet, drawn by brand/make.py in srcfl/ftw-web. -->\n"
    files[plat / "android" / "ic_launcher_foreground.xml"] = android_icon("full", andr, note=a_note)
    files[plat / "android" / "ic_launcher_monochrome.xml"] = android_icon(
        "full", dict(word="#FFFFFFFF", g="#FFFFFFFF", s="#FFFFFFFF"), note=a_note)
    files[plat / "android" / "ic_mark_small.xml"] = android_icon(
        "small", andr, ground_radius=12, viewport=52, inset=0, size=52, note=a_note)
    for path, text in files.items():
        path.write_text(text)
        print(path.relative_to(OUT))

    full_r, full_b = icon("full", glow=True), icon("full", radius=0, glow=True)
    small_r, tiny_r = icon("small"), icon("tiny")
    pngs = [
        ("ftw-icon-1024.png", full_b, 1024, 1024, True),   # stores, Discord, GitHub: they round it
        ("ftw-icon-512.png", full_r, 512, 512, False),
        ("ftw-icon-512-bleed.png", full_b, 512, 512, True),
        ("ftw-icon-maskable-512.png", full_b, 512, 512, True),
        ("ftw-icon-192.png", full_r, 192, 192, False),
        ("apple-touch-icon.png", full_b, 180, 180, True),
        ("ftw-icon-128.png", full_r, 128, 128, False),
        ("ftw-icon-96-bleed.png", full_b, 96, 96, True),
        ("ftw-icon-48.png", small_r, 48, 48, False),
        ("ftw-icon-32.png", small_r, 32, 32, False),
        ("ftw-icon-16.png", tiny_r, 16, 16, False),
        ("ftw-logo-card-250x100.png", logo(), 250, 100, False),
        ("ftw-logo-card-500x200.png", logo(), 500, 200, False),
        ("ftw-mark-dark-900.png", mark(NIGHT), 936, 504, False),
        ("ftw-social-1200x630.png", social(), 1200, 630, True),
    ]
    for name, text, w, h, opaque in pngs:
        raster(text, w, h, png / name, opaque)
        print(f"png/{name}  {w}x{h}")


if __name__ == "__main__":
    main()
