#!/usr/bin/env python3
"""Cut worn gear out of a dressed template sheet.

    python3 tools/extract_worn.py front art/raw/worn-front.png

The input is art/templates/wear-<facing>.png after ChatGPT has dressed each hamster in one piece
(rows: classes, columns: hat, shirt, back, shoes). Each cell is lined up with the plain template
hamster, and the piece is whatever is new: not background, not fur (fur colours are reserved), and
different from the plain hamster. Outline pixels are kept only where the plain hamster had none,
so the hamster's own outline, eyes and whiskers never get baked into a piece.

Writes assets/gear/worn/<facing>/<class>-<slot>.png and assets/gear/worn/<facing>.json with each
piece's top-left offset from the body's bottom centre, in base-hamster pixels. Shoes are split per
foot (<class>-shoes-<n>.png) and positioned from that foot, so they still move with the walk.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wear_layout import *

facing, src = sys.argv[1], sys.argv[2]
debug = '--debug' in sys.argv
out_dir = os.path.join(ROOT, 'assets/gear/worn', facing)
os.makedirs(out_dir, exist_ok=True)

tw, th = CELL_W * len(SLOTS), CELL_H * len(CLASSES)
img = Image.open(src).convert('RGB')
if img.size != (tw, th):
    print(f'resizing {img.size} -> {(tw, th)}')
    img = img.resize((tw, th), Image.LANCZOS)
O = np.asarray(img).astype(float)
plain = np.asarray(hamster(facing)).astype(float)
P_rgb, P_a = plain[..., :3], plain[..., 3] / 255


def hsv(a):
    r, g, b = a[..., 0] / 255, a[..., 1] / 255, a[..., 2] / 255
    mx, mn = np.max(a, -1) / 255, np.min(a, -1) / 255
    d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rr, gg, bb = (mx == r) & m, (mx == g) & m & (mx != r), (mx == b) & m & (mx != r) & (mx != g)
    h[rr] = ((g - b)[rr] / d[rr]) % 6
    h[gg] = (b - r)[gg] / d[gg] + 2
    h[bb] = (r - g)[bb] / d[bb] + 4
    return h * 60, np.where(mx > 0, d / np.maximum(mx, 1e-6), 0), mx


def fur(a):
    """Fur 1 and Fur 2 pixels: same hue rules the rig uses to recolour."""
    h, s, v = hsv(a)
    return ((h >= 18) & (h <= 42) & (s > .48) & (v > .3)) | ((h >= 22) & (h <= 58) & (s >= .07) & (s <= .48) & (v > .68))


def dark(a):
    return hsv(a)[2] < .32


bgdist = lambda a: np.abs(a - np.array(BG)).sum(-1)
P_fur = fur(P_rgb) & (P_a > .5)
P_dark = dark(P_rgb) & (P_a > .5)


def shift(a, dx, dy):
    return np.roll(np.roll(a, dy, 0), dx, 1)


manifest = {}
for r, cls in enumerate(CLASSES):
    for col, slot in enumerate(SLOTS):
        if not has(cls, slot):
            continue
        cell = O[r * CELL_H:(r + 1) * CELL_H, col * CELL_W:(col + 1) * CELL_W]
        fg = bgdist(cell) > 90
        cf = fur(cell) & fg
        # line the dressed hamster up with the plain one: best fur overlap within a small shift
        best, bdx, bdy = -1, 0, 0
        for dy in range(-24, 25, 2):
            for dx in range(-24, 25, 2):
                sc = (shift(P_fur, dx, dy) & cf).sum()
                if sc > best:
                    best, bdx, bdy = sc, dx, dy
        pa, prgb = shift(P_a, bdx, bdy), shift(P_rgb, bdx, bdy)
        pdark = shift(P_dark, bdx, bdy)
        changed = np.abs(cell - prgb).sum(-1) > 90
        colour = fg & ~cf & ~dark(cell) & ((pa < .5) | changed)
        colour = ndi.binary_opening(colour, iterations=1)
        lab, n = ndi.label(colour)
        if n:
            sizes = ndi.sum(colour, lab, range(1, n + 1))
            colour = np.isin(lab, 1 + np.flatnonzero(sizes >= 60))
        # the piece's own outline: dark pixels hugging its colours, where the plain hamster had none
        near = ndi.binary_dilation(colour, iterations=7)
        line = near & fg & dark(cell) & ~ndi.binary_dilation(pdark, iterations=1)
        mask = ndi.binary_closing(colour | line, iterations=1) & fg
        if mask.sum() < 80:
            print(f'{facing}/{cls}-{slot}: nothing found')
            continue
        # alpha: solid inside, soft against the background at the edge
        alpha = np.where(pa > .5, 1.0, np.clip((bgdist(cell) - 60) / 180, 0, 1)) * mask
        safe = np.maximum(alpha, 1e-3)[..., None]
        rgb = np.where(pa[..., None] > .5, cell, np.clip((cell - (1 - safe) * np.array(BG)) / safe, 0, 255))
        rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
        ax, ay = ANCHOR[0] + bdx, ANCHOR[1] + bdy
        pieces = [(mask, None)]
        if slot == 'shoes':  # one piece per foot, positioned from that foot
            feet = [(x, y) for x, y, _ in RIG[facing]['feet']] + ([RIG['side']['back_foot']] if facing == 'side' else [])
            lab, n = ndi.label(ndi.binary_dilation(mask, iterations=3))
            groups = {}
            for k in range(1, n + 1):
                ys, xs = np.nonzero((lab == k) & mask)
                if len(xs) < 80:
                    continue
                cx, cy = xs.mean() - ax, ys.mean() - ay
                i = min(range(len(feet)), key=lambda i: (feet[i][0] - cx) ** 2 + (feet[i][1] - cy) ** 2)
                groups[i] = groups.get(i, np.zeros_like(mask)) | ((lab == k) & mask)
            pieces = [(m, i) for i, m in sorted(groups.items())]
        for m, foot in pieces:
            ys, xs = np.nonzero(m)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            crop = rgba[y0:y1, x0:x1].copy()
            crop[..., 3] = crop[..., 3] * m[y0:y1, x0:x1]
            key = f'{cls}-{slot}' + (f'-{foot}' if foot is not None else '')
            Image.fromarray(crop).save(os.path.join(out_dir, key + '.png'))
            if foot is None:
                manifest[key] = {'x': int(x0 - ax), 'y': int(y0 - ay)}
            else:  # offset from that foot's centre
                fx, fy = feet[foot]
                manifest[key] = {'x': int(x0 - ax - fx), 'y': int(y0 - ay - fy), 'foot': foot}
        print(f'{facing}/{cls}-{slot}: {len(pieces)} piece(s), shifted ({bdx},{bdy})')
json.dump(manifest, open(os.path.join(ROOT, 'assets/gear/worn', facing + '.json'), 'w'), indent=1)
print(f'{len(manifest)} pieces -> assets/gear/worn/{facing}.json')
