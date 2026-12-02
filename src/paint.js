// Code-drawn art: the room, props, chest, spikes, pickups, projectiles and the (placeholder) humans.
// Each painter draws into a 2D canvas context. Static pieces are baked into Phaser textures once
// (bake()); humans are repainted into their own live texture every frame (src/actors.js).
// This is the start of the scene kit: places and props drawn by rules, not artwork.
import {W, H, FL, FR, FT, FB} from './config.js';

const TAU = Math.PI * 2;

// Shape helpers bound to one context. flash=true paints everything white (hit flash).
export function pen(ctx, flash = false) {
  const col = c => flash ? '#ffffff' : c;
  return {
    circ(x, y, r, c) { ctx.fillStyle = col(c); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); },
    ell(x, y, rx, ry, c) { ctx.fillStyle = col(c); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); },
    rrect(x, y, w, h, r, c) { ctx.fillStyle = col(c); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); },
    poly(pts, c) { ctx.fillStyle = col(c); ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); },
    shadow(x, y, rx) { ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * .36, 0, 0, TAU); ctx.fill(); },
    col,
  };
}

// ---------- the room ----------
export function paintRoom(ctx, open) {
  const {poly, rrect} = pen(ctx);
  ctx.fillStyle = '#3a3246'; ctx.fillRect(0, 0, W, H);
  for (let y = 0, row = 0; y < H; y += 22, row++) for (let x = (row % 2) * -22; x < W; x += 44) {
    if (x + 44 > FL && x < FR && y + 22 > FT && y < FB) continue;
    ctx.fillStyle = (x * 7 + y * 3) % 5 ? '#4c4359' : '#463e52'; ctx.fillRect(x + 1, y + 1, 42, 20);
  }
  const g = ctx.createLinearGradient(0, FT - 30, 0, FT); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
  ctx.fillStyle = g; ctx.fillRect(FL, FT - 30, FR - FL, 30);
  for (let y = FT; y < FB; y += 36) for (let x = FL; x < FR; x += 36) { const h = ((x * 13 + y * 7) >> 3) % 4; ctx.fillStyle = ['#544a62', '#4f4560', '#58506a', '#4b4258'][h]; ctx.fillRect(x, y, 35, 35); }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(FL, FT, FR - FL, 10); ctx.fillRect(FL, FT, 8, FB - FT); ctx.fillRect(FR - 8, FT, 8, FB - FT);
  for (const bx of [400, 560]) {
    poly([bx - 13, FT - 70, bx + 13, FT - 70, bx + 13, FT - 30, bx, FT - 38, bx - 13, FT - 30], '#9e2a2a');
    ctx.strokeStyle = '#e0b23a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx - 6, FT - 62); ctx.lineTo(bx + 6, FT - 46); ctx.moveTo(bx + 6, FT - 62); ctx.lineTo(bx - 6, FT - 46); ctx.stroke();
    rrect(bx - 16, FT - 73, 32, 4, 2, '#6b4423');
  }
  for (const [x, y, w, h, dir] of DOORS) {
    ctx.fillStyle = '#120e18'; ctx.beginPath(); ctx.roundRect(x, y, w, h, dir === 'up' ? [18, 18, 0, 0] : 4); ctx.fill();
    if (!open) { ctx.fillStyle = '#6d6878'; if (dir === 'up' || dir === 'down') for (let i = 1; i < 5; i++) ctx.fillRect(x + i * w / 5 - 2, y + 2, 4, h - 4); else for (let i = 1; i < 4; i++) ctx.fillRect(x + 2, y + i * h / 4 - 2, w - 4, 4); }
  }
  for (const [tx, ty] of TORCH_BRACKETS) rrect(tx - 4, ty, 8, 14, 2, '#5c3b22');
}
export const DOORS = [[444, FT - 58, 72, 58, 'up'], [444, FB, 72, 40, 'down'], [FL - 40, 262, 40, 64, 'left'], [FR, 262, 40, 64, 'right']];
const TORCH_BRACKETS = [[300, FT - 40], [660, FT - 40], [300, FB + 22], [660, FB + 22]];

