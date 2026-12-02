"""Shared layout for the "wear" templates: where each plain hamster stands on a template sheet.

A template sheet is one facing. Rows are classes, columns are slots. Every cell holds the same idle
hamster (body, feet, paws) standing at the same spot, so a piece drawn on it can be cut back out with
its position known.
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLASSES = ['knight', 'sorcerer', 'archer', 'barbarian']
SLOTS = ['hat', 'shirt', 'back', 'shoes']
FACINGS = ['front', 'back', 'side']
CELL_W, CELL_H = 440, 460          # one hamster per cell
ANCHOR = (220, 410)                # body bottom centre inside a cell (same origin the rig uses)
BG = (255, 0, 255)
PAW_S, FOOT_S = .72, .8            # the rig draws paws and feet at these scales

# Part positions relative to the body's bottom centre, copied from rig.html's idle pose.
RIG = {
    'front': {'feet': [(-56, -12, True), (56, -12, False)], 'paws': [(-46, -62, True), (46, -62, False)]},
    'back': {'feet': [(-50, 4, True), (50, 4, False)], 'paws': [(-96, -78, True), (96, -78, False)]},
    'side': {'feet': [(46, -10, False)], 'back_foot': (-54, -10), 'paws': [(70, -58, False)], 'back_paw': (34, -66)},
}


def has(cls, slot):
    return not (cls == 'sorcerer' and slot == 'back')


def part(name):
    return Image.open(os.path.join(ROOT, 'assets/hamster', name + '.png')).convert('RGBA')


def paste(canvas, img, cx, cy, scale=1.0, flip=False, dark=False):
    """Draw img centred on (cx, cy), like the rig's part()."""
    if scale != 1:
        img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    if flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    if dark:
        r, g, b, a = img.split()
        img = Image.merge('RGBA', [c.point(lambda v: int(v * .82)) for c in (r, g, b)] + [a])
    canvas.alpha_composite(img, (round(cx - img.width / 2), round(cy - img.height / 2)))


def hamster(facing, layer='all'):
    """The idle hamster for one facing on a transparent cell. layer: 'all', 'body' or 'feet'."""
    c = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
    ax, ay = ANCHOR
    R = RIG[facing]
    foot, paw, body = part(facing + '-foot'), part(facing + '-paw'), part(facing + '-body')
    want_feet, want_body = layer in ('all', 'feet'), layer in ('all', 'body')
    if facing == 'side':
        if want_feet:
            paste(c, foot, ax + R['back_foot'][0], ay + R['back_foot'][1], FOOT_S * .92, dark=True)
        if want_body:
            paste(c, paw, ax + R['back_paw'][0], ay + R['back_paw'][1], PAW_S, dark=True)
    if facing == 'back':
        if want_feet:
            for x, y, fl in R['feet']:
                paste(c, foot, ax + x, ay + y, FOOT_S * .85, flip=fl)
        if want_body:
            for x, y, fl in R['paws']:
                paste(c, paw, ax + x, ay + y, PAW_S, flip=fl, dark=True)
    if want_body:
        c.alpha_composite(body, (ax - body.width // 2, ay - body.height + 6))
    if facing != 'back' and want_feet:
        for x, y, fl in R['feet']:
            paste(c, foot, ax + x, ay + y, FOOT_S, flip=fl)
    if facing != 'back' and want_body:
        for x, y, fl in R['paws']:
            paste(c, paw, ax + x, ay + y, PAW_S, flip=fl)
    return c


def template(facing):
    sheet = Image.new('RGBA', (CELL_W * len(SLOTS), CELL_H * len(CLASSES)), BG + (255,))
    h = hamster(facing)
    for r, cls in enumerate(CLASSES):
        for col, slot in enumerate(SLOTS):
            sheet.alpha_composite(h, (col * CELL_W, r * CELL_H))
    return sheet
