// The HUD over the room: player panels (portrait, hearts, special meter), coins, wave banners, and the
// title, game-over and cleared screens. Reads the Game from the registry; changes nothing in it.
import {W, H, CLASSES, ORDER, LOOKS, PCOL, FONT, hex} from '../config.js';
import {LiveSprite, HamsterSprite} from '../actors.js';
import {isTouch} from '../input.js';
import {ROWS, ROW_LABEL, valueLabel, swatch} from '../wardrobe.js';

const big = (size, color) => ({fontFamily: FONT, fontSize: size + 'px', color, stroke: '#1a1222', strokeThickness: Math.round(size / 6)});
const small = (size, color, bold = true) => ({fontFamily: 'system-ui, sans-serif', fontStyle: bold ? 'bold' : 'normal', fontSize: size + 'px', color});

export class Hud extends Phaser.Scene {
  constructor() { super('hud'); }

  create() {
    this.gfx = this.add.graphics();
    this.slots = [0, 1, 2, 3].map(i => {
      const x = 8 + i * 198, y = 6;
      const portrait = new LiveSprite(this, 40, 40, 20, 46);   // a 40x40 window onto the hamster: the canvas clips it
      portrait.image.setPosition(x + 26, y + 52).setVisible(false);
      return {x, y, portrait,
        name: this.add.text(x + 54, y + 4, '', small(13, '#ffffff')),
        sp: this.add.text(x + 58, y + 37, '', small(9, '#ffffff')),
        join: this.add.text(x + 14, y + 24, `P${i + 1} · press to join`, small(13, 'rgba(255,255,255,.45)', false))};
    });
    this.coinText = this.add.text(858, 18, '0', big(24, '#ffffff'));
    this.banner = this.add.text(W / 2, 140, '', big(40, '#ffd23f')).setOrigin(.5);
    this.again = this.add.text(W / 2, 182, '', big(22, '#ffffff')).setOrigin(.5);
    // title and game over
    this.shade = this.add.rectangle(0, 0, W, H, 0x0f0a16, .7).setOrigin(0);
    this.title = this.add.container(0, 0, [
      this.add.text(W / 2, 150, 'DUNGEON HAMSTERS', big(68, '#ffd23f')).setOrigin(.5),
      this.add.text(W / 2, 190, 'hamsters vs humans · one-room prototype', big(22, '#e6dcf5')).setOrigin(.5),
    ]);
    this.titleHams = ORDER.map((c, i) => {
      const h = new HamsterSprite(this, .36), x = 300 + i * 120; h.image.setPosition(x, 322);
      this.title.add([h.image, this.add.text(x, 348, CLASSES[c].name, small(14, CLASSES[c].color)).setOrigin(.5, 0),
        this.add.text(x, 366, CLASSES[c].special, small(11, '#b9b2c4')).setOrigin(.5, 0)]);
      return h;
    });
    this.joinText = this.add.text(W / 2, 412, isTouch ? 'Tap to join' : 'Press any key or controller button to join', big(26, '#ffffff')).setOrigin(.5);
    this.title.add([this.joinText, this.add.text(W / 2, 452, (isTouch
      ? ['Left side: drag to move · ATK attack · SPECIAL special · SWAP change class', 'Controllers: A attack · B special · L/R swap class']
      : ['P1: WASD move · J attack · K special · Q swap class', 'P2: Arrows move · , attack · . special · / swap', 'Controllers: A attack · B special · L/R swap class']).join('\n'),
      {...small(13, '#d9d2e6'), align: 'center', lineSpacing: 6}).setOrigin(.5, 0)]);
    // the wardrobe: one panel per player
    this.wardGfx = this.add.graphics();
    this.ward = this.add.container(0, 0, [this.wardGfx,
      this.add.text(W / 2, 36, 'Wardrobe', big(40, '#ffd23f')).setOrigin(.5),
      this.add.text(W / 2, 524, 'Up / down: pick   ·   Left / right: change   ·   Attack: ready   ·   More players can join now', small(13, '#d9d2e6')).setOrigin(.5)]);
    this.wardPanels = [0, 1, 2, 3].map(i => {
      const x = 14 + i * 236, y = 66, ham = new HamsterSprite(this, .42);
      ham.image.setPosition(x + 112, y + 168);
      const rows = ROWS.map((r, k) => ({
        label: this.add.text(x + 14, y + 192 + k * 26, ROW_LABEL[r], small(13, '#b9b2c4')),
        value: this.add.text(x + 210, y + 192 + k * 26, '', small(14, '#ffffff')).setOrigin(1, 0)}));
      const join = this.add.text(x + 112, y + 200, `P${i + 1}\npress to join`, {...big(22, 'rgba(255,255,255,.4)'), align: 'center'}).setOrigin(.5);
      this.ward.add([ham.image, join, ...rows.flatMap(r => [r.label, r.value])]);
      return {x, y, ham, rows, join};
    });
    // paused
    this.pauseBox = this.add.container(0, 0, [this.add.rectangle(0, 0, W, H, 0x0f0a16, .72).setOrigin(0),
      this.add.text(W / 2, 170, 'Paused', big(60, '#ffd23f')).setOrigin(.5),
      this.add.text(W / 2, 240, (isTouch ? ['Drag on the left to move · ATK attack · SPECIAL special · SWAP class'] :
        ['P1: WASD move · J attack · K special · Q swap class', 'P2: Arrows move · , attack · . special · / swap'])
        .concat(['Controllers: stick or D-pad move · A attack · B special · L/R swap class']).join('\n'), {...small(15, '#e6dcf5'), align: 'center', lineSpacing: 8}).setOrigin(.5, 0),
      this.add.text(W / 2, 380, isTouch ? 'Tap II to keep playing' : 'Press Start (or Esc) to keep playing', big(24, '#ffffff')).setOrigin(.5)]).setDepth(100);
    this.overText = this.add.text(W / 2, 250, 'All hamsters down!', big(52, '#ff6b6b')).setOrigin(.5);
    this.overAgain = this.add.text(W / 2, 300, 'Press attack to try again', big(24, '#ffffff')).setOrigin(.5);
  }

