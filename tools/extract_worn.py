#!/usr/bin/env python3
"""Cut worn gear out of a dressed template sheet.

    python3 tools/extract_worn.py front art/raw/worn-front.png

The input is a 4x4 sheet (rows: classes, columns: hat, shirt, back, shoes) where each hamster wears
one piece and the sorcerer/back cell is left plain. Image generators redraw the hamster, so each cell
is compared with that plain hamster from the same sheet, and the sheet is then scaled onto the rig
hamster by matching silhouettes. The piece is whatever is new: not background, not fur (fur colours are reserved), and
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
O = np.asarray(img).astype(float)
cw, ch = img.width / len(SLOTS), img.height / len(CLASSES)   # the sheet's own grid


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
cell_of = lambda r, c: O[round(r * ch):round(r * ch) + int(ch), round(c * cw):round(c * cw) + int(cw)]

# The plain hamster to compare against: the sorcerer/back cell, which is left undressed. Image
# generators redraw the hamster, so the sheet's own plain one is the reference, not the template.
ref = cell_of(CLASSES.index('sorcerer'), SLOTS.index('back'))
ref_fg = bgdist(ref) > 90
# keep only the hamster itself: uneven grids let neighbouring hamsters' ears poke into a cell
lab, n = ndi.label(ndi.binary_closing(ref_fg, iterations=2))
ref_fg &= lab == 1 + np.argmax(ndi.sum(ref_fg, lab, range(1, n + 1)))
P_rgb, P_a = ref, ref_fg.astype(float)
P_fur, P_dark = fur(ref) & ref_fg, dark(ref) & ref_fg

# Sheet hamster -> rig hamster: match the silhouettes' heights (paws can stick out sideways by
# different amounts, so widths are less reliable), feet on the same line, centres lined up.
ys, xs = np.nonzero(ref_fg)
sx0, sx1, sy0, sy1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
rig_a = np.asarray(hamster(facing))[..., 3] > 128
ys, xs = np.nonzero(rig_a)
rx0, rx1, ry0, ry1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
K = (ry1 - ry0) / (sy1 - sy0)
print(f'sheet hamster is {1 / K:.2f}x the rig hamster (width ratio {(rx1 - rx0) / (sx1 - sx0) / K:.2f}, 1.00 = same shape)')
SAX = (sx0 + sx1) / 2 + (ANCHOR[0] - (rx0 + rx1) / 2) / K   # the rig's body anchor, in sheet-cell pixels
SAY = sy1 - (ry1 - ANCHOR[1]) / K


def shift(a, dx, dy):
    return np.roll(np.roll(a, dy, 0), dx, 1)


manifest = {}
for r, cls in enumerate(CLASSES):
    for col, slot in enumerate(SLOTS):
        if not has(cls, slot):
            continue
        cell = cell_of(r, col)
        fg = bgdist(cell) > 90
        cf = fur(cell) & fg
        # line the dressed hamster up with the plain one: best fur overlap within a small shift
        best, bdx, bdy = -1, 0, 0   # coarse, then fine
        for step, span, centre in ((4, 60, (0, 0)), (1, 4, None)):
            cx0, cy0 = centre or (bdx, bdy)
            for dy in range(cy0 - span, cy0 + span + 1, step):
                for dx in range(cx0 - span, cx0 + span + 1, step):
                    sc = (shift(P_fur, dx, dy) & cf).sum()
                    if sc > best:
                        best, bdx, bdy = sc, dx, dy
        pa, prgb = shift(P_a, bdx, bdy), shift(P_rgb, bdx, bdy)
        fg &= ndi.binary_dilation(pa > .5, iterations=int(.35 * (sy1 - sy0)))   # drop neighbours' bits
        pdark = shift(P_dark, bdx, bdy)
        changed = np.abs(cell - prgb).sum(-1) > 90
        # new colour: not background, not outline, and either outside the plain hamster or clearly
        # different from it. Bright fur-coloured pixels are the hamster even if slightly redrawn;
        # darker browns in the same hue (leather, fur cloaks) count as gear.
        v = hsv(cell)[2]
        colour = fg & ~dark(cell) & ((pa < .5) | changed) & ~(cf & (v > .74) & ~((pa < .5)))
        colour = ndi.binary_opening(colour, iterations=1)
        # grow from those sure pixels into anything clearly changed and touching them, so gear drawn in
        # fur-like colours (cream horns, tan wraps, pale steel) comes along whole
        strong = fg & ~dark(cell) & ((pa < .5) | (np.abs(cell - prgb).sum(-1) > 120))
        colour = ndi.binary_propagation(colour, mask=strong | colour)
        lab, n = ndi.label(colour)
        if n:
            sizes = ndi.sum(colour, lab, range(1, n + 1))
            colour = np.isin(lab, 1 + np.flatnonzero(sizes >= 60))
        # the piece's own outline: dark pixels hugging its colours, where the plain hamster had none
        near = ndi.binary_dilation(colour, iterations=7)
        line = near & fg & dark(cell) & ~ndi.binary_dilation(pdark, iterations=3)
        mask = ndi.binary_closing(colour | line, iterations=1) & fg
        # the redrawn hamster's own pink (inner ears, nose) is never gear
        hh, ss, vv = hsv(cell)
        mask &= ~(((hh > 330) | (hh < 12)) & (ss > .25) & (ss < .6) & (vv > .8) & ndi.binary_dilation(pa > .5, iterations=12))
        if mask.sum() < 80:
            print(f'{facing}/{cls}-{slot}: nothing found')
            continue
        if facing == 'side' and slot == 'hat':
            # side-view hats get drawn with the ear poking through; fill those holes with the hat's
            # nearest colour so the rig's own ear stays tucked under the hat
            holes = ndi.binary_fill_holes(mask) & ~mask
            lab, n = ndi.label(holes)
            cell = cell.copy()
            for k in range(1, n + 1):   # each hole gets the main colour of the hat around it
                hole = lab == k
                # take in the drawn ear's outline too, but never the hat's own outer edge
                hole = ndi.binary_dilation(hole, iterations=4) & (ndi.binary_erosion(mask | holes, iterations=5) | hole)
                ring = ndi.binary_dilation(hole, iterations=10) & mask & ~hole & ~dark(cell)
                h_, s_, _ = hsv(cell)
                ring &= ~(((h_ > 320) | (h_ < 15)) & (s_ > .2))   # not the ear's pink
                if ring.any():
                    cell[hole] = np.median(cell[ring], axis=0)
                holes |= hole
            mask = mask | holes
        # alpha: solid inside, soft against the background at the edge
        alpha = np.where(pa > .5, 1.0, np.clip((bgdist(cell) - 60) / 180, 0, 1)) * mask
        safe = np.maximum(alpha, 1e-3)[..., None]
        rgb = np.where(pa[..., None] > .5, cell, np.clip((cell - (1 - safe) * np.array(BG)) / safe, 0, 255))
        rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
        ax, ay = SAX + bdx, SAY + bdy   # anchor in this cell
        pieces = [(mask, None)]
        if slot == 'shoes':  # one piece per foot, positioned from that foot
            feet = [(x, y) for x, y, _ in RIG[facing]['feet']] + ([RIG['side']['back_foot']] if facing == 'side' else [])
            lab, n = ndi.label(ndi.binary_dilation(mask, iterations=3))
            groups = {}
            for k in range(1, n + 1):
                ys, xs = np.nonzero((lab == k) & mask)
                if len(xs) < 80:
                    continue
                cx, cy = (xs.mean() - ax) * K, (ys.mean() - ay) * K
                i = min(range(len(feet)), key=lambda i: (feet[i][0] - cx) ** 2 + (feet[i][1] - cy) ** 2)
                groups[i] = groups.get(i, np.zeros_like(mask)) | ((lab == k) & mask)
            pieces = [(m, i) for i, m in sorted(groups.items())]
        for m, foot in pieces:
            ys, xs = np.nonzero(m)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            crop = rgba[y0:y1, x0:x1].copy()
            crop[..., 3] = crop[..., 3] * m[y0:y1, x0:x1]
            key = f'{cls}-{slot}' + (f'-{foot}' if foot is not None else '')
            pim = Image.fromarray(crop)   # scale up to rig size (premultiplied, so edges stay clean)
            pim = pim.convert('RGBa').resize((round(pim.width * K), round(pim.height * K)), Image.LANCZOS).convert('RGBA')
            pim.save(os.path.join(out_dir, key + '.png'))
            ox, oy = (x0 - ax) * K, (y0 - ay) * K
            if foot is None:
                manifest[key] = {'x': round(ox), 'y': round(oy)}
            else:  # offset from that foot's centre
                fx, fy = feet[foot]
                manifest[key] = {'x': round(ox - fx), 'y': round(oy - fy), 'foot': foot}
        print(f'{facing}/{cls}-{slot}: {len(pieces)} piece(s), shifted ({bdx},{bdy})')
json.dump(manifest, open(os.path.join(ROOT, 'assets/gear/worn', facing + '.json'), 'w'), indent=1)
print(f'{len(manifest)} pieces -> assets/gear/worn/{facing}.json')
