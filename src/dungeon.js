// The dungeon: a floor of screen-sized rooms joined by doors, Zelda-style, made from a seed.
// Plain data and rules, no drawing (src/dungeon-art.js paints it). Rooms are laid out on a grid of
// 48 px tiles, about one hamster.
//
// A room is 20 x 11 tiles (960 x 528). Row 0 is the wall's top edge, row 1 its brick face, rows 2-9
// are floor, row 10 is the bottom ledge. Doors sit in the middle of each wall: cols 9-10 top and
// bottom, rows 5-6 left and right. The floor between them stays clear (a cross through the room),
// so props only go in the four corners.
import {rng} from './kit.js';
import {ETYPES} from './config.js';
import {REGIONS, FINAL} from './regions.js';

export const TS = 48, COLS = 20, ROWS = 11, ROOM_W = COLS * TS, ROOM_H = ROWS * TS;
export const DIRS = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
export const OPP = {up: 'down', down: 'up', left: 'right', right: 'left'};
// Where each door is, in pixels: the lane hamsters walk through (x0..x1 for top/bottom, y0..y1 for sides).
export const LANE = {up: [432, 528], down: [432, 528], left: [240, 336], right: [240, 336]};

const GRID = 7;   // the floor plan fits in a 7 x 7 grid; the entrance is bottom middle