  update() {
    const g = this.registry.get('game'); if (!g) return;
    const o = this.gfx; o.clear();
    const R = window.HamsterRig;
    const dress = g.state === 'dress', title = g.state === 'title', over = g.state === 'over';
    this.drawWardrobe(g, dress);
    this.pauseBox.setVisible(g.paused);
    // player panels
    this.slots.forEach((s, i) => {
      if (dress || title) { s.join.setVisible(false); s.name.setVisible(false); s.sp.setVisible(false); s.portrait.image.setVisible(false); return; }
      const p = g.players[i], {x, y} = s;
      o.fillStyle(0x0f0a16, .72); o.fillRoundedRect(x, y, 190, 52, 10);
      if (!p) { o.lineStyle(2, 0xffffff, .18); o.strokeRoundedRect(x, y, 190, 52, 10); }
      else { o.lineStyle(2, hex(PCOL[i]), 1); o.strokeRoundedRect(x, y, 190, 52, 10); }
      s.join.setVisible(!p); s.name.setVisible(!!p); s.sp.setVisible(!!p); s.portrait.image.setVisible(!!p);
      if (!p) return;
      const C = CLASSES[p.cls];
      o.fillStyle(0xffffff, .08); o.fillRoundedRect(x + 6, y + 6, 40, 40, 8);
      s.portrait.draw(ctx => R.draw(ctx, 0, 0, .15, {facing: 'front', fur: p.fur, gear: {...p.gear, weapon: null}, dye: p.dye, down: p.down}, g.time));
      s.name.setText(`P${i + 1} ${C.name}`);
      for (let k = 0; k < p.maxHp; k++) this.heart(x + 58 + k * 12, y + 25, k < p.hp);
      const frac = Math.max(0, Math.min(1, 1 - p.spT / C.spCd)), ready = frac >= 1;
      o.fillStyle(0x2a2233, 1); o.fillRoundedRect(x + 54, y + 36, 128, 9, 4);
      if (frac > 0) { o.fillStyle(ready ? hex(C.color) : 0x6a6275, 1); o.fillRoundedRect(x + 54, y + 36, Math.max(8, 128 * frac), 9, 4); }
      s.sp.setText(ready ? C.special + ' ready' : C.special).setColor(ready ? '#ffffff' : '#b9b2c4');
    });
    // coins
    this.coinText.setVisible(!dress && !title);
    if (!dress && !title) {
      o.fillStyle(0x0f0a16, .72); o.fillRoundedRect(812, 6, 140, 52, 10);
      o.fillStyle(0xf2b81f, 1); o.fillCircle(838, 32, 11); o.fillStyle(0xffd95a, 1); o.fillCircle(838, 32, 7);
      this.coinText.setText(String(g.coins));
    }
    // banners and screens
    this.banner.setText(g.banner.t > 0 ? g.banner.text : '').setAlpha(Math.min(1, Math.max(0, g.banner.t * 2)));
    this.again.setText(g.state === 'cleared' && g.endT > 1.2 ? 'Press attack to play again' : '');
    this.shade.setVisible(title || over || dress).setFillStyle(0x0f0a16, title || dress ? .78 : .6);
    this.title.setVisible(title);
    if (title) {
      this.titleHams.forEach((h, i) => h.update({facing: 'front', phase: g.time * 9 + i, moving: true, fur: LOOKS[i].fur, gear: R.outfit(ORDER[i])}, g.time + i));
      this.joinText.setVisible(Math.floor(g.time * 2) % 2 === 0);
    }
    this.overText.setVisible(over); this.overAgain.setVisible(over && g.endT > 1.2);
  }

