// The HUD over the room: player panels (portrait, hearts, special meter), coins, wave banners, and the
// title, game-over and cleared screens. Reads the Game from the registry; changes nothing in it.
import {W, H, CLASSES, ORDER, LOOKS, PCOL, FONT, hex} from '../config.js';
import {LiveSprite, HamsterSprite} from '../actors.js';
import {isTouch} from '../input.js';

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
    this.overText = this.add.text(W / 2, 250, 'All hamsters down!', big(52, '#ff6b6b')).setOrigin(.5);
    this.overAgain = this.add.text(W / 2, 300, 'Press attack to try again', big(24, '#ffffff')).setOrigin(.5);
  }

  update() {
    const g = this.registry.get('game'); if (!g) return;
    const o = this.gfx; o.clear();
    const R = window.HamsterRig;
    // player panels
    this.slots.forEach((s, i) => {
      const p = g.players[i], {x, y} = s;
      o.fillStyle(0x0f0a16, .72); o.fillRoundedRect(x, y, 190, 52, 10);
      if (!p) { o.lineStyle(2, 0xffffff, .18); o.strokeRoundedRect(x, y, 190, 52, 10); }
      else { o.lineStyle(2, hex(PCOL[i]), 1); o.strokeRoundedRect(x, y, 190, 52, 10); }
      s.join.setVisible(!p); s.name.setVisible(!!p); s.sp.setVisible(!!p); s.portrait.image.setVisible(!!p);
      if (!p) return;
      const C = CLASSES[p.cls];
      o.fillStyle(0xffffff, .08); o.fillRoundedRect(x + 6, y + 6, 40, 40, 8);
      s.portrait.draw(ctx => R.draw(ctx, 0, 0, .15, {facing: 'front', fur: p.fur, gear: {...R.outfit(p.cls), weapon: null}, dye: p.dye, down: p.down}, g.time));
      s.name.setText(`P${i + 1} ${C.name}`);
      for (let k = 0; k < p.maxHp; k++) this.heart(x + 58 + k * 12, y + 25, k < p.hp);
      const frac = Math.max(0, Math.min(1, 1 - p.spT / C.spCd)), ready = frac >= 1;
      o.fillStyle(0x2a2233, 1); o.fillRoundedRect(x + 54, y + 36, 128, 9, 4);
      if (frac > 0) { o.fillStyle(ready ? hex(C.color) : 0x6a6275, 1); o.fillRoundedRect(x + 54, y + 36, Math.max(8, 128 * frac), 9, 4); }
      s.sp.setText(ready ? C.special + ' ready' : C.special).setColor(ready ? '#ffffff' : '#b9b2c4');
    });
    // coins
    o.fillStyle(0x0f0a16, .72); o.fillRoundedRect(812, 6, 140, 52, 10);
    o.fillStyle(0xf2b81f, 1); o.fillCircle(838, 32, 11); o.fillStyle(0xffd95a, 1); o.fillCircle(838, 32, 7);
    this.coinText.setText(String(g.coins));
    // banners and screens
    this.banner.setText(g.banner.t > 0 ? g.banner.text : '').setAlpha(Math.min(1, Math.max(0, g.banner.t * 2)));
    this.again.setText(g.state === 'cleared' && g.endT > 1.2 ? 'Press attack to play again' : '');
    const title = g.state === 'title', over = g.state === 'over';
    this.shade.setVisible(title || over).setFillStyle(0x0f0a16, title ? .7 : .6);
    this.title.setVisible(title);
    if (title) {
      this.titleHams.forEach((h, i) => h.update({facing: 'front', phase: g.time * 9 + i, moving: true, fur: LOOKS[i].fur, gear: R.outfit(ORDER[i])}, g.time + i));
      this.joinText.setVisible(Math.floor(g.time * 2) % 2 === 0);
    }
    this.overText.setVisible(over); this.overAgain.setVisible(over && g.endT > 1.2);
  }

  heart(x, y, full) {
    const o = this.gfx; o.fillStyle(full ? 0xff4d5e : 0x3b2f45, 1);
    o.fillCircle(x - 2.5, y, 3); o.fillCircle(x + 2.5, y, 3); o.fillTriangle(x - 5.5, y + .5, x + 5.5, y + .5, x, y + 6);
  }
}
