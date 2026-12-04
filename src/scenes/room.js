// A dungeon room: runs the Game (src/game.js) and turns its state into sprites every frame.
// The room is painted by code (src/dungeon-art.js) in its region's stone, repainted whenever the
// party changes room or the doors open. Monsters are drawn art; hamsters are live textures (src/actors.js).
import {FONT, hex} from '../config.js';
import {drawParty, forgetUnseen} from './party.js';
import {showTouch} from '../input.js';
import {TS, LANE, etype} from '../dungeon.js';
import {REGIONS} from '../regions.js';
import {bake} from '../paint.js';
import {paintRoom, TORCHES} from '../dungeon-art.js';
import {addProp, propTexture} from '../props.js';

const TAU = Math.PI * 2, RES = 2;

export class Room extends Phaser.Scene {
  constructor() { super('room'); }

  create() {
    this.g = this.registry.get('game');
    this.cameras.main.setBackgroundColor('#2b1d16');
    this.bg = this.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(-10);   // floor and walls
    bake(this, 'torch-glow', 240, 240, 120, 120, c => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 120);
      g.addColorStop(0, 'rgba(255,170,70,.34)'); g.addColorStop(.35, 'rgba(255,150,60,.14)'); g.addColorStop(1, 'rgba(255,140,50,0)'); c.fillStyle = g; c.fillRect(-120, -120, 240, 240); }, 1);
    this.glows = TORCHES.map(([x, y]) => this.add.image(x, y - 14, 'torch-glow').setDepth(-9).setBlendMode(Phaser.BlendModes.ADD));   // torchlight
    this.things = [];                                                          // props, depth-sorted with everyone else
    this.built = null;
    this.chest = this.add.image(0, 0, '__DEFAULT').setOrigin(.5, 1).setVisible(false);
    this.key = this.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.under = this.add.graphics().setDepth(-3);
    this.over = this.add.graphics().setDepth(9000);
    this.views = new Map();   // game object -> sprite(s)
  }

  // Paint the room. Only redone when the room or its doors change.
  build(room) {
    const sig = this.g.roomSeq + ':' + room.cleared + ':' + (this.g.doorsChanged || 0);
    if (this.built === sig) return;
    const fresh = this.built === null || !this.built.startsWith(this.g.roomSeq + ':');
    this.built = sig;
    const D = this.g.dungeon, region = D.region, st = D.look.stone;
    bake(this, 'room-bg', 960, 528, 0, 0, c => paintRoom(c, room, room.cleared, st), RES);
    this.bg.setTexture('room-bg').setScale(1 / RES);
    for (const t of this.things) t.destroy();
    const lookId = st.floor[0];   // one set of prop pictures per kind of stone
    this.things = room.props.map(p => addProp(this, p.kind, p.c * TS + 24, (p.r + 1) * TS - 4, st, lookId).setDepth((p.r + 1) * TS - 6).setVisible(!p.broken));
    this.lookId = lookId; this.st = st;
    if (fresh) this.cameras.main.fadeIn(220, 20, 12, 10);
  }

  // A sprite for a game object, made the first time it is seen.
  view(obj, make) { let v = this.views.get(obj); if (!v) { v = make(); this.views.set(obj, v); } v.seen = true; return v; }

  update(time, delta) {
    const g = this.g, dt = Math.min(.033, delta / 1000), A = this.registry.get('art');
    g.update(dt);
    if (g.area !== 'dungeon') { this.scene.start('area'); return; }
    showTouch(g.players.some(p => p.dev === 'touch'), g.players.length > 0);
    if (g.shakeReq) { this.cameras.main.shake(200, g.shakeReq * .0018); g.shakeReq = 0; }
    for (const v of this.views.values()) v.seen = false;

    const room = g.room;
    this.build(room);
    const ch = room.chest;
    this.chest.setVisible(!!(ch && room.chestShown));
    const put = (img, name, x, y, s = 1) => { const t = propTexture(this, name, this.st, this.lookId); img.setTexture(t.key).setOrigin(t.ox, t.oy).setScale(t.scale * s).setPosition(x, y).setDepth(y); };
    if (ch && room.chestShown) put(this.chest, (ch.big ? 'big-chest' : 'chest') + (ch.open ? '-open' : ''), ch.x, ch.y, ch.big ? 1.25 : 1);
    const it = room.item, show = !!(it && it.shown && !it.taken);
    this.key.setVisible(show);
    if (show) put(this.key, 'key', it.x, it.y - Math.abs(Math.sin(g.time * 3)) * 6);
    room.props.forEach((p, i) => { if (p.broken && this.things[i].visible) this.things[i].setVisible(false); });
    // torchlight, flickering
    this.glows.forEach((im, k) => { const f = 1 + Math.sin(g.time * 9 + k * 3) * .06 + Math.sin(g.time * 23 + k) * .04; im.setScale(f).setAlpha(.85 + (f - 1) * 2); });

    drawParty(this, g, this.views);
    // monsters
    for (const e of g.enemies) {
      const T = etype(e.type), v = this.view(e, () => ({img: this.add.image(0, 0, T.art + '-front').setOrigin(.5, 1), look: 'front'}));
      const hop = T.ai === 'chase' || T.ai === 'melee' ? Math.abs(Math.sin(e.walk)) * 3 : 0;
      const wob = e.windup > 0 ? Math.sin(g.time * 60) * 2 : 0;
      const sq = T.ai === 'hop' && e.hopT <= 0 ? 1 + Math.max(0, .15 - e.rest) * 1.2 : 1;   // a slime squashes before it jumps
      const s = .5;   // drawn art is stored at 2x
      {              // four facings: the way they're going (or aiming)
        const [fx, fy] = e.windup > 0 || e.dashT > 0 ? [e.aimX, e.aimY] : [e.mvx, e.mvy];
        if (Math.hypot(fx, fy) > 1e-3) v.look = Math.abs(fx) > Math.abs(fy) * 1.2 ? (fx < 0 ? 'left' : 'right') : fy < 0 ? 'back' : 'front';
        v.img.setTexture(T.art + '-' + v.look);
      }
      const flap = T.ai === 'flutter' ? 1 + Math.sin(g.time * 22 + e.t) * .12 : T.ai === 'swoop' && e.lift > 10 ? 1 + Math.sin(g.time * 9) * .08 : 1;   // wings beating
      v.img.setPosition(e.x + wob, e.y - e.lift - hop).setDepth(e.y)
        .setScale(s * (2 - sq) * flap, s * sq * (2 - flap))
        .setAlpha(e.spawn > 0 ? Math.max(0, 1 - e.spawn / .5) : T.ai === 'drift' ? .75 : 1);
      if (e.flash > 0) v.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); else v.img.setTint(e.frozen > 0 ? 0x6fb8ff : 0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    }
    // projectiles and coins
    for (const q of g.projs) {
      const art = A[q.kind === 'bolt' ? 'orb' : q.kind];
      const v = this.view(q, () => ({img: this.add.image(0, 0, art.key).setScale(1 / art.res)}));
      if (q.kind === 'bolt') v.img.setTint(0x7dff8f);
      v.img.setPosition(q.x, q.y).setRotation(q.kind === 'orb' || q.kind === 'bolt' ? 0 : Math.atan2(q.vy, q.vx)).setDepth(q.y + 30);
    }
    for (const c of g.drops) { const v = this.view(c, () => { if (c.heart) { const t = propTexture(this, 'heart'); return {img: this.add.image(0, 0, t.key).setOrigin(t.ox, t.oy).setScale(t.scale)}; }
        return {img: this.add.image(0, 0, A.coin.key).setScale(1 / A.coin.res)}; });
      v.img.setPosition(c.x, c.y - 6 - Math.abs(Math.sin(g.time * 6 + c.x)) * 3).setDepth(c.y); }
    // floating numbers
    for (const f of g.fx) if (f.t === 'text') { const v = this.view(f, () => ({txt: this.add.text(0, 0, f.s, {fontFamily: FONT, fontSize: '20px', color: f.col, stroke: '#1a1222', strokeThickness: 4}).setOrigin(.5).setDepth(9500)}));
      v.txt.setPosition(f.x, f.y).setAlpha(Math.min(1, f.life / f.max * 2)); }
    forgetUnseen(this.views);
    this.drawUnder(g); this.drawOver(g);
  }

  // Floor-level marks: shadows, attack warnings, revive rings, the way home, open-door arrows.
  drawUnder(g) {
    const u = this.under, room = g.room; u.clear();
    for (const e of g.enemies) { const T = etype(e.type); if (e.spawn > 0) continue;
      u.fillStyle(0x000000, .28); u.fillEllipse(e.x, e.y - 2, T.r * 2.2 * (1 - Math.min(.4, e.lift / 80)), T.r * .8); }
    for (const e of g.enemies) {   // warnings: where an attack is about to land
      if (e.windup <= 0) continue; const t = 1 - e.windup / e.windMax, T = etype(e.type);
      const dashed = (y0, a, len) => { const cx = Math.cos(a), cy = Math.sin(a); u.lineStyle(2, 0xff5050, .2 + .5 * t);
        for (let s = 0; s < len; s += 12) { u.beginPath(); u.moveTo(e.x + cx * s, y0 + cy * s); u.lineTo(e.x + cx * (s + 6), y0 + cy * (s + 6)); u.strokePath(); } };
      const zone = (x, y, R) => { u.fillStyle(0xff3c3c, .12 + .3 * t); u.fillCircle(x, y, R); u.lineStyle(2, 0xff5a5a, .4 + .5 * t); u.strokeCircle(x, y, R * t); };
      const a = Math.atan2(e.aimY, e.aimX);
      if (e.tele === 'line') dashed(T.ai === 'ranged' ? g.bodyY(e) : e.y - 8, a, e.teleLen);
      else if (e.tele === 'fan') for (let i = -2; i <= 2; i++) dashed(g.bodyY(e), a + i * .24, e.teleLen);
      else if (e.tele === 'spot') zone(e.tx, e.ty, e.teleR);
      else zone(e.x + e.aimX * e.teleOff, e.y + e.aimY * e.teleOff, e.teleR);
    }
    for (const f of g.fx) if (f.t === 'cloud') {   // poison clouds
      const a = Math.min(1, f.life / .6, (f.max - f.life) / .3);
      for (let k = 0; k < 7; k++) { const an = k * TAU / 7 + g.time * .6, rr = f.R * .55; u.fillStyle(k % 2 ? 0x7ed957 : 0x5fb83e, .28 * a); u.fillCircle(f.x + Math.cos(an) * rr, f.y + Math.sin(an) * rr * .55, f.R * .5); }
      u.fillStyle(0x9be07a, .3 * a); u.fillEllipse(f.x, f.y, f.R * 1.6, f.R * .9);
    }
    for (const p of g.players) if (!p.down && p.buffs) {   // timed items: a coloured ring underfoot
      const ids = Object.keys(p.buffs); if (!ids.length) continue;
      const col = {'strength-potion': 0x4f8fff, 'red-moon-fruit': 0xff5a6e, 'balloon-fruit': 0xff9ad5, 'magic-fruit': 0xc08cff}[ids[0]];
      u.lineStyle(3, col, .5 + Math.sin(g.time * 8) * .25); u.strokeEllipse(p.x, p.y - 2, 46, 18);
    }
    for (const p of g.players) if (p.down) {
      u.lineStyle(4, 0xffffff, .25); u.strokeCircle(p.x, p.y - 16, 30);
      if (p.revive > 0) { u.lineStyle(4, 0x9effa0, 1); u.beginPath(); u.arc(p.x, p.y - 16, 30, -Math.PI / 2, -Math.PI / 2 + TAU * p.revive / 1.5); u.strokePath(); }
    }
    if (g.portal) {   // the way home: a swirl of gold on the floor
      const {x, y} = g.portal, a = g.time * 3;
      u.fillStyle(0xffd23f, .18 + Math.sin(g.time * 5) * .06); u.fillEllipse(x, y, 96, 48);
      u.lineStyle(4, 0xffd23f, .9); for (let k = 0; k < 3; k++) { u.beginPath(); u.arc(x, y, 34 - k * 9, a + k, a + k + 2.2); u.strokePath(); }
    }
    if (room.cleared && room.kind !== 'start') {   // nudge: the doors are open
      const a = .35 + Math.sin(g.time * 6) * .3; u.fillStyle(0xffc846, a);
      const arrow = (cx, cy, dx, dy) => u.fillTriangle(cx + dx * 10, cy + dy * 10, cx - dy * 9 - dx * 6, cy + dx * 9 - dy * 6, cx + dy * 9 - dx * 6, cy - dx * 9 - dy * 6);
      const [ux0, ux1] = LANE.up, [ly0, ly1] = LANE.left, mx = (ux0 + ux1) / 2, my = (ly0 + ly1) / 2;
      for (const d of Object.keys(room.doors)) {
        if (d === 'up') arrow(mx, TS * 2 + 16, 0, -1); if (d === 'down') arrow(mx, TS * 10 - 16, 0, 1);
        if (d === 'left') arrow(TS + 16, my, -1, 0); if (d === 'right') arrow(TS * 19 - 16, my, 1, 0);
      }
    }
  }

  // Effects above everything: swooshes, fire ring, shockwaves, sparks, poofs, spin and ram trails, health bars.
  drawOver(g) {
    const o = this.over; o.clear();
    for (const p of g.players) {
      if (p.spin > 0) { o.lineStyle(4, 0xffffff, .55); for (let k = 0; k < 3; k++) { const a = g.time * 22 + k * TAU / 3; o.beginPath(); o.arc(p.x, p.y - 20, 56, a, a + 1); o.strokePath(); } }
      if (p.ram > 0) { o.fillStyle(0xffb450, .25); for (let k = 1; k < 4; k++) o.fillCircle(p.x - p.rdx * k * 16, p.y - 20 - p.rdy * k * 16, 16 - k * 3); }
    }
    for (const e of g.enemies) if (e.stun > 0) {   // dizzy stars
      const T = etype(e.type); o.fillStyle(0xffe066, 1);
      for (let k = 0; k < 3; k++) { const a = g.time * 6 + k * TAU / 3; o.fillCircle(e.x + Math.cos(a) * 30, e.y - T.h - 4 + Math.sin(a) * 9, 4); }
    }
    for (const e of g.enemies) if (e.hp < e.maxHp && e.spawn <= 0) {
      const T = etype(e.type), w = T.boss ? 80 : 28, y = e.y - e.lift - T.h - 8;
      o.fillStyle(0x000000, .6); o.fillRoundedRect(e.x - w / 2, y, w, 5, 2);
      o.fillStyle(0xff5a5a, 1); o.fillRoundedRect(e.x - w / 2, y, Math.max(1, w * Math.max(0, e.hp / e.maxHp)), 5, 2);
    }
    for (const f of g.fx) {
      const a = Math.max(0, f.life / f.max);
      if (f.t === 'spark') { o.fillStyle(hex(f.col), a); o.fillCircle(f.x, f.y, 2.2); }
      else if (f.t === 'swoosh') { o.lineStyle(6 * a + 2, hex(f.col), a); o.beginPath(); o.arc(f.x, f.y, f.r, f.a - f.arc / 2, f.a + f.arc / 2); o.strokePath(); }
      else if (f.t === 'ring') {
        const r = f.R * (1 - a);
        o.fillStyle(0xff6e1e, .18 * a); o.fillCircle(f.x, f.y, r);
        o.lineStyle(10, 0xffa028, a); o.strokeCircle(f.x, f.y, r);
        o.fillStyle(0xffd25a, 1); for (let k = 0; k < 14; k++) { const an = k * TAU / 14 + g.time * 3; o.fillCircle(f.x + Math.cos(an) * r, f.y + Math.sin(an) * r - 6, 5 * a + 2); }
      }
      else if (f.t === 'shock') { const r = f.R * (1.2 - a * .5); o.lineStyle(5, 0xffdcb4, a); o.strokeEllipse(f.x, f.y, r * 2, r); }
      else if (f.t === 'poof') { o.fillStyle(0xe8e2f0, a * .8); for (let k = 0; k < 6; k++) { const an = k * TAU / 6; o.fillCircle(f.x + Math.cos(an) * (1 - a) * 24, f.y - 10 + Math.sin(an) * (1 - a) * 14, 7 * a + 3); } }
    }
  }
}
