// The HUD over the room: player panels (portrait, hearts, special meter), coins, the dungeon map,
// banners, and the title and game-over screens. Reads the Game from the registry; changes nothing in it.
import {W, H, CLASSES, ORDER, LOOKS, PCOL, FONT, hex} from '../config.js';
import {LiveSprite, HamsterSprite} from '../actors.js';
import {isTouch} from '../input.js';
import {ROWS, ROW_LABEL, valueLabel, swatch} from '../wardrobe.js';
import {ITEMS, STOCK, BAG, BUFFS, UPGRADES, UP_IDS, UP_COST} from '../shop.js';
import {propTexture} from '../props.js';
import {updateMusic} from '../music.js';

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
    this.moreHint = this.add.text(W - 10, H - 8, '', {...small(12, '#ffffff'), stroke: '#15111c', strokeThickness: 4}).setOrigin(1, 1);
    this.banner = this.add.text(W / 2, 140, '', big(40, '#ffd23f')).setOrigin(.5);
    this.again = this.add.text(W / 2, 182, '', big(22, '#ffffff')).setOrigin(.5);
    // title and game over
    this.shade = this.add.rectangle(0, 0, W, H, 0x0f0a16, .7).setOrigin(0);
    this.title = this.add.container(0, 0, [
      this.add.text(W / 2, 150, 'DUNGEON HAMSTERS', big(68, '#ffd23f')).setOrigin(.5),
      this.add.text(W / 2, 190, 'a co-op dungeon adventure', big(22, '#e6dcf5')).setOrigin(.5),
    ]);
    this.titleHams = ORDER.map((c, i) => {
      const h = new HamsterSprite(this, .36), x = 300 + i * 120; h.image.setPosition(x, 322);
      this.title.add([h.image, this.add.text(x, 348, CLASSES[c].name, small(14, CLASSES[c].color)).setOrigin(.5, 0),
        this.add.text(x, 366, CLASSES[c].special, small(11, '#b9b2c4')).setOrigin(.5, 0)]);
      return h;
    });
    this.joinText = this.add.text(W / 2, 412, isTouch ? 'Tap to join' : 'Press any key or controller button to join', big(26, '#ffffff')).setOrigin(.5);
    this.title.add([this.joinText, this.add.text(W / 2, 452, (isTouch
      ? ['Left side: drag to move · ATK attack · SPECIAL special · ITEM use item · SWAP change class', 'Controllers: A attack · B special · Y item · L/R swap class']
      : ['P1: WASD move · J attack · K special · L item · Q swap class', "P2: Arrows move · , attack · . special · ' item · / swap", 'Controllers: A attack · B special · Y item · L/R swap class']).join('\n'),
      {...small(13, '#d9d2e6'), align: 'center', lineSpacing: 6}).setOrigin(.5, 0)]);
    // the wardrobe: one panel per player
    this.wardGfx = this.add.graphics();
    this.ward = this.add.container(0, 0, [this.wardGfx,
      this.add.text(W / 2, 524, 'Up / down: pick   ·   Left / right: change   ·   Attack: done', {...small(13, '#ffffff'), stroke: '#15111c', strokeThickness: 4}).setOrigin(.5)]);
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
    // the shop: one panel per shopper
    this.shopGfx = this.add.graphics();
    const icon = (id, x, y, size) => { const t = propTexture(this, id); return this.add.image(x, y, t.key).setOrigin(t.ox, t.oy).setScale(t.scale * size / 56); };
    this.icon = icon;
    this.shopPanels = [0, 1, 2, 3].map(i => {
      const x = 14 + i * 236, y = 66;
      const rows = STOCK.map((id, k) => ({id, img: icon(id, x + 26, y + 93 + k * 34, 46),
        name: this.add.text(x + 46, y + 70 + k * 34, ITEMS[id].name, small(13, '#ffffff')),
        price: this.add.text(x + 212, y + 70 + k * 34, String(ITEMS[id].price), small(13, '#ffd23f')).setOrigin(1, 0)}));
      const P = {x, y, rows,
        head: this.add.text(x + 112, y + 12, "Remy's Shop", big(22, '#ffd23f')).setOrigin(.5, 0),
        coins: this.add.text(x + 112, y + 42, '', small(13, '#ffe066')).setOrigin(.5, 0),
        blurb: this.add.text(x + 112, y + 346, '', {...small(12, '#e6dcf5', false), align: 'center', wordWrap: {width: 204}}).setOrigin(.5, 0),
        msg: this.add.text(x + 112, y + 382, '', small(13, '#9effa0')).setOrigin(.5, 0),
        foot: this.add.text(x + 112, y + 420, 'Attack: buy · Special: leave', small(11, '#b9b2c4')).setOrigin(.5, 0),
        bagLabel: this.add.text(x + 14, y + 398, 'Bag', small(11, '#b9b2c4')),
        bag: [0, 1, 2].map(k => icon('health-potion', x + 60 + k * 30, y + 418, 26))};
      P.urows = UP_IDS.map((id, k) => ({id, name: this.add.text(x + 20, y + 80 + k * 76, UPGRADES[id].name, small(16, '#ffffff')),
        lvl: this.add.text(x + 20, y + 102 + k * 76, '', small(12, '#b9b2c4')),
        price: this.add.text(x + 210, y + 82 + k * 76, '', small(14, '#ffd23f')).setOrigin(1, 0)}));
      P.shopOnly = [P.bagLabel, ...P.bag, ...rows.flatMap(r => [r.img, r.name, r.price])];
      P.smithOnly = P.urows.flatMap(r => [r.name, r.lvl, r.price]);
      P.all = [P.head, P.coins, P.blurb, P.msg, P.foot, ...P.shopOnly, ...P.smithOnly];
      return P;
    });
    // what each player carries (under their panel) and what's working on them
    this.carry = [0, 1, 2, 3].map(i => {
      const x = 8 + i * 198, y = 62;
      return {bag: [0, 1, 2].map(k => icon('health-potion', x + 14 + k * 26, y + 26, 24)),
        buffs: Object.keys(BUFFS).map((id, k) => ({img: icon(id, x + 100 + k * 24, y + 26, 22), t: this.add.text(x + 100 + k * 24, y + 27, '', small(9, '#ffffff')).setOrigin(.5, 0)}))};
    });
    // paused
    this.pauseBox = this.add.container(0, 0, [this.add.rectangle(0, 0, W, H, 0x0f0a16, .72).setOrigin(0),
      this.add.text(W / 2, 170, 'Paused', big(60, '#ffd23f')).setOrigin(.5),
      this.add.text(W / 2, 240, (isTouch ? ['Drag on the left to move · ATK attack · SPECIAL special · ITEM item · SWAP class'] :
        ['P1: WASD move · J attack · K special · L item · Q swap class', "P2: Arrows move · , attack · . special · ' item · / swap"])
        .concat(['Controllers: stick or D-pad move · A attack · B special · Y item · L/R swap class']).join('\n'), {...small(15, '#e6dcf5'), align: 'center', lineSpacing: 8}).setOrigin(.5, 0),
      this.add.text(W / 2, 380, isTouch ? 'Tap II to keep playing' : 'Press Start (or Esc) to keep playing', big(24, '#ffffff')).setOrigin(.5),
      this.add.text(W / 2, 470, 'Hold special to start a new world (outfits are kept)', small(13, 'rgba(230,220,245,.6)')).setOrigin(.5)]).setDepth(100);
    this.pauseBar = this.add.graphics().setDepth(101);
    this.overText = this.add.text(W / 2, 250, 'All hamsters down!', big(52, '#ff6b6b')).setOrigin(.5);
    this.overAgain = this.add.text(W / 2, 300, 'Press attack to wake up at home', big(24, '#ffffff')).setOrigin(.5);
  }

  // Day or night: a sun, or a moon when it's dark.
  skyIcon(o, x, y, g) {
    if (g.darkness() < .5) {
      o.fillStyle(0xffc93c, 1); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + g.time * .3; o.fillCircle(x + Math.cos(a) * 13, y + Math.sin(a) * 13, 2.5); }
      o.fillStyle(0xffd95a, 1); o.fillCircle(x, y, 8);
    } else { o.fillStyle(0xf3efd8, 1); o.fillCircle(x, y, 10); o.fillStyle(0x0f0a16, 1); o.fillCircle(x + 5, y - 4, 9); }
  }
  update() {
    const g = this.registry.get('game'); if (!g) return;
    updateMusic(this, g);
    const o = this.gfx; o.clear();
    const R = window.HamsterRig;
    const dressing = g.players.filter(p => p.menu.open), dress = dressing.length > 0, title = g.state === 'title', over = g.state === 'over';
    this.drawWardrobe(g, dress); this.drawShop(g, title);
    this.pauseBox.setVisible(g.paused); this.pauseBar.clear();
    if (g.paused && g.newWorldT > 0) { this.pauseBar.fillStyle(0x000000, .5); this.pauseBar.fillRoundedRect(W / 2 - 150, 488, 300, 12, 6);
      this.pauseBar.fillStyle(0xffd23f, 1); this.pauseBar.fillRoundedRect(W / 2 - 150, 488, 300 * Math.min(1, g.newWorldT / 2.5), 12, 6); }
    if (g.wantNewWorld) { location.reload(); return; }
    // player panels
    this.slots.forEach((s, i) => {
      // empty slots only show before anyone joins; then a small hint in the corner says more can join
      const c = this.carry[i]; for (const im of c.bag) im.setVisible(false); for (const b of c.buffs) { b.img.setVisible(false); b.t.setText(''); }
      if (title || !g.players[i] || g.players[i].menu.open || g.players[i].shop.open) { s.join.setVisible(false); s.name.setVisible(false); s.sp.setVisible(false); s.portrait.image.setVisible(false); return; }
      const p = g.players[i], {x, y} = s;
      o.fillStyle(0x0f0a16, .72); o.fillRoundedRect(x, y, 190, 52, 10);
      if (!p) { o.lineStyle(2, 0xffffff, .18); o.strokeRoundedRect(x, y, 190, 52, 10); }   // (only drawn when nobody has joined yet)
      else { o.lineStyle(2, hex(PCOL[i]), 1); o.strokeRoundedRect(x, y, 190, 52, 10); }
      s.join.setVisible(!p); s.name.setVisible(!!p); s.sp.setVisible(!!p); s.portrait.image.setVisible(!!p);
      if (!p) return;
      const C = CLASSES[p.cls];
      o.fillStyle(0xffffff, .08); o.fillRoundedRect(x + 6, y + 6, 40, 40, 8);
      s.portrait.draw(ctx => R.draw(ctx, 0, 0, .15, {facing: 'front', fur: p.fur, gear: {...p.gear, weapon: null}, dye: p.dye, down: p.down}, g.time));
      s.name.setText(`P${i + 1} ${C.name}`);
      for (let k = 0; k < p.maxHp; k++) this.heart(x + 58 + k * 12, y + 25, Math.max(0, Math.min(1, p.hp - k)));
      const frac = Math.max(0, Math.min(1, 1 - p.spT / g.spCd(p))), ready = frac >= 1;
      o.fillStyle(0x2a2233, 1); o.fillRoundedRect(x + 54, y + 36, 128, 9, 4);
      if (frac > 0) { o.fillStyle(ready ? hex(C.color) : 0x6a6275, 1); o.fillRoundedRect(x + 54, y + 36, Math.max(8, 128 * frac), 9, 4); }
      s.sp.setText(ready ? C.special + ' ready' : C.special).setColor(ready ? '#ffffff' : '#b9b2c4');
      // the bag (the first item is the one the item button uses) and timed items still working
      const busy = p.bag.length || Object.keys(p.buffs).length;
      if (busy) { o.fillStyle(0x0f0a16, .6); o.fillRoundedRect(x, y + 54, 190, 34, 8); }
      p.bag.forEach((id, k) => { const t = propTexture(this, id); c.bag[k].setTexture(t.key).setOrigin(t.ox, t.oy).setVisible(true); });
      if (p.bag.length) { o.lineStyle(2, 0xffd23f, .9); o.strokeRoundedRect(x + 3, y + 57, 22, 28, 5); }
      Object.keys(BUFFS).forEach((id, k) => { const left = p.buffs[id]; if (!left) return;
        c.buffs[k].img.setVisible(true).setAlpha(left < 3 && Math.floor(g.time * 6) % 2 ? .4 : 1); c.buffs[k].t.setText(String(Math.ceil(left))); });
    });
    this.moreHint.setText(!title && g.players.length < 4 ? `P${g.players.length + 1}: press any button to join` : '');
    // coins
    this.coinText.setVisible(!title);
    if (!title) {
      o.fillStyle(0x0f0a16, .72); o.fillRoundedRect(812, 6, 140, 52, 10);
      o.fillStyle(0xf2b81f, 1); o.fillCircle(838, 32, 11); o.fillStyle(0xffd95a, 1); o.fillCircle(838, 32, 7);
      this.coinText.setText(String(g.coins));
      this.skyIcon(o, 928, 32, g);
    }
    // banners and screens
    this.banner.setText(g.banner.t > 0 ? g.banner.text : '').setAlpha(Math.min(1, Math.max(0, g.banner.t * 2)));
    this.again.setText(g.portal && g.area === 'dungeon' ? 'Step into the gold swirl to leave the dungeon' : '');
    if (g.area === 'dungeon' && !title) this.drawMap(g);
    this.shade.setVisible(title || over).setFillStyle(0x0f0a16, title ? .7 : .6);
    this.title.setVisible(title);
    if (title) {
      this.titleHams.forEach((h, i) => h.update({facing: 'front', phase: g.time * 9 + i, moving: true, fur: LOOKS[i].fur, gear: R.outfit(ORDER[i])}, g.time + i));
      this.joinText.setVisible(Math.floor(g.time * 2) % 2 === 0);
    }
    this.overText.setVisible(over); this.overAgain.setVisible(over && g.endT > 1.2);
  }

  drawShop(g, title) {
    const o = this.shopGfx; o.clear();
    this.shopPanels.forEach((P, i) => {
      const p = !title && g.players[i] && g.players[i].shop.open ? g.players[i] : null;
      for (const e of P.all) e.setVisible(!!p);
      if (!p) return;
      const {x, y} = P, m = p.shop, smith = m.kind === 'smith';
      o.fillStyle(0x221b2c, .96); o.fillRoundedRect(x, y, 224, 440, 14);
      o.lineStyle(3, hex(PCOL[i]), 1); o.strokeRoundedRect(x, y, 224, 440, 14);
      P.coins.setText('Coins: ' + g.coins);
      P.head.setText(smith ? "Sprocket's Workshop" : "Remy's Shop").setFontSize(smith ? 18 : 22);
      for (const e of P.shopOnly) e.setVisible(!smith); for (const e of P.smithOnly) e.setVisible(smith);
      P.msg.setText(m.msgT > 0 ? m.msg : '').setColor(/Not enough|full|Fully/.test(m.msg) ? '#ff8a8a' : '#9effa0');
      if (smith) {   // upgrades: three levels each, the dots show how far along you are
        P.urows.forEach((r, k) => {
          const lvl = (p.upgrades[r.id] || 0), sel = k === m.row, ry = y + 70 + k * 76;
          if (sel) { o.fillStyle(hex(PCOL[i]), .3); o.fillRoundedRect(x + 6, ry, 212, 70, 9); }
          r.lvl.setText(lvl ? UPGRADES[r.id].levels[lvl] : 'Not upgraded yet');
          r.price.setText(lvl >= 3 ? 'MAX' : String(UP_COST[lvl])).setColor(lvl < 3 && g.coins < UP_COST[lvl] ? '#8d8496' : '#ffd23f');
          for (let d = 0; d < 3; d++) { o.fillStyle(d < lvl ? 0xffd23f : 0x3b2f45, 1); o.fillCircle(x + 26 + d * 18, ry + 56, 6); }
          if (lvl < 3) { o.fillStyle(0xf2b81f, 1); o.fillCircle(x + 196 - r.price.width, ry + 21, 5); }
        });
        P.blurb.setText(UPGRADES[UP_IDS[m.row]].blurb);
        return;
      }
      P.rows.forEach((r, k) => {
        const sel = k === m.row, ry = y + 64 + k * 34, cant = g.coins < ITEMS[r.id].price;
        if (sel) { o.fillStyle(hex(PCOL[i]), .3); o.fillRoundedRect(x + 6, ry, 212, 32, 7); }
        r.name.setColor(sel ? '#ffffff' : '#d9d2e6'); r.price.setColor(cant ? '#8d8496' : '#ffd23f'); r.img.setAlpha(cant && !sel ? .6 : 1);
      });
      o.fillStyle(0xf2b81f, 1); P.rows.forEach((r, k) => o.fillCircle(x + 196 - r.price.width, y + 79 + k * 34, 5));
      P.blurb.setText(ITEMS[STOCK[m.row]].blurb);
      P.bag.forEach((im, k) => { const id = p.bag[k];
        o.fillStyle(0x2d2638, 1); o.fillRoundedRect(x + 47 + k * 30, y + 392, 26, 30, 6);
        if (id) { const t = propTexture(this, id); im.setTexture(t.key).setOrigin(t.ox, t.oy).setVisible(true); } else im.setVisible(false); });
    });
  }

  drawWardrobe(g, on) {
    this.ward.setVisible(on); const o = this.wardGfx; o.clear(); if (!on) return;
    const R = window.HamsterRig, facings = ['front', 'side', 'back', 'left'];
    this.wardPanels.forEach((w, i) => {
      const q = g.players[i], p = q && q.menu.open ? q : null, {x, y} = w;
      w.join.setVisible(false); w.ham.image.setVisible(!!p);
      for (const r of w.rows) { r.label.setVisible(!!p); r.value.setVisible(!!p); }
      if (!p) return;
      o.fillStyle(0x221b2c, .96); o.fillRoundedRect(x, y, 224, 440, 14);
      o.lineStyle(3, hex(PCOL[i]), 1); o.strokeRoundedRect(x, y, 224, 440, 14);
      const m = p.menu, turn = Math.floor(g.time / 1.6 + i * .5) % 4;
      o.fillStyle(0x2d2638, 1); o.fillRoundedRect(x + 10, y + 10, 204, 172, 10);
      w.ham.update({facing: facings[turn], phase: 0, moving: false, act: (g.time + i) % 3.2 < .3 ? 'attack' : null, actT: (g.time + i) % 3.2,
        fur: p.fur, gear: p.gear, dye: p.dye}, g.time + i);
      ROWS.forEach((r, k) => {
        const row = w.rows[k], ry = y + 188 + k * 26, sel = k === m.row;
        if (sel) { o.fillStyle(hex(PCOL[i]), .25); o.fillRoundedRect(x + 6, ry, 212, 24, 6); }
        let label = valueLabel(p, r), sw = swatch(p, r);
        if (r === 'ready') {
          row.value.setText(label).setColor('#ffd23f').setOrigin(.5, 0).setX(x + 112).setFontSize(12);
          return;
        }
        row.value.setText(sel ? '◀ ' + label + ' ▶' : label).setColor(sel ? '#ffffff' : '#e6dcf5');
        if (sw) { const sx = x + 76; sw.forEach((c, j) => { o.fillStyle(hex(c), 1); o.fillCircle(sx + j * 12, ry + 12, 6); }); o.lineStyle(1, 0x000000, .4); sw.forEach((c, j) => o.strokeCircle(sx + j * 12, ry + 12, 6)); }
      });
    });
  }

  // The dungeon map, top right: rooms you've been in, doors you've seen, where you are.
  drawMap(g) {
    const o = this.gfx, D = g.dungeon, cw = 16, chh = 10, gap = 4, n = D.grid, x0 = W - 8 - n * (cw + gap) - 4, y0 = 64;
    o.fillStyle(0x0f0a16, .72); o.fillRoundedRect(x0 - 6, y0 - 6, n * (cw + gap) + 8, n * (chh + gap) + 8 + (D.keys || D.bigKey ? 26 : 0), 8);
    const at = r => [x0 + r.gx * (cw + gap), y0 + r.gy * (chh + gap)];
    for (const r of D.rooms.values()) {
      const near = Object.keys(r.doors).some(d => { const m = D.rooms.get(D.key(r.gx + {up: 0, down: 0, left: -1, right: 1}[d], r.gy + {up: -1, down: 1, left: 0, right: 0}[d])); return m && m.visited; });
      if (!r.visited && !near) continue;
      const [x, y] = at(r), here = r === g.room;
      o.fillStyle(here ? 0xffd23f : r.visited ? 0x8d8496 : 0x3b3346, 1); o.fillRect(x, y, cw, chh);
      if (r.visited) {   // doors: grey open, gold locked, red the boss door
        const col = v => v === 'lock' ? 0xffd23f : v === 'boss' ? 0xff4d5e : 0x8d8496;
        if (r.doors.right) { o.fillStyle(col(r.doors.right), 1); o.fillRect(x + cw, y + chh / 2 - 1.5, gap, 3); }
        if (r.doors.down && r.doors.down !== 'exit') { o.fillStyle(col(r.doors.down), 1); o.fillRect(x + cw / 2 - 1.5, y + chh, 3, gap); }
        for (const [d, dx, dy] of [['left', -1, 0], ['up', 0, -1]]) { const n = D.rooms.get(D.key(r.gx + dx, r.gy + dy));
          if (r.doors[d] && n && !n.visited) { o.fillStyle(col(r.doors[d]), 1); d === 'left' ? o.fillRect(x - gap, y + chh / 2 - 1.5, gap, 3) : o.fillRect(x + cw / 2 - 1.5, y - gap, 3, gap); } }
      }
      if (r.visited && r.kind === 'boss' && !r.cleared) { o.fillStyle(0xff4d5e, 1); o.fillCircle(x + cw / 2, y + chh / 2, 3); }
      if (r.visited && r.chest && !r.chest.open) { o.fillStyle(r.chest.big ? 0xff4d5e : 0xf2b81f, 1); o.fillRect(x + cw / 2 - 3, y + chh / 2 - 2, 6, 4); }
      if (r.visited && r.item && !r.item.taken) { o.fillStyle(0xffd23f, 1); o.fillCircle(x + cw / 2, y + chh / 2, 2.5); }
    }
    // keys in hand
    const ky = y0 + n * (chh + gap) + 8;
    for (let k = 0; k < D.keys; k++) this.keyIcon(o, x0 + 6 + k * 18, ky + 8, 0xffd23f, 1);
    if (D.bigKey) this.keyIcon(o, x0 + n * (cw + gap) - 18, ky + 8, 0xff6b6b, 1.4);
  }

  keyIcon(o, x, y, col, s) {
    o.fillStyle(0x2b1d16, 1); o.fillCircle(x, y - 5 * s, 5.5 * s); o.fillRect(x - 2.5 * s, y - 5 * s, 5 * s, 14 * s);
    o.fillStyle(col, 1); o.fillCircle(x, y - 5 * s, 4 * s); o.fillRect(x - 1.5 * s, y - 5 * s, 3 * s, 13 * s); o.fillRect(x, y + 4 * s, 4 * s, 2 * s);
    o.fillStyle(0x2b1d16, 1); o.fillCircle(x, y - 5 * s, 1.6 * s);
  }

  // fill: 1 a whole heart, .5 a half (the left side), 0 empty
  heart(x, y, fill) {
    const o = this.gfx; o.fillStyle(0x3b2f45, 1);
    o.fillCircle(x - 2.5, y, 3); o.fillCircle(x + 2.5, y, 3); o.fillTriangle(x - 5.5, y + .5, x + 5.5, y + .5, x, y + 6);
    if (fill <= 0) return;
    o.fillStyle(0xff4d5e, 1); o.fillCircle(x - 2.5, y, 3); o.fillTriangle(x - 5.5, y + .5, x, y + .5, x, y + 6);
    if (fill >= .75) { o.fillCircle(x + 2.5, y, 3); o.fillTriangle(x, y + .5, x + 5.5, y + .5, x, y + 6); }
  }
}
