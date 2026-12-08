#!/usr/bin/env python3
"""Printable monster sheet: every enemy and boss with its picture, where it lives, its numbers from
src/config.js (ETYPES) and what it does now, plus lines to write what it *should* do.

    python3 tools/monster_sheet.py [out.pdf] [--fonts DIR]

Numbers are read live from the game (node imports src/config.js and src/regions.js), so re-run it after
changing a monster. Fonts: Lilita One + Nunito as .ttf in --fonts (default: Helvetica)."""
import json, os, subprocess, sys
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Names and what each one does today, in plain words (the code is in Game.updateEnemy).
INFO = {
    'bat': ('Eyeball Bat', 'Flutters at you in wobbly swoops. Bumping into it hurts. The Wendigo calls them in pairs.'),
    'ghost': ('Ghost', 'Floats slowly straight at you, right through crates and statues. Touching it hurts.'),
    'yeti': ('Yeti', 'Big and slow. Stomps close, shows a big red circle, then slams the ground (2 hearts).'),
    'troll': ('Troll', 'Keeps its distance and sidesteps. Shows a line, then throws a bolt (1 heart).'),
    'werewolf': ('Werewolf', 'Fast. Runs up, shows a small red circle, then swipes (1 heart).'),
    'booHag': ('Boo Hag', 'Flies, keeps its distance, shows a line, then casts a bolt (1 heart).'),
    'zombie': ('Zombie', 'Shuffles straight at you, a bit wobbly. Touching it hurts.'),
    'hoppingCorpse': ('Hopping Corpse', 'Sits still, then bounces at you. Touching it hurts.'),
    'skeleton': ('Skeleton', 'Walks up, shows a small red circle, then swings (1 heart).'),
    'chupacabra': ('Chupacabra', 'Creeps up, crouches and shows a line, then darts super fast along it. Touching it hurts.'),
    'octo': ('Octo-Eyeball', 'Keeps its distance, shows a line, then shoots a bolt (1 heart). Touching it hurts too.'),
    'wendigo': ('The Wendigo', 'Stomps close, shows a big red circle, then slams (2 hearts). Every few seconds: "Screech!" and two Eyeball Bats fly in.'),
    'tikbaling': ('The Tikbaling', '"Jingle!" - shows a long line, then gallops until it hits a wall, where it is dizzy for a moment. Touching it hurts (2 hearts).'),
    'mothman': ('Mothman', 'Circles overhead, marks a spot on the floor, dives onto it (2 hearts), then rests a moment on the ground.'),
    'manticore': ('The Manticore', 'Either leaps onto a marked spot (2 hearts), or, from far away, fans out 5 tail spikes (1 heart each). Touching it hurts.'),
}
ORDER = ['bat', 'ghost', 'yeti', 'troll', 'werewolf', 'booHag', 'zombie', 'hoppingCorpse', 'skeleton',
         'chupacabra', 'octo', 'wendigo', 'tikbaling', 'mothman', 'manticore']
# How fast it gets around (1-5), by eye: dashers and chargers burst much faster than this.
PACE = {'bat': 4, 'ghost': 2, 'yeti': 2, 'troll': 3, 'werewolf': 4, 'booHag': 2, 'zombie': 2, 'hoppingCorpse': 3,
        'skeleton': 3, 'chupacabra': 5, 'octo': 2, 'wendigo': 2, 'tikbaling': 5, 'mothman': 4, 'manticore': 3}
STYLE = {'flutter': 'Flutters', 'drift': 'Floats', 'brute': 'Smasher', 'ranged': 'Shooter', 'melee': 'Fighter',
         'chase': 'Chaser', 'hop': 'Hopper', 'dash': 'Darter', 'charge': 'Charger', 'swoop': 'Diver', 'pounce': 'Pouncer'}
INK, SOFT, LINE = (0.17, 0.13, 0.22), (0.42, 0.38, 0.47), (0.78, 0.76, 0.82)


def game_data():
    js = ("Promise.all([import('./src/config.js'), import('./src/regions.js')]).then(([c, r]) =>"
          " console.log(JSON.stringify({e: c.ETYPES, r: r.REGIONS, f: r.FINAL})))")
    out = subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(out.stdout.strip().splitlines()[-1])


def fonts(d):
    if d and os.path.exists(os.path.join(d, 'lilita.ttf')):
        pdfmetrics.registerFont(TTFont('Title', os.path.join(d, 'lilita.ttf')))
        pdfmetrics.registerFont(TTFont('Body', os.path.join(d, 'nunito.ttf')))
        pdfmetrics.registerFont(TTFont('Bold', os.path.join(d, 'nunito-b.ttf')))
        return 'Title', 'Body', 'Bold'
    return 'Helvetica-Bold', 'Helvetica', 'Helvetica-Bold'