// A dungeon floor for a region (or 'mystery', the Shifting Cave, which borrows a random region's look,
// monsters and boss). Laid out like a Zelda dungeon: a long main path from the entrance to the boss,
// side branches off it, small locked doors along the main path whose keys lie in the branches before
// them, and the boss door, whose Big Key is in a chest past the last small lock. Rooms with a key or
// the Big Key give it up once their monsters are beaten.
export function makeDungeon(seed, region) {
  const R = rng(seed), pick = a => a[Math.floor(R() * a.length)];
  const look = region === 'mystery' ? mysteryLook(R) : region === 'final' ? FINAL : REGIONS[region];
  const key = (x, y) => x + ',' + y, rooms = new Map();
  const add = (x, y) => { const r = {gx: x, gy: y, doors: {}, kind: 'fight', cleared: false, visited: false}; rooms.set(key(x, y), r); return r; };
  const at = (r, d) => rooms.get(key(r.gx + DIRS[d][0], r.gy + DIRS[d][1]));
  const start = add(3, GRID - 1);
  // grow: knock a door through from a room into an empty neighbour. Mostly from the newest rooms (long
  // winding corridors), sometimes from anywhere (side branches).
  const target = region === 'final' ? 22 + Math.floor(R() * 4) : 15 + Math.floor(R() * 6);
  for (let guard = 0; rooms.size < target && guard < 4000; guard++) {
    const list = [...rooms.values()], from = R() < .65 ? list[list.length - 1 - Math.floor(R() * Math.min(2, list.length))] : pick(list);
    const dir = pick(Object.keys(DIRS)), [dx, dy] = DIRS[dir], x = from.gx + dx, y = from.gy + dy;
    if (x < 0 || y < 0 || x >= GRID || y >= GRID || rooms.has(key(x, y))) continue;
    if (from === start && dir === 'down') continue;   // the entrance's bottom door leads outside
    const crowd = Object.values(DIRS).filter(([ax, ay]) => rooms.has(key(x + ax, y + ay))).length;
    if (crowd > 1 && R() < .85) continue;
    const r = add(x, y); from.doors[dir] = true; r.doors[OPP[dir]] = true; r.parent = from;
  }
  // how far each room is from the entrance (the rooms form a tree, so this is the only way there)
  const depth = new Map([[start, 0]]), queue = [start];
  while (queue.length) { const r = queue.shift(); for (const d of Object.keys(r.doors)) { const n = at(r, d); if (n && !depth.has(n)) { depth.set(n, depth.get(r) + 1); queue.push(n); } } }
  const all = [...rooms.values()], boss = all.reduce((a, b) => depth.get(b) > depth.get(a) ? b : a);
  const path = []; for (let r = boss; r; r = r.parent) path.unshift(r);   // the main path, entrance to boss
  const onPath = new Set(path), dirTo = (a, b) => Object.keys(DIRS).find(d => at(a, d) === b);
  const lockEdge = (a, b, kind) => { a.doors[dirTo(a, b)] = kind; b.doors[dirTo(b, a)] = kind; };
  // which part of the dungeon a room is in: how many locked doors lie between it and the entrance
  const segment = r => { let n = 0; for (let x = r; x.parent; x = x.parent) if (x.doors[dirTo(x, x.parent)] === 'lock' || x.doors[dirTo(x, x.parent)] === 'boss') n++; return n; };
  const offPath = r => !onPath.has(r) && r !== start;
  const deepest = list => list.sort((a, b) => depth.get(b) - depth.get(a))[0];
  // small locks along the main path, each with its key somewhere before it (in a side branch if there is one)
  const nLocks = Math.min(3, Math.floor((path.length - 2) / 2));
  const spots = []; for (let k = 1; k <= nLocks; k++) spots.push(Math.max(1, Math.round(k * (path.length - 2) / (nLocks + 1))));
  const used = new Set([start, boss]);
  for (const i of [...new Set(spots)]) {
    const before = all.filter(r => segment(r) === segment(path[i]) && depth.get(r) <= depth.get(path[i]) + 99 && !used.has(r) && isBefore(r, path[i + 1]));
    const keyRoom = deepest(before.filter(offPath)) || deepest(before.filter(r => r !== start && onPath.has(r) && depth.get(r) <= i));
    if (!keyRoom) continue;
    lockEdge(path[i], path[i + 1], 'lock'); keyRoom.reward = 'key'; used.add(keyRoom);
  }
  // the boss door, and the Big Key past the last small lock
  lockEdge(path[path.length - 2], boss, 'boss');
  const last = segment(path[path.length - 2]);
  const late = all.filter(r => segment(r) === last && r !== boss && !used.has(r) && r !== start);
  const bigKeyRoom = deepest(late.filter(offPath)) || deepest(late) || path[path.length - 2];
  bigKeyRoom.reward = 'bigkey'; used.add(bigKeyRoom);
  // a healing treasure chest in a dead end nobody else is using
  const treasure = deepest(all.filter(r => !used.has(r) && Object.keys(r.doors).length === 1));
  start.kind = 'start'; start.cleared = true; start.doors.down = 'exit';
  boss.kind = 'boss'; if (treasure) treasure.kind = 'treasure';

  // is room r reachable without going through `child` (that is, not in child's branch)?
  function isBefore(r, child) { for (let x = r; x; x = x.parent) if (x === child) return false; return true; }

  for (const r of all) {
    r.depth = depth.get(r); r.seed = Math.floor(R() * 1e9);   // for drawing it
    r.props = r.kind === 'start' ? layout(R, 'statues') : r.kind === 'boss' ? layout(R, 'statues4') : layout(R, pick(['barrels', 'graves', 'statues', 'statues4', 'mixed', 'pots', 'barrels', 'empty']));
    r.obstacles = r.kind === 'start' ? [] : obstacles(R, r);
    r.decor = decor(R, r.props.concat(r.obstacles));
    if (r.kind === 'boss') r.dais = {c0: 6, c1: 13, r0: 2, r1: 3};          // a raised platform with steps, at the back
    if (r.kind === 'treasure' || r.reward === 'bigkey') r.dais = {c0: 8, c1: 11, r0: 5, r1: 5};
    // near the entrance, the first two monsters; deeper in, the third (the big one, one per room) too
    r.pool = look.monsters.slice(0, r.depth >= 3 ? 3 : 2);
    const quiet = r.kind === 'fight' && !r.reward && R() < .15;   // a breather now and then
    const n = r.kind === 'start' || quiet ? 0 : r.kind === 'treasure' ? 2 : Math.min(5, 2 + Math.floor(r.depth / 3));
    r.enemies = Array.from({length: n}, () => pick(r.pool));
    const big = look.monsters[2]; let k = 0; r.enemies = r.enemies.map(t => t === big && k++ ? look.monsters[0] : t);
    if (r.kind === 'boss') { r.enemies = look.rush ? [...look.rush] : [look.boss]; r.pool = [look.monsters[0]]; r.oneAtATime = !!look.rush; }
    if (quiet) r.cleared = true;
    r.chest = r.kind === 'treasure' ? {x: 480, y: 312, open: false, gives: 'heal'} : r.reward === 'bigkey' ? {x: 480, y: 312, open: false, gives: 'bigkey', big: true} : null;
    r.item = r.reward === 'key' ? {kind: 'key', x: 480, y: 300, taken: false} : null;
    if (r.cleared) { if (r.chest) r.chestShown = true; if (r.item) r.item.shown = true; }
    delete r.parent;
  }
  const home = region === 'mystery' ? {area: 'meadow', entry: 'cave'} : region === 'final' ? {area: 'meadow', entry: 'final'} : {area: region, entry: 'gate'};
  return {seed, region, look, home, rooms, start: key(start.gx, start.gy), key, grid: GRID, keys: 0, bigKey: false};
}

