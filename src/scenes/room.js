// The room: runs the Game (src/game.js) and turns its state into sprites every frame.
// Static art was baked in boot; hamsters and humans are live textures (src/actors.js).
import {W, FL, FR, FT, FB, OBST, SPIKES, CHEST, TORCHES, PCOL, FONT, hex} from '../config.js';
import {Game} from '../game.js';
import {HamsterSprite, HumanSprite} from '../actors.js';
import {DOORS} from '../paint.js';
import {showTouch} from '../input.js';

const TAU = Math.PI * 2;

export class Room extends Phaser.Scene {
  constructor() { super('room'); }

  create() {
    const g = this.g = new Game();
    this.registry.set('game', g);
    const A = this.registry.get('art');
    const place = (a, x, y) => this.add.image(x, y, a.key).setOrigin(a.ox, a.oy).setScale(1 / a.res);
    this.bg = place(A['room-closed'], 0, 0).setDepth(-10);
    this.torches = TORCHES.map(([x, y]) => ({glow: place(A.glow, x, y).setDepth(-5).setAlpha(.22), flame: place(A.flame, x, y).setDepth(y + 1)}));
    for (const o of OBST) place(A['prop-' + o.k + '-' + o.r], o.x, o.y).setDepth(o.y);
    this.chestGlow = place(A.glow, CHEST.x, CHEST.y - 20).setScale(60 / 180 / A.glow.res).setTint(0xffdc5a).setAlpha(0).setDepth(CHEST.y - 1);
    this.chest = place(A['chest-closed'], CHEST.x, CHEST.y).setDepth(CHEST.y);
    this.spikes = SPIKES.map(s => place(A['spikes-down'], s.x, s.y).setDepth(-4));
    this.under = this.add.graphics().setDepth(-3);
    this.over = this.add.graphics().setDepth(9000);
    this.views = new Map();   // game object -> sprite(s)
  }

  // A sprite for a game object, made the first time it is seen.
  view(obj, make) { let v = this.views.get(obj); if (!v) { v = make(); this.views.set(obj, v); } v.seen = true; return v; }

  update(time, delta) {
    const g = this.g, dt = Math.min(.033, delta / 1000), A = this.registry.get('art');
    g.update(dt);
    showTouch(g.players.some(p => p.dev === 'touch'), g.players.length > 0);
    if (g.shakeReq) { this.cameras.main.shake(200, g.shakeReq * .0018); g.shakeReq = 0; }
    for (const v of this.views.values()) v.seen = false;

    // room state
    this.bg.setTexture(g.state === 'cleared' ? A['room-open'].key : A['room-closed'].key);
    this.chest.setTexture(g.chestOpen ? A['chest-open'].key : A['chest-closed'].key);
    this.chestGlow.setAlpha(g.chestOpen ? .55 : 0);
    this.torches.forEach((t, i) => { const fl = Math.sin(g.time * 14 + i * 2); t.flame.setScale((1 + fl * .08) / A.flame.res, (1 + fl * .14) / A.flame.res); t.glow.setScale((1 + Math.sin(g.time * 9 + i) * .06) / A.glow.res); });
    SPIKES.forEach((s, i) => this.spikes[i].setTexture(A['spikes-' + g.spikeState(s)].key));

    // hamsters
    for (const p of g.players) {
      const v = this.view(p, () => ({ham: new HamsterSprite(this), tag: this.add.text(0, 0, 'P' + (p.slot + 1), {fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '12px', color: PCOL[p.slot], stroke: '#15111c', strokeThickness: 3}).setOrigin(.5, 1)}));
      v.ham.update({facing: window.HamsterRig.facingFor(p.face), phase: p.walk, moving: p.moving || p.ram > 0, act: p.actName, actT: p.actT,
        down: p.down, fur: p.fur, gear: window.HamsterRig.outfit(p.cls), dye: p.dye}, g.time + p.slot);
      v.ham.image.setPosition(p.x, p.y).setDepth(p.y).setAlpha(p.inv > 0 && !p.down && Math.floor(g.time * 16) % 2 === 0 ? .45 : 1);
      v.tag.setText(p.down ? `P${p.slot + 1} help!` : `P${p.slot + 1}`).setPosition(p.x, p.y - (p.cls === 'sorcerer' ? 80 : 64)).setDepth(8000);
    }
    // humans
    for (const e of g.enemies) { const v = this.view(e, () => ({hum: new HumanSprite(this)})); v.hum.update(e); v.hum.image.setPosition(e.x, e.y).setDepth(e.y); }
    // projectiles and coins
    for (const q of g.projs) { const v = this.view(q, () => ({img: this.add.image(0, 0, A[q.kind].key).setScale(1 / A[q.kind].res)}));
      v.img.setPosition(q.x, q.y).setRotation(q.kind === 'orb' ? 0 : Math.atan2(q.vy, q.vx)).setDepth(q.y + 30); }
    for (const c of g.drops) { const v = this.view(c, () => ({img: this.add.image(0, 0, A.coin.key).setScale(1 / A.coin.res)}));
      v.img.setPosition(c.x, c.y - 6 - Math.abs(Math.sin(g.time * 6 + c.x)) * 3).setDepth(c.y); }
    // floating numbers
    for (const f of g.fx) if (f.t === 'text') { const v = this.view(f, () => ({txt: this.add.text(0, 0, f.s, {fontFamily: FONT, fontSize: '20px', color: f.col, stroke: '#1a1222', strokeThickness: 4}).setOrigin(.5).setDepth(9500)}));
      v.txt.setPosition(f.x, f.y).setAlpha(Math.min(1, f.life / f.max * 2)); }
    // forget what the game no longer has
    for (const [obj, v] of this.views) if (!v.seen) {
      for (const part of Object.values(v)) if (part && part.destroy) part.destroy();
      this.views.delete(obj);
    }
    this.drawUnder(g); this.drawOver(g);
  }

