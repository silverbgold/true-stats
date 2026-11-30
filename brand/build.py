#!/usr/bin/env python3
"""Builds the True Stats logo masters (SVG) from exact geometry.

Run:  python3 brand/build.py      -> writes brand/svg/*.svg
The mark: a club crest whose off-centre point is a check mark ("true"), with TS
knocked out in jersey-block letters. Every angle is 0°, 90° or 45°.
"""
from pathlib import Path

OUT = Path(__file__).parent / "svg"
OUT.mkdir(exist_ok=True)

GREEN, NIGHT, GOLD, WHITE = "#2EE58A", "#0B1F17", "#F5C542", "#FFFFFF"


def d(polys):
    return " ".join("M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in p) + " Z" for p in polys)


def svg(w, h, body, title="True Stats"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}">'
            f"<title>{title}</title>{body}</svg>\n")


# ---------- letter shapes (clockwise polygons; nonzero fill unions overlaps) ----------

def block_T(x, y, wd, h, s, c):
    cx = x + wd / 2
    return [[(x + c, y), (x + wd - c, y), (x + wd, y + c), (x + wd, y + s), (cx + s / 2, y + s), (cx + s / 2, y + h),
             (cx - s / 2, y + h), (cx - s / 2, y + s), (x, y + s), (x, y + c)]]


def block_S(L, y, wd, h, s, c, hook=0.55):
    R = L + wd
    cnt = (h - 3 * s) / 2
    m1 = y + s + cnt
    m2 = m1 + s
    b2 = m2 + cnt
    sp = cnt * hook  # the hooks that make it an S, not a 5
    return [[(L + c, y), (R - c, y), (R, y + c), (R, y + s + sp), (R - s, y + s + sp), (R - s, y + s), (L + s, y + s),
             (L + s, m1), (R - c, m1), (R, m1 + c), (R, y + h - c), (R - c, y + h), (L + c, y + h), (L, y + h - c),
             (L, b2 - sp), (L + s, b2 - sp), (L + s, b2), (R - s, b2), (R - s, m2), (L + c, m2), (L, m2 - c), (L, y + c)]]


def _leg(right, top, bottom, lw):
    import math
    dx = (bottom - top) / math.tan(math.radians(60))
    return [(right - lw - dx, top), (right - dx, top), (right, bottom), (right - lw, bottom)]


def block_R(x, y, W, H, w, c):
    m1 = y + H * 0.47 - w / 2
    m2 = m1 + w
    return [
        [(x + c, y), (x + w, y), (x + w, y + H), (x, y + H), (x, y + c)],  # stem
        [(x + w, y), (x + W - c, y), (x + W, y + c), (x + W, y + w), (x + w, y + w)],  # top
        [(x + W - w, y + w), (x + W, y + w), (x + W, m2 - c), (x + W - c, m2), (x + W - w, m2)],  # bowl side
        [(x + w, m1), (x + W - w, m1), (x + W - w, m2), (x + w, m2)],  # middle
        _leg(x + W, m2, y + H, w * 1.05),  # leg at exactly 60°
    ]


def block_U(x, y, W, H, w, c):
    return [
        [(x, y), (x + w, y), (x + w, y + H - w), (x, y + H - w)],
        [(x + W - w, y), (x + W, y), (x + W, y + H - w), (x + W - w, y + H - w)],
        [(x, y + H - w), (x + W, y + H - w), (x + W, y + H - c), (x + W - c, y + H), (x + c, y + H), (x, y + H - c)],
    ]


def block_E(x, y, W, H, w, c):
    m1 = y + H * 0.47 - w / 2
    return [
        [(x + c, y), (x + w, y), (x + w, y + H), (x + c, y + H), (x, y + H - c), (x, y + c)],
        [(x + w, y), (x + W, y), (x + W, y + w), (x + w, y + w)],
        [(x + w, m1), (x + W - w * 0.35, m1), (x + W - w * 0.35, m1 + w), (x + w, m1 + w)],
        [(x + w, y + H - w), (x + W, y + H - w), (x + W, y + H), (x + w, y + H)],
    ]


def block_A(x, y, W, H, w, c):
    m1 = y + H * 0.5 - w / 2
    return [
        [(x, y + c), (x + c, y), (x + w, y), (x + w, y + H), (x, y + H)],
        [(x + W - w, y), (x + W - c, y), (x + W, y + c), (x + W, y + H), (x + W - w, y + H)],
        [(x + w, y), (x + W - w, y), (x + W - w, y + w), (x + w, y + w)],
        [(x + w, m1), (x + W - w, m1), (x + W - w, m1 + w), (x + w, m1 + w)],
    ]


