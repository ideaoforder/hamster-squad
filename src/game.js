// The game's rules as plain data and logic: players, areas and travel, classes, monsters, combat, pickups.
// Areas: the house, the meadow and the four regions are calm places to walk (src/areas.js, src/regions.js);
// 'dungeon' is a region's floor of rooms
// (src/dungeon.js) walked one screen at a time, Zelda-style: doors shut until the room's monsters are beaten.
// state: 'title', 'town' (in a calm area), or in the dungeon 'play' and 'over'.
// Nothing here draws. Scenes read this state and turn it into sprites (src/scenes/room.js, hud.js).
import {FL, FR, FT, FB, CLASSES, ORDER} from './config.js';
import {REGIONS} from './regions.js';
import {makeDungeon, roomSolids, roomPits, etype, DIRS, OPP, LANE, TS, dungeonProgress, applyProgress} from './dungeon.js';
import {read, deviceIds, wantsJoin, touch, pausePressed} from './input.js';
import {stepWardrobe, newMenu, lookFor, saveLooks} from './wardrobe.js';
import {AREAS, buildWorld} from './areas.js';
import {breakable} from './props.js';
import {ITEMS, BUFFS, newShop, stepShop} from './shop.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const TAU = Math.PI * 2;
// Day and night: DAY seconds of daylight, then NIGHT of dark, fading over FADE at dusk and dawn.
// At night werewolves are out in the meadow and the regions: some of the locals turn into one.
export const DAY = 180, NIGHT = 90, FADE = 12;
const WOLF_LINES = ['Huh? Where am I?', 'Why am I so hairy...? Oh. Sorry!', 'I had the strangest dream...', 'Did I bite anybody? I did not, right?', 'Thank you! I feel much better.'];
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };

export class Game {
  constructor() {
    this.time = 0; this.state = 'title'; this.area = 'house'; this.coins = load('dungeon-hamsters-coins', 0);
    this.spawnT = 0; this.queue = []; this.banner = {text: '', t: 0}; this.endT = 0;
    this.players = []; this.enemies = []; this.projs = []; this.fx = []; this.drops = [];
    this.shakeReq = 0; this.paused = false;
    this.dungeon = null; this.room = null; this.solids = []; this.roomSeq = 0; this.portal = null; this.speech = null;
    this.beaten = load('dungeon-hamsters-beaten', []);   // regions whose boss is beaten
    // the world's seed: made when a game starts and kept, so the meadow, regions and dungeons stay put
    this.world = load('dungeon-hamsters-world', 0) || Math.floor(Math.random() * 1e9) + 1;
    save('dungeon-hamsters-world', this.world); buildWorld(this.world);
    this.newWorldT = 0; this.wantNewWorld = false;
    this.progress = load('dungeon-hamsters-progress', {});   // each dungeon's rooms, doors, keys and chests
    this.clock = 20; this.cured = new Set(); this.lastNight = false; this.townKO = 0;   // day and night
  }
  dayT() { return this.clock % (DAY + NIGHT); }
  isNight() { return this.dayT() >= DAY; }
  nightNo() { return Math.floor(this.clock / (DAY + NIGHT)); }
  // How dark it is, 0 (day) to 1 (night): it gets dark over the end of the day and light over the end of the night.
  darkness() { const t = this.dayT(); return t < DAY ? Math.max(0, (t - (DAY - FADE)) / FADE) : Math.min(1, (DAY + NIGHT - t) / FADE); }
  // Who turns tonight in this area: about half the locals (not the shopkeepers), the same ones all night.
  wolvesTonight(A) {
    const locals = (A.npcs || []).filter(n => !n.at); if (!locals.length || A.id === 'house') return [];
    let h = (this.world ^ (this.nightNo() * 2654435761) ^ A.id.length * 40503) >>> 0;
    const r = () => { h = (h * 1103515245 + 12345) >>> 0; return h / 4294967296; };
    const pick = locals.map(n => [r(), n]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    return pick.slice(0, Math.max(1, Math.round(locals.length / 2)));
  }
  // The play field: a dungeon room's floor, or the area's bounds.
  field() {
    if (this.area === 'dungeon') return {x0: FL, x1: FR, y0: FT, y1: FB, solids: this.solids};
    const A = AREAS[this.area]; return {...A.bounds, solids: A.solids};
  }
  // Coins and what's in everyone's bag, kept between visits.
  saveStuff() {
    save('dungeon-hamsters-coins', this.coins);
    const b = load('dungeon-hamsters-bags', []), u = load('dungeon-hamsters-upgrades', []);
    for (const p of this.players) { b[p.slot] = p.bag; u[p.slot] = p.upgrades; }
    save('dungeon-hamsters-bags', b); save('dungeon-hamsters-upgrades', u);
  }
  busy(p) { return p.menu.open || p.shop.open; }   // in the wardrobe or the shop: not walking about
  // Hearts: everyone starts with 4 and gains one for each boss beaten, up to 8.
  maxHearts() { return Math.min(8, 4 + Object.keys(REGIONS).filter(id => this.beaten.includes(id)).length); }
  // Upgrades bought at the workshop, per player: weapon (damage), armor (less damage taken), special (recharges faster).
  up(p, k) { return (p.upgrades && p.upgrades[k]) || 0; }
  spCd(p) { return CLASSES[p.cls].spCd * [1, .85, .7, .55][this.up(p, 'special')]; }
  allBossesBeaten() { return Object.keys(REGIONS).every(id => this.beaten.includes(id)); }
  // Remember what's been done in this dungeon (not the Shifting Cave, which is new every time).
  saveProgress() {
    const D = this.dungeon; if (!D || D.region === 'mystery') return;
    this.progress[D.region] = dungeonProgress(D); save('dungeon-hamsters-progress', this.progress);
  }
  // Start over in a new world (held from the pause screen). Outfits are kept; beaten bosses are not.
  newWorld() {
    save('dungeon-hamsters-world', Math.floor(Math.random() * 1e9) + 1); save('dungeon-hamsters-beaten', []); save('dungeon-hamsters-progress', {});
    save('dungeon-hamsters-coins', 0); save('dungeon-hamsters-bags', []); save('dungeon-hamsters-upgrades', []);
    this.wantNewWorld = true;   // the HUD reloads the page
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
    const slot = P.length, look = lookFor(slot), sp = this.spawnPoint(slot), hearts = this.maxHearts();
    const bags = load('dungeon-hamsters-bags', []);
    P.push({dev, slot, ...JSON.parse(JSON.stringify(look)), menu: newMenu(), shop: newShop(), bag: (bags[slot] || []).filter(id => ITEMS[id]), buffs: {}, actName: null, actT: 0,
      upgrades: load('dungeon-hamsters-upgrades', [])[slot] || {}, classLocked: false,
      x: sp[0], y: sp[1], r: 16, hp: hearts, maxHp: hearts, face: Math.PI / 2, atkT: 0, spT: 0, inv: 1, down: false, revive: 0,
      spin: 0, spinTick: 0, ram: 0, rdx: 0, rdy: 0, hitSet: null, walk: 0, moving: false,
      prev: {atk: true, sp: true, swap: true, item: true}, atkEdge: false});
    this.poof(sp[0], sp[1]);
    if (this.state === 'title') { this.state = 'town'; this.banner = {text: 'Welcome home!', t: 2.2}; }
  }
  // Changing class: only after you've been knocked out (while you're down, or back home after), or before
  // your first trip into a dungeon.
  swapClass(p) {
    if (p.classLocked && !p.down) { if (!(p.lockNagT > this.time)) { p.lockNagT = this.time + 2;
      const t = 'Change class after you get knocked out'; this.state === 'town' ? this.banner = {text: t, t: 1.8} : this.floatText(p.x, p.y - 80, t, '#ffffff'); } return; }
    const taken = this.players.filter(q => q !== p).map(q => q.cls), i = ORDER.indexOf(p.cls);
    for (let k = 1; k < 4; k++) {
      const c = ORDER[(i + k) % 4];
      if (!taken.includes(c)) {
        const R = window.HamsterRig, matched = R.SLOTS.every(sl => (p.gear[sl] || null) === (R.outfit(p.cls)[sl] || null));
        p.gear = matched ? R.outfit(c) : {...p.gear, weapon: R.CLASS_WEAPON[c]};   // a mixed outfit stays; only the weapon changes
        p.cls = c;
        p.spT = 0; p.spin = 0; p.ram = 0; this.poof(p.x, p.y); return;
      }
    }
  }

  // ---------- areas and travel ----------
  spawnPoint(slot, entry) {
    const A = AREAS[this.area], [x, y] = A.entries[entry || 'start'] || Object.values(A.entries)[0];
    return [x + [-30, 30, -30, 30][slot], y + [-14, -14, 26, 26][slot]];
  }
  // The whole party goes together. Arriving heals everyone; going to the dungeon makes a new one.
  travel(to, entry) {
    this.area = to; this.townKO = 0; this.enemies = []; this.projs = []; this.drops = []; this.fx = []; this.queue = []; this.speech = null; this.saveStuff();
    for (const p of this.players) {
      const C = CLASSES[p.cls];
      const wasDown = p.down || this.state === 'over', hearts = this.maxHearts();
      if (to === 'dungeon') p.classLocked = true; else if (wasDown) p.classLocked = false;
      Object.assign(p, {hp: hearts, maxHp: hearts, down: false, revive: 0, inv: 1, spin: 0, ram: 0, actName: null, prev: {atk: true, sp: true, swap: true}});
      p.menu.open = false; p.shop.open = false; p.buffs = {};
    }
    if (to === 'dungeon') {   // entry: the region whose dungeon this is
      // a region's dungeon is the same every visit in this world; the Shifting Cave is new each time
      const seed = entry === 'mystery' ? Math.floor(Math.random() * 1e9) : this.world + 7919 * (entry === 'final' ? 9 : Object.keys(REGIONS).indexOf(entry) + 1);
      this.dungeon = makeDungeon(seed, entry); this.state = 'play'; this.portal = null;
      if (entry !== 'mystery') applyProgress(this.dungeon, this.progress[entry]);   // pick up where you left off
      this.enterRoom(this.dungeon.rooms.get(this.dungeon.start), 'down');
      this.banner = {text: entry === 'mystery' ? 'The Shifting Cave' : entry === 'final' ? 'The Last Dungeon' : this.dungeon.look.name + ' Dungeon', t: 1.8};
    } else {
      this.state = 'town'; this.dungeon = this.room = null;
      const name = to !== 'house' && AREAS[to].name; this.banner = {text: name || '', t: name ? 1.8 : 0};
      for (const p of this.players) [p.x, p.y] = this.spawnPoint(p.slot, entry);
    }
  }

  // ---------- dungeon rooms ----------
  // Step into a room; the party appears just inside the door on `side`.
  enterRoom(room, side) {
    for (const c of this.drops) if (!c.heart) this.coins++;   // coins left on the floor come along
    this.room = room; this.roomSeq++;
    this.enemies = []; this.projs = []; this.drops = []; this.fx = []; this.queue = [];
    this.solids = roomSolids(room); this.pits = roomPits(room);
    this.portal = room.kind === 'boss' && room.cleared ? {x: 480, y: 300} : null;   // the way home, once the boss is beaten
    if (!room.visited) { room.visited = true; this.saveProgress(); }
    const mid = {up: [480, FT + 40], down: [480, FB - 30], left: [FL + 40, 300], right: [FR - 40, 300]}[side];
    for (const p of this.players) {
      const a = p.slot % 2 ? 1 : -1, b = p.slot >> 1;
      p.x = mid[0] + (side === 'up' || side === 'down' ? a * 30 : (side === 'left' ? 1 : -1) * b * 40);
      p.y = mid[1] + (side === 'left' || side === 'right' ? a * 28 : (side === 'up' ? 1 : -1) * b * 40);
      p.inv = Math.max(p.inv, .6); p.spin = 0; p.ram = 0;
    }
    if (!room.cleared) {
      const list = [...room.enemies], pool = room.pool;
      for (let k = 1; k < this.players.length; k++) list.push(pool[Math.floor(Math.random() * pool.length)]);   // more hamsters, more monsters
      this.queue = list.map(t => ({type: t, t: .25})); this.spawnT = .6;
      if (room.kind === 'boss') this.banner = {text: room.oneAtATime ? 'All four bosses!' : etype(room.enemies[0]).name + '!', t: 2};
    }
  }
  // Somewhere on the floor for a monster to pop in: not on a prop, not on top of a hamster.
  spawnSpot(type) {
    if (etype(type).boss) return [480, 230];
    for (let k = 0; k < 60; k++) {
      const x = TS * (1.5 + Math.floor(Math.random() * 18)), y = TS * (3 + Math.floor(Math.random() * 7)) + 30;
      if (this.solids.concat(this.pits).some(s => x > s.x - 20 && x < s.x + s.w + 20 && y > s.y - 20 && y < s.y + s.h + 30)) continue;
      if (this.players.some(p => Math.hypot(p.x - x, p.y - y) < 230)) continue;
      return [x, y];
    }
    return [480, 230];
  }
  roomCleared() {
    const r = this.room; r.cleared = true; this.saveProgress();
    this.banner = {text: r.kind === 'boss' ? 'You beat the dungeon!' : 'Room cleared!', t: r.kind === 'boss' ? 3 : 1.2};
    if (r.chest) { r.chestShown = true; this.solids = roomSolids(r); this.poof(r.chest.x, r.chest.y); this.sparks(r.chest.x, r.chest.y - 20, 16, '#ffe066'); }
    if (r.item) { r.item.shown = true; this.poof(r.item.x, r.item.y); this.sparks(r.item.x, r.item.y - 20, 16, '#ffe066'); this.banner = {text: 'A key appeared!', t: 1.4}; }
    if (r.kind === 'boss' && this.dungeon.region === 'final') this.banner = {text: 'You saved the world!', t: 5};
    if (r.kind === 'boss') {
      this.portal = {x: 480, y: 300};
      if (this.dungeon.region === 'final' && !this.beaten.includes('final')) { this.beaten.push('final'); save('dungeon-hamsters-beaten', this.beaten); }
      if (REGIONS[this.dungeon.region] && !this.beaten.includes(this.dungeon.region)) {
        const before = this.maxHearts(); this.beaten.push(this.dungeon.region); save('dungeon-hamsters-beaten', this.beaten);
        if (this.maxHearts() > before) {   // a boss beaten: everyone gets another heart
          for (const p of this.players) { p.maxHp = this.maxHearts(); p.hp = p.maxHp; }
          this.floatText(480, 230, 'Everyone gets another heart!', '#ff8a9a');
        }
      }
      this.sparks(480, 280, 30, '#ffe066'); this.shake(5);
    }
  }
  openChest(r) {
    r.chest.open = true; this.saveProgress();
    if (r.chest.gives === 'bigkey') {   // the Big Key, for the boss door
      this.dungeon.bigKey = true; this.banner = {text: 'You got the Big Key!', t: 2.2};
      this.sparks(r.chest.x, r.chest.y - 30, 30, '#ff6b6b'); this.floatText(r.chest.x, r.chest.y - 70, 'Opens the boss door', '#ffd23f'); return;
    }
    this.banner = {text: 'Treasure!', t: 1.6};
    for (let i = 0; i < 15; i++) this.drops.push({x: r.chest.x, y: r.chest.y + 10, vx: rnd(-200, 200), vy: rnd(20, 200), t: 0});
    for (const p of this.players) { if (p.down) { p.down = false; p.revive = 0; } p.hp = p.maxHp; }
    this.sparks(r.chest.x, r.chest.y - 20, 24, '#ffe066'); this.floatText(r.chest.x, r.chest.y - 60, 'Everyone healed!', '#9effa0');
  }
  // Open a locked door, from both sides.
  unlock(room, d, text) {
    const D = this.dungeon, n = D.rooms.get(D.key(room.gx + DIRS[d][0], room.gy + DIRS[d][1]));
    room.doors[d] = true; (room.unlocked = room.unlocked || {})[d] = true;
    if (n) { n.doors[OPP[d]] = true; (n.unlocked = n.unlocked || {})[OPP[d]] = true; }
    const [a, b] = LANE[d], x = d === 'left' ? FL - 10 : d === 'right' ? FR + 10 : (a + b) / 2, y = d === 'up' ? FT - 20 : d === 'down' ? FB + 10 : (a + b) / 2 + 20;
    this.sparks(x, y, 22, '#ffd23f'); this.banner = {text, t: 1.4};
    this.doorsChanged = (this.doorsChanged || 0) + 1;   // the room repaints
    this.saveProgress();
  }
  // Through a door: the start room's bottom door goes back outside.
  leaveRoom(dir) {
    const r = this.room, D = this.dungeon;
    if (r.doors[dir] === 'exit') { this.travel(D.home.area, D.home.entry); return; }
    const next = D.rooms.get(D.key(r.gx + DIRS[dir][0], r.gy + DIRS[dir][1]));
    if (next) this.enterRoom(next, OPP[dir]);
  }

  // Walking around a calm area: bump into things, open the wardrobe, go through doors.
  // Returns true if the party left.
  updateTown(dt) {
    const A = AREAS[this.area], fighting = this.enemies.length > 0;   // werewolves about: attacks are real
    if (this.townKO > 0 && (this.townKO -= dt) <= 0) { this.travel('house', 'start'); this.banner = {text: 'Everyone woke up at home', t: 2}; return true; }
    for (const p of this.players) if (!this.busy(p)) this.updatePlayer(p, dt, fighting);
    const P = this.players.filter(p => !this.busy(p) && !p.down);
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, m = a.r + b.r;
      if (d < m) { const o = (m - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; b.x += dx / d * o; b.y += dy / d * o; }
    }
    for (const p of P) {
      collide(p, A);
      p.near = A.interact.find(i => !(i.npc && i.npc.wolf) && Math.hypot(i.x - p.x, i.y - p.y) < i.r) || null;
      if (p.near && p.atkEdge && p.near.kind === 'wardrobe') { p.menu = {...newMenu(), open: true}; p.actName = null; }
      if (p.near && p.atkEdge && (p.near.kind === 'shop' || p.near.kind === 'smith')) { p.shop = {...newShop(p.near.kind), open: true}; p.actName = null; }
      if (p.near && p.atkEdge && p.near.kind === 'talk') {   // talking: each press, their next line
        const n = p.near.npc, again = this.speech && this.speech.npc === n;
        if (again && this.speech.text && this.speech.t > 2.5) continue;   // just turned back from a werewolf: let them finish
        this.speech = {npc: n, i: again ? (this.speech.i + 1) % n.lines.length : 0, t: 6, by: p};
      }
    }
    // the speech bubble goes when it's been up a while or whoever started it walks off
    if (this.speech) { const s = this.speech; s.t -= dt; if (s.t <= 0 || Math.hypot(s.by.x - s.npc.x, s.by.y - s.npc.y) > 170) this.speech = null; }
    for (const ex of A.exits) {
      const p = P.find(p => p.x > ex.x && p.x < ex.x + ex.w && p.y > ex.y && p.y < ex.y + ex.h); if (!p) continue;
      if (ex.sealed && !this.allBossesBeaten()) {   // the Last Dungeon's gate: shut until all four bosses are beaten
        p.y = ex.y + ex.h + 6;
        if (!(this.lockNagT > this.time)) { this.lockNagT = this.time + 2; const n = Object.keys(REGIONS).filter(id => this.beaten.includes(id)).length;
          this.banner = {text: `Sealed! Beat all four bosses (${n}/4)`, t: 2}; }
        continue;
      }
      this.travel(ex.to, ex.entry); return true;
    }
    return false;
  }

  spawnEnemy(type, x, y) {
    const T = etype(type);
    this.enemies.push({type, x, y, r: T.r, hp: T.hp, maxHp: T.hp, kx: 0, ky: 0, flash: 0, atkCd: rnd(.6, 1.3), windup: 0, windMax: 1,
      spawn: .5, face: 1, walk: 0, strafe: Math.random() < .5 ? 1 : -1, aimX: 1, aimY: 0, dead: false,
      vx: 0, vy: 0, mvx: 0, mvy: 1, hopT: 0, rest: rnd(.3, 1), dashT: 0, lift: 0, t: rnd(0, 6),
      mode: null, modeT: 0, stun: 0, ang: rnd(0, 6), sumT: 5, tele: null, teleLen: 0, teleR: 0, teleOff: 0, tx: x, ty: y});
    this.poof(x, y);
  }
  // Height of a monster's middle above its feet (projectiles aim there).
  bodyY(e) { return e.y - etype(e.type).h * .45 - e.lift; }

  // ---------- combat ----------
  shoot(x, y, a, spd, dmg, team, kind, life) { this.projs.push({x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, team, kind, life: life || 1, r: kind === 'orb' ? 8 : 4, by: team === 'p' ? this.attacker : null}); }
  damageEnemy(e, dmg, sx, sy, kb) {
    if (e.dead || e.spawn > 0) return;
    const by = this.attacker;
    if (by && by.buffs['strength-potion']) dmg *= 2;
    if (by) dmg *= [1, 1.25, 1.5, 2][this.up(by, 'weapon')];
    e.hp -= dmg; e.flash = .12;
    const T = etype(e.type), dx = e.x - sx, dy = e.y - sy, d = Math.hypot(dx, dy) || 1;
    e.kx += dx / d * kb / T.mass; e.ky += dy / d * kb / T.mass;
    if (dmg >= (T.boss ? 5 : 2)) { e.windup = 0; e.dashT = 0; }
    this.floatText(e.x, e.y - T.h - 14, dmg, '#ffe066');
    this.sparks(e.x, this.bodyY(e), 5, '#fff2a8');
    if (e.hp <= 0) {
      e.dead = true; this.sparks(e.x, this.bodyY(e), 16, '#ffb347'); this.poof(e.x, e.y);
      const n = T.coins + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) this.drops.push({x: e.x, y: e.y, vx: rnd(-90, 90), vy: rnd(-90, 90), t: 0});
      if (T.boss) this.shake(8);
      if (e.npc) this.cure(e, by);
      if (by && by.buffs['red-moon-fruit'] && by.hp < by.maxHp) { by.hp++; this.floatText(by.x, by.y - 70, '+1', '#ff8a9a'); this.sparks(by.x, by.y - 30, 8, '#ff5a6e'); }
    }
  }
  hitCircle(x, y, R, dmg, kb) { for (const e of this.enemies) if (Math.hypot(e.x - x, e.y - y) < R + e.r) this.damageEnemy(e, dmg, x, y, kb); this.smashAt(x, y, R); }
  // Smash breakable props (crates, barrels, pots) within R of a point; some drop a coin or a heart.
  smashAt(x, y, R, test) {
    const room = this.area === 'dungeon' && this.room; if (!room) return;
    let any = false;
    for (const p of room.props) {
      if (p.broken || !breakable(p.kind)) continue;
      const px = p.c * TS + 24, py = p.r * TS + 30;
      if (Math.hypot(px - x, py - y) > R + 20 || (test && !test(px, py))) continue;
      p.broken = true; any = true;
      this.sparks(px, py - 16, 14, p.kind === 'pot' ? '#e08a5a' : '#c48a4a'); this.poof(px, py);
      const roll = Math.random();
      if (roll < .3) this.drops.push({x: px, y: py, vx: rnd(-60, 60), vy: rnd(20, 80), t: 0});
      else if (roll < .45) this.drops.push({x: px, y: py, vx: rnd(-40, 40), vy: rnd(20, 60), t: 0, heart: true});
    }
    if (any) { this.solids = roomSolids(room); this.saveProgress(); }
  }
  meleeArc(p, R, arc, dmg, kb) {
    this.smashAt(p.x, p.y, R, (px, py) => Math.hypot(px - p.x, py - p.y) < p.r + 30 || angDiff(Math.atan2(py - p.y, px - p.x), p.face) < arc / 2);
    for (const e of this.enemies) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d < R + e.r && (d < p.r + e.r + 4 || angDiff(Math.atan2(dy, dx), p.face) < arc / 2)) this.damageEnemy(e, dmg, p.x, p.y, kb); }
  }
  hurtPlayer(p, dmg) {
    if (p.inv > 0 || p.down || !(this.state === 'play' || this.state === 'town') || this.busy(p) || p.buffs['balloon-fruit']) return;
    // armour: the class's, then each workshop level; what's left is rounded to half hearts (at least half)
    dmg = Math.max(.5, Math.round(dmg * CLASSES[p.cls].armor * Math.pow(.8, this.up(p, 'armor')) * 2) / 2);
    p.hp -= dmg; p.inv = 1; p.actName = 'hurt'; p.actT = 0; this.shake(3);
    this.floatText(p.x, p.y - 60, dmg === .5 ? '-½' : '-' + (dmg % 1 ? Math.floor(dmg) + '½' : dmg), '#ff6b6b'); this.sparks(p.x, p.y - 20, 6, '#ff9b9b');
    if (p.hp <= 0) {
      p.hp = 0; p.down = true; p.spin = 0; p.ram = 0; p.classLocked = false;   // knocked out: free to change class
      if (this.players.every(q => q.down)) {
        if (this.state === 'town') { this.townKO = 2.5; this.banner = {text: 'Knocked out!', t: 2.5}; }   // out at night: wake up at home
        else { this.state = 'over'; this.endT = 0; this.banner = {text: '', t: 0}; }
      }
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
    const spEdge = inp.sp && !p.prev.sp, swEdge = inp.swap && !p.prev.swap, itemEdge = inp.item && !p.prev.item;
    p.prev = {atk: inp.atk, sp: inp.sp, swap: inp.swap, item: inp.item};
    p.atkT -= dt; p.spT -= dt; p.inv -= dt;
    for (const k of Object.keys(p.buffs)) { p.buffs[k] -= dt; if (p.buffs[k] <= 0) delete p.buffs[k]; }
    if (p.buffs['magic-fruit']) p.spT = Math.min(p.spT, 0);   // the Magic Fruit: special always ready
    if (itemEdge && !p.down) this.useItem(p, combat);
    if (p.actName) { p.actT += dt; if (p.actT > (p.actName === 'attack' ? .3 : .45)) p.actName = null; }
    if (swEdge) this.swapClass(p);   // (works while you're down: that's when you may change class)
    if (p.down) return;
    this.attacker = p;   // whose hits these are (strength, the Red Moon Fruit)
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
      this.smashAt(p.x, p.y, p.r + 10);
    } else { const sp = C.speed * (p.spin > 0 ? .6 : 1) * (p.buffs['balloon-fruit'] ? 1.25 : 1); p.x += mx * sp * dt; p.y += my * sp * dt; }
    if (p.spin > 0) { p.spin -= dt; p.spinTick -= dt; if (p.spinTick <= 0) { p.spinTick = .14; this.hitCircle(p.x, p.y, 74, 1, 240); } }
    if (inp.atk && p.atkT <= 0 && p.ram <= 0 && p.spin <= 0 && !(this.state === 'town' && p.near && p.near.kind !== 'talk')) { p.atkT = C.atkCd; this.attack(p); }
    if (spEdge && p.spT <= 0 && p.ram <= 0) { p.spT = this.spCd(p); this.special(p); }
    this.attacker = null;
  }
  // Use the first thing in a player's bag (src/shop.js). Some only make sense in a dungeon.
  useItem(p, combat) {
    const id = p.bag[0]; if (!id) return;
    const say = (text, col) => combat ? this.floatText(p.x, p.y - 80, text, col || '#ffd23f') : (this.banner = {text, t: 1.4});
    const done = (text, col) => { p.bag.shift(); this.saveStuff(); say(text, col); };
    if (id === 'health-potion') {
      if (p.hp >= p.maxHp) { say('Already healthy!', '#ffffff'); return; }
      p.hp = p.maxHp; this.sparks(p.x, p.y - 30, 16, '#ff8a9a'); done('Healed!', '#ff8a9a'); return;
    }
    if (!combat) { say('Save that for a dungeon!'); return; }
    if (BUFFS[id]) { p.buffs[id] = BUFFS[id]; this.sparks(p.x, p.y - 30, 18, {'strength-potion': '#6fa8ff', 'red-moon-fruit': '#ff5a6e', 'balloon-fruit': '#ff9ad5', 'magic-fruit': '#c08cff'}[id]); done(ITEMS[id].name + '!'); return; }
    if (id === 'sun-fruit') {   // a ring of sun-fire
      this.addFx({t: 'ring', x: p.x, y: p.y - 10, R: 230, life: .55, max: .55, hit: new Set()}); this.shake(6); done('Sun burst!', '#ffd23f'); return;
    }
    if (id === 'cold-fruit') {  // freeze the room
      for (const e of this.enemies) { e.frozen = etype(e.type).boss ? 2.5 : 5; this.sparks(e.x, this.bodyY(e), 6, '#bfe6ff'); }
      done('Brrr! Frozen!', '#bfe6ff'); return;
    }
    if (id === 'poison-potion') {   // a poison cloud ahead of you
      const f = this.field(), x = clamp(p.x + Math.cos(p.face) * 140, f.x0 + 40, f.x1 - 40), y = clamp(p.y + Math.sin(p.face) * 140, f.y0 + 30, f.y1 - 10);
      this.addFx({t: 'cloud', x, y, R: 85, life: 4.5, max: 4.5, tick: 0, by: p}); done('Poison!', '#9be07a'); return;
    }
  }
  nearestPlayer(e) { let best = null, bd = 1e9; for (const p of this.players) { if (p.down) continue; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = p; } } return best; }
  updateEnemy(e, dt) {
    const T = etype(e.type);
    e.flash -= dt; e.atkCd -= dt; e.t += dt;
    e.x += e.kx * dt; e.y += e.ky * dt; const f = Math.exp(-9 * dt); e.kx *= f; e.ky *= f;
    if (e.spawn > 0) { e.spawn -= dt; return; }
    if (e.frozen > 0) { e.frozen -= dt; e.windup = 0; e.dashT = 0; return; }   // the Cold Fruit
    const tg = this.nearestPlayer(e);
    if (!tg) return;
    const dx = tg.x - e.x, dy = tg.y - e.y, d = Math.hypot(dx, dy) || 1;
    const move = (vx, vy) => { e.x += vx * dt; e.y += vy * dt; e.walk += dt * 9; e.mvx = vx; e.mvy = vy; if (Math.abs(vx) > 5) e.face = vx < 0 ? -1 : 1; };
    if (e.windup <= 0 && e.dashT <= 0) e.face = dx < 0 ? -1 : 1;
    if (e.npc && d > 430 && e.windup <= 0) {   // a werewolf out in an area prowls around its spot until someone comes close
      const hx = e.npc.x + Math.cos(e.t * .5) * 70 - e.x, hy = e.npc.y + Math.sin(e.t * .5) * 35 - e.y, hd = Math.hypot(hx, hy) || 1;
      if (hd > 6) move(hx / hd * 60, hy / hd * 60);
      return;
    }
    switch (T.ai) {
      case 'chase': {   // straight at you, a little wobbly
        const w = Math.sin(e.t * 5) * .5; move((dx / d - dy / d * w) * T.speed, (dy / d + dx / d * w) * T.speed); break;
      }
      case 'hop': {     // sits, then bounces at you
        if (e.hopT > 0) { e.hopT -= dt; move(e.vx, e.vy); e.lift = Math.sin(Math.PI * Math.max(0, e.hopT) / .4) * 22; }
        else { e.lift = 0; e.rest -= dt; if (e.rest <= 0) { e.hopT = .4; e.rest = rnd(.5, 1.1); const s = Math.min(T.speed, d / .4); e.vx = dx / d * s; e.vy = dy / d * s; } }
        break;
      }
      case 'flutter': { // swoops about, roughly towards you
        e.vx += (dx / d * T.speed - e.vx) * 1.8 * dt + rnd(-1, 1) * 900 * dt; e.vy += (dy / d * T.speed - e.vy) * 1.8 * dt + rnd(-1, 1) * 900 * dt;
        const v = Math.hypot(e.vx, e.vy); if (v > T.speed * 1.4) { e.vx *= T.speed * 1.4 / v; e.vy *= T.speed * 1.4 / v; }
        move(e.vx, e.vy); e.lift = 26 + Math.sin(e.t * 9) * 5; break;
      }
      case 'drift': {   // slow, floats through props
        move(dx / d * T.speed, dy / d * T.speed); e.lift = 12 + Math.sin(e.t * 2.5) * 6; break;
      }
      case 'dash': {    // creeps, crouches (watch the line), then darts
        if (e.dashT > 0) { e.dashT -= dt; move(e.aimX * T.speed, e.aimY * T.speed); }
        else if (e.windup > 0) { e.windup -= dt; if (e.windup <= 0) e.dashT = .32; }
        else { move(dx / d * 55, dy / d * 55); if (e.atkCd <= 0 && d < 340) { e.windup = e.windMax = .6; e.aimX = dx / d; e.aimY = dy / d; e.atkCd = 1.8; e.tele = 'line'; e.teleLen = 150; } }
        break;
      }
      case 'ranged': {  // keeps its distance and casts
        if (e.windup > 0) { e.windup -= dt; if (e.windup <= 0) { this.shoot(e.x, this.bodyY(e), Math.atan2(e.aimY, e.aimX), 250, 1, 'e', 'bolt', 2); e.atkCd = 2.2; } break; }
        const want = d > 300 ? 1 : d < 190 ? -1 : 0, sx = -dy / d, sy = dx / d;
        move((dx / d * want + sx * .6 * e.strafe) * T.speed, (dy / d * want + sy * .6 * e.strafe) * T.speed);
        if (Math.random() < dt * .4) e.strafe *= -1;
        if (e.atkCd <= 0 && d < 460) { e.windup = e.windMax = .55; e.aimX = dx / d; e.aimY = dy / d; e.tele = 'line'; e.teleLen = 400; }
        break;
      }
      default: {        // 'melee' and 'brute': walk up, wind up (watch the red circle), swing
        const brute = T.ai === 'brute', reach = brute ? 72 : 44;
        if (e.windup > 0) {
          e.windup -= dt;
          if (e.windup <= 0) {
            const R = brute ? 74 : 30, off = brute ? 44 : 28, sx = e.x + e.aimX * off, sy = e.y + e.aimY * off;
            for (const p of this.players) if (Math.hypot(p.x - sx, p.y - sy) < R + p.r) this.hurtPlayer(p, brute ? 2 : 1);
            if (brute) { this.shake(6); this.addFx({t: 'shock', x: sx, y: sy, R, life: .3, max: .3}); }
            else this.addFx({t: 'swoosh', x: e.x, y: e.y - 24, a: Math.atan2(e.aimY, e.aimX), r: 30, arc: 1.8, life: .15, max: .15, col: '#ffcf9e'});
            e.atkCd = brute ? 1.5 : 1.0;
          }
          break;
        }
        if (d > reach - 4) move(dx / d * T.speed, dy / d * T.speed);
        if (d < reach + 10 && e.atkCd <= 0) { e.windup = e.windMax = brute ? .8 : .45; e.aimX = dx / d; e.aimY = dy / d; e.tele = 'circle'; e.teleR = brute ? 74 : 30; e.teleOff = brute ? 44 : 28; }
        if (T.summons && (e.sumT -= dt) <= 0 && this.enemies.length < 5) {   // the Wendigo calls its bats
          e.sumT = 7; for (const s of [-1, 1]) this.spawnEnemy(T.summons, e.x + s * 60, e.y - 20);
          this.floatText(e.x, e.y - T.h - 20, 'Screech!', '#e6dcf5');
        }
        break;
      }
      case 'charge': {  // the Tikbaling: bells jingle (watch the line), then it gallops until it hits a wall
        if (e.dashT > 0) {
          e.dashT -= dt; move(e.aimX * T.speed, e.aimY * T.speed); e.walk += dt * 20;
          if (e.x < FL + e.r || e.x > FR - e.r || e.y < FT + 10 || e.y > FB - 6) { e.dashT = 0; e.stun = 1.4; this.shake(6); this.addFx({t: 'shock', x: e.x, y: e.y, R: 60, life: .3, max: .3}); }
        } else if (e.stun > 0) e.stun -= dt;
        else if (e.windup > 0) { e.windup -= dt; e.aimX = dx / d; e.aimY = dy / d; if (e.windup <= 0) e.dashT = 2.5; }
        else { move(dx / d * 60, dy / d * 60); if (e.atkCd <= 0) { e.windup = e.windMax = 1; e.aimX = dx / d; e.aimY = dy / d; e.tele = 'line'; e.teleLen = 1000; e.atkCd = 1.2;
          this.floatText(e.x, e.y - T.h - 20, 'Jingle!', '#ffd23f'); } }
        break;
      }
      case 'swoop': {   // Mothman: circles overhead, marks a spot, dives onto it, rests a moment
        if (e.mode === 'dive') {
          e.modeT -= dt; const k = Math.min(1, dt * 12); e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k; e.lift = 80 * Math.max(0, e.modeT) / .4;
          if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 1.2; e.lift = 0; this.shake(6); this.addFx({t: 'shock', x: e.x, y: e.y, R: 72, life: .3, max: .3});
            for (const p of this.players) if (Math.hypot(p.x - e.x, p.y - e.y) < 72 + p.r) this.hurtPlayer(p, 2); }
        } else if (e.mode === 'rest') { e.modeT -= dt; e.lift = 0; if (e.modeT <= 0) e.mode = null; }
        else {
          e.ang += dt * .9;
          const hx = (e.windup > 0 ? e.tx : tg.x + Math.cos(e.ang) * 200) - e.x, hy = (e.windup > 0 ? e.ty : tg.y + Math.sin(e.ang) * 120) - e.y, hd = Math.hypot(hx, hy) || 1, sp = Math.min(T.speed, hd * 2);
          move(hx / hd * sp, hy / hd * sp); e.lift = Math.min(80, e.lift + dt * 90) + Math.sin(e.t * 4) * 2;
          if (e.windup > 0) { e.windup -= dt; if (e.windup <= 0) { e.mode = 'dive'; e.modeT = .4; } }
          else if (e.atkCd <= 0) { e.windup = e.windMax = 1; e.tx = tg.x; e.ty = tg.y; e.tele = 'spot'; e.teleR = 72; e.atkCd = 3.4; }
        }
        break;
      }
      case 'pounce': {  // the Manticore: leaps onto a marked spot, or fans out tail spikes
        if (e.mode === 'leap') {
          e.modeT -= dt; const k = 1 - Math.max(0, e.modeT) / .6;
          e.x = e.sx + (e.tx - e.sx) * k; e.y = e.sy + (e.ty - e.sy) * k; e.lift = Math.sin(Math.PI * k) * 90;
          if (e.modeT <= 0) { e.mode = null; e.lift = 0; e.atkCd = 1.2; this.shake(7); this.addFx({t: 'shock', x: e.x, y: e.y, R: 76, life: .3, max: .3});
            for (const p of this.players) if (Math.hypot(p.x - e.x, p.y - e.y) < 76 + p.r) this.hurtPlayer(p, 2); }
        } else if (e.windup > 0) {
          e.windup -= dt;
          if (e.windup <= 0) {
            if (e.next === 'tail') { const a = Math.atan2(e.aimY, e.aimX); for (let i = -2; i <= 2; i++) this.shoot(e.x, this.bodyY(e), a + i * .24, 300, 1, 'e', 'earrow', 2.2); e.atkCd = 1.6; }
            else { e.mode = 'leap'; e.modeT = .6; e.sx = e.x; e.sy = e.y; }
          }
        } else {
          move(dx / d * T.speed, dy / d * T.speed);
          if (e.atkCd <= 0) {
            e.next = d > 240 && Math.random() < .6 ? 'tail' : 'leap';
            if (e.next === 'tail') { e.windup = e.windMax = .7; e.aimX = dx / d; e.aimY = dy / d; e.tele = 'fan'; e.teleLen = 300; }
            else { e.windup = e.windMax = .75; e.tx = clamp(tg.x, FL + 40, FR - 40); e.ty = clamp(tg.y, FT + 30, FB - 20); e.tele = 'spot'; e.teleR = 76; }
          }
        }
        break;
      }
    }
    if (T.touch) for (const p of this.players) if (!p.down && Math.hypot(p.x - e.x, p.y - e.y) < p.r + e.r - 2) this.hurtPlayer(p, T.touch);
  }
  // Keep someone on the room's floor and out of its props. Hamsters may step into an open doorway (only
  // when lined up with it: no sliding sideways into one from along the wall).
  confine(o, player) {
    if (this.area !== 'dungeon') {   // out in an area: its bounds and solids (flyers go over things)
      const A = AREAS[this.area], b = A.bounds;
      if (!player && etype(o.type).fly) { o.x = clamp(o.x, b.x0, b.x1); o.y = clamp(o.y, b.y0, b.y1); } else collide(o, A);
      return;
    }
    const r = this.room, fly = !player && etype(o.type).fly;
    const open = d => player && r.doors[d] && r.doors[d] !== 'lock' && r.doors[d] !== 'boss' && (r.cleared || r.doors[d] === 'exit');
    const [ux0, ux1] = LANE.up, [ly0, ly1] = LANE.left, m = o.r * .6;
    let x0 = FL + o.r, x1 = FR - o.r, y0 = FT + 8, y1 = FB - 4;
    if (o.y < FT + 8 && open('up') && o.x > ux0 && o.x < ux1) { y0 = FT - 60; x0 = ux0 + m; x1 = ux1 - m; }          // in the top doorway
    else if (o.y > FB - 4 && open('down') && o.x > ux0 && o.x < ux1) { y1 = FB + 60; x0 = ux0 + m; x1 = ux1 - m; }   // the bottom one
    else if (o.x < FL + o.r && open('left') && o.y > ly0 && o.y < ly1 + 10) { x0 = FL - 60; y0 = ly0 + 8; y1 = ly1 + 6; }
    else if (o.x > FR - o.r && open('right') && o.y > ly0 && o.y < ly1 + 10) { x1 = FR + 60; y0 = ly0 + 8; y1 = ly1 + 6; }
    else {   // on the floor: lined up with an open doorway, you can step into it
      if (o.x > ux0 + m && o.x < ux1 - m) { if (open('up')) y0 = FT - 60; if (open('down')) y1 = FB + 60; }
      if (o.y > ly0 + 8 && o.y < ly1 + 6) { if (open('left')) x0 = FL - 60; if (open('right')) x1 = FR + 60; }
    }
    o.x = clamp(o.x, x0, x1); o.y = clamp(o.y, y0, y1);
    if (!fly) boxes(o, this.solids.concat(this.pits || []));   // walkers stay out of pits too
  }
  separate() {
    const b = this.players.filter(p => !p.down).concat(this.enemies.filter(e => e.spawn <= 0));
    const mass = o => o.type ? etype(o.type).mass : 1.5;
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const A = b[i], B = b[j]; if (A.ram > 0 || B.ram > 0) continue;
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .01, m = A.r + B.r;
      if (d < m) { const ma = mass(A), mb = mass(B), o = m - d, wa = mb / (ma + mb), wb = ma / (ma + mb);
        A.x -= dx / d * o * wa; A.y -= dy / d * o * wa; B.x += dx / d * o * wb; B.y += dy / d * o * wb; }
    }
    for (const o of this.players) this.confine(o, true); for (const o of this.enemies) this.confine(o, false);
  }

  // Knocked-out hamsters get back up when a teammate stands by them for a moment.
  revives(dt) {
    for (const p of this.players) {
      if (!p.down) continue;
      const helper = this.players.some(q => !q.down && Math.hypot(q.x - p.x, q.y - p.y) < 52);
      p.revive = helper ? p.revive + dt : Math.max(0, p.revive - dt);
      if (p.revive >= 1.5) { p.down = false; p.revive = 0; p.hp = Math.ceil(p.maxHp / 2); p.classLocked = true; p.inv = 1.5; this.sparks(p.x, p.y - 20, 14, '#9effa0'); this.floatText(p.x, p.y - 64, 'Revived!', '#9effa0'); }
    }
  }
  // Monsters, shots, effects and pickups: the same in a dungeon room and out in an area at night.
  fight(dt) {
    const F = this.field();
    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.separate();
    for (const q of this.projs) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
      if (q.x < F.x0 || q.x > F.x1 || q.y < F.y0 - 30 || q.y > F.y1 || F.solids.some(b => q.x > b.x && q.x < b.x + b.w && q.y + 20 > b.y && q.y + 20 < b.y + b.h)) {
        if (q.team === 'p') this.smashAt(q.x, q.y + 20, 14);
        q.life = 0; this.sparks(q.x, q.y, 4, '#dddddd'); continue; }
      if (q.team === 'p') {
        for (const e of this.enemies) { if (e.dead || e.spawn > 0) continue;
          if ((this.attacker = q.by || null, true) && Math.hypot(e.x - q.x, this.bodyY(e) - q.y) < e.r + q.r + 6) { this.damageEnemy(e, q.dmg, q.x - q.vx * .05, q.y - q.vy * .05, q.kind === 'orb' ? 200 : 130); q.life = 0; if (q.kind === 'orb') this.sparks(q.x, q.y, 8, '#c99bff'); break; } }
      } else for (const p of this.players) { if (!p.down && Math.hypot(p.x - q.x, p.y - 20 - q.y) < p.r + q.r) { this.hurtPlayer(p, q.dmg); q.life = 0; break; } }
    }
    this.projs = this.projs.filter(q => q.life > 0); this.attacker = null;
    for (const f of this.fx) {
      f.life -= dt;
      if (f.t === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .9; f.vy *= .9; }
      if (f.t === 'text') f.y -= 40 * dt;
      if (f.t === 'cloud') { f.tick -= dt; if (f.tick <= 0) { f.tick = .45; this.attacker = f.by; for (const e of this.enemies) if (Math.hypot(e.x - f.x, e.y - f.y) < f.R + e.r) this.damageEnemy(e, 1, f.x, f.y, 0); this.attacker = null; } }
      if (f.t === 'ring') { const r = f.R * (1 - f.life / f.max); for (const e of this.enemies) if (!f.hit.has(e) && Math.hypot(e.x - f.x, e.y - f.y) < r + e.r) { f.hit.add(e); this.damageEnemy(e, 5, f.x, f.y, 420); } this.smashAt(f.x, f.y, r); }
    }
    this.fx = this.fx.filter(f => f.life > 0);
    for (const c of this.drops) {
      c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= Math.exp(-4 * dt); c.vy *= Math.exp(-4 * dt);
      c.x = clamp(c.x, F.x0 + 8, F.x1 - 8); c.y = clamp(c.y, F.y0 + 8, F.y1 - 6); boxes(c, F.solids, 6);
      if (c.t < .3) continue;
      for (const p of this.players) { if (p.down) continue; const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
        if (d < 18 && c.heart) { if (p.hp >= p.maxHp) continue; c.got = true; p.hp = Math.min(p.maxHp, p.hp + 1); this.sparks(c.x, c.y - 10, 8, '#ff8a9a'); this.floatText(p.x, p.y - 70, '+1', '#ff8a9a'); break; }
        if (d < 18) { c.got = true; this.coins++; this.sparks(c.x, c.y, 3, '#ffe066'); break; }
        if (d < 90 && !c.heart) { c.vx += dx / d * 900 * dt; c.vy += dy / d * 900 * dt; } }
    }
    this.drops = this.drops.filter(c => !c.got);
    this.enemies = this.enemies.filter(e => !e.dead);
  }
  // Night out in an area: the locals picked for tonight turn into werewolves (and back at dawn).
  night() {
    const A = AREAS[this.area], night = this.isNight();
    const wolves = night ? this.wolvesTonight(A).filter(n => !this.cured.has(this.nightNo() + ':' + n.name)) : [];
    for (const n of A.npcs || []) {
      if (n.at) continue;
      if (!night && n.home) { this.moveLocal(n, n.home[0], n.home[1]); n.home = null; }
      const turn = wolves.includes(n), e = this.enemies.find(e => e.npc === n);
      if (turn && !e) {
        this.spawnEnemy('werewolf', n.x, n.y); this.enemies[this.enemies.length - 1].npc = n;
        if (this.speech && this.speech.npc === n) this.speech = null;
      } else if (!turn && e) { e.dead = true; this.poof(e.x, e.y); this.sparks(e.x, e.y - 30, 10, '#ffe9a8'); }
      n.wolf = turn;
    }
  }
  // Move one of the locals (and the spot where you talk to them).
  moveLocal(n, x, y) {
    if (!n.home) n.home = [n.x, n.y];
    const i = AREAS[this.area].interact.find(i => i.npc === n); n.x = x; n.y = y; if (i) { i.x = x; i.y = y; }
  }
  // A werewolf beaten: back to their old self, a bit confused.
  cure(e, by) {
    const n = e.npc; n.wolf = false; this.cured.add(this.nightNo() + ':' + n.name);
    this.moveLocal(n, e.x, e.y);   // they wake up where they fell (and wander home in the morning)
    this.sparks(e.x, e.y - 30, 18, '#ffe9a8');
    const who = by && !by.down ? by : this.nearestPlayer(e) || this.players[0];
    if (who) this.speech = {npc: n, i: 0, text: WOLF_LINES[Math.floor(Math.random() * WOLF_LINES.length)], t: 4, by: who};
  }
  update(dt) {
    if (pausePressed() && ['play', 'over', 'town'].includes(this.state)) this.paused = !this.paused;
    if (this.paused) {   // hold special on the pause screen for a new world
      touch.tap = false;
      const held = this.players.some(p => { const i = read(p.dev); return i && i.sp; });
      this.newWorldT = held ? this.newWorldT + dt : 0;
      if (this.newWorldT > 2.5 && !this.wantNewWorld) this.newWorld();
      return;
    }
    this.time += dt;
    for (const id of deviceIds()) { if (this.players.some(p => p.dev === id)) continue; if (wantsJoin(id)) this.joinPlayer(id); }
    touch.tap = false;
    this.banner.t -= dt;
    if (this.state === 'title') return;
    this.clock += dt;
    if (this.isNight() !== this.lastNight) {   // dusk and dawn
      this.lastNight = this.isNight();
      if (this.state === 'town') this.banner = this.lastNight ? {text: this.area === 'house' ? 'Night falls...' : 'Night falls... werewolves are out!', t: 2.4} : {text: 'Good morning!', t: 2};
    }
    // the wardrobe: players dressing up don't move; closing it saves their look
    const closed = stepWardrobe(this.players.filter(p => p.menu.open), dt);
    if (closed.length) { saveLooks(this.players); for (const p of closed) { p.prev = {atk: true, sp: true, swap: true}; if (this.state === 'town') p.hp = p.maxHp = this.maxHearts(); } }
    const left = stepShop(this, this.players.filter(p => p.shop.open), dt);
    for (const p of left) p.prev = {atk: true, sp: true, swap: true, item: true};
    if (this.state === 'town') { if (this.updateTown(dt)) return; this.revives(dt); this.night(); this.fight(dt); return; }

    for (const p of this.players) this.updatePlayer(p, dt);
    this.revives(dt);
    const room = this.room;
    if (this.state === 'play' && !room.cleared) {
      if (this.spawnT > 0) this.spawnT -= dt;
      else if (this.queue.length && !(room.oneAtATime && this.enemies.length)) { this.queue[0].t -= dt; if (this.queue[0].t <= 0) {
        const t = this.queue.shift().type, [x, y] = this.spawnSpot(t); this.spawnEnemy(t, x, y);
        if (room.oneAtATime) { const e = this.enemies[this.enemies.length - 1]; e.hp = e.maxHp = Math.round(e.maxHp * .7); this.banner = {text: etype(t).name + '!', t: 1.6}; }   // the boss rush: one at a time, a bit weaker
      } }
      else if (!this.enemies.length) this.roomCleared();
    }
    this.fight(dt);
    if (this.state === 'over') this.endT += dt;
    // knocked out: wake up at home
    if (this.state === 'over' && this.endT > 1.2 && this.players.some(p => p.atkEdge)) { this.travel('house', 'start'); return; }
    if (this.state !== 'play') return;
    const up = this.players.filter(p => !p.down);
    // the treasure chest: walk up and press attack
    if (room.chest && room.chestShown && !room.chest.open && up.some(p => p.atkEdge && Math.hypot(p.x - room.chest.x, p.y - room.chest.y) < 70)) this.openChest(room);
    // the way home after the boss
    if (this.portal && up.some(p => Math.hypot(p.x - this.portal.x, p.y - this.portal.y) < 34)) { this.travel(this.dungeon.home.area, this.dungeon.home.entry); return; }
    // keys lying on the floor
    const it = room.item;
    if (it && it.shown && !it.taken && up.some(p => Math.hypot(p.x - it.x, p.y - it.y) < 34)) {
      it.taken = true; this.dungeon.keys++; this.saveProgress(); this.banner = {text: 'Got a key!', t: 1.4}; this.sparks(it.x, it.y - 16, 18, '#ffd23f');
    }
    // locked doors: walk into one with a key to open it
    if (room.cleared) for (const p of up) for (const d of Object.keys(room.doors)) {
      const v = room.doors[d]; if (v !== 'lock' && v !== 'boss') continue;
      const [a, b] = LANE[d], inLane = d === 'up' || d === 'down' ? p.x > a && p.x < b : p.y > a && p.y < b + 10;
      const touching = d === 'up' ? p.y < FT + 14 : d === 'down' ? p.y > FB - 10 : d === 'left' ? p.x < FL + p.r + 4 : p.x > FR - p.r - 4;
      if (!inLane || !touching) continue;
      if (v === 'lock' && this.dungeon.keys > 0) { this.dungeon.keys--; this.unlock(room, d, 'Unlocked!'); }
      else if (v === 'boss' && this.dungeon.bigKey) this.unlock(room, d, 'The boss door opens...');
      else if (!(this.lockNagT > this.time)) { this.lockNagT = this.time + 1.6; this.floatText(p.x, p.y - 80, v === 'boss' ? 'Needs the Big Key' : 'Locked! Find a key', '#ffd23f'); }
    }
    // through a door (anyone who's up can lead; the party follows)
    for (const p of up) {
      const dir = p.y < FT - 26 ? 'up' : p.y > FB + 30 ? 'down' : p.x < FL - 26 ? 'left' : p.x > FR + 26 ? 'right' : null;
      if (dir) { this.leaveRoom(dir); return; }
    }
  }
}