def wrap(c, text, font, size, width):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if c.stringWidth(t, font, size) > width and cur: lines.append(cur); cur = w
        else: cur = t
    return lines + [cur] if cur else lines


def build(out, fontdir):
    TF, BF, BB = fonts(fontdir)
    data = game_data(); E, R, F = data['e'], data['r'], data['f']
    where = {k: [] for k in ORDER}
    for reg in R.values():
        for m in reg['monsters']: where[m].append(reg['name'])
        where[reg['boss']].append(reg['name'] + ' (boss)')
    for m in F['monsters']: where[m].append('Last Dungeon')
    where['bat'].append('called by the Wendigo')
    for b in F['rush']: where[b].append('Last Dungeon')
    tint = {}
    for reg in R.values():
        col = reg['stone']['wall'][0]
        for m in reg['monsters'] + [reg['boss']]: tint.setdefault(m, col)

    W, H = letter; M = .5 * inch
    c = canvas.Canvas(out, pagesize=letter); c.setTitle('Dungeon Hamsters - Monster Book')
    pic = lambda k, side: ImageReader(os.path.join(ROOT, 'assets/monsters', f"{E[k]['art']}-{side}.png"))

    def fit(img, x, y, w, h):   # draw centred in a box, bottom-aligned
        iw, ih = img.getSize(); s = min(w / iw, h / ih)
        c.drawImage(img, x + (w - iw * s) / 2, y, iw * s, ih * s, mask='auto')

    def dots(x, y, n, of=5, r=4.2, fill=INK):
        for i in range(of):
            c.setStrokeColorRGB(*fill); c.setLineWidth(1)
            c.setFillColorRGB(*(fill if i < n else (1, 1, 1)))
            c.circle(x + i * (r * 2 + 3), y + r - 1, r, stroke=1, fill=1)

    def heart(x, y, s=6):
        p = c.beginPath(); p.moveTo(x, y)
        p.curveTo(x - s * 1.6, y + s * .9, x - s * .9, y + s * 2.1, x, y + s * 1.35)
        p.curveTo(x + s * .9, y + s * 2.1, x + s * 1.6, y + s * .9, x, y)
        c.setFillColorRGB(.86, .2, .25); c.setStrokeColorRGB(.55, .1, .15); c.drawPath(p, fill=1, stroke=1)

    def write_lines(x, y_top, w, label, n, gap=.34 * inch):
        c.setFont(BB, 10.5); c.setFillColorRGB(*INK); c.drawString(x, y_top, label)
        c.setStrokeColorRGB(*LINE); c.setLineWidth(.8)
        for i in range(n): yy = y_top - 8 - (i + 1) * gap; c.line(x, yy, x + w, yy)
        return y_top - 8 - n * gap - 16

    def card(k, x, y, w, h, boss=False):
        T = E[k]; name, now = INFO[k]
        col = tint.get(k, '#5d536e'); rgb = tuple(int(col[i:i + 2], 16) / 255 for i in (1, 3, 5))
        c.setStrokeColorRGB(*rgb); c.setLineWidth(2.5); c.roundRect(x, y, w, h, 12)
        # name band
        band = 34 if not boss else 44
        c.setFillColorRGB(*rgb); c.roundRect(x, y + h - band, w, band, 12, stroke=0, fill=1)
        c.rect(x, y + h - band, w, 12, stroke=0, fill=1)
        c.setFillColorRGB(1, 1, 1); c.setFont(TF, 22 if not boss else 30)
        c.drawString(x + 14, y + h - band + (10 if not boss else 12), name)
        c.setFont(BB, 10); c.drawRightString(x + w - 14, y + h - band + 13, 'BOSS' if boss else STYLE[T['ai']].upper())
        # pictures: front big, side small
        pw = 2.0 * inch if not boss else 3.0 * inch; top = y + h - band - 10
        ph = 1.5 * inch if not boss else 2.6 * inch
        c.setFillColorRGB(.96, .95, .97); c.roundRect(x + 12, top - ph - 6, pw, ph + 2, 8, stroke=0, fill=1)
        fit(pic(k, 'front'), x + 18, top - ph, pw * .62, ph - 10)
        fit(pic(k, 'right'), x + 12 + pw * .6, top - ph, pw * .38, (ph - 10) * .6)
        # stats
        sx = x + pw + 30; sy = top - 14; lw = 1.05 * inch
        def row(label, draw):
            nonlocal sy
            c.setFont(BB, 10.5); c.setFillColorRGB(*SOFT); c.drawString(sx, sy, label); draw(sx + lw, sy); sy -= (16 if not boss else 19)
        def txt(s): return lambda X, Y: (c.setFont(BF, 10.5), c.setFillColorRGB(*INK), c.drawString(X, Y, s))
        row('Lives in', txt(', '.join(where[k])))
        row('Health', txt(f"{T['hp']} hits" if T['hp'] > 1 else '1 hit'))
        row('Speed', lambda X, Y: dots(X, Y, PACE[k]))
        size = 1 if T['h'] < 50 else 2 if T['h'] < 65 else 3 if T['h'] < 80 else 4 if T['h'] < 130 else 5
        row('Size', lambda X, Y: dots(X, Y, size))
        def hurts(X, Y):
            n = T.get('touch', 0)
            if not n: return txt('no')(X, Y)
            for i in range(n): heart(X + 6 + i * 16, Y - 1)
        row('Touch hurts', hurts)
        row('Flies', txt('yes' if T.get('fly') else 'no'))
        row('Drops', txt(f"{T['coins']} coin" + ('s' if T['coins'] > 1 else '')))
        # what it does now
        ny = min(sy - 4, top - ph - 22) if not boss else top - ph - 26
        c.setFont(BB, 10.5); c.setFillColorRGB(*INK)
        nx = sx if not boss else x + 14; nw = (x + w - 14) - nx
        if not boss and sy - 4 > top - ph - 22: nx, nw = x + 14, w - 28
        c.drawString(nx, ny, 'What it does now:')
        c.setFont(BF, 10.5); c.setFillColorRGB(*SOFT)
        for i, ln in enumerate(wrap(c, now, BF, 10.5, nw - 104)):
            c.drawString(nx + 104, ny - i * 13, ln)
        ny -= 13 * len(wrap(c, now, BF, 10.5, nw - 104)) + 14
        # write-in space
        lx, lw2 = x + 14, w - 28
        half = (lw2 - 20) / 2; room = ny - (y + 6)
        if boss:
            g = (room - 4 * 24) / 15
            yy = write_lines(lx, ny, lw2, 'Attacks (what it does, how much it hurts):', 4, g)
            yA = write_lines(lx, yy, half, 'Special power / big move:', 4, g)
            write_lines(lx + half + 20, yy, half, 'Weak spot - how to beat it:', 4, g)
            yy = yA
            yA = write_lines(lx, yy, half, 'When it gets angry (low health):', 4, g)
            write_lines(lx + half + 20, yy, half, 'Sounds / what it says:', 4, g)
            write_lines(lx, yA, lw2, 'Other ideas:', 3, g)
        else:
            g = (room - 2 * 24) / 6
            yy = write_lines(lx, ny, lw2, 'Attack (what it does, how much it hurts):', 3, g)
            write_lines(lx, yy, half, 'Special power:', 3, g)
            write_lines(lx + half + 20, yy, half, 'Weak spot / how to beat it:', 3, g)

    # cover: the whole cast
    c.setFillColorRGB(*INK); c.setFont(TF, 40); c.drawCentredString(W / 2, H - 1.1 * inch, 'Dungeon Hamsters')
    c.setFont(TF, 26); c.setFillColorRGB(*SOFT); c.drawCentredString(W / 2, H - 1.55 * inch, 'The Monster Book')
    c.setFont(BF, 12); c.setFillColorRGB(*INK)
    for i, ln in enumerate(['Every monster and boss in the game, what it does now, and space to write what it should do.',
                            'Health = how many hits from a level-1 weapon. Speed and Size go from 1 to 5.',
                            'Touch hurts = hearts lost just by bumping into it.']):
        c.drawCentredString(W / 2, H - 2.05 * inch - i * 17, ln)
    cols, cw, chh = 4, (W - 2 * M) / 4, 1.55 * inch
    for i, k in enumerate(ORDER):
        cx, cy = M + (i % cols) * cw, H - 2.6 * inch - (i // cols + 1) * (chh + .25 * inch)
        fit(pic(k, 'front'), cx + 8, cy + 22, cw - 16, chh - 28)
        c.setFont(TF, 13); c.setFillColorRGB(*INK); c.drawCentredString(cx + cw / 2, cy + 4, INFO[k][0])
    c.setFont(BF, 9.5); c.setFillColorRGB(*SOFT)
    c.drawCentredString(W / 2, M, 'Made from the game (tools/monster_sheet.py). Print it again after you change a monster.')
    c.showPage()

    monsters = [k for k in ORDER if not E[k].get('boss')]
    ch = (H - 2 * M - 14) / 2
    for i in range(0, len(monsters), 2):
        for j, k in enumerate(monsters[i:i + 2]):
            card(k, M, H - M - (j + 1) * ch - j * 14, W - 2 * M, ch)
        c.showPage()
    for k in ORDER:
        if E[k].get('boss'): card(k, M, M, W - 2 * M, H - 2 * M, boss=True); c.showPage()
    c.save()


if __name__ == '__main__':
    a = sys.argv[1:]; fd = None
    if '--fonts' in a: i = a.index('--fonts'); fd = a[i + 1]; del a[i:i + 2]
    build(a[0] if a else 'monster-book.pdf', fd)
