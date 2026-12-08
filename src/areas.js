// Places as data. An area is:
//   w, h            its size (the camera scrolls when bigger than the screen)
//   bounds          {x0, y0, x1, y1}: where hamster feet may go
//   ground          [{paint, args}]: what to paint flat, once, into the background
//   props           [{kind, x, y, v}]: kit things standing up, depth-sorted by y (src/kit.js)
//   solids          [{x, y, r}] circles and [{x, y, w, h}] boxes that block walking
//   exits           [{x, y, w, h, to, entry}]: walk in, and the whole party travels
//   entries         {name: [x, y]}: where a party arriving by that name appears
//   interact        [{kind, x, y, r, label}]: press attack nearby (the wardrobe)
// The house is laid out from the drawing in art/sketches/; the meadow and the four regions are generated from seeds.
import {rng} from './kit.js';
import {REGIONS, REGION_IDS} from './regions.js';
import {VILLAGERS} from './villagers.js';
import {ENTRANCES} from './props.js';

// ---------- the hamster house (art/sketches/house-inside.jpg) ----------
// What each kind of furniture blocks: [width, depth] of its footprint behind its base, at full size.
const FOOTPRINT = {wardrobe: [124, 36], dresser: [128, 30], mirror: [52, 22], lamp: [36, 16], bookshelf: [124, 30],
  armchair: [86, 46], bed: [156, 200], trophyCase: [120, 30]};
function house() {
  const w = 1280, h = 760, wall = 170, side = 34, s = .72, base = wall + 18;
  // along the back wall, left to right: the library corner, then the drawing's mirror, drawers and wardrobe,
  // then the art and trophy space, a lamp, and the bed under the window
  const props = [
    {kind: 'bookshelf', x: 110, y: base, v: 0}, {kind: 'bookshelf', x: 210, y: base, v: 1}, {kind: 'armchair', x: 165, y: wall + 150},
    {kind: 'mirror', x: 320, y: base}, {kind: 'dresser', x: 430, y: base}, {kind: 'wardrobe', x: 590, y: base},
    {kind: 'trophyCase', x: 848, y: base}, {kind: 'lamp', x: 1060, y: base},
    {kind: 'bed', x: 1170, y: base + 170 * s},
  ];
  const solids = props.map(p => { const [fw, fd] = FOOTPRINT[p.kind]; return {x: p.x - fw * s / 2, y: p.y - fd * s, w: fw * s, h: fd * s}; });
  return {
    id: 'house', w, h, propScale: s, bounds: {x0: side + 18, y0: wall + 14, x1: w - side - 18, y1: h - 24},
    ground: [
      {paint: 'planks', x: 0, y: 0, w, h},
      {paint: 'backWall', x: 0, y: 0, w, h: wall},
      {paint: 'sideWall', x: 0, y: wall, w: side, h: h - wall},
      {paint: 'sideWall', x: w - side, y: wall, w: side, h: h - wall},
      {paint: 'rug', x: 165, y: wall + 160, rx: 100, ry: 46, colours: ['#2bb3a8', '#f4f1ea', '#7fd6b4']},   // the reading rug
      {paint: 'rug', x: 640, y: 500},
      {paint: 'doorway', x: 640, y: h - 18},
      {paint: 'wallWindow', x: 1170, y: 70},
      // the art space: his drawings, framed
      {paint: 'artFrame', x: 720, y: 62, img: 'sketch-hamster-design', fw: 64, fh: 88},
      {paint: 'artFrame', x: 848, y: 40, img: 'sketch-house-inside', fw: 52, fh: 48, frame: '#a0623a'},
      {paint: 'artFrame', x: 975, y: 60, img: 'sketch-house-outside', fw: 110, fh: 84},
    ],
    props, solids,
    exits: [{x: 550, y: h - 44, w: 180, h: 44, to: 'meadow', entry: 'house'}],
    entries: {start: [640, 430], door: [640, h - 80]},
    interact: [{kind: 'wardrobe', x: 590, y: base + 20, r: 90, label: 'Wardrobe'}],
  };
}

