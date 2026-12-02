// The game's rules as plain data and logic: players, areas and travel, classes, enemies, waves, combat, pickups.
// Areas: 'house' and 'meadow' are calm places to walk (src/areas.js); 'dungeon' is the fighting room.
// state: 'title', 'town' (in a calm area), or in the dungeon 'play', 'cleared', 'over'.
// Nothing here draws. Scenes read this state and turn it into sprites (src/scenes/room.js, hud.js).
import {FL, FR, FT, FB, CLASSES, ORDER, ETYPES, WAVES, OBST, SPIKES, CHEST, SPAWNS, SPAWN_PTS} from './config.js';
import {read, deviceIds, wantsJoin, touch, pausePressed} from './input.js';
import {stepWardrobe, newMenu, lookFor, saveLooks} from './wardrobe.js';
import {AREAS} from './areas.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };

export class Game {
  constructor() {
    this.time = 0; this.state = 'title'; this.area = 'house'; this.coins = 0;
    this.waveIdx = 0; this.waveTimer = 0; this.queue = []; this.banner = {text: '', t: 0}; this.endT = 0;
    this.players = []; this.enemies = []; this.projs = []; this.fx = []; this.drops = [];
    this.chestOpen = false; this.shakeReq = 0; this.paused = false;
  }

  // ---------- effects (the scenes draw these) ----------
  shake(m) { this.shakeReq = Math.max(this.shakeReq, m); }
  addFx(o) { this.fx.push(o); }
  floatText(x, y, s, col) { this.addFx({t: 'text', x, y, s: String(s), col, life: .7, max: .7}); }
  sparks(x, y, n, col) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(60, 220); this.addFx({t: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, life: rnd(.2, .4), max: .4}); } }
  poof(x, y) { this.addFx({t: 'poof', x, y, life: .45, max: .45}); }

  // ---------- players ----------
  joinPlayer(dev) {
    const P = this.players; if (P.length >= 4) return;
    const slot = P.length, look = lookFor(slot), C = CLASSES[look.cls], sp = this.spawnPoint(slot);
    P.push({dev, slot, ...JSON.parse(JSON.stringify(look)), menu: newMenu(), actName: null, actT: 0,
      x: sp[0], y: sp[1], r: 16, hp: C.hp, maxHp: C.hp, face: Math.PI / 2, atkT: 0, spT: 0, inv: 1, down: false, revive: 0,
      spin: 0, spinTick: 0, ram: 0, rdx: 0, rdy: 0, hitSet: null, walk: 0, moving: false,
      prev: {atk: true, sp: true, swap: true}, atkEdge: false});
    this.poof(sp[0], sp[1]);
    if (this.state === 'title') { this.state = 'town'; this.banner = {text: 'Welcome home!', t: 2.2}; }
  }
  swapClass(p) {
    const taken = this.players.filter(q => q !== p).map(q => q.cls), i = ORDER.indexOf(p.cls);
    for (let k = 1; k < 4; k++) {
      const c = ORDER[(i + k) % 4];
      if (!taken.includes(c)) {
        const R = window.HamsterRig, matched = R.SLOTS.every(sl => (p.gear[sl] || null) === (R.outfit(p.cls)[sl] || null));
        p.gear = matched ? R.outfit(c) : {...p.gear, weapon: R.CLASS_WEAPON[c]};   // a mixed outfit stays; only the weapon changes
        const f = p.hp / p.maxHp; p.cls = c; p.maxHp = CLASSES[c].hp; p.hp = Math.max(1, Math.round(f * p.maxHp));
        p.spT = 0; p.spin = 0; p.ram = 0; this.poof(p.x, p.y); return;
      }
    }
  }

  // ---------- areas and travel ----------
  spawnPoint(slot, entry) {
    if (this.area === 'dungeon') return SPAWN_PTS[slot];
    const A = AREAS[this.area], [x, y] = A.entries[entry || 'start'] || Object.values(A.entries)[0];
    return [x + [-30, 30, -30, 30][slot], y + [-14, -14, 26, 26][slot]];
  }
  // The whole party goes together. Arriving heals everyone; the dungeon starts its fight.
  travel(to, entry) {
    this.area = to; this.enemies = []; this.projs = []; this.drops = []; this.fx = [];
    for (const p of this.players) {
      const [x, y] = this.spawnPoint(p.slot, entry), C = CLASSES[p.cls];
      Object.assign(p, {x, y, hp: C.hp, maxHp: C.hp, down: false, revive: 0, inv: 1, spin: 0, ram: 0, actName: null, prev: {atk: true, sp: true, swap: true}});
      p.menu.open = false;
    }
    if (to === 'dungeon') { this.chestOpen = false; this.state = 'play'; this.startWave(0, 1.2); }
    else { this.state = 'town'; this.banner = {text: '', t: 0}; }
  }
  // Walking around a calm area: bump into things, open the wardrobe, go through doors.
  updateTown(dt) {
    const A = AREAS[this.area];
    for (const p of this.players) if (!p.menu.open) this.updatePlayer(p, dt, false);
    const P = this.players.filter(p => !p.menu.open);
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, m = a.r + b.r;
      if (d < m) { const o = (m - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; b.x += dx / d * o; b.y += dy / d * o; }
    }
    for (const p of P) {
      collide(p, A);
      p.near = A.interact.find(i => Math.hypot(i.x - p.x, i.y - p.y) < i.r) || null;
      if (p.near && p.atkEdge && p.near.kind === 'wardrobe') { p.menu = {...newMenu(), open: true}; p.actName = null; }
    }
    for (const ex of A.exits) if (P.some(p => p.x > ex.x && p.x < ex.x + ex.w && p.y > ex.y && p.y < ex.y + ex.h)) { this.travel(ex.to, ex.entry); return; }
  }

  // ---------- waves ----------
  startWave(i, delay) {
    this.waveIdx = i; this.waveTimer = delay; this.queue = [];
    const list = []; for (const [t, n] of WAVES[i]) for (let k = 0; k < n; k++) list.push(t);
    for (let k = 1; k < this.players.length; k++) list.push(i === 0 || k % 2 ? 'bandit' : 'archer');
    for (const t of list) this.queue.push({type: t, t: .45});
    this.banner = {text: i === WAVES.length - 1 ? 'Final wave!' : 'Wave ' + (i + 1), t: 1.8};
  }
  spawnEnemy(type) {
    const T = ETYPES[type], s = SPAWNS[Math.floor(Math.random() * 4)];
    const x = s[0] + rnd(-12, 12), y = s[1] + rnd(-8, 8);
    this.enemies.push({type, x, y, r: T.r, hp: T.hp, maxHp: T.hp, kx: 0, ky: 0, flash: 0, atkCd: rnd(.6, 1.3), windup: 0, windMax: 1,
      spawn: .5, face: 1, walk: 0, strafe: Math.random() < .5 ? 1 : -1, spikeT: 0, aimX: 1, aimY: 0, dead: false});
    this.poof(x, y);
  }
  roomCleared() {
    this.state = 'cleared'; this.endT = 0; this.chestOpen = true; this.banner = {text: 'Room cleared!', t: 999};
    for (let i = 0; i < 12; i++) this.drops.push({x: CHEST.x, y: CHEST.y, vx: rnd(-220, 60), vy: rnd(-160, 160), t: 0});
    this.sparks(CHEST.x, CHEST.y - 14, 24, '#ffe066');
  }
  resetRun() {
    this.enemies = []; this.projs = []; this.drops = []; this.coins = 0; this.chestOpen = false; this.state = 'play';
    this.players.forEach((p, i) => { const C = CLASSES[p.cls];
      Object.assign(p, {x: SPAWN_PTS[i][0], y: SPAWN_PTS[i][1], hp: C.hp, maxHp: C.hp, down: false, revive: 0, inv: 1, spT: 0, atkT: 0, spin: 0, ram: 0}); });
    this.startWave(0, 1.2);
  }

  // ---------- combat ----------
  shoot(x, y, a, spd, dmg, team, kind, life) { this.projs.push({x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, team, kind, life: life || 1, r: kind === 'orb' ? 8 : 4}); }
  damageEnemy(e, dmg, sx, sy, kb) {
    if (e.dead || e.spawn > 0) return;
    e.hp -= dmg; e.flash = .12;
    const dx = e.x - sx, dy = e.y - sy, d = Math.hypot(dx, dy) || 1, m = ETYPES[e.type].mass;
    e.kx += dx / d * kb / m; e.ky += dy / d * kb / m;
    if (dmg >= (e.type === 'brute' ? 5 : 2)) e.windup = 0;
    this.floatText(e.x, e.y - (e.type === 'brute' ? 150 : 92), dmg, '#ffe066');
    this.sparks(e.x, e.y - 22, 5, '#fff2a8');
    if (e.hp <= 0) {
      e.dead = true; this.sparks(e.x, e.y - 22, 16, '#ffb347'); this.poof(e.x, e.y);
      const n = e.type === 'brute' ? 6 : 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) this.drops.push({x: e.x, y: e.y, vx: rnd(-90, 90), vy: rnd(-90, 90), t: 0});
      if (e.type === 'brute') this.shake(6);
    }
  }
  hitCircle(x, y, R, dmg, kb) { for (const e of this.enemies) if (Math.hypot(e.x - x, e.y - y) < R + e.r) this.damageEnemy(e, dmg, x, y, kb); }
  meleeArc(p, R, arc, dmg, kb) {
    for (const e of this.enemies) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d < R + e.r && (d < p.r + e.r + 4 || angDiff(Math.atan2(dy, dx), p.face) < arc / 2)) this.damageEnemy(e, dmg, p.x, p.y, kb); }
  }
  hurtPlayer(p, dmg) {
    if (p.inv > 0 || p.down || this.state !== 'play') return;
    p.hp -= dmg; p.inv = 1; p.actName = 'hurt'; p.actT = 0; this.shake(3);
    this.floatText(p.x, p.y - 60, '-' + dmg, '#ff6b6b'); this.sparks(p.x, p.y - 20, 6, '#ff9b9b');
    if (p.hp <= 0) {
      p.hp = 0; p.down = true; p.spin = 0; p.ram = 0;
      if (this.players.every(q => q.down)) { this.state = 'over'; this.endT = 0; this.banner = {text: '', t: 0}; }
    }
  }
  attack(p) {
    p.actName = 'attack'; p.actT = 0;
    const a = p.face, cx = Math.cos(a), cy = Math.sin(a);
    if (p.cls === 'knight') { this.meleeArc(p, 56, 1.9, 2, 220); this.addFx({t: 'swoosh', x: p.x, y: p.y - 22, a, r: 50, arc: 1.9, life: .15, max: .15, col: '#ffffff'}); }
    else if (p.cls === 'barbarian') { this.meleeArc(p, 70, 2.4, 4, 380); this.addFx({t: 'swoosh', x: p.x, y: p.y - 22, a, r: 62, arc: 2.4, life: .22, max: .22, col: '#ffb347'}); this.shake(2); }
    else if (p.cls === 'sorcerer') this.shoot(p.x + cx * 20, p.y - 24 + cy * 16, a, 380, 2, 'p', 'orb', 1.4);
    else this.shoot(p.x + cx * 20, p.y - 24 + cy * 16, a, 600, 1, 'p', 'arrow', .9);
  }
  special(p) {
    p.actName = 'attack'; p.actT = 0;
    const a = p.face;
    if (p.cls === 'knight') { p.spin = .7; p.spinTick = 0; }
    else if (p.cls === 'sorcerer') { this.addFx({t: 'ring', x: p.x, y: p.y, R: 150, hit: new Set(), life: .5, max: .5}); this.shake(4); }
    else if (p.cls === 'archer') { for (let i = -3; i <= 3; i++) this.shoot(p.x, p.y - 24, a + i * .14, 620, 1, 'p', 'arrow', .9); }
    else { p.ram = .45; p.rdx = Math.cos(a); p.rdy = Math.sin(a); p.hitSet = new Set(); p.inv = Math.max(p.inv, .55); this.shake(4); }
  }

  // ---------- update ----------
  updatePlayer(p, dt, combat = true) {
    const inp = read(p.dev) || {mx: 0, my: 0, atk: false, sp: false, swap: false}, C = CLASSES[p.cls];
    p.atkEdge = inp.atk && !p.prev.atk;
    const spEdge = inp.sp && !p.prev.sp, swEdge = inp.swap && !p.prev.swap;
    p.prev = {atk: inp.atk, sp: inp.sp, swap: inp.swap};
    p.atkT -= dt; p.spT -= dt; p.inv -= dt;
    if (p.actName) { p.actT += dt; if (p.actT > (p.actName === 'attack' ? .3 : .45)) p.actName = null; }
    if (p.down) return;
    if (swEdge) this.swapClass(p);
    let mx = inp.mx, my = inp.my; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    p.moving = m > .1; if (p.moving) { p.face = Math.atan2(my, mx); p.walk += dt * 12; }
    if (!combat) {   // calm areas: walk, swing for fun, swap class
      const sp = C.speed; p.x += mx * sp * dt; p.y += my * sp * dt;
      if (p.atkEdge && !p.near) { p.actName = 'attack'; p.actT = 0; }
      return;
    }
    if (p.ram > 0) {
      p.ram -= dt; p.x += p.rdx * 560 * dt; p.y += p.rdy * 560 * dt; p.walk += dt * 30;
      for (const e of this.enemies) if (!p.hitSet.has(e) && Math.hypot(e.x - p.x, e.y - p.y) < p.r + e.r + 6) { p.hitSet.add(e); this.damageEnemy(e, 5, p.x, p.y, 520); this.shake(3); }
    } else { const sp = C.speed * (p.spin > 0 ? .6 : 1); p.x += mx * sp * dt; p.y += my * sp * dt; }
    if (p.spin > 0) { p.spin -= dt; p.spinTick -= dt; if (p.spinTick <= 0) { p.spinTick = .14; this.hitCircle(p.x, p.y, 74, 1, 240); } }
    if (inp.atk && p.atkT <= 0 && p.ram <= 0 && p.spin <= 0) { p.atkT = C.atkCd; this.attack(p); }
    if (spEdge && p.spT <= 0 && p.ram <= 0) { p.spT = C.spCd; this.special(p); }
  }
  nearestPlayer(e) { let best = null, bd = 1e9; for (const p of this.players) { if (p.down) continue; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = p; } } return best; }
  updateEnemy(e, dt) {
    e.flash -= dt; e.atkCd -= dt; e.spikeT -= dt;
    e.x += e.kx * dt; e.y += e.ky * dt; const f = Math.exp(-9 * dt); e.kx *= f; e.ky *= f;
    if (e.spawn > 0) { e.spawn -= dt; return; }
    const T = ETYPES[e.type], tg = this.nearestPlayer(e);
    if (!tg) return;
    const dx = tg.x - e.x, dy = tg.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.windup <= 0) e.face = dx < 0 ? -1 : 1;
    if (e.type === 'archer') {
      if (e.windup > 0) { e.windup -= dt; if (e.windup <= 0) { this.shoot(e.x, e.y - 30, Math.atan2(e.aimY, e.aimX), 270, 1, 'e', 'earrow', 1.8); e.atkCd = 2.2; } return; }
      const want = d > 300 ? 1 : d < 190 ? -1 : 0, sx = -dy / d, sy = dx / d;
      e.x += (dx / d * want + sx * .6 * e.strafe) * T.speed * dt; e.y += (dy / d * want + sy * .6 * e.strafe) * T.speed * dt; e.walk += dt * 9;
      if (Math.random() < dt * .4) e.strafe *= -1;
      if (e.atkCd <= 0 && d < 460) { e.windup = e.windMax = .5; e.aimX = dx / d; e.aimY = dy / d; }
      return;
    }
    const brute = e.type === 'brute', reach = brute ? 68 : 44;
    if (e.windup > 0) {
      e.windup -= dt;
      if (e.windup <= 0) {
        const R = brute ? 70 : 30, off = brute ? 42 : 28, sx = e.x + e.aimX * off, sy = e.y + e.aimY * off;
        for (const p of this.players) if (Math.hypot(p.x - sx, p.y - sy) < R + p.r) this.hurtPlayer(p, brute ? 2 : 1);
        if (brute) { this.shake(6); this.addFx({t: 'shock', x: sx, y: sy, R, life: .3, max: .3}); }
        else this.addFx({t: 'swoosh', x: e.x, y: e.y - 24, a: Math.atan2(e.aimY, e.aimX), r: 30, arc: 1.8, life: .15, max: .15, col: '#ffcf9e'});
        e.atkCd = brute ? 1.6 : 1.0;
      }
      return;
    }
    if (d > reach - 4) { e.x += dx / d * T.speed * dt; e.y += dy / d * T.speed * dt; e.walk += dt * 9; }
    if (d < reach + 10 && e.atkCd <= 0) { e.windup = e.windMax = brute ? .8 : .45; e.aimX = dx / d; e.aimY = dy / d; }
  }
  confine(o) {
    o.x = clamp(o.x, FL + o.r, FR - o.r); o.y = clamp(o.y, FT + 8, FB - 6);
    for (const ob of OBST.concat([CHEST])) { const dx = o.x - ob.x, dy = o.y - ob.y, d = Math.hypot(dx, dy) || .01, m = o.r + ob.r;
      if (d < m) { o.x = ob.x + dx / d * m; o.y = ob.y + dy / d * m; } }
  }
  separate() {
    const b = this.players.filter(p => !p.down).concat(this.enemies.filter(e => e.spawn <= 0));
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const A = b[i], B = b[j]; if (A.ram > 0 || B.ram > 0) continue;
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .01, m = A.r + B.r;
      if (d < m) { const ma = A.type ? ETYPES[A.type].mass : 1.5, mb = B.type ? ETYPES[B.type].mass : 1.5, o = m - d, wa = mb / (ma + mb), wb = ma / (ma + mb);
        A.x -= dx / d * o * wa; A.y -= dy / d * o * wa; B.x += dx / d * o * wb; B.y += dy / d * o * wb; }
    }
    for (const o of this.players) this.confine(o); for (const o of this.enemies) this.confine(o);
  }
  spikeState(s) { const ph = (this.time + s.off) % 3; return ph > 2 ? 'up' : ph > 1.55 ? 'warn' : 'down'; }

  update(dt) {
    if (pausePressed() && ['play', 'cleared', 'over', 'town'].includes(this.state)) this.paused = !this.paused;
    if (this.paused) { touch.tap = false; return; }
    this.time += dt;
    for (const id of deviceIds()) { if (this.players.some(p => p.dev === id)) continue; if (wantsJoin(id)) this.joinPlayer(id); }
    touch.tap = false;
    this.banner.t -= dt;
    if (this.state === 'title') return;
    // the wardrobe: players dressing up don't move; closing it saves their look
    const closed = stepWardrobe(this.players.filter(p => p.menu.open), dt);
    if (closed.length) { saveLooks(this.players); for (const p of closed) { p.prev = {atk: true, sp: true, swap: true}; if (this.state === 'town') p.hp = p.maxHp = CLASSES[p.cls].hp; } }
    if (this.state === 'town') { this.updateTown(dt); return; }

    for (const p of this.players) this.updatePlayer(p, dt);
    for (const p of this.players) {
      if (!p.down) continue;
      const helper = this.players.some(q => !q.down && Math.hypot(q.x - p.x, q.y - p.y) < 52);
      p.revive = helper ? p.revive + dt : Math.max(0, p.revive - dt);
      if (p.revive >= 1.5) { p.down = false; p.revive = 0; p.hp = Math.ceil(p.maxHp / 2); p.inv = 1.5; this.sparks(p.x, p.y - 20, 14, '#9effa0'); this.floatText(p.x, p.y - 64, 'Revived!', '#9effa0'); }
    }
    if (this.state === 'play') {
      if (this.waveTimer > 0) this.waveTimer -= dt;
      else if (this.queue.length) { this.queue[0].t -= dt; if (this.queue[0].t <= 0) this.spawnEnemy(this.queue.shift().type); }
      else if (!this.enemies.length) { if (this.waveIdx < WAVES.length - 1) this.startWave(this.waveIdx + 1, 1.6); else this.roomCleared(); }
    }
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.separate();
    for (const s of SPIKES) {
      if (this.spikeState(s) !== 'up') continue;
      const inSpike = (x, y) => Math.abs(x - s.x) < 32 && Math.abs(y - s.y) < 24;
      for (const p of this.players) if (inSpike(p.x, p.y)) this.hurtPlayer(p, 1);
      for (const e of this.enemies) if (e.spawn <= 0 && e.spikeT <= 0 && inSpike(e.x, e.y)) { e.spikeT = .8; this.damageEnemy(e, 1, e.x, e.y + 1, 10); }
    }
    for (const q of this.projs) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
      if (q.x < FL || q.x > FR || q.y < FT - 20 || q.y > FB || OBST.some(o => Math.hypot(o.x - q.x, o.y - 16 - q.y) < o.r)) { q.life = 0; this.sparks(q.x, q.y, 4, '#dddddd'); continue; }
      if (q.team === 'p') {
        for (const e of this.enemies) { if (e.dead || e.spawn > 0) continue;
          if (Math.hypot(e.x - q.x, e.y - 30 - q.y) < e.r + q.r + 6) { this.damageEnemy(e, q.dmg, q.x - q.vx * .05, q.y - q.vy * .05, q.kind === 'orb' ? 200 : 130); q.life = 0; if (q.kind === 'orb') this.sparks(q.x, q.y, 8, '#c99bff'); break; } }
      } else for (const p of this.players) { if (!p.down && Math.hypot(p.x - q.x, p.y - 20 - q.y) < p.r + q.r) { this.hurtPlayer(p, q.dmg); q.life = 0; break; } }
    }
    this.projs = this.projs.filter(q => q.life > 0);
    for (const f of this.fx) {
      f.life -= dt;
      if (f.t === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .9; f.vy *= .9; }
      if (f.t === 'text') f.y -= 40 * dt;
      if (f.t === 'ring') { const r = f.R * (1 - f.life / f.max); for (const e of this.enemies) if (!f.hit.has(e) && Math.hypot(e.x - f.x, e.y - f.y) < r + e.r) { f.hit.add(e); this.damageEnemy(e, 5, f.x, f.y, 420); } }
    }
    this.fx = this.fx.filter(f => f.life > 0);
    for (const c of this.drops) {
      c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= Math.exp(-4 * dt); c.vy *= Math.exp(-4 * dt);
      c.x = clamp(c.x, FL + 8, FR - 8); c.y = clamp(c.y, FT + 8, FB - 6);
      if (c.t < .3) continue;
      for (const p of this.players) { if (p.down) continue; const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
        if (d < 18) { c.got = true; this.coins++; this.sparks(c.x, c.y, 3, '#ffe066'); break; }
        if (d < 90) { c.vx += dx / d * 900 * dt; c.vy += dy / d * 900 * dt; } }
    }
    this.drops = this.drops.filter(c => !c.got);
    this.enemies = this.enemies.filter(e => !e.dead);
    if (this.state === 'over' || this.state === 'cleared') this.endT += dt;
    // knocked out: wake up at home
    if (this.state === 'over' && this.endT > 1.2 && this.players.some(p => p.atkEdge)) { this.travel('house', 'start'); return; }
    // room cleared: walk out through the bottom door to go back to the meadow
    if (this.state === 'cleared' && this.players.some(p => !p.down && p.x > 444 && p.x < 516 && p.y > FB - 20)) this.travel('meadow', 'dungeon');
  }
}

// Keep a hamster inside an area's bounds and out of its solids (circles and boxes).
function collide(o, A) {
  const b = A.bounds; o.x = clamp(o.x, b.x0, b.x1); o.y = clamp(o.y, b.y0, b.y1);
  for (const s of A.solids) {
    if (s.r) { const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy) || .01, m = o.r + s.r; if (d < m) { o.x = s.x + dx / d * m; o.y = s.y + dy / d * m; } continue; }
    const cx = clamp(o.x, s.x, s.x + s.w), cy = clamp(o.y, s.y, s.y + s.h), dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
    if (d < o.r) {
      if (d > .01) { o.x = cx + dx / d * o.r; o.y = cy + dy / d * o.r; }
      else { const l = o.x - s.x, rgt = s.x + s.w - o.x, t = o.y - s.y, bt = s.y + s.h - o.y, m = Math.min(l, rgt, t, bt);   // inside: leave by the nearest side
        if (m === l) o.x = s.x - o.r; else if (m === rgt) o.x = s.x + s.w + o.r; else if (m === t) o.y = s.y - o.r; else o.y = s.y + s.h + o.r; }
    }
  }
}
