// Code-drawn dungeon rooms, in the same outlined style as the house and the meadow (src/kit.js).
// Each region's stone (src/regions.js: stone) colours the floor and walls and picks its touches:
// frost (snow and icicles), moss (vines and tufts), banners (red cloth), sand (drifts and cracks).
// paintRoom draws the whole room into one picture; props and the chest are drawn on their own so
// hamsters and monsters can walk in front of and behind them.
import {rng, OUT, shape, fillOnly, line, rr, el, shadow} from './kit.js';
import {TS, COLS, ROWS, LANE} from './dungeon.js';

const W = COLS * TS, H = ROWS * TS, FL = TS, FR = W - TS, FT = 2 * TS, FB = H - TS;
const shade = (hex, k) => {   // lighten (k > 0) or darken (k < 0) a #rrggbb colour
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(c => c.toString(16).padStart(2, '0')).join('');
};
export const TORCHES = [[240, 46], [720, 46]];   // where the torches hang (the scene adds their flicker)

// The room: floor, walls, doorways (open, or shut while monsters are about), torches and the region's touches.
export function paintRoom(ctx, room, open, st) {
  const r = rng(room.seed), [face, faceDk, cap, hi] = st.wall, D = room.doors;
  const shut = d => D[d] && !open && D[d] !== 'exit';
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
    shape(ctx, arch, shut('up') ? '#7a4a28' : '#120a0e');
    if (shut('up')) {   // a heavy wooden door with iron bands
      ctx.save(); ctx.beginPath(); arch(); ctx.clip();
      for (let x = ux0; x < ux1; x += 16) line(ctx, [x, capH, x, FT], '#5a3519', 2);
      for (const y of [capH + 34, FT - 18]) fillOnly(ctx, () => ctx.rect(ux0, y, ux1 - ux0, 7), '#4a4a55');
      line(ctx, [(ux0 + ux1) / 2, capH, (ux0 + ux1) / 2, FT], OUT, 3);
      ctx.restore(); shape(ctx, el(ctx, (ux0 + ux1) / 2 + 9, FT - 34, 4, 4), '#d4a72c', 2);
    }
  }
  const sideOpen = (x0, x1, outward) => {   // dark beyond the gap, fading in
    const gr = ctx.createLinearGradient(outward > 0 ? x1 : x0, 0, outward > 0 ? x0 : x1, 0);
    gr.addColorStop(0, 'rgba(10,5,10,.85)'); gr.addColorStop(1, 'rgba(10,5,10,0)'); ctx.fillStyle = gr; ctx.fillRect(Math.min(x0, x1), ly0, Math.abs(x1 - x0), ly1 - ly0);
  };
  const bars = (x, y, w, h, vertical) => {   // an iron gate across a shut doorway
    fillOnly(ctx, () => ctx.rect(x, y, w, h), 'rgba(10,5,10,.55)');
    const n = 5;
    for (let k = 0; k <= n; k++) { const t = k / n; vertical ? line(ctx, [x + 4, y + t * h, x + w - 4, y + t * h], '#5b5d68', 6) : line(ctx, [x + t * w, y + 4, x + t * w, y + h - 4], '#5b5d68', 6); }
    vertical ? line(ctx, [x + w / 2, y, x + w / 2, y + h], '#43444e', 5) : line(ctx, [x, y + h / 2, x + w, y + h / 2], '#43444e', 5);
  };
  if (D.left) { line(ctx, [0, ly0, FL, ly0], OUT, 3); line(ctx, [0, ly1, FL, ly1], OUT, 3); shut('left') ? bars(4, ly0, FL - 8, ly1 - ly0, true) : sideOpen(0, FL, -1); }
  if (D.right) { line(ctx, [FR, ly0, W, ly0], OUT, 3); line(ctx, [FR, ly1, W, ly1], OUT, 3); shut('right') ? bars(FR + 4, ly0, TS - 8, ly1 - ly0, true) : sideOpen(FR, W, 1); }
  if (D.down) {
    line(ctx, [ux0, FB, ux0, H], OUT, 3); line(ctx, [ux1, FB, ux1, H], OUT, 3);
    if (D.down === 'exit') {   // the way out: daylight
      const gr = ctx.createLinearGradient(0, FB, 0, H); gr.addColorStop(0, 'rgba(255,236,170,0)'); gr.addColorStop(1, 'rgba(255,236,170,.75)');
      ctx.fillStyle = gr; ctx.fillRect(ux0, FB, ux1 - ux0, H - FB);
    } else if (shut('down')) bars(ux0, FB + 4, ux1 - ux0, TS - 8, false);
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

// Props, stood on their tile's bottom middle. pal: the region's stone.
export const PROP_SIZE = [64, 84, 32, 74];   // canvas w, h, and where the tile's bottom middle sits
export function paintProp(ctx, kind, st) {
  const [face, faceDk, cap, hi] = st.wall;
  shadow(ctx, 22, 7);
  if (kind === 'barrel') {
    shape(ctx, () => { ctx.moveTo(-17, -4); ctx.quadraticCurveTo(-22, -24, -17, -44); ctx.lineTo(17, -44); ctx.quadraticCurveTo(22, -24, 17, -4); ctx.closePath(); }, '#a8692f');
    for (const y of [-12, -36]) line(ctx, [-19, y, 19, y], '#5b5d68', 4);
    shape(ctx, el(ctx, 0, -44, 17, 6), '#8a5226', 2.5); line(ctx, [-6, -40, -6, -8], '#8a5226', 2); line(ctx, [7, -40, 7, -8], '#8a5226', 2);
  } else if (kind === 'crate' || kind === 'crate2') {
    const c = kind === 'crate' ? '#b98345' : '#a9763d', h = kind === 'crate' ? 40 : 34;
    shape(ctx, rr(ctx, -20, -h - 10, 40, 12, 3), shade(c, .15));
    shape(ctx, rr(ctx, -20, -h + 2, 40, h - 4, 3), c);
    line(ctx, [-16, -h + 6, 16, -4], '#7a5226', 3); line(ctx, [-16, -4, 16, -h + 6], '#7a5226', 3);
  } else if (kind === 'grave' || kind === 'cross') {
    if (kind === 'grave') shape(ctx, () => { ctx.moveTo(-16, -2); ctx.lineTo(-16, -34); ctx.arc(0, -34, 16, Math.PI, 0); ctx.lineTo(16, -2); ctx.closePath(); }, face);
    else { shape(ctx, rr(ctx, -6, -52, 12, 50, 3), face); shape(ctx, rr(ctx, -18, -42, 36, 11, 3), face); }
    if (kind === 'grave') { line(ctx, [-7, -32, 7, -32], faceDk, 3); line(ctx, [-7, -24, 7, -24], faceDk, 3); }
    fillOnly(ctx, el(ctx, 0, -2, 20, 5), shade(st.floor[0], -.2));
  } else if (kind === 'statue') {   // a gargoyle on a plinth
    shape(ctx, rr(ctx, -22, -24, 44, 24, 4), faceDk);
    fillOnly(ctx, rr(ctx, -19, -21, 38, 4, 2), shade(faceDk, .15));
    shape(ctx, () => { ctx.moveTo(-17, -24); ctx.quadraticCurveTo(-20, -52, -10, -62); ctx.lineTo(-14, -74); ctx.lineTo(-4, -64); ctx.lineTo(4, -64); ctx.lineTo(14, -74); ctx.lineTo(10, -62); ctx.quadraticCurveTo(20, -52, 17, -24); ctx.closePath(); }, face);
    for (const s of [-1, 1]) { shape(ctx, el(ctx, s * 7, -50, 4.5, 4), '#1a1216', 2); fillOnly(ctx, el(ctx, s * 7, -50, 1.6, 1.6), '#ffb347'); }
    shape(ctx, () => { ctx.moveTo(-8, -38); ctx.lineTo(8, -38); ctx.lineTo(5, -32); ctx.lineTo(-5, -32); ctx.closePath(); }, '#1a1216', 2);
    for (const x of [-5, 0, 5]) fillOnly(ctx, () => { ctx.moveTo(x - 2, -38); ctx.lineTo(x, -34); ctx.lineTo(x + 2, -38); ctx.closePath(); }, '#f2ead8');
    fillOnly(ctx, rr(ctx, -12, -58, 10, 3, 1.5), hi);
    if (st.accent === 'frost') shape(ctx, el(ctx, 0, -66, 10, 4), '#f4f8fb', 2);
    if (st.accent === 'moss') fillOnly(ctx, el(ctx, -10, -28, 9, 4), '#6f9a52');
  }
}

// The treasure chest, shut or open.
export const CHEST_SIZE = [72, 70, 36, 64];
export function paintChest(ctx, open) {
  shadow(ctx, 30, 8);
  shape(ctx, rr(ctx, -28, -32, 56, 30, 4), '#a8692f');
  for (const x of [-20, 20]) line(ctx, [x, -32, x, -2], '#d4a72c', 5);
  if (open) {
    shape(ctx, rr(ctx, -26, -36, 52, 8, 3), '#2b1608');
    fillOnly(ctx, el(ctx, 0, -36, 18, 5), '#ffd23f'); for (const x of [-10, 0, 10]) shape(ctx, el(ctx, x, -38, 5, 3), '#ffe066', 1.5);
    shape(ctx, () => { ctx.moveTo(-28, -36); ctx.lineTo(-24, -60); ctx.lineTo(24, -60); ctx.lineTo(28, -36); ctx.closePath(); }, '#8a5226');
  } else {
    shape(ctx, () => { ctx.moveTo(-28, -30); ctx.quadraticCurveTo(-28, -52, 0, -52); ctx.quadraticCurveTo(28, -52, 28, -30); ctx.closePath(); }, '#b8773a');
    for (const x of [-20, 20]) line(ctx, [x, -30, x, -50], '#d4a72c', 5);
    shape(ctx, rr(ctx, -6, -36, 12, 13, 2), '#d4a72c', 2.5); fillOnly(ctx, el(ctx, 0, -30, 2, 2.5), OUT);
  }
}
