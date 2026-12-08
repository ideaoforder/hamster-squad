// Code-drawn dungeon rooms, in the same outlined style as the house and the meadow (src/kit.js).
// Each region's stone (src/regions.js: stone) colours the floor and walls and picks its touches:
// frost (snow and icicles), moss (vines and tufts), banners (red cloth), sand (drifts and cracks).
// paintRoom draws the whole room into one picture; props and chests are separate pictures from the
// prop library (src/props.js), so hamsters and monsters can walk in front of and behind them.
import {rng, OUT, shape, fillOnly, line, rr, el, shade} from './kit.js';
import {TS, COLS, ROWS, LANE} from './dungeon.js';

const W = COLS * TS, H = ROWS * TS, FL = TS, FR = W - TS, FT = 2 * TS, FB = H - TS;
export const TORCHES = [[240, 46], [720, 46]];   // where the torches hang (the scene adds their flicker)

// The room: floor, walls, doorways (open, or shut while monsters are about), torches and the region's touches.
export function paintRoom(ctx, room, open, st) {
  const r = rng(room.seed), [face, faceDk, cap, hi] = st.wall, D = room.doors;
  const locked = d => D[d] === 'lock' || D[d] === 'boss';
  const shut = d => D[d] && D[d] !== 'exit' && (!open || locked(d));
  ctx.fillStyle = st.void; ctx.fillRect(0, 0, W, H);

  // ---- floor: staggered flagstones, a few cracked; the doorways' floor too
  const floorArea = [[FL, FT - 30, FR - FL, FB - FT + 30]];
  if (D.left) floorArea.push([0, LANE.left[0], FL, LANE.left[1] - LANE.left[0]]);
  if (D.right) floorArea.push([FR, LANE.right[0], TS, LANE.right[1] - LANE.right[0]]);
  if (D.down) floorArea.push([LANE.down[0], FB, LANE.down[1] - LANE.down[0], TS]);
  ctx.save(); ctx.beginPath(); for (const [x, y, w, h] of floorArea) ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = st.grout; ctx.fillRect(0, 0, W, H);
  for (let y = FT - 48, row = 0; y < H; y += 48, row++) for (let x = (row % 2) * -24; x < W; x += 48) {
    const c = st.floor[Math.floor(r() * st.floor.length)];
    fillOnly(ctx, rr(ctx, x + 2, y + 2, 44, 44, 6), c);
    fillOnly(ctx, rr(ctx, x + 5, y + 4, 38, 6, 3), shade(c, .12));          // a lit top edge
    if (r() < .12) line(ctx, [x + 10 + r() * 10, y + 8 + r() * 10, x + 22 + r() * 6, y + 22 + r() * 6, x + 30 + r() * 10, y + 26 + r() * 12], shade(st.grout, -.2), 2);
  }
  for (const d of room.decor) {   // scuffs and pebbles
    const x = d.c * TS + 24, y = d.r * TS + 24;
    if (d.kind === 'pebbles') for (let k = 0; k < 3; k++) shape(ctx, el(ctx, x + (r() - .5) * 24, y + (r() - .5) * 16, 4 + r() * 2, 3), shade(st.floor[0], -.15), 1.5);
    else fillOnly(ctx, el(ctx, x, y, 10 + r() * 8, 4 + r() * 3), shade(st.grout, .1));
  }
  floorTouches(ctx, r, st);
  paintObstacles(ctx, room, st);
  // shade under the top wall and along the sides
  let g = ctx.createLinearGradient(0, FT, 0, FT + 56); g.addColorStop(0, 'rgba(10,5,10,.45)'); g.addColorStop(1, 'rgba(10,5,10,0)');
  ctx.fillStyle = g; ctx.fillRect(0, FT - 30, W, 86);
  for (const [x0, x1] of [[FL, FL + 30], [FR, FR - 30]]) { g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(10,5,10,.3)'); g.addColorStop(1, 'rgba(10,5,10,0)'); ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), FT, 30, FB - FT); }
  ctx.restore();

  // ---- top wall: a cap along the top, a brick face below it
  const capH = 22;
  ctx.fillStyle = cap; ctx.fillRect(0, 0, W, capH);
  for (let y = capH, row = 0; y < FT; y += 18, row++) for (let x = (row % 2) * -24; x < W; x += 48) {
    const c = r() < .5 ? face : shade(face, (r() - .5) * .16);
    fillOnly(ctx, rr(ctx, x + 1.5, y + 1.5, 45, 15, 3), c);
    fillOnly(ctx, rr(ctx, x + 4, y + 3, 30, 3, 1.5), shade(c, .14));
  }
  fillOnly(ctx, () => ctx.rect(0, FT - 8, W, 8), faceDk);                 // foot of the wall
  line(ctx, [0, capH, W, capH], OUT, 3); line(ctx, [0, FT, W, FT], OUT, 3);
  // ---- side walls and bottom ledge, seen from above: big capstones
  const capstones = (x, y, w, h, vertical) => {
    fillOnly(ctx, () => ctx.rect(x, y, w, h), cap);
    const n = vertical ? Math.ceil(h / 60) : Math.ceil(w / 80);
    for (let k = 0; k < n; k++) {
      const bx = vertical ? x + 4 : x + k * 80 + 3, by = vertical ? y + k * 60 + 3 : y + 6, bw = vertical ? w - 8 : 74, bh = vertical ? 54 : h - 10;
      fillOnly(ctx, rr(ctx, bx, by, bw, bh, 5), shade(cap, (r() - .5) * .1 + .06));
      fillOnly(ctx, rr(ctx, bx + 3, by + 3, bw - 6, 4, 2), hi);
    }
  };
  capstones(0, capH, FL, H - capH, true); capstones(FR, capH, TS, H - capH, true); capstones(FL, FB, FR - FL, H - FB, false);
  line(ctx, [FL, FT, FL, FB, FR, FB, FR, FT], OUT, 3);                    // the floor's rim
  fillOnly(ctx, () => ctx.rect(0, 0, W, 4), OUT);

  // ---- doorways
  const [ux0, ux1] = LANE.up, [ly0, ly1] = LANE.left;
  if (D.up) {   // an arch in the brick face
    const arch = () => { ctx.moveTo(ux0, FT); ctx.lineTo(ux0, capH + 22); ctx.quadraticCurveTo((ux0 + ux1) / 2, capH - 14, ux1, capH + 22); ctx.lineTo(ux1, FT); ctx.closePath(); };
    shape(ctx, () => { ctx.moveTo(ux0 - 12, FT); ctx.lineTo(ux0 - 12, capH + 18); ctx.quadraticCurveTo((ux0 + ux1) / 2, capH - 30, ux1 + 12, capH + 18); ctx.lineTo(ux1 + 12, FT); ctx.closePath(); }, shade(face, .12));
    const boss = D.up === 'boss';
    shape(ctx, arch, shut('up') ? (boss ? '#6b1f2a' : '#7a4a28') : '#120a0e');
    if (shut('up')) {   // a heavy wooden door with iron bands (the boss door: dark red, gold trim)
      ctx.save(); ctx.beginPath(); arch(); ctx.clip();
      for (let x = ux0; x < ux1; x += 16) line(ctx, [x, capH, x, FT], boss ? '#4a1018' : '#5a3519', 2);
      for (const y of [capH + 34, FT - 18]) fillOnly(ctx, () => ctx.rect(ux0, y, ux1 - ux0, 7), boss ? '#d4a72c' : '#4a4a55');
      line(ctx, [(ux0 + ux1) / 2, capH, (ux0 + ux1) / 2, FT], OUT, 3);
      ctx.restore();
      if (D.up === 'lock') padlock(ctx, (ux0 + ux1) / 2, FT - 30); else if (boss) bossMark(ctx, (ux0 + ux1) / 2, FT - 34);
      else shape(ctx, el(ctx, (ux0 + ux1) / 2 + 9, FT - 34, 4, 4), '#d4a72c', 2);
    }
  }
  const sideOpen = (x0, x1, outward) => {   // dark beyond the gap, fading in
    const gr = ctx.createLinearGradient(outward > 0 ? x1 : x0, 0, outward > 0 ? x0 : x1, 0);
    gr.addColorStop(0, 'rgba(10,5,10,.85)'); gr.addColorStop(1, 'rgba(10,5,10,0)'); ctx.fillStyle = gr; ctx.fillRect(Math.min(x0, x1), ly0, Math.abs(x1 - x0), ly1 - ly0);
  };
  const bars = (x, y, w, h, vertical, d) => {   // an iron gate across a shut doorway (with a padlock if locked)
    const after = () => { if (D[d] === 'lock') padlock(ctx, x + w / 2, y + h / 2); if (D[d] === 'boss') bossMark(ctx, x + w / 2, y + h / 2); };
    fillOnly(ctx, () => ctx.rect(x, y, w, h), 'rgba(10,5,10,.55)');
    const n = 5;
    for (let k = 0; k <= n; k++) { const t = k / n; vertical ? line(ctx, [x + 4, y + t * h, x + w - 4, y + t * h], '#5b5d68', 6) : line(ctx, [x + t * w, y + 4, x + t * w, y + h - 4], '#5b5d68', 6); }
    vertical ? line(ctx, [x + w / 2, y, x + w / 2, y + h], '#43444e', 5) : line(ctx, [x, y + h / 2, x + w, y + h / 2], '#43444e', 5);
    after();
  };
  if (D.left) { line(ctx, [0, ly0, FL, ly0], OUT, 3); line(ctx, [0, ly1, FL, ly1], OUT, 3); shut('left') ? bars(4, ly0, FL - 8, ly1 - ly0, true, 'left') : sideOpen(0, FL, -1); }
  if (D.right) { line(ctx, [FR, ly0, W, ly0], OUT, 3); line(ctx, [FR, ly1, W, ly1], OUT, 3); shut('right') ? bars(FR + 4, ly0, TS - 8, ly1 - ly0, true, 'right') : sideOpen(FR, W, 1); }
  if (D.down) {
    line(ctx, [ux0, FB, ux0, H], OUT, 3); line(ctx, [ux1, FB, ux1, H], OUT, 3);
    if (D.down === 'exit') {   // the way out: daylight
      const gr = ctx.createLinearGradient(0, FB, 0, H); gr.addColorStop(0, 'rgba(255,236,170,0)'); gr.addColorStop(1, 'rgba(255,236,170,.75)');
      ctx.fillStyle = gr; ctx.fillRect(ux0, FB, ux1 - ux0, H - FB);
    } else if (shut('down')) bars(ux0, FB + 4, ux1 - ux0, TS - 8, false, 'down');
    else { const gr = ctx.createLinearGradient(0, FB, 0, H); gr.addColorStop(0, 'rgba(10,5,10,0)'); gr.addColorStop(1, 'rgba(10,5,10,.85)'); ctx.fillStyle = gr; ctx.fillRect(ux0, FB, ux1 - ux0, H - FB); }
  }

  // ---- torches
  for (const [x, y] of TORCHES) {
    shape(ctx, rr(ctx, x - 5, y, 10, 22, 3), '#5a4030', 2.5);
    shape(ctx, rr(ctx, x - 9, y - 4, 18, 8, 3), '#4a4a55', 2.5);
    shape(ctx, () => { ctx.moveTo(x - 8, y - 4); ctx.quadraticCurveTo(x - 10, y - 18, x, y - 30); ctx.quadraticCurveTo(x + 10, y - 18, x + 8, y - 4); ctx.closePath(); }, '#ff9f2e', 2.5);
    fillOnly(ctx, () => { ctx.moveTo(x - 4, y - 4); ctx.quadraticCurveTo(x - 4, y - 14, x, y - 20); ctx.quadraticCurveTo(x + 4, y - 14, x + 4, y - 4); ctx.closePath(); }, '#ffe066');
  }
  wallTouches(ctx, r, st, capH);
}

// Pits (dark holes with a stone lip), stone blocks, and a raised dais with steps.
function paintObstacles(ctx, room, st) {
  const [face, faceDk, cap, hi] = st.wall, obs = room.obstacles || [];
  const is = (c, r, k) => obs.some(o => o.c === c && o.r === r && o.kind === k);
  if (room.dais) {   // a platform a step up, with stairs in the middle of its front
    const {c0, c1, r0, r1} = room.dais, x = c0 * TS, y = r0 * TS, w = (c1 - c0 + 1) * TS, h = (r1 - r0 + 1) * TS;
    shape(ctx, rr(ctx, x, y - 6, w, h, 6), shade(st.floor[0], .08));
    for (let k = 0; k < (c1 - c0 + 1) * (r1 - r0 + 1); k++) { const cx = x + (k % (c1 - c0 + 1)) * TS, cy = y - 6 + Math.floor(k / (c1 - c0 + 1)) * TS; fillOnly(ctx, rr(ctx, cx + 4, cy + 4, TS - 8, TS - 8, 5), shade(st.floor[k % st.floor.length], .1)); }
    shape(ctx, () => ctx.rect(x, y + h - 6, w, 14), faceDk);
    const sx = x + w / 2 - 40; for (let k = 0; k < 3; k++) shape(ctx, rr(ctx, sx - k * 6, y + h - 6 + k * 6, 80 + k * 12, 8, 2), shade(face, .1 - k * .05), 2);
  }
  for (const o of obs) {
    const x = o.c * TS, y = o.r * TS;
    if (o.kind === 'pit') {
      fillOnly(ctx, () => ctx.rect(x, y, TS, TS), '#0b070d');
      if (!is(o.c, o.r - 1, 'pit')) {   // the far wall of the hole, lit from above
        const g = ctx.createLinearGradient(0, y, 0, y + 20); g.addColorStop(0, faceDk); g.addColorStop(1, '#0b070d');
        ctx.fillStyle = g; ctx.fillRect(x, y, TS, 20);
      }
      const edge = (x0, y0, x1, y1) => line(ctx, [x0, y0, x1, y1], OUT, 3.5);
      if (!is(o.c, o.r - 1, 'pit')) { edge(x, y, x + TS, y); fillOnly(ctx, () => ctx.rect(x, y - 4, TS, 4), hi); }
      if (!is(o.c, o.r + 1, 'pit')) { edge(x, y + TS, x + TS, y + TS); fillOnly(ctx, () => ctx.rect(x, y + TS, TS, 3), shade(st.floor[0], -.15)); }
      if (!is(o.c - 1, o.r, 'pit')) edge(x, y, x, y + TS);
      if (!is(o.c + 1, o.r, 'pit')) edge(x + TS, y, x + TS, y + TS);
    } else {   // a stone block: a top you see from above and a front face below it
      shape(ctx, rr(ctx, x + 1, y + 30, TS - 2, 18, 4), faceDk, 3);
      shape(ctx, rr(ctx, x + 1, y - 4, TS - 2, 38, 5), face, 3);
      fillOnly(ctx, rr(ctx, x + 6, y + 1, TS - 12, 5, 2), hi);
      line(ctx, [x + 10, y + 16, x + 22, y + 22], shade(face, -.15), 2);
    }
  }
}

// A big gold padlock (a small-key door) and the boss door's mark.
function padlock(ctx, x, y) {
  ctx.beginPath(); ctx.arc(x, y - 6, 8, Math.PI, 0); ctx.strokeStyle = OUT; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 3.5; ctx.stroke();
  shape(ctx, rr(ctx, x - 12, y - 6, 24, 20, 4), '#e8b62c', 2.5); fillOnly(ctx, el(ctx, x, y + 2, 3, 3), OUT); fillOnly(ctx, () => ctx.rect(x - 1.2, y + 3, 2.4, 6), OUT);
}
function bossMark(ctx, x, y) {   // a gold horned skull
  shape(ctx, () => { ctx.moveTo(x - 16, y - 12); ctx.quadraticCurveTo(x - 22, y - 26, x - 26, y - 26); ctx.quadraticCurveTo(x - 18, y - 10, x - 10, y - 6); ctx.closePath(); }, '#e8b62c', 2);
  shape(ctx, () => { ctx.moveTo(x + 16, y - 12); ctx.quadraticCurveTo(x + 22, y - 26, x + 26, y - 26); ctx.quadraticCurveTo(x + 18, y - 10, x + 10, y - 6); ctx.closePath(); }, '#e8b62c', 2);
  shape(ctx, () => { ctx.moveTo(x - 13, y + 4); ctx.quadraticCurveTo(x - 15, y - 16, x, y - 16); ctx.quadraticCurveTo(x + 15, y - 16, x + 13, y + 4); ctx.lineTo(x + 7, y + 12); ctx.lineTo(x - 7, y + 12); ctx.closePath(); }, '#f2d272', 2.5);
  for (const s of [-1, 1]) fillOnly(ctx, el(ctx, x + s * 5.5, y - 4, 4, 4.5), OUT);
  fillOnly(ctx, () => { ctx.moveTo(x - 2, y + 5); ctx.lineTo(x + 2, y + 5); ctx.lineTo(x, y + 1); ctx.closePath(); }, OUT);
}

// The region's touches on the floor (drawn under the wall shadow).
function floorTouches(ctx, r, st) {
  if (st.accent === 'frost') for (let k = 0; k < 9; k++) {   // snow blown in along the walls
    const x = r() < .5 ? FL + r() * 60 : FR - r() * 60, y = FT + r() * (FB - FT);
    fillOnly(ctx, el(ctx, x, y, 22 + r() * 26, 10 + r() * 8), 'rgba(245,250,255,.75)');
  }
  if (st.accent === 'sand') for (let k = 0; k < 10; k++) {    // drifts of sand
    const x = FL + r() * (FR - FL), y = r() < .6 ? FT + 6 + r() * 30 : FT + r() * (FB - FT);
    fillOnly(ctx, el(ctx, x, y, 26 + r() * 30, 8 + r() * 7), 'rgba(236,206,150,.8)');
  }
  if (st.accent === 'moss') for (let k = 0; k < 14; k++) {    // moss in the cracks
    const x = FL + r() * (FR - FL), y = FT + r() * (FB - FT);
    for (let j = 0; j < 3; j++) fillOnly(ctx, el(ctx, x + (r() - .5) * 18, y + (r() - .5) * 8, 6 + r() * 6, 3 + r() * 3), r() < .5 ? '#6f9a52' : '#5d8746');
  }
  if (st.accent === 'banners') for (let k = 0; k < 8; k++) {  // dark puddles reflecting the red moon
    const x = FL + 40 + r() * (FR - FL - 80), y = FT + 40 + r() * (FB - FT - 60);
    fillOnly(ctx, el(ctx, x, y, 16 + r() * 22, 6 + r() * 6), 'rgba(60,20,30,.35)'); fillOnly(ctx, el(ctx, x - 4, y - 1, 6, 2), 'rgba(255,120,120,.35)');
  }
}
// The region's touches on the walls.
function wallTouches(ctx, r, st, capH) {
  if (st.accent === 'frost') {   // snow on the cap, icicles off it
    fillOnly(ctx, () => { ctx.moveTo(0, capH); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, capH - 6 - r() * 6); ctx.lineTo(W, capH); ctx.closePath(); }, '#f4f8fb');
    for (let x = 30; x < W; x += 30 + r() * 50) { if (x > LANE.up[0] - 20 && x < LANE.up[1] + 20) continue; const l = 10 + r() * 22;
      shape(ctx, () => { ctx.moveTo(x - 5, capH); ctx.lineTo(x, capH + l); ctx.lineTo(x + 5, capH); ctx.closePath(); }, '#dff1ff', 2); }
  }
  if (st.accent === 'moss') for (let x = 60; x < W - 40; x += 90 + r() * 120) {   // vines down the wall
    if (x > LANE.up[0] - 30 && x < LANE.up[1] + 30) continue;
    const l = 30 + r() * 50; line(ctx, [x, capH - 4, x + 6, capH + l * .5, x - 2, capH + l], '#3f6b37', 4);
    for (let y = capH + 8; y < capH + l; y += 12) shape(ctx, el(ctx, x + (y % 24 ? 7 : -5), y, 6, 4), '#6a9a5a', 1.5);
  }
  if (st.accent === 'banners') for (const x of [130, 360, 600, 830]) {   // tattered red banners
    shape(ctx, () => { ctx.moveTo(x - 20, capH + 2); ctx.lineTo(x + 20, capH + 2); ctx.lineTo(x + 20, capH + 60); ctx.lineTo(x + 10, capH + 50); ctx.lineTo(x, capH + 64); ctx.lineTo(x - 10, capH + 50); ctx.lineTo(x - 20, capH + 60); ctx.closePath(); }, '#a8323a', 2.5);
    shape(ctx, el(ctx, x, capH + 26, 8, 8), '#e9c46a', 2);
    line(ctx, [x - 24, capH + 2, x + 24, capH + 2], '#4a3a30', 4);
  }
  if (st.accent === 'sand') {    // cracks, and sand heaped at the wall's foot
    for (let k = 0; k < 6; k++) { const x = 40 + r() * (W - 80); line(ctx, [x, capH + 6, x + 6, capH + 22, x - 2, capH + 38], shade(st.wall[1], -.25), 2); }
    ctx.save(); ctx.beginPath(); ctx.rect(FL, FT + 2, FR - FL, 30); ctx.clip();   // sand heaped against the wall's foot
    for (let x = FL + 20; x < FR; x += 90 + r() * 120) fillOnly(ctx, el(ctx, x, FT + 2, 34 + r() * 24, 12), 'rgba(236,206,150,.85)');
    ctx.restore();
  }
}
