// The dungeon: a floor of screen-sized rooms joined by doors, Zelda-style, made from a seed.
// Plain data and rules, no drawing. Tiles are frames of Kenney's Tiny Dungeon sheet
// (assets/tiny-dungeon, CC0): 16 px, drawn 3x, so one tile is 48 px, about one hamster.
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

// Tiny Dungeon frame numbers (row * 12 + col on the sheet).
export const TILE = {
  void: 0, capL: 1, cap: 2, capR: 3, wallL: 13, wallR: 15, brick: 40, ledgeL: 25, ledge: 26, ledgeR: 27,
  floor: 48, floorShade: 50, floorSpeck: 49, floorRocks: 42,
  archL: 10, archR: 11, doorL: 46, doorR: 47,
  barrel: 82, crate: 63, crate2: 75, grave: 65, cross: 64, statue: 19, statue2: 7, anvil: 74, table: 72,
  chest: 89, chestOpen: 91, hole: 56,
};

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
    r.depth = depth.get(r);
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
    out.push({c: mc, r: mr, tile: TILE[t]});
  }
  if (name === 'barrels' && R() < .5) out.splice(Math.floor(R() * out.length), 1);   // a little untidy
  return out;
}
// Scuffs and pebbles on the floor (not solid).
function decor(R, props) {
  const out = [], taken = new Set(props.map(p => p.c + ',' + p.r));
  for (let r = 3; r <= 9; r++) for (let c = 1; c <= 18; c++) {
    if (taken.has(c + ',' + r)) continue; const v = R();
    if (v < .07) out.push({c, r, tile: TILE.floorSpeck}); else if (v < .095) out.push({c, r, tile: TILE.floorRocks});
  }
  return out;
}

// The room's tiles as rows of frame numbers: under (drawn first) and over (edges with see-through bits).
// open: whether the doors are open (shutters close while monsters are about).
export function roomTiles(room, open) {
  const under = [], over = [];
  for (let r = 0; r < ROWS; r++) { under.push(new Array(COLS).fill(TILE.void)); over.push(new Array(COLS).fill(-1)); }
  const T = TILE, set = (c, r, t) => { under[r][c] = t; }, top = (c, r, t) => { over[r][c] = t; };
  for (let c = 0; c < COLS; c++) {
    top(c, 0, c === 0 ? T.capL : c === COLS - 1 ? T.capR : T.cap);
    set(c, 1, c === 0 ? T.wallL : c === COLS - 1 ? T.wallR : T.brick);
    set(c, ROWS - 1, T.floor); top(c, ROWS - 1, c === 0 ? T.ledgeL : c === COLS - 1 ? T.ledgeR : T.ledge);
  }
  for (let r = 2; r < ROWS - 1; r++) for (let c = 0; c < COLS; c++) set(c, r, c === 0 ? T.wallL : c === COLS - 1 ? T.wallR : r === 2 ? T.floorShade : T.floor);
  for (const d of room.decor) set(d.c, d.r, d.tile);
  const D = room.doors, shut = d => !open && D[d] !== 'exit';
  if (D.up) { set(9, 1, shut('up') ? T.doorL : T.archL); set(10, 1, shut('up') ? T.doorR : T.archR); }
  if (D.down) for (const c of [9, 10]) { top(c, ROWS - 1, shut('down') ? T.brick : -1); }
  if (D.left) for (const r of [5, 6]) set(0, r, shut('left') ? T.brick : T.floor);
  if (D.right) for (const r of [5, 6]) set(COLS - 1, r, shut('right') ? T.brick : T.floor);
  return {under, over};
}

// Solid boxes: the props, plus the chest once it's there.
export function roomSolids(room) {
  const s = room.props.map(p => ({x: p.c * TS + 4, y: p.r * TS + 10, w: TS - 8, h: TS - 14}));
  if (room.chest && room.chestShown) s.push({x: room.chest.x - 22, y: room.chest.y - 30, w: 44, h: 30});
  return s;
}

// A monster type with its defaults filled in; h is its height on screen.
const ET = {};
export const etype = t => ET[t] || (ET[t] = (T => ({...T, h: T.h || T.scale * 16}))({scale: 3, faces: 1, ...ETYPES[t]}));
