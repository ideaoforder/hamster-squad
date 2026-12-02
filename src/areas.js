// Places as data. An area is:
//   w, h            its size (the camera scrolls when bigger than the screen)
//   bounds          {x0, y0, x1, y1}: where hamster feet may go
//   ground          [{paint, args}]: what to paint flat, once, into the background
//   props           [{kind, x, y, v}]: kit things standing up, depth-sorted by y (src/kit.js)
//   solids          [{x, y, r}] circles and [{x, y, w, h}] boxes that block walking
//   exits           [{x, y, w, h, to, entry}]: walk in, and the whole party travels
//   entries         {name: [x, y]}: where a party arriving by that name appears
//   interact        [{kind, x, y, r, label}]: press attack nearby (the wardrobe)
// The house is laid out from the drawing in art/sketches/; the meadow is generated from a seed.
import {rng} from './kit.js';

// ---------- the hamster house (art/sketches/house-inside.jpg) ----------
function house() {
  const w = 960, h = 760, wall = 170, side = 34;
  return {
    id: 'house', w, h, bounds: {x0: side + 18, y0: wall + 14, x1: w - side - 18, y1: h - 24},
    ground: [
      {paint: 'planks', x: 0, y: 0, w, h},
      {paint: 'backWall', x: 0, y: 0, w, h: wall},
      {paint: 'sideWall', x: 0, y: wall, w: side, h: h - wall},
      {paint: 'sideWall', x: w - side, y: wall, w: side, h: h - wall},
      {paint: 'rug', x: 480, y: 470},
      {paint: 'doorway', x: 480, y: h - 18},
      {paint: 'wallWindow', x: 760, y: 70},
    ],
    // along the back wall, left to right, as drawn: the tall mirror, the drawers, the wardrobe
    props: [{kind: 'mirror', x: 150, y: wall + 22}, {kind: 'dresser', x: 320, y: wall + 22}, {kind: 'wardrobe', x: 540, y: wall + 26},
      {kind: 'lamp', x: 870, y: wall + 30}],
    solids: [{x: 150, y: wall + 10, r: 30}, {x: 256, y: wall - 20, w: 128, h: 46}, {x: 480, y: wall - 20, w: 120, h: 50}, {x: 870, y: wall + 24, r: 18}],
    exits: [{x: 390, y: h - 44, w: 180, h: 44, to: 'meadow', entry: 'house'}],
    entries: {start: [480, 430], door: [480, h - 80]},
    interact: [{kind: 'wardrobe', x: 540, y: wall + 40, r: 90, label: 'Wardrobe'}],
  };
}

// ---------- the meadow outside (generated) ----------
// The house (art/sketches/house-outside.jpg) sits near the top; a winding path runs to the dungeon
// gate; trees ring the edges and dot the grass; bushes, rocks and flowers fill in, kept off the path.
function meadow(seed = 20261202) {
  const r = rng(seed), w = 1920, h = 1280;
  const door = [520, 380], gate = [1500, 1060];
  // path: from the house door to the dungeon gate, bending through two wandering midpoints
  const mid1 = [760 + r() * 200, 560 + r() * 160], mid2 = [1100 + r() * 220, 820 + r() * 120];
  const path = [];
  const ctrl = [[door[0], door[1] + 30], mid1, mid2, [gate[0], gate[1] - 10]];
  for (let i = 0; i < ctrl.length - 1; i++) for (let t = 0; t < 1; t += .1) {   // Catmull-Rom through the control points
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)], t2 = t * t, t3 = t2 * t;
    path.push([0, 1].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
  }
  path.push(ctrl[ctrl.length - 1]);
  const distToPath = (x, y) => Math.min(...path.slice(0, -1).map((a, i) => { const b = path[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }));
  const keepOut = [{x: door[0] - 260, y: door[1] - 380, w: 520, h: 470}, {x: gate[0] - 230, y: gate[1] - 200, w: 460, h: 280}];
  const inKeepOut = (x, y, m = 0) => keepOut.some(k => x > k.x - m && x < k.x + k.w + m && y > k.y - m && y < k.y + k.h + m);
  const props = [], solids = [], placed = [];
  const free = (x, y, d) => placed.every(([px, py, pd]) => Math.hypot(px - x, py - y) > Math.max(d, pd));
  const put = (kind, x, y, d, solidR) => { props.push({kind, x, y, v: Math.floor(r() * 3)}); placed.push([x, y, d]); if (solidR) solids.push({x, y: y - 4, r: solidR}); };
  // a ring of trees along the edges, so the meadow feels enclosed
  for (let x = 40; x < w; x += 90 + r() * 40) { for (const y of [70 + r() * 30, h - 20 - r() * 30]) if (!inKeepOut(x, y, 40) && free(x, y, 70)) put('tree', x, y, 70, 20); }
  for (let y = 160; y < h - 60; y += 90 + r() * 40) { for (const x of [40 + r() * 30, w - 40 - r() * 30]) if (!inKeepOut(x, y, 40) && free(x, y, 70)) put('tree', x, y, 70, 20); }
  // scattered trees, bushes and rocks, kept off the path and away from the house and gate
  const scatter = (kind, n, d, pathGap, solidR) => { for (let tries = 0, k = 0; k < n && tries < n * 40; tries++) {
    const x = 120 + r() * (w - 240), y = 150 + r() * (h - 260);
    if (distToPath(x, y) < pathGap || inKeepOut(x, y, 30) || !free(x, y, d)) continue; put(kind, x, y, d, solidR); k++; } };
  scatter('tree', 16, 130, 110, 20); scatter('bush', 22, 70, 70, 18); scatter('rock', 10, 70, 60, 18);
  // flowers in clumps, painted flat into the ground
  const flowers = [];
  for (let c = 0; c < 40; c++) { const cx = 80 + r() * (w - 160), cy = 120 + r() * (h - 200), col = Math.floor(r() * 5);
    if (distToPath(cx, cy) < 60 || inKeepOut(cx, cy)) continue;
    for (let k = 0; k < 4 + r() * 6; k++) flowers.push([cx + (r() - .5) * 70, cy + (r() - .5) * 40, col]); }
  props.push({kind: 'house', x: door[0], y: door[1]}, {kind: 'gate', x: gate[0], y: gate[1]});
  // the house and the mound are solid, except a gap at the front door and under the arch
  solids.push({x: door[0] - 160, y: door[1] - 80, w: 320, h: 50}, {x: door[0] - 160, y: door[1] - 30, w: 118, h: 34}, {x: door[0] + 42, y: door[1] - 30, w: 118, h: 34},
    {x: gate[0] - 180, y: gate[1] - 70, w: 120, h: 76}, {x: gate[0] + 60, y: gate[1] - 70, w: 120, h: 76}, {x: gate[0] - 60, y: gate[1] - 110, w: 120, h: 60});
  return {
    id: 'meadow', w, h, seed, bounds: {x0: 30, y0: 60, x1: w - 30, y1: h - 20},
    ground: [{paint: 'grass', x: 0, y: 0, w, h, seed}, {paint: 'path', pts: path}, {paint: 'flowers', list: flowers}],
    props, solids,
    exits: [{x: door[0] - 30, y: door[1] - 26, w: 60, h: 22, to: 'house', entry: 'door'},
      {x: gate[0] - 50, y: gate[1] - 40, w: 100, h: 36, to: 'dungeon', entry: 'start'}],
    entries: {house: [door[0], door[1] + 60], dungeon: [gate[0], gate[1] + 60]},
    interact: [],
  };
}

export const AREAS = {house: house(), meadow: meadow()};
