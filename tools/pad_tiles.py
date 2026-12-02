# Pad a packed tile sheet so scaled-up tiles don't pick up a sliver of their neighbours:
# each 16 px tile gets a 1 px border copied from its own edge (Phaser: margin 1, spacing 2).
# usage: python3 tools/pad_tiles.py in.png out.png [tile=16]
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; T = int(sys.argv[3]) if len(sys.argv) > 3 else 16
im = Image.open(src).convert('RGBA'); cols, rows = im.width // T, im.height // T
out = Image.new('RGBA', (cols * (T + 2), rows * (T + 2)))
for r in range(rows):
    for c in range(cols):
        t = im.crop((c * T, r * T, c * T + T, r * T + T))
        big = t.resize((T + 2, T + 2), Image.NEAREST)   # rough edge copy...
        big.paste(t, (1, 1))                             # ...with the exact tile in the middle
        out.paste(big, (c * (T + 2), r * (T + 2)))
out.save(dst)
print(f'{cols}x{rows} tiles -> {out.size}')