// What a player has done in a dungeon, to save and put back on the next visit (src/game.js keeps it).
// rooms: 'x,y' -> [visited, cleared, chest opened, key taken, smashed prop indexes]; open: unlocked doors.
export function dungeonProgress(D) {
  const rooms = {}, open = [];
  for (const [k, r] of D.rooms) {
    rooms[k] = [+r.visited, +r.cleared, +!!(r.chest && r.chest.open), +!!(r.item && r.item.taken), r.props.flatMap((p, i) => p.broken ? [i] : [])];
    for (const d of Object.keys(r.doors)) if (r.unlocked && r.unlocked[d]) open.push(k + ',' + d);
  }
  return {rooms, open, keys: D.keys, bigKey: D.bigKey};
}
export function applyProgress(D, P) {
  if (!P) return;
  for (const [k, [v, c, o, t, broken]] of Object.entries(P.rooms)) {
    const r = D.rooms.get(k); if (!r) continue;
    r.visited = !!v; r.cleared = !!c;
    if (r.chest) { r.chest.open = !!o; r.chestShown = r.cleared; }
    if (r.item) { r.item.taken = !!t; r.item.shown = r.cleared; }
    for (const i of broken) if (r.props[i]) r.props[i].broken = true;
  }
  for (const s of P.open) {
    const [x, y, d] = s.split(','), r = D.rooms.get(x + ',' + y), n = r && D.rooms.get(D.key(+x + DIRS[d][0], +y + DIRS[d][1]));
    if (!r) continue;
    r.doors[d] = true; (r.unlocked = r.unlocked || {})[d] = true;
    if (n) { n.doors[OPP[d]] = true; (n.unlocked = n.unlocked || {})[OPP[d]] = true; }
  }
  D.keys = P.keys; D.bigKey = P.bigKey;
}

// The Shifting Cave: a different look, mix of monsters and boss every visit.
function mysteryLook(R) {
  const ids = Object.keys(REGIONS), from = REGIONS[ids[Math.floor(R() * ids.length)]];
  const small = ids.flatMap(i => REGIONS[i].monsters.slice(0, 2)), big = ids.map(i => REGIONS[i].monsters[2]);
  const a = small[Math.floor(R() * small.length)]; let b = a; while (b === a) b = small[Math.floor(R() * small.length)];
  return {name: 'Shifting Cave', stone: from.stone, monsters: [a, b, big[Math.floor(R() * big.length)]], boss: REGIONS[ids[Math.floor(R() * ids.length)]].boss};
}