  // Floor-level marks: enemy telegraphs, revive rings, open-door arrows.
  drawUnder(g) {
    const u = this.under; u.clear();
    for (const e of g.enemies) {
      if (e.windup <= 0) continue; const t = 1 - e.windup / e.windMax;
      if (e.type === 'archer') {   // dashed aim line
        u.lineStyle(2, 0xff5050, .2 + .5 * t);
        for (let s = 0; s < 400; s += 12) { u.beginPath(); u.moveTo(e.x + e.aimX * s, e.y - 30 + e.aimY * s); u.lineTo(e.x + e.aimX * (s + 6), e.y - 30 + e.aimY * (s + 6)); u.strokePath(); }
      } else {
        const brute = e.type === 'brute', R = brute ? 70 : 30, off = brute ? 42 : 28, x = e.x + e.aimX * off, y = e.y + e.aimY * off;
        u.fillStyle(0xff3c3c, .12 + .3 * t); u.fillCircle(x, y, R);
        u.lineStyle(2, 0xff5a5a, .4 + .5 * t); u.strokeCircle(x, y, R * t);
      }
    }
    for (const p of g.players) if (p.down) {
      u.lineStyle(4, 0xffffff, .25); u.strokeCircle(p.x, p.y - 16, 30);
      if (p.revive > 0) { u.lineStyle(4, 0x9effa0, 1); u.beginPath(); u.arc(p.x, p.y - 16, 30, -Math.PI / 2, -Math.PI / 2 + TAU * p.revive / 1.5); u.strokePath(); }
    }
    if (g.state === 'cleared') {
      const a = .6 + Math.sin(g.time * 6) * .4; u.fillStyle(0xffc846, a);
      for (const [x, y, w, h, dir] of DOORS) { const cx = x + w / 2, cy = y + h / 2, d = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]}[dir];
        u.fillTriangle(cx + d[0] * 10, cy + d[1] * 10, cx - d[1] * 9 - d[0] * 6, cy + d[0] * 9 - d[1] * 6, cx + d[1] * 9 - d[0] * 6, cy - d[0] * 9 - d[1] * 6); }
    }
  }

  // Effects above everything: swooshes, fire ring, shockwaves, sparks, poofs, spin and ram trails, health bars.
  drawOver(g) {
    const o = this.over; o.clear();
    for (const p of g.players) {
      if (p.spin > 0) { o.lineStyle(4, 0xffffff, .55); for (let k = 0; k < 3; k++) { const a = g.time * 22 + k * TAU / 3; o.beginPath(); o.arc(p.x, p.y - 20, 56, a, a + 1); o.strokePath(); } }
      if (p.ram > 0) { o.fillStyle(0xffb450, .25); for (let k = 1; k < 4; k++) o.fillCircle(p.x - p.rdx * k * 16, p.y - 20 - p.rdy * k * 16, 16 - k * 3); }
    }
    for (const e of g.enemies) if (e.hp < e.maxHp && e.spawn <= 0) {
      const brute = e.type === 'brute', w = brute ? 44 : 28, y = e.y - (brute ? 140 : 84);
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