// ---------- outdoors (generated) ----------
// A stretch of countryside from a seed: paths wind from a hub (the house door, or the dungeon gate)
// out to each end; trees ring the edges with gaps where the paths leave; trees, bushes and rocks
// dot the ground, kept off the paths. The meadow is the hub of the world; each region (src/regions.js)
// is one of these with its own colours, trees and a dungeon gate.
const W0 = 1920, H0 = 1280, IN = 110;
const OPPOSITE = {north: 'south', south: 'north', east: 'west', west: 'east'};
// A point on an edge, how far in from it you arrive, and the strip that takes you through it.
function edge(side, along, w, h) {
  const at = {north: [along, 0], south: [along, h], west: [0, along], east: [w, along]}[side];
  const inside = {north: [along, IN], south: [along, h - IN], west: [IN, along], east: [w - IN, along]}[side];
  const strip = {north: {x: along - 80, y: 40, w: 160, h: 30}, south: {x: along - 80, y: h - 50, w: 160, h: 40},
    west: {x: 15, y: along - 80, w: 30, h: 160}, east: {x: w - 45, y: along - 80, w: 30, h: 160}}[side];
  return {at, inside, strip};
}
// A Catmull-Rom curve from a to b through two wandering midpoints.
function windingPath(r, a, b) {
  const lerp = (t, k) => a[k] + (b[k] - a[k]) * t, wob = () => (r() - .5) * 260;
  const ctrl = [a, [lerp(.33, 0) + wob(), lerp(.33, 1) + wob()], [lerp(.66, 0) + wob(), lerp(.66, 1) + wob()], b], path = [];
  for (let i = 0; i < ctrl.length - 1; i++) for (let t = 0; t < 1; t += .1) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)], t2 = t * t, t3 = t2 * t;
    path.push([0, 1].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
  }
  path.push(b);
  return path;
}