# ---------- the crest ----------
C = 12
TIP = (100, 236)  # 4 units below the 232 grid line: optical overshoot for the point


def shield():
    tx, ty = TIP
    left_y = ty - (tx - 40)  # 45° short stroke of the check
    right_y = ty - (216 - tx)  # 45° long stroke of the check
    return [(40 + C, 26), (216 - C, 26), (216, 26 + C), (216, right_y), (tx, ty), (40, left_y), (40, 26 + C)]


def crest_paths(small=False):
    if small:  # small-size cut: bigger letters, heavier strokes, no letter chamfers, bigger hooks
        letters = block_T(50, 38, 62, 110, 25, 0) + block_S(118, 38, 60, 110, 24, 0, hook=0.6)
    else:
        letters = block_T(56, 48, 56, 104, 23, 6) + block_S(120, 48, 54, 104, 23, 6)
    return [shield()] + letters


def crest(fill, small=False, letters_fill=None):
    """Letters are real holes (evenodd). Pass letters_fill to paint them instead (two-colour use)."""
    polys = crest_paths(small)
    body = f'<path fill="{fill}" fill-rule="evenodd" d="{d(polys)}"/>'
    if letters_fill:
        body += f'<path fill="{letters_fill}" d="{d(polys[1:])}"/>'
    return body


# ---------- the wordmark: TRUE STATS in the same jersey-block style ----------

def wordmark(x0, y0, H, fill):
    k = H / 100
    w, c, gap, space = 24 * k, 6 * k, 10 * k, 34 * k
    glyphs = [("T", 70), ("R", 68), ("U", 66), ("E", 58), (" ", 0), ("S", 64), ("T", 70), ("A", 68), ("T", 70), ("S", 64)]
    polys, x = [], x0
    for ch, wd in glyphs:
        W = wd * k
        if ch == " ":
            x += space - gap
            continue
        if ch == "T": polys += block_T(x, y0, W, H, w, c)
        if ch == "R": polys += block_R(x, y0, W, H, w, c)
        if ch == "U": polys += block_U(x, y0, W, H, w, c)
        if ch == "E": polys += block_E(x, y0, W, H, w, c)
        if ch == "A": polys += block_A(x, y0, W, H, w, c)
        if ch == "S": polys += block_S(x, y0, W, H, w, c, hook=0.75)
        x += W + gap
    return f'<path fill="{fill}" d="{d(polys)}"/>', x - gap - x0


def write(name, w, h, body):
    (OUT / name).write_text(svg(w, h, body))


# Symbol masters
write("truestats-symbol.svg", 256, 256, crest("#000"))
write("truestats-symbol-small.svg", 256, 256, crest("#000", small=True))
write("truestats-symbol-green.svg", 256, 256, crest(GREEN))
write("truestats-symbol-night.svg", 256, 256, crest(NIGHT))
write("truestats-symbol-gold.svg", 256, 256, crest(GOLD))

# Wordmark only
wm, wmw = wordmark(0, 0, 100, "#000")
write("truestats-wordmark.svg", wmw, 100, wm)

# Horizontal lockup: crest + wordmark (cap height 0.36 of the crest canvas, centred on the crest body)
H = 92
wm_h, wmw_h = wordmark(256, 131 - H / 2 - 6, H, "#000")
W_h = 256 + wmw_h + 40
write("truestats-horizontal.svg", W_h, 256, crest("#000") + wm_h)
wm_hd, _ = wordmark(256, 131 - H / 2 - 6, H, WHITE)
write("truestats-horizontal-on-dark.svg", W_h, 256, f'<rect width="{W_h:.0f}" height="256" fill="{NIGHT}"/>' + crest(GREEN) + wm_hd)

# Stacked lockup: crest above, wordmark below, centred
Hs = 64
_, wmw_s = wordmark(0, 0, Hs, "#000")
W_s = max(256, wmw_s + 64)
dx = (W_s - 256) / 2
wm_s, _ = wordmark((W_s - wmw_s) / 2, 262, Hs, "#000")
write("truestats-stacked.svg", W_s, 262 + Hs + 40, f'<g transform="translate({dx:.2f} 0)">{crest("#000")}</g>' + wm_s)
wm_sd, _ = wordmark((W_s - wmw_s) / 2, 262, Hs, WHITE)
write("truestats-stacked-on-dark.svg", W_s, 262 + Hs + 40,
      f'<rect width="{W_s:.0f}" height="{262 + Hs + 40}" fill="{NIGHT}"/><g transform="translate({dx:.2f} 0)">{crest(GREEN)}</g>' + wm_sd)

print("wrote", sorted(p.name for p in OUT.glob("*.svg")))
