# Cut a character turnaround (a monster, a villager) into the game's four facings.
#
# The sheet: a 2x2 grid on a flat magenta background (#ff00ff), facing
#   front (top left), back (top right), left (bottom left), right (bottom right).
# Out: <out>/<name>-<facing>.png (assets/monsters by default), each cropped to the character, drawn at 2x the size it
# shows on screen, so the front view is `height` screen pixels tall and the other three keep their
# size relative to it. The game stands each picture on its bottom middle.
#
# usage: python3 tools/cut_turnaround.py art/raw/monsters/skeleton.png skeleton 68
#        python3 tools/cut_turnaround.py sheet.png fox 64 --out assets/villagers --crop 517,3,1020,507
# --crop x0,y0,x1,y1 takes one 2x2 turnaround out of a bigger sheet that holds several.
#
# Sheets laid out in strips instead (each character as four poses in a row: front, back, left, right,
# however many per row and rows per sheet): give the names in reading order and it finds them.
#        python3 tools/cut_turnaround.py sheet.png - 60 --out assets/villagers --strips raccoon-chef,fox-ranger,...
# If poses crowd so close they touch, say how they're laid out: --grid rows,cols (of poses).
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

RES = 2                      # pictures are stored at 2x for crisp edges (like the hamsters)
FACINGS = ['front', 'back', 'left', 'right']

def key_out(rgb, keep_small=0):
    """RGBA with the magenta background removed and the outline's edge softened."""
    c = rgb.astype(np.float32)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    # how magenta a pixel is: red and blue high, green low
    m = np.clip((np.minimum(r, b) - g) / 255.0, 0, 1)
    bg = m > .78                                          # solid background
    # a soft pink glow some sheets have around each figure: pinkish pixels joined to the background are background too
    # (the thick dark outline stops this reaching pink parts inside a character)
    pinkish = (r > 170) & (b > 170) & (g < np.minimum(r, b) - 30)
    if keep_small:   # magenta the art meant (a ghost's glowing eyes): small enclosed spots stay
        lab, n = ndimage.label(bg); sz = np.bincount(lab.ravel())
        edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
        small = [i for i in range(1, n + 1) if sz[i] < keep_small and i not in edge]
        bg &= ~np.isin(lab, small)
    lab, n = ndimage.label(bg | pinkish)
    touching = np.unique(lab[bg]); bg = np.isin(lab, touching[touching > 0])
    ring = ndimage.binary_dilation(bg, iterations=3) & ~bg    # pixels touching it: blends with the black outline
    alpha = np.ones(m.shape, np.float32)
    alpha[bg] = 0
    a = np.clip((1 - m) / .78, 0, 1)                      # the edge's own blend of outline and magenta
    alpha[ring] = np.minimum(1, a[ring] * 1.15)
    out = c.copy()
    # take the magenta back out of the edge pixels so no pink fringe is left
    k = np.array([255, 0, 255], np.float32)
    mm = (1 - alpha)[..., None]
    fix = (c - mm * k) / np.maximum(alpha[..., None], .05)
    out[ring] = np.clip(fix[ring], 0, 255)
    return np.dstack([out, alpha * 255]).astype(np.uint8)

def find_poses(rgba):
    """Each separate character pose on a keyed sheet, in reading order (rows top to bottom, left to right)."""
    solid = ndimage.binary_dilation(rgba[..., 3] > 40, iterations=6)   # join whiskers, tongues, tassels to their owner
    lab, n = ndimage.label(solid)
    boxes = [b for b in ndimage.find_objects(lab) if b is not None]
    area = [(b[0].stop - b[0].start) * (b[1].stop - b[1].start) for b in boxes]
    boxes = [b for b, a in zip(boxes, area) if a > max(area) / 8]          # drop specks and stray glows
    h = np.median([b[0].stop - b[0].start for b in boxes])
    boxes.sort(key=lambda b: (b[0].start + b[0].stop) / 2)
    rows, cur = [], [boxes[0]]
    for b in boxes[1:]:
        if (b[0].start + b[0].stop) / 2 - (cur[-1][0].start + cur[-1][0].stop) / 2 > h * .5: rows.append(cur); cur = [b]
        else: cur.append(b)
    rows.append(cur)
    return [b for row in rows for b in sorted(row, key=lambda b: b[1].start)]

def save_set(cut, name, height, out):
    scale = height * RES / cut[0].height                  # one scale for all four, set by the front view
    os.makedirs(out, exist_ok=True)
    for f, img in zip(FACINGS, cut):
        pic = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
        pic.save(f'{out}/{name}-{f}.png')
    print(f'{name}: ' + ', '.join(f'{f} {c.width * scale / RES:.0f}x{c.height * scale / RES:.0f}' for f, c in zip(FACINGS, cut)))

