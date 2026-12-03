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
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

RES = 2                      # pictures are stored at 2x for crisp edges (like the hamsters)
FACINGS = ['front', 'back', 'left', 'right']

def key_out(rgb):
    """RGBA with the magenta background removed and the outline's edge softened."""
    c = rgb.astype(np.float32)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    # how magenta a pixel is: red and blue high, green low
    m = np.clip((np.minimum(r, b) - g) / 255.0, 0, 1)
    bg = m > .78                                          # solid background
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

def main(sheet, name, height, out='assets/monsters', crop=None):
    im = np.array(Image.open(sheet).convert('RGB'))
    if crop: x0, y0, x1, y1 = crop; im = im[y0:y1, x0:x1]
    H, W = im.shape[:2]; h2, w2 = H // 2, W // 2
    cells = [im[:h2, :w2], im[:h2, w2:], im[h2:, :w2], im[h2:, w2:]]
    cut = []
    for cell in cells:
        rgba = key_out(cell)
        lab, n = ndimage.label(rgba[..., 3] > 0)
        if n:   # keep the monster: drop specks smaller than a fiftieth of it
            sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
            keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > sizes.max() / 50])
            rgba[..., 3] = np.where(keep, rgba[..., 3], 0)
        ys, xs = np.nonzero(rgba[..., 3])
        cut.append(Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]))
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
    o = a.parse_args(); main(o.sheet, o.name, o.height, o.out, o.crop)
