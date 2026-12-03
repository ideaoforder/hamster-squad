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
import {REGIONS} from './regions.js';

export const TS = 48, COLS = 20, ROWS = 11, ROOM_W = COLS * TS, ROOM_H = ROWS * TS;
export const DIRS = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
export const OPP = {up: 'down', down: 'up', left: 'right', right: 'left'};
// Where each door is, in pixels: the lane hamsters walk through (x0..x1 for top/bottom, y0..y1 for sides).
export const LANE = {up: [432, 528], down: [432, 528], left: [240, 336], right: [240, 336]};

const GRID = 5;   // the floor plan fits in a 5 x 5 grid; the entrance is bottom middle

// A new dungeon floor for a region. Each visit gets its own seed, so every trip is a different dungeon;
// the region decides its monsters, its boss and the colour of its stone.
export function makeDungeon(seed, region) {
  const REG = REGIONS[region];
  const R = rng(seed), pick = a => a[Math.floor(R() * a.length)];
  const key = (x, y) => x + ',' + y, rooms = new Map();
  const add = (x, y) => { const r = {gx: x, gy: y, doors: {}, kind: 'fight', cleared: false, visited: false}; rooms.set(key(x, y), r); return r; };
  const start = add(2, GRID - 1);
  // grow: knock a door through from a random room into an empty neighbour, keeping corridors tidy
  const target = 7 + Math.floor(R() * 3);
  for (let guard = 0; rooms.size < target && guard < 500; guard++) {
    const list = [...rooms.values()], from = R() < .6 ? list[list.length - 1 - Math.floor(R() * Math.min(3, list.length))] : pick(list);
    const dir = pick(Object.keys(DIRS)), [dx, dy] = DIRS[dir], x = from.gx + dx, y = from.gy + dy;
    if (x < 0 || y < 0 || x >= GRID || y >= GRID || rooms.has(key(x, y))) continue;
    if (from === start && dir === 'down') continue;   // the entrance's bottom door leads outside
    const crowd = Object.values(DIRS).filter(([ax, ay]) => rooms.has(key(x + ax, y + ay))).length;
    if (crowd > 1 && R() < .8) continue;
    const r = add(x, y); from.doors[dir] = true; r.doors[OPP[dir]] = true;
  }
  // how far each room is from the entrance
  const depth = new Map([[start, 0]]), queue = [start];
  while (queue.length) { const r = queue.shift(); for (const d of Object.keys(r.doors)) { const n = rooms.get(key(r.gx + DIRS[d][0], r.gy + DIRS[d][1])); if (n && !depth.has(n)) { depth.set(n, depth.get(r) + 1); queue.push(n); } } }
  const byDepth = [...rooms.values()].sort((a, b) => depth.get(b) - depth.get(a));
  const boss = byDepth[0];
  const ends = byDepth.filter(r => r !== boss && r !== start && Object.keys(r.doors).length === 1);
  const treasure = ends[0] || byDepth.find(r => r !== boss && r !== start);
  start.kind = 'start'; start.cleared = true; start.doors.down = 'exit';
  boss.kind = 'boss'; if (treasure) treasure.kind = 'treasure';

  for (const r of rooms.values()) {
    r.depth = depth.get(r); r.seed = Math.floor(R() * 1e9);   // for drawing it
    r.props = r.kind === 'start' ? layout(R, 'statues') : r.kind === 'boss' ? layout(R, 'statues4') : layout(R, pick(['barrels', 'graves', 'statues', 'statues4', 'mixed', 'empty']));
    r.decor = decor(R, r.props);
    // near the entrance, the region's first two monsters; deeper in, its third (the big one, one per room) too
    r.pool = REG.monsters.slice(0, r.depth >= 2 ? 3 : 2);
    const n = r.kind === 'start' ? 0 : r.kind === 'treasure' ? 2 : Math.min(5, 2 + r.depth);
    r.enemies = Array.from({length: n}, () => pick(r.pool));
    const big = REG.monsters[2]; let k = 0; r.enemies = r.enemies.map(t => t === big && k++ ? REG.monsters[0] : t);
    if (r.kind === 'boss') { r.enemies = [REG.boss]; r.pool = [REG.monsters[0]]; }
    r.chest = r.kind === 'treasure' ? {x: 480, y: 312, open: false} : null;
  }
  return {seed, region, rooms, start: key(start.gx, start.gy), key, grid: GRID};
}

// Props for the four corners, written for the top-left one and mirrored to the others.
// [col, row, tile]; rows 2-3 and cols 1-7 are the top-left corner.
const LAYOUTS = {
  barrels: [[1, 2, 'barrel'], [2, 2, 'crate'], [1, 3, 'barrel'], [3, 2, 'barrel']],
  graves: [[3, 3, 'grave'], [5, 3, 'cross'], [7, 3, 'grave']],
  statues: [[4, 3, 'statue']],
  statues4: [[3, 3, 'statue'], [6, 3, 'statue']],
  mixed: [[1, 2, 'crate2'], [2, 2, 'barrel'], [5, 3, 'statue']],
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
function decor(R, props) {
  const out = [], taken = new Set(props.map(p => p.c + ',' + p.r));
  for (let r = 3; r <= 9; r++) for (let c = 1; c <= 18; c++) {
    if (taken.has(c + ',' + r)) continue; const v = R();
    if (v < .07) out.push({c, r, kind: 'scuff'}); else if (v < .095) out.push({c, r, kind: 'pebbles'});
  }
  return out;
}

// Solid boxes: the props, plus the chest once it's there.
export function roomSolids(room) {
  const s = room.props.map(p => ({x: p.c * TS + 4, y: p.r * TS + 10, w: TS - 8, h: TS - 14}));
  if (room.chest && room.chestShown) s.push({x: room.chest.x - 22, y: room.chest.y - 30, w: 44, h: 30});
  return s;
}

// A monster type (src/config.js ETYPES); h is its height on screen.
export const etype = t => ETYPES[t];