def valleys(profile, k):
    """Split a 1D ink profile into k bands at its k-1 emptiest places, keeping each band's inked span."""
    p = ndimage.uniform_filter1d(profile.astype(float), 9)
    ink = np.nonzero(p > p.max() * .02)[0]; lo, hi = ink[0], ink[-1] + 1
    cuts, q = [], p.copy()
    for _ in range(k - 1):   # the lowest point that isn't too close to a cut already made
        order = np.argsort(q[lo:hi]) + lo
        c = next(i for i in order if all(abs(i - x) > (hi - lo) / k * .5 for x in cuts) and lo + (hi - lo) / k * .4 < i < hi - (hi - lo) / k * .4)
        cuts.append(c)
    edges = [lo] + sorted(cuts) + [hi]
    return list(zip(edges[:-1], edges[1:]))

def grid_poses(rgba, rows, cols):
    """Poses on a sheet laid out as a rows x cols grid (not necessarily evenly spaced), reading order."""
    a = rgba[..., 3] > 40; out = []
    for y0, y1 in valleys(a.sum(1), rows):
        for x0, x1 in valleys(a[y0:y1].sum(0), cols): out.append((slice(y0, y1), slice(x0, x1)))
    return out

def strips(sheet, names, height, out, grid=None):
    rgba = key_out(np.array(Image.open(sheet).convert('RGB')))
    poses = grid_poses(rgba, *grid) if grid else find_poses(rgba)
    if len(poses) != 4 * len(names): sys.exit(f'found {len(poses)} poses, expected {4 * len(names)} for {len(names)} names')
    for k, name in enumerate(names):
        cut = []
        for b in poses[4 * k:4 * k + 4]:
            piece = rgba[b].copy()
            lab, n = ndimage.label(piece[..., 3] > 0)   # keep only this pose (a neighbour's tail can poke into its box)
            if n > 1:
                sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
                piece[..., 3] = np.where(np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > sizes.max() / 50]), piece[..., 3], 0)
            ys, xs = np.nonzero(piece[..., 3] > 40)
            cut.append(Image.fromarray(piece[ys.min():ys.max() + 1, xs.min():xs.max() + 1]))
        save_set(cut, name, height, out)

def main(sheet, name, height, out='assets/monsters', crop=None, swap=False, keep_px=0):
    im = np.array(Image.open(sheet).convert('RGB'))
    if crop: x0, y0, x1, y1 = crop; im = im[y0:y1, x0:x1]
    H, W = im.shape[:2]; h2, w2 = H // 2, W // 2
    cells = [im[:h2, :w2], im[:h2, w2:], im[h2:, :w2], im[h2:, w2:]]
    cut = []
    for cell in cells:
        rgba = key_out(cell, keep_px)
        lab, n = ndimage.label(rgba[..., 3] > 0)
        if n:   # keep the monster: drop specks smaller than a fiftieth of it
            sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
            keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > sizes.max() / 50])
            rgba[..., 3] = np.where(keep, rgba[..., 3], 0)
        ys, xs = np.nonzero(rgba[..., 3])
        cut.append(Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]))
    if swap: cut[2], cut[3] = cut[3], cut[2]   # the sheet drew the side views the other way round
    scale = height * RES / cut[0].height                  # one scale for all four, set by the front view
    os.makedirs(out, exist_ok=True)
    for f, img in zip(FACINGS, cut):
        pic = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
        pic.save(f'{out}/{name}-{f}.png')
        print(f'{name}-{f}: {pic.size[0] // RES}x{pic.size[1] // RES} on screen')

if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(); a.add_argument('sheet'); a.add_argument('name'); a.add_argument('height', type=float)
    a.add_argument('--out', default='assets/monsters'); a.add_argument('--crop', type=lambda v: [int(n) for n in v.split(',')])
    a.add_argument('--strips', type=lambda v: v.split(','))
    a.add_argument('--keep-magenta', type=int, default=0, metavar='PX', help='keep enclosed magenta spots smaller than PX pixels (glowing eyes drawn in the key colour)')
    a.add_argument('--swap-sides', action='store_true', help='the bottom-left pose faces right, not left')
    a.add_argument('--grid', type=lambda v: [int(n) for n in v.split(',')], help='rows,cols of poses when they crowd each other')
    o = a.parse_args()
    if o.strips: strips(o.sheet, o.strips, o.height, o.out, o.grid)
    else: main(o.sheet, o.name, o.height, o.out, o.crop, o.swap_sides, o.keep_magenta)