// o: {id, seed, look: {ground, path, trees, bush, dead}, hub: [x, y], house, gate(s): {at, to, entry, name, sealed},
//     ends: [{side, along, to, entry, name, sign}]}
function outdoors(o) {
  const r = rng(o.seed), w = W0, h = H0, L = o.look || {};
  const props = [], solids = [], placed = [], keepOut = [], exits = [], entries = {}, paths = [];
  const hub = o.hub;
  if (o.house) keepOut.push({x: hub[0] - 260, y: hub[1] - 380, w: 520, h: 470});
  const gates = o.gates || (o.gate ? [o.gate] : []);
  const size = G => ENTRANCES[G.entry] || {w: 440, h: 300};
  for (const S of o.shops || []) keepOut.push({x: S.at[0] - 190, y: S.at[1] - 290, w: 380, h: 400});
  for (const G of gates) { const E = size(G); keepOut.push({x: G.at[0] - E.w / 2 - 30, y: G.at[1] - E.h - 20, w: E.w + 60, h: E.h + 100}); }
  if (o.house) for (const S of o.shops || []) paths.push(windingPath(r, [hub[0], hub[1] + 30], [S.at[0], S.at[1] + 60]));
  if (o.house) for (const G of gates) paths.push(windingPath(r, [hub[0], hub[1] + 30], [G.at[0], G.at[1] + 40]));   // paths to gates off the hub
  for (const e of o.ends) {
    const E = edge(e.side, e.along, w, h); e.E = E;
    keepOut.push({x: E.inside[0] - 150, y: E.inside[1] - 150, w: 300, h: 300});
    paths.push(windingPath(r, [hub[0], hub[1] + 30], E.at));
    exits.push({...E.strip, to: e.to, entry: e.entry});
    entries[e.name] = E.inside;
  }
  const segs = paths.flatMap(p => p.slice(0, -1).map((a, i) => [a, p[i + 1]]));
  const distToPath = (x, y) => Math.min(...segs.map(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }));
  const inKeepOut = (x, y, m = 0) => keepOut.some(k => x > k.x - m && x < k.x + k.w + m && y > k.y - m && y < k.y + k.h + m);
  const free = (x, y, d) => placed.every(([px, py, pd]) => Math.hypot(px - x, py - y) > Math.max(d, pd));
  const put = (kind, x, y, d, solidR, extra) => { props.push({kind, x, y, v: Math.floor(r() * 3), ...extra}); placed.push([x, y, d]); if (solidR) solids.push({x, y: y - 4, r: solidR}); };
  // the area's kinds of tree, by weight
  const treeKinds = (L.trees || [['tree', 1]]).flatMap(([k, n]) => Array(n).fill(k)), aTree = () => treeKinds[Math.floor(r() * treeKinds.length)];
  // a ring of trees along the edges, so it feels enclosed
  for (let x = 40; x < w; x += 90 + r() * 40) { for (const y of [70 + r() * 30, h - 20 - r() * 30]) if (!inKeepOut(x, y, 40) && free(x, y, 70) && distToPath(x, y) > 70) put(aTree(), x, y, 70, 20); }
  for (let y = 160; y < h - 60; y += 90 + r() * 40) { for (const x of [40 + r() * 30, w - 40 - r() * 30]) if (!inKeepOut(x, y, 40) && free(x, y, 70) && distToPath(x, y) > 70) put(aTree(), x, y, 70, 20); }
  // signposts where the paths leave, so you know where they go
  for (const e of o.ends) if (e.sign) { const [ix, iy] = e.E.inside, s = e.side === 'north' || e.side === 'south' ? [ix + 110, iy] : [ix, iy - 70];
    put('sign', s[0], s[1], 60, 10, {label: e.sign}); }
  // the locals stand beside the paths, a little way along (src/villagers.js)
  const npcs = [], interact = [];
  VILLAGERS.filter(v => v.area === o.id && !v.at).forEach((v, k) => {
    const p = paths[k % paths.length];
    for (let tries = 0; tries < 80; tries++) {
      const [px, py] = p[Math.floor(p.length * (.3 + r() * .4))], a = r() * Math.PI * 2, x = px + Math.cos(a) * 80, y = py + Math.sin(a) * 60;
      if (distToPath(x, y) < 55 || inKeepOut(x, y, 20) || !free(x, y, 90) || x < 150 || x > w - 150 || y < 180 || y > h - 120) continue;
      placed.push([x, y, 90]); solids.push({x, y: y - 4, r: 16});
      const n = {...v, x, y}; npcs.push(n); interact.push({kind: 'talk', x, y, r: 80, label: 'Talk', npc: n});
      break;
    }
  });
  for (const S of o.shops || []) {   // shops: a stall with its keeper behind the counter (src/props.js, src/shop.js)
    const [sx, sy] = S.at;
    props.push({kind: 'lib', name: S.stall, x: sx, y: sy});
    for (const [dx, name] of S.goods || []) props.push({kind: 'lib', name, x: sx + dx, y: sy - 78});   // goods on the counter
    solids.push({x: sx - 150, y: sy - 84, w: 300, h: 88});
    interact.push({kind: S.kind, x: sx, y: sy + 40, r: 95, label: S.kind === 'smith' ? 'Upgrades' : 'Shop'});
    for (const v of VILLAGERS.filter(v => v.at === S.kind)) npcs.push({...v, x: sx, y: sy - 96});
  }
  // scattered trees, bushes and rocks, kept off the paths and away from the house and gate
  const scatter = (kind, n, d, pathGap, solidR) => { for (let tries = 0, k = 0; k < n && tries < n * 40; tries++) {
    const x = 120 + r() * (w - 240), y = 150 + r() * (h - 260), kd = kind === 'tree' ? aTree() : kind;
    if (distToPath(x, y) < pathGap || inKeepOut(x, y, 30) || !free(x, y, d)) continue; put(kd, x, y, d, solidR); k++; } };
  scatter('tree', 16, 130, 110, 20); scatter('bush', 22, 70, 70, 18); scatter('rock', 10, 70, 60, 18);
  // flowers in clumps, painted flat into the ground (meadow only)
  const flowers = [];
  if (o.flowers) for (let c = 0; c < 40; c++) { const cx = 80 + r() * (w - 160), cy = 120 + r() * (h - 200), col = Math.floor(r() * 5);
    if (distToPath(cx, cy) < 60 || inKeepOut(cx, cy)) continue;
    for (let k = 0; k < 4 + r() * 6; k++) flowers.push([cx + (r() - .5) * 70, cy + (r() - .5) * 40, col]); }
  if (o.house) {   // the house is solid, except a gap at the front door
    const [dx, dy] = hub;
    props.push({kind: 'house', x: dx, y: dy});
    solids.push({x: dx - 160, y: dy - 80, w: 320, h: 50}, {x: dx - 160, y: dy - 30, w: 118, h: 34}, {x: dx + 42, y: dy - 30, w: 118, h: 34});
    exits.push({x: dx - 30, y: dy - 26, w: 60, h: 22, to: 'house', entry: 'door'});
    entries.house = [dx, dy + 60];
  }
  for (const G of gates) {    // dungeon entrances (src/props.js, one per dungeon): solid, except the opening
    const [gx, gy] = G.at;
    props.push({kind: 'entrance', name: 'entrance-' + G.entry, x: gx, y: gy});
    const half = size(G).w / 2 - 14;
    solids.push({x: gx - half, y: gy - 70, w: half - 60, h: 76}, {x: gx + 60, y: gy - 70, w: half - 60, h: 76}, {x: gx - 60, y: gy - 110, w: 120, h: 60});
    exits.push({x: gx - 50, y: gy - 40, w: 100, h: 36, to: G.to, entry: G.entry, sealed: G.sealed});
    entries[G.name || 'gate'] = [gx, gy + 60];
  }
  // what the props look like here (trees, bushes, dead trees take the area's colours)
  for (const p of props) p.look = L;
  return {
    id: o.id, name: o.name, w, h, seed: o.seed, bounds: {x0: 30, y0: 60, x1: w - 30, y1: h - 20},
    ground: [{paint: 'grass', x: 0, y: 0, w, h, seed: o.seed, pal: L.ground}, ...paths.map((pts, i) => ({paint: 'path', pts, seed: o.seed + i, pal: L.path})), {paint: 'flowers', list: flowers}],
    props, solids, exits, entries, interact, npcs,
  };
}

