#!/usr/bin/env python3
"""Cut a raw parts sheet into one PNG per part, named from TODO.yml.

    python3 tools/cut_parts.py base-hamster

Finds every sprite by its outline on the flat background, groups sprites into rows top to bottom,
orders each row left to right, and names them from the task's `rows` in TODO.yml. Edges are
un-mixed from the background (soft alpha, no magenta fringe). Writes assets/<task>/<row>-<name>.png
and assets/<task>/parts.json with each part's size and its box on the raw sheet, which keeps the
relative placement of parts drawn side by side. Prints the counts found if they do not match.
"""
import argparse, json, os, sys
import numpy as np, yaml
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument('task')
ap.add_argument('--out', help='output folder name under assets/ (default: hamster for base-hamster, else the task id)')
ap.add_argument('--min-area', type=int, default=400)
a = ap.parse_args()

todo = yaml.safe_load(open(os.path.join(ROOT, 'TODO.yml')))
task = next(t for t in todo['tasks'] if t['id'] == a.task)
out = os.path.join(ROOT, 'assets', a.out or ('hamster' if a.task == 'base-hamster' else a.task))
os.makedirs(out, exist_ok=True)

def name_of(s):
    return next(iter(s)) if isinstance(s, dict) else s

im = np.array(Image.open(os.path.join(ROOT, task['file'])).convert('RGB')).astype(float)
bg = np.array([int(todo['defaults']['background'][i:i + 2], 16) for i in (1, 3, 5)], float)
dist = np.abs(im - bg).sum(-1)
fg = dist > 90
lab, n = ndi.label(fg)
boxes = [(s, i + 1) for i, s in enumerate(ndi.find_objects(lab)) if (lab[s] == i + 1).sum() >= a.min_area]

# rows: sprites whose vertical extents overlap belong together
boxes.sort(key=lambda b: b[0][0].start)
rows = []
for b in boxes:
    if rows and b[0][0].start < max(x[0][0].stop for x in rows[-1]):
        rows[-1].append(b)
    else:
        rows.append([b])
rows = [sorted(r, key=lambda b: b[0][1].start) for r in rows]

want = [(r['name'], [name_of(s) for s in r['sprites']]) for r in task['rows']]
found = [len(r) for r in rows]
if found != [len(s) for _, s in want]:
    sys.exit(f'counts do not match: found {found}, TODO.yml wants {[len(s) for _, s in want]}')

# soft alpha: 0 at the background colour, 1 once clearly away from it; then un-mix the background
alpha = np.clip((dist - 60) / 180, 0, 1)
manifest = {}
for (rname, names), row in zip(want, rows):
    for nm, (sl, idx) in zip(names, row):
        y0, y1, x0, x1 = sl[0].start - 2, sl[0].stop + 2, sl[1].start - 2, sl[1].stop + 2
        y0, x0 = max(y0, 0), max(x0, 0)
        keep = ndi.binary_dilation(lab[y0:y1, x0:x1] == idx, iterations=2)
        al = alpha[y0:y1, x0:x1] * keep
        rgb = im[y0:y1, x0:x1]
        safe = np.maximum(al, 1e-3)[..., None]
        rgb = np.clip((rgb - (1 - safe) * bg) / safe, 0, 255)
        rgba = np.dstack([rgb, al * 255]).astype(np.uint8)
        key = f'{rname}-{nm}'
        # a row name like back/knight puts its parts in a back/ subfolder: back/knight-hat.png
        os.makedirs(os.path.dirname(os.path.join(out, key + '.png')), exist_ok=True)
        Image.fromarray(rgba).save(os.path.join(out, key + '.png'))
        manifest[key] = {'w': x1 - x0, 'h': y1 - y0, 'sheet': [int(x0), int(y0)]}
# Sheets that start rows with a plain reference body record how much bigger or smaller they were drawn
# than the approved base hamster, so the game draws every piece at base-hamster scale.
refs = [v['w'] for k, v in manifest.items() if k.endswith('reference-body') and not k.startswith('back/')]
base = os.path.join(ROOT, 'assets/hamster/parts.json')
if refs and os.path.exists(base):
    bw = json.load(open(base))['front-body']['w']
    manifest['_scale'] = round(bw / (sum(refs) / len(refs)), 4)
    print(f"drawn at {1 / manifest['_scale']:.2f}x the base hamster; scale {manifest['_scale']}")
json.dump(manifest, open(os.path.join(out, 'parts.json'), 'w'), indent=1)
print(f'{len(manifest)} parts -> {os.path.relpath(out, ROOT)}')
