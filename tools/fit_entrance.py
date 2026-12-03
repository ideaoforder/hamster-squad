# Fit a drawn dungeon entrance (a PNG with a transparent background) for the game: fill a see-through
# doorway with darkness, crop, scale to `width` screen pixels (stored at 2x) as assets/props/entrance-<name>.png,
# and report how wide its dark doorway is (src/props.js ENTRANCES uses that for where you can walk in).
# usage: python3 tools/fit_entrance.py art/raw/entrances/ruins.png ruins 560
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, name, width = sys.argv[1], sys.argv[2], float(sys.argv[3])
a = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
clear = a[..., 3] < 10
lab, n = ndimage.label(clear)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
for i in range(1, n + 1):   # a see-through hole inside the picture (an open archway): fill it with the dark way in
    m = lab == i
    if i in edge or m.sum() < clear.size * .005: continue
    ys = np.nonzero(m)[0]; t = (np.arange(a.shape[0]) - ys.min()) / max(1, ys.max() - ys.min())
    col = np.stack([7 + 30 * t, 5 + 28 * t, 10 + 24 * t], 1)
    a[m, :3] = col[np.nonzero(m)[0]]; a[m, 3] = 255
ys, xs = np.nonzero(a[..., 3] > 10)
a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
s = width * 2 / a.shape[1]
img = Image.fromarray(a.astype(np.uint8)).resize((round(a.shape[1] * s), round(a.shape[0] * s)), Image.LANCZOS)
img.save(f'assets/props/entrance-{name}.png')
# the doorway: the dark run through the middle, a little above the bottom
b = np.array(img).astype(np.float32); row = b[int(b.shape[0] * .86)]; mid = b.shape[1] // 2
dark = (row[:, :3].mean(1) < 70) & (row[:, 3] > 200)
l = mid; r = mid
while l > 0 and dark[l - 1]: l -= 1
while r < len(dark) - 1 and dark[r + 1]: r += 1
print(f'entrance-{name}: {img.width / 2:.0f}x{img.height / 2:.0f} on screen, doorway {(r - l) / 2:.0f} wide, centre offset {((l + r) / 2 - mid) / 2:.0f}')