// The meadow: the hamster house in the top left, a path out to each region, the Shifting Cave, and the
// sealed gate to the Last Dungeon (it opens once all four bosses are beaten).
const ALONG = {north: 1280, south: 1100, west: 900, east: 700};
function meadow(seed) {
  return outdoors({id: 'meadow', name: 'The Meadow', seed, hub: [520, 380], house: true, flowers: true,
    shops: [{at: [880, 690], kind: 'shop', stall: 'shop-stall', goods: [[-112, 'red-moon-fruit'], [-76, 'sun-fruit'], [-40, 'cold-fruit'], [44, 'health-potion'], [78, 'poison-potion'], [112, 'strength-potion']]},
      {at: [380, 800], kind: 'smith', stall: 'smith-stall'}],
    gates: [{at: [1420, 1010], to: 'dungeon', entry: 'mystery', name: 'cave'},
      {at: [1020, 360], to: 'dungeon', entry: 'final', name: 'final', sealed: true}],
    ends: REGION_IDS.map(id => { const R = REGIONS[id]; return {side: R.side, along: ALONG[R.side], to: id, entry: 'meadow', name: id, sign: R.name}; })});
}
// A region: you come in from the meadow's side; its dungeon gate is at the far end.
function region(id, seed) {
  const R = REGIONS[id], back = OPPOSITE[R.side];
  const gate = {north: [960, 300], south: [960, 1060], west: [330, 700], east: [1590, 700]}[R.side];
  return outdoors({id, name: R.name, seed, hub: gate, look: R,
    gate: {at: gate, to: 'dungeon', entry: id},
    ends: [{side: back, along: ALONG[R.side], to: 'meadow', entry: id, name: 'meadow'}]});
}

// Every place, filled in by buildWorld when a game starts. The world's seed picks how the meadow and
// regions are laid out (and their dungeons, src/dungeon.js), so a saved game keeps its world.
export const AREAS = {};
export function buildWorld(seed) {
  for (const k of Object.keys(AREAS)) delete AREAS[k];
  AREAS.house = house(); AREAS.meadow = meadow(seed);
  REGION_IDS.forEach((id, k) => { AREAS[id] = region(id, seed + 1013 * (k + 1)); });
}