// Small saved things (beaten bosses), kept in the browser.
function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

// Keep a hamster inside an area's bounds and out of its solids (circles and boxes).
function collide(o, A) {
  const b = A.bounds; o.x = clamp(o.x, b.x0, b.x1); o.y = clamp(o.y, b.y0, b.y1);
  boxes(o, A.solids);
}
// Push a circle (o.x, o.y, o.r or r) out of solid circles ({x, y, r}) and boxes ({x, y, w, h}).
function boxes(o, solids, rad) {
  const or = rad || o.r;
  for (const s of solids) {
    if (s.r) { const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy) || .01, m = or + s.r; if (d < m) { o.x = s.x + dx / d * m; o.y = s.y + dy / d * m; } continue; }
    const cx = clamp(o.x, s.x, s.x + s.w), cy = clamp(o.y, s.y, s.y + s.h), dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
    if (d < or) {
      if (d > .01) { o.x = cx + dx / d * or; o.y = cy + dy / d * or; }
      else { const l = o.x - s.x, rgt = s.x + s.w - o.x, t = o.y - s.y, bt = s.y + s.h - o.y, m = Math.min(l, rgt, t, bt);   // inside: leave by the nearest side
        if (m === l) o.x = s.x - or; else if (m === rgt) o.x = s.x + s.w + or; else if (m === t) o.y = s.y - or; else o.y = s.y + s.h + or; }
    }
  }
}