// ---------- props (origin: bottom centre, at (w/2, h - 8)) ----------
export function paintProp(ctx, k, r) {
  const {rrect, ell, shadow} = pen(ctx), x = 0, y = 0;
  shadow(x, y, r);
  if (k === 'barrel') { rrect(x - r * .85, y - r * 2.1, r * 1.7, r * 2.1, 6, '#7a4a24'); rrect(x - r * .85, y - r * 1.65, r * 1.7, 3, 1, '#4a3322'); rrect(x - r * .85, y - r * .7, r * 1.7, 3, 1, '#4a3322'); ell(x, y - r * 2.1, r * .85, r * .3, '#94602f'); }
  else if (k === 'crate') { rrect(x - r, y - r * 2.2, r * 2, r * 2.2, 3, '#9a6a34'); ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2.5; ctx.strokeRect(x - r + 3, y - r * 2.2 + 3, r * 2 - 6, r * 2.2 - 6); ctx.beginPath(); ctx.moveTo(x - r + 3, y - 3); ctx.lineTo(x + r - 3, y - r * 2.2 + 3); ctx.stroke(); }
  else { ell(x, y - r, r, r * 1.1, '#a86a3c'); rrect(x - r * .5, y - r * 2.4, r, r * .6, 2, '#94582e'); }
}
export function paintChest(ctx, open) {
  const {rrect, shadow} = pen(ctx), x = 0, y = 0;
  shadow(x, y, 22);
  rrect(x - 22, y - 26, 44, 26, 4, '#a2362b'); rrect(x - 22, y - 14, 44, 4, 1, '#d4a72c');
  if (open) { rrect(x - 22, y - 46, 44, 14, 4, '#7d2820'); rrect(x - 18, y - 30, 36, 6, 2, '#ffe066'); }
  else { rrect(x - 22, y - 38, 44, 14, 6, '#b8402f'); rrect(x - 4, y - 24, 8, 10, 2, '#d4a72c'); }
}
// Spike trap, centred: state 'down', 'warn' or 'up'
export function paintSpikes(ctx, state) {
  const {rrect, poly} = pen(ctx), x = 0, y = 0;
  rrect(x - 32, y - 24, 64, 48, 4, '#3b3446'); ctx.fillStyle = '#2a2433';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ctx.fillRect(x - 26 + i * 15, y - 17 + j * 14, 6, 4);
  if (state !== 'down') { const h = state === 'up' ? 14 : 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const bx = x - 23 + i * 15, by = y - 13 + j * 14; poly([bx - 5, by, bx, by - h, bx + 5, by], state === 'up' ? '#d8dde6' : '#9aa0aa'); } }
}

// ---------- small things ----------
export function paintGlow(ctx, r, rgb) {
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
}
export function paintFlame(ctx) { const {ell} = pen(ctx); ell(0, -4, 7, 11, '#ff8a2a'); ell(0, -2, 4, 7, '#ffd25a'); }
export function paintCoin(ctx) { const {circ} = pen(ctx); circ(0, 0, 6, '#f2b81f'); circ(0, 0, 3.5, '#ffd95a'); }
export function paintArrow(ctx, enemy) {
  const {rrect, poly} = pen(ctx);
  rrect(-12, -1, 16, 2, 1, enemy ? '#c0392b' : '#e8d9b0'); poly([4, -3.5, 10, 0, 4, 3.5], '#cfd6de');
  poly([-12, -1, -16, -4, -14, 0, -16, 4], enemy ? '#7a1f17' : '#6fbf73');
}
export function paintOrb(ctx) {
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 14); g.addColorStop(0, 'rgba(240,200,255,1)'); g.addColorStop(.4, 'rgba(180,100,255,.8)'); g.addColorStop(1, 'rgba(180,100,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
}