  drawWardrobe(g, on) {
    this.ward.setVisible(on); const o = this.wardGfx; o.clear(); if (!on) return;
    const R = window.HamsterRig, facings = ['front', 'side', 'back', 'left'];
    this.wardPanels.forEach((w, i) => {
      const p = g.players[i], {x, y} = w;
      o.fillStyle(0x221b2c, .95); o.fillRoundedRect(x, y, 224, 440, 14);
      o.lineStyle(3, p ? hex(PCOL[i]) : 0xffffff, p ? 1 : .15); o.strokeRoundedRect(x, y, 224, 440, 14);
      w.join.setVisible(!p); w.ham.image.setVisible(!!p);
      for (const r of w.rows) { r.label.setVisible(!!p); r.value.setVisible(!!p); }
      if (!p) return;
      const m = p.menu, turn = Math.floor(g.time / 1.6 + i * .5) % 4;
      o.fillStyle(0x2d2638, 1); o.fillRoundedRect(x + 10, y + 10, 204, 172, 10);
      w.ham.update({facing: facings[turn], phase: 0, moving: false, act: (g.time + i) % 3.2 < .3 ? 'attack' : null, actT: (g.time + i) % 3.2,
        fur: p.fur, gear: p.gear, dye: p.dye}, g.time + i);
      ROWS.forEach((r, k) => {
        const row = w.rows[k], ry = y + 188 + k * 26, sel = k === m.row;
        if (sel && !m.ready) { o.fillStyle(hex(PCOL[i]), .25); o.fillRoundedRect(x + 6, ry, 212, 24, 6); }
        let label = valueLabel(p, r), sw = swatch(p, r);
        if (r === 'ready') {
          if (m.ready) { o.fillStyle(0x5ee06a, .9); o.fillRoundedRect(x + 6, ry, 212, 24, 6); }
          row.value.setText(label).setColor(m.ready ? '#15111c' : '#ffd23f').setOrigin(.5, 0).setX(x + 112).setFontSize(m.ready ? 16 : 12);
          return;
        }
        row.value.setText(sel && !m.ready ? '◀ ' + label + ' ▶' : label).setColor(sel ? '#ffffff' : '#e6dcf5');
        if (sw) { const sx = x + 76; sw.forEach((c, j) => { o.fillStyle(hex(c), 1); o.fillCircle(sx + j * 12, ry + 12, 6); }); o.lineStyle(1, 0x000000, .4); sw.forEach((c, j) => o.strokeCircle(sx + j * 12, ry + 12, 6)); }
      });
    });
  }

  heart(x, y, full) {
    const o = this.gfx; o.fillStyle(full ? 0xff4d5e : 0x3b2f45, 1);
    o.fillCircle(x - 2.5, y, 3); o.fillCircle(x + 2.5, y, 3); o.fillTriangle(x - 5.5, y + .5, x + 5.5, y + .5, x, y + 6);
  }
}
