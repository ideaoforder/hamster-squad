// Drawing a fight, shared by the dungeon room and the areas (werewolves at night): monsters, their attack
// warnings, shots, coins, floating numbers and effects. The game state is in src/game.js.
import {FONT, hex} from '../config.js';
import {etype} from '../dungeon.js';
import {propTexture} from '../props.js';

const TAU = Math.PI * 2;
// A sprite for a game object, made the first time it is seen (views: the scene's Map; see party.js).
function view(views, obj, make) { let v = views.get(obj); if (!v) { v = make(); views.set(obj, v); } v.seen = true; return v; }

export function drawFight(scene, g, views) {
  const A = scene.registry.get('art');
  // monsters
  for (const e of g.enemies) {
    const T = etype(e.type), v = view(views, e, () => ({img: scene.add.image(0, 0, T.art + '-front').setOrigin(.5, 1), look: 'front'}));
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
    const v = view(views, q, () => ({img: scene.add.image(0, 0, art.key).setScale(1 / art.res)}));
    if (q.kind === 'bolt') v.img.setTint(0x7dff8f);
    v.img.setPosition(q.x, q.y).setRotation(q.kind === 'orb' || q.kind === 'bolt' ? 0 : Math.atan2(q.vy, q.vx)).setDepth(q.y + 30);
  }
  for (const c of g.drops) { const v = view(views, c, () => { if (c.heart) { const t = propTexture(scene, 'heart'); return {img: scene.add.image(0, 0, t.key).setOrigin(t.ox, t.oy).setScale(t.scale)}; }
      return {img: scene.add.image(0, 0, A.coin.key).setScale(1 / A.coin.res)}; });
    v.img.setPosition(c.x, c.y - 6 - Math.abs(Math.sin(g.time * 6 + c.x)) * 3).setDepth(c.y); }
  // floating numbers
  for (const f of g.fx) if (f.t === 'text') { const v = view(views, f, () => ({txt: scene.add.text(0, 0, f.s, {fontFamily: FONT, fontSize: '20px', color: f.col, stroke: '#1a1222', strokeThickness: 4}).setOrigin(.5).setDepth(1e6 + 3)}));
    v.txt.setPosition(f.x, f.y).setAlpha(Math.min(1, f.life / f.max * 2)); }
}

// Floor-level marks: shadows, attack warnings, poison clouds, item rings, revive rings.
export function drawFightUnder(u, g) {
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
}

// Above everything: spin and ram trails, dizzy stars, health bars, swooshes, fire rings, shockwaves, sparks, poofs.
export function drawFightOver(o, g) {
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