// ---------- humans (placeholder until the drawn enemy sheets) ----------
// Origin at the feet. e: {type, face, walk, windup, windMax, flash, spawn}
export function paintHuman(ctx, e) {
  const brute = e.type === 'brute', s = brute ? 2.4 : 1.45, f = e.face;
  const flash = e.flash > 0, {circ, rrect, poly, shadow, col} = pen(ctx, flash);
  shadow(0, 0, brute ? 34 : 20);
  ctx.save();
  if (e.spawn > 0) ctx.globalAlpha = Math.max(0, Math.min(1, 1 - e.spawn / .5));
  ctx.scale(f * s, s);
  const sw = Math.sin(e.walk) * 2.5;
  rrect(-7, -11 + sw * .4, 5, 11 - sw * .4, 2, '#4a3322'); rrect(2, -11 - sw * .4, 5, 11 + sw * .4, 2, '#4a3322');
  rrect(-10, -30, 20, 21, 6, brute ? '#8b5a3a' : '#7b5235');
  rrect(-10, -16, 20, 3.5, 1, '#3b2a1c'); circ(0, -14.5, 2, '#d4a72c');
  if (brute) rrect(-10, -30, 6, 12, 3, '#f0c08e');
  const wind = e.windup > 0 ? 1 - e.windup / e.windMax : 0;
  circ(-11, -20, 4, '#f0c08e');
  circ(0, -38, 10, '#f0c08e');
  if (brute) { ctx.fillStyle = col('#80868f'); ctx.beginPath(); ctx.arc(0, -40, 11, Math.PI, TAU); ctx.fill(); rrect(-11, -42, 22, 4, 1, '#5c6168'); for (const sx of [-6, 0, 6]) poly([sx - 2, -49, sx, -55, sx + 2, -49], '#b0b5bc'); }
  else { rrect(-10, -45, 20, 4.5, 1, '#c0392b'); rrect(-15, -44, 6, 3, 1, '#c0392b'); }
  circ(3, -37, 1.7, '#1c1416'); circ(7.5, -37, 1.7, '#1c1416');
  ctx.strokeStyle = col('#3a2414'); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(1, -41.5); ctx.lineTo(5, -40); ctx.moveTo(9.5, -41.5); ctx.lineTo(6, -40); ctx.moveTo(3, -32); ctx.lineTo(8, -32.5); ctx.stroke();
  ctx.save(); ctx.translate(11, -21);
  if (e.type === 'archer') {
    ctx.strokeStyle = col('#8a5a2b'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(2, 0, 13, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = col('#eeeeee'); ctx.lineWidth = 1; const pull = wind * 7; ctx.beginPath(); ctx.moveTo(2 + 13 * Math.cos(1.25), -13 * Math.sin(1.25)); ctx.lineTo(-pull, 0); ctx.lineTo(2 + 13 * Math.cos(1.25), 13 * Math.sin(1.25)); ctx.stroke();
  } else {
    ctx.rotate(-.4 - 1.7 * wind);
    if (brute) { rrect(0, -2, 17, 4, 1, '#6b4423'); circ(21, 0, 7, '#80868f'); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; poly([21 + Math.cos(a - .25) * 6, Math.sin(a - .25) * 6, 21 + Math.cos(a) * 11, Math.sin(a) * 11, 21 + Math.cos(a + .25) * 6, Math.sin(a + .25) * 6], '#b0b5bc'); } }
    else { rrect(0, -1.5, 5, 3, 1, '#6b4423'); rrect(4, -4, 2.5, 8, 1, '#d4a72c'); rrect(6, -1.5, 13, 3, 1, '#cfd6de'); }
  }
  circ(0, 0, 4, '#f0c08e');
  ctx.restore(); ctx.restore();
}

// Bake a painter into a Phaser texture. (ox, oy) is where the painter's origin sits in the canvas,
// so a sprite using the texture should use origin (ox / w, oy / h). Drawn at `res` for crisp scaling.
export function bake(scene, key, w, h, ox, oy, paint, res = 2) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const ctx = c.getContext('2d'); ctx.scale(res, res); ctx.translate(ox, oy); paint(ctx);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, c);
  return {key, ox: ox / w, oy: oy / h, res};
}