// Props for the four corners, written for the top-left one and mirrored to the others.
// [col, row, tile]; rows 2-3 and cols 1-7 are the top-left corner.
const LAYOUTS = {
  barrels: [[1, 2, 'barrel'], [2, 2, 'crate'], [1, 3, 'barrel'], [3, 2, 'barrel']],
  graves: [[3, 3, 'grave'], [5, 3, 'cross'], [7, 3, 'grave']],
  statues: [[4, 3, 'statue']],
  statues4: [[3, 3, 'statue'], [6, 3, 'statue']],
  mixed: [[1, 2, 'crate2'], [2, 2, 'barrel'], [5, 3, 'statue']],
  pots: [[1, 2, 'pot'], [2, 2, 'pot'], [1, 3, 'pot'], [6, 3, 'statue']],
  empty: [],
};
function layout(R, name) {
  const out = [], seen = new Set();
  for (const [c, r, t] of LAYOUTS[name]) for (const [mc, mr] of [[c, r], [COLS - 1 - c, r], [c, ROWS - r], [COLS - 1 - c, ROWS - r]]) {
    const k = mc + ',' + mr; if (seen.has(k)) continue; seen.add(k);
    out.push({c: mc, r: mr, kind: t});
  }
  if (name === 'barrels' && R() < .5) out.splice(Math.floor(R() * out.length), 1);   // a little untidy
  return out;
}
// Scuffs and pebbles on the floor (not solid).
// Pits and stone blocks: a few clusters, sometimes mirrored, never in a doorway's path or the middle,
// and the room must still join up (every doorway reachable from every other, and the middle).
const KEEP = new Set(['9,2', '10,2', '9,9', '10,9', '1,5', '1,6', '18,5', '18,6']);
for (let c = 8; c <= 11; c++) for (let r = 4; r <= 7; r++) KEEP.add(c + ',' + r);
function obstacles(R, room) {
  if (room.kind === 'boss' ? R() < .6 : R() < .2) return [];
  const taken = new Set(room.props.map(p => p.c + ',' + p.r));
  for (let tries = 0; tries < 40; tries++) {
    const out = new Map(), kind = R() < .55 ? 'pit' : 'block', mirror = R() < .6, n = 1 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const w = 1 + Math.floor(R() * 4), h = 1 + Math.floor(R() * 3), c0 = 1 + Math.floor(R() * (18 - w)), r0 = 2 + Math.floor(R() * (8 - h)), kk = R() < .75 ? kind : (kind === 'pit' ? 'block' : 'pit');
      for (let c = c0; c < c0 + w; c++) for (let r = r0; r < r0 + h; r++) {
        out.set(c + ',' + r, kk);
        if (mirror) out.set((COLS - 1 - c) + ',' + r, kk);
      }
    }
    if ([...out.keys()].some(k => KEEP.has(k) || taken.has(k))) continue;
    // does it still join up?
    const blocked = new Set([...out.keys(), ...taken]), start = '9,5', seen = new Set([start]), q = [start];
    while (q.length) { const [c, r] = q.shift().split(',').map(Number);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c2 = c + dc, r2 = r + dr, k = c2 + ',' + r2;
        if (c2 < 1 || c2 > 18 || r2 < 2 || r2 > 9 || blocked.has(k) || seen.has(k)) continue; seen.add(k); q.push(k); } }
    const free = 18 * 8 - blocked.size;
    if ([...KEEP].every(k => seen.has(k)) && seen.size >= free - 2 && out.size <= 30) return [...out].map(([k, kind]) => { const [c, r] = k.split(',').map(Number); return {c, r, kind}; });
  }
  return [];
}

function decor(R, props) {
  const out = [], taken = new Set(props.map(p => p.c + ',' + p.r));
  for (let r = 3; r <= 9; r++) for (let c = 1; c <= 18; c++) {
    if (taken.has(c + ',' + r)) continue; const v = R();
    if (v < .07) out.push({c, r, kind: 'scuff'}); else if (v < .095) out.push({c, r, kind: 'pebbles'});
  }
  return out;
}

// Solid boxes: the props (until smashed), plus the chest once it's there.
// Pits: walkers keep out of them (flyers and arrows go over). Slightly smaller than their tiles, so edges are kind.
export function roomPits(room) {
  return (room.obstacles || []).filter(o => o.kind === 'pit').map(o => ({x: o.c * TS + 6, y: o.r * TS + 8, w: TS - 12, h: TS - 12}));
}
export function roomSolids(room) {
  const s = room.props.filter(p => !p.broken).map(p => ({x: p.c * TS + 4, y: p.r * TS + 10, w: TS - 8, h: TS - 14}))
    .concat((room.obstacles || []).filter(o => o.kind === 'block').map(o => ({x: o.c * TS, y: o.r * TS + 4, w: TS, h: TS - 4})));
  if (room.chest && room.chestShown) { const w = room.chest.big ? 60 : 44; s.push({x: room.chest.x - w / 2, y: room.chest.y - 30, w, h: 30}); }
  return s;
}

// A monster type (src/config.js ETYPES); h is its height on screen.
export const etype = t => ETYPES[t];
