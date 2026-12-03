# Cut a sheet of props (one picture each, on flat magenta, laid out in a grid) into
# assets/props/<name>.png, each drawn at 2x and `height` screen pixels tall, standing on its bottom.
#
# usage: python3 tools/cut_props.py art/raw/props/sheet-1.png 3,4 chest:46 chest-open:48 ...
#   3,4 is rows,cols; then name:height for each picture in reading order ('-' skips one).
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cut_turnaround import key_out, grid_poses, RES
from scipy import ndimage

sheet, grid, specs = sys.argv[1], [int(n) for n in sys.argv[2].split(',')], sys.argv[3:]
rgba = key_out(np.array(Image.open(sheet).convert('RGB')))
cells = grid_poses(rgba, *grid)
if len(specs) != len(cells): sys.exit(f'{len(cells)} pictures on the sheet, {len(specs)} names given')
os.makedirs('assets/props', exist_ok=True)
for b, spec in zip(cells, specs):
    if spec == '-': continue
    name, h = spec.split(':'); piece = rgba[b].copy()
    lab, n = ndimage.label(piece[..., 3] > 40)   # just this picture (drop bits of its neighbours)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
        piece[..., 3] = np.where(np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > sizes.max() / 50]), piece[..., 3], 0)
    ys, xs = np.nonzero(piece[..., 3] > 40)
    img = Image.fromarray(piece[ys.min():ys.max() + 1, xs.min():xs.max() + 1]); s = float(h) * RES / img.height
    img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS).save(f'assets/props/{name}.png')
    print(f'{name}: {img.width * s / RES:.0f}x{float(h):.0f} on screen')
