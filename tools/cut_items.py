# One-off: cut the shop's items from art/raw/props/items.png (pixel art in a 3x6 grid on a dark background,
# each fruit drawn three times; the three potions down the last column) into assets/props/<item>.png.
# Run from the repo root. Keyed by the background's colours; kept crisp (nearest-neighbour scaling).
import numpy as np, sys
from PIL import Image
from scipy import ndimage
sys.path.insert(0,'tools')
im = np.array(Image.open('art/raw/props/items.png').convert('RGB')).astype(np.float32)
bgs = [np.array([39,26,46]), np.array([60,40,69]), np.array([33,23,40])]
near = np.zeros(im.shape[:2], bool)
for c in bgs: near |= np.sqrt(((im - c) ** 2).sum(-1)) < 16
lab, n = ndimage.label(near)
sz = np.bincount(lab.ravel()); big = [i for i in range(1, n + 1) if sz[i] > 2000]
bg = np.isin(lab, big)
# soften: pixels next to bg that are between bg and outline get partial alpha (pixel art: keep it crisp, just hard key)
alpha = np.where(bg, 0, 255).astype(np.uint8)
rgba = np.dstack([im.astype(np.uint8), alpha])
fg = ~bg
lab2, n2 = ndimage.label(ndimage.binary_dilation(fg, iterations=3))
boxes = [b for b in ndimage.find_objects(lab2) if b is not None]
area = [(b[0].stop-b[0].start)*(b[1].stop-b[1].start) for b in boxes]
boxes = [b for b,a in zip(boxes, area) if a > max(area)/6]
boxes.sort(key=lambda b: (round((b[0].start+b[0].stop)/2/300), b[1].start))
print(len(boxes))
names = {0:'red-moon-fruit',1:'sun-fruit',2:'cold-fruit',3:'balloon-fruit',4:'magic-fruit',5:'health-potion',11:'poison-potion',17:'strength-potion'}
H = {'red-moon-fruit':34,'sun-fruit':36,'cold-fruit':36,'balloon-fruit':38,'magic-fruit':38,'health-potion':38,'poison-potion':38,'strength-potion':38}
for k, name in names.items():
    b = boxes[k]; piece = rgba[b].copy()
    l, m = ndimage.label(piece[...,3] > 0)
    if m > 1:
        s = ndimage.sum(np.ones_like(l), l, range(1, m+1)); piece[...,3] = np.where(np.isin(l, [i+1 for i,v in enumerate(s) if v > s.max()/40]), piece[...,3], 0)
    ys, xs = np.nonzero(piece[...,3]); piece = piece[ys.min():ys.max()+1, xs.min():xs.max()+1]
    img = Image.fromarray(piece); sc = H[name]*2/img.height
    img.resize((round(img.width*sc), round(img.height*sc)), Image.NEAREST).save(f'assets/props/{name}.png')
    print(name, img.size, '->', round(img.width*sc/2), H[name])
