// The scene kit: places and props drawn by code in the hamsters' style (Style E: bold dark outlines,
// flat colours, one shade tone, rounded shapes). Every painter draws into a 2D canvas context.
// Props draw with their origin at the bottom centre (where they touch the floor), so they depth-sort by y.
// Ground painters fill a whole area once. See src/areas.js for where things go.

const OUT = '#2b1d16', TAU = Math.PI * 2;

// Fill a path and give it the outline. path: a function that traces the shape on ctx.
function shape(ctx, path, fill, lw = 3) {
  ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
}
const rr = (ctx, x, y, w, h, r) => () => ctx.roundRect(x, y, w, h, r);
const el = (ctx, x, y, rx, ry) => () => ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
function fillOnly(ctx, path, fill) { ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill(); }
function line(ctx, pts, col = OUT, lw = 3) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke(); }
const shadow = (ctx, rx, ry = rx * .32) => fillOnly(ctx, el(ctx, 0, 0, rx, ry), 'rgba(40,20,10,.28)');

// A small seeded random generator, so painted details (wood knots, grass tufts) stay put.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// =============== the hamster house, inside ===============

// Plank floor (the drawing's long wavy boards), filling w x h from (0, 0).
export function paintPlanks(ctx, w, h, seed = 7) {
  const r = rng(seed), tones = ['#c98a52', '#c4854d', '#cf935a', '#c07f48'], bh = 34;
  for (let y = 0, row = 0; y < h; y += bh, row++) {
    let x = -r() * 160;
    while (x < w) {
      const len = 160 + r() * 200;
      ctx.fillStyle = tones[(row + Math.floor(x / 50)) % tones.length]; ctx.fillRect(x, y, len, bh);
      fillOnly(ctx, rr(ctx, x + 6, y + bh - 7, len - 12, 4, 2), 'rgba(0,0,0,.06)');   // board's lower edge shade
      if (r() < .35) { const kx = x + 30 + r() * (len - 60); fillOnly(ctx, el(ctx, kx, y + bh / 2, 6, 3), '#9a5f33'); }
      line(ctx, [x, y + 2, x, y + bh - 2], '#8a5530', 2.5);
      x += len;
    }
    // a gentle wave in the seams, like the drawing
    ctx.beginPath(); for (let sx = 0; sx <= w; sx += 24) ctx.lineTo(sx, y + Math.sin(sx / 140 + row) * 1.5);
    ctx.strokeStyle = '#8a5530'; ctx.lineWidth = 2.5; ctx.stroke();
  }
}
// The back wall: wallpaper with a stripe, a wainscot rail and a baseboard. Drawn in (0, 0, w, h).
export function paintBackWall(ctx, w, h) {
  ctx.fillStyle = '#f2dfba'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 36) { ctx.fillStyle = '#ead3a6'; ctx.fillRect(x + 12, 0, 12, h * .55); }
  for (let x = 0; x < w; x += 72) fillOnly(ctx, el(ctx, x + 18, h * .3, 3, 3), '#e3b98a');
  ctx.fillStyle = '#b77748'; ctx.fillRect(0, h * .55, w, h * .45);           // wood wainscot
  for (let x = 0; x < w; x += 60) line(ctx, [x, h * .58, x, h - 14], '#9a5f33', 2);
  ctx.fillStyle = '#8a5530'; ctx.fillRect(0, h * .55 - 6, w, 8);            // rail
  ctx.fillStyle = '#7a4a2b'; ctx.fillRect(0, h - 14, w, 14);                 // baseboard
  line(ctx, [0, h, w, h], OUT, 4);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, h, w, 10);              // shadow cast on the floor
}
// Side walls seen from above: a thick wooden edge.
export function paintSideWall(ctx, w, h) {
  ctx.fillStyle = '#8a5530'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#a0683c'; ctx.fillRect(4, 0, w - 8, h);
  line(ctx, [0, 0, 0, h], OUT, 3); line(ctx, [w, 0, w, h], OUT, 3);
}
// The wardrobe from the drawing: two tall doors with round knobs, a crown on top, little feet.
export function paintWardrobe(ctx) {
  const w = 120, h = 178, x = -w / 2, y = -h;
  shadow(ctx, 70, 14);
  shape(ctx, rr(ctx, x + 10, -10, 12, 12, 3), '#6e3f22'); shape(ctx, rr(ctx, w / 2 - 22, -10, 12, 12, 3), '#6e3f22');   // feet
  shape(ctx, rr(ctx, x, y + 12, w, h - 20, 6), '#a0623a');                                                           // body
  shape(ctx, rr(ctx, x - 8, y, w + 16, 18, 5), '#8a5230');                                                           // crown
  for (const dx of [0, w / 2]) {                                                                                     // doors
    shape(ctx, rr(ctx, x + 8 + dx, y + 26, w / 2 - 12, h - 44, 5), '#b8743f', 2.5);
    shape(ctx, rr(ctx, x + 16 + dx, y + 38, w / 2 - 28, h - 70, 4), '#a96937', 2);
  }
  shape(ctx, el(ctx, -9, y + h * .52, 5, 6), '#f2c94c', 2.5); shape(ctx, el(ctx, 9, y + h * .52, 5, 6), '#f2c94c', 2.5);   // knobs
  fillOnly(ctx, rr(ctx, x + 12, y + 30, 5, h - 60, 2), 'rgba(255,240,200,.25)');                                     // shine
}
// A chest of drawers.
export function paintDresser(ctx) {
  const w = 128, h = 104, x = -w / 2, y = -h;
  shadow(ctx, 72, 13);
  shape(ctx, rr(ctx, x + 8, -10, 12, 12, 3), '#6e3f22'); shape(ctx, rr(ctx, w / 2 - 20, -10, 12, 12, 3), '#6e3f22');
  shape(ctx, rr(ctx, x, y + 8, w, h - 16, 6), '#a0623a');
  shape(ctx, rr(ctx, x - 6, y, w + 12, 14, 4), '#8a5230');
  for (let i = 0; i < 3; i++) {
    shape(ctx, rr(ctx, x + 10, y + 22 + i * 25, w - 20, 21, 4), '#b8743f', 2.5);
    shape(ctx, el(ctx, -16, y + 32 + i * 25, 4, 3.5), '#f2c94c', 2); shape(ctx, el(ctx, 16, y + 32 + i * 25, 4, 3.5), '#f2c94c', 2);
  }
  // a little potted plant on top
  shape(ctx, rr(ctx, 26, y - 22, 22, 20, 4), '#c0504d', 2.5);
  for (const [lx, ly, a] of [[37, y - 28, -.5], [30, y - 30, -1.2], [44, y - 32, .3]]) { ctx.save(); ctx.translate(lx, ly); ctx.rotate(a); shape(ctx, el(ctx, 0, 0, 5, 11), '#5aa64b', 2.5); ctx.restore(); }
}
// The tall oval standing mirror from the drawing.
export function paintMirror(ctx) {
  shadow(ctx, 34, 10);
  shape(ctx, rr(ctx, -26, -12, 52, 10, 4), '#8a5230');                     // base
  shape(ctx, rr(ctx, -4, -40, 8, 30, 3), '#8a5230');                       // stand
  shape(ctx, el(ctx, 0, -110, 32, 74), '#a0623a', 3.5);                    // frame
  const g = ctx.createLinearGradient(-26, -170, 26, -50); g.addColorStop(0, '#d9f1ff'); g.addColorStop(1, '#9cc9e8');
  shape(ctx, el(ctx, 0, -110, 24, 65), g, 2.5);                            // glass
  line(ctx, [-12, -150, -4, -162], '#ffffff', 4); line(ctx, [-14, -134, 0, -152], 'rgba(255,255,255,.7)', 3);
}
// A window on the back wall, centred at (0, 0), with curtains and daylight.
export function paintWallWindow(ctx) {
  shape(ctx, rr(ctx, -52, -46, 104, 92, 6), '#8a5230');
  const g = ctx.createLinearGradient(0, -38, 0, 38); g.addColorStop(0, '#9fd8f5'); g.addColorStop(1, '#d9f3ff');
  shape(ctx, rr(ctx, -42, -38, 84, 76, 4), g, 2.5);
  line(ctx, [0, -38, 0, 38], '#8a5230', 5); line(ctx, [-42, 0, 42, 0], '#8a5230', 5);
  for (const s of [-1, 1]) shape(ctx, () => { ctx.moveTo(s * 56, -50); ctx.lineTo(s * 30, -50); ctx.quadraticCurveTo(s * 38, 0, s * 26, 50); ctx.lineTo(s * 56, 50); ctx.closePath(); }, '#d9534f', 2.5);
  shape(ctx, rr(ctx, -62, -56, 124, 10, 4), '#6e3f22');
}
// A round rug with a border, lying flat on the floor, centred at (0, 0).
export function paintRug(ctx, rx = 150, ry = 80, c = ['#c0504d', '#f2c94c', '#e07a5f']) {
  shape(ctx, el(ctx, 0, 0, rx, ry), c[0], 3);
  shape(ctx, el(ctx, 0, 0, rx - 14, ry - 10), c[1], 2);
  shape(ctx, el(ctx, 0, 0, rx - 26, ry - 18), c[2], 2);
  for (let k = 0; k < 12; k++) { const a = k * TAU / 12; fillOnly(ctx, el(ctx, Math.cos(a) * (rx - 40), Math.sin(a) * (ry - 28), 6, 4), c[1]); }
}
// A floor lamp.
export function paintLamp(ctx) {
  shadow(ctx, 22, 8);
  shape(ctx, el(ctx, 0, -6, 18, 7), '#6e3f22'); shape(ctx, rr(ctx, -3, -120, 6, 116, 3), '#6e3f22');
  shape(ctx, () => { ctx.moveTo(-26, -112); ctx.lineTo(26, -112); ctx.lineTo(16, -150); ctx.lineTo(-16, -150); ctx.closePath(); }, '#f6d58a');
}
// Doormat inside the front door: a light patch and a mat, centred at (0, 0).
export function paintDoorway(ctx) {
  const g = ctx.createLinearGradient(0, -60, 0, 30); g.addColorStop(0, 'rgba(255,240,180,0)'); g.addColorStop(1, 'rgba(255,240,180,.55)');
  ctx.fillStyle = g; ctx.fillRect(-60, -60, 120, 90);
  shape(ctx, rr(ctx, -46, -14, 92, 30, 6), '#7aa35a', 2.5);
  for (let x = -38; x <= 38; x += 8) line(ctx, [x, -8, x, 10], '#5f8a44', 2);
}

// An open bookshelf, full of books in many colours. v changes the books.
export function paintBookshelf(ctx, v = 0) {
  const w = 124, h = 190, x = -w / 2, y = -h, r = rng(11 + v * 7);
  const spines = ['#c0504d', '#3f7ae0', '#f2c94c', '#4caf50', '#8a4fd6', '#e07a5f', '#2bb3a8', '#f4f1ea'];
  shadow(ctx, 70, 12);
  shape(ctx, rr(ctx, x, y, w, h, 5), '#8a5230', 3.5);
  shape(ctx, rr(ctx, x + 9, y + 10, w - 18, h - 20, 3), '#5e3820', 2);            // the dark back
  const shelves = 4, sh = (h - 20) / shelves;
  for (let k = 0; k < shelves; k++) {
    const sy = y + 10 + (k + 1) * sh;
    let bx = x + 11;
    while (bx < x + w - 22) {                                                     // a row of books, a few leaning or missing
      const bw = 7 + r() * 7, bh = sh - 8 - r() * 12;
      if (r() < .12) { bx += bw + 4; continue; }
      if (r() < .1) {                                                             // a little plant or a stack
        shape(ctx, rr(ctx, bx, sy - 14, 16, 12, 3), '#c0504d', 2); shape(ctx, el(ctx, bx + 8, sy - 20, 7, 6), '#5aa64b', 2); bx += 20; continue;
      }
      shape(ctx, rr(ctx, bx, sy - bh - 3, bw, bh, 2), spines[Math.floor(r() * spines.length)], 2);
      line(ctx, [bx + 2, sy - bh + 3, bx + bw - 2, sy - bh + 3], 'rgba(255,255,255,.45)', 1.5);
      bx += bw + 1;
    }
    shape(ctx, rr(ctx, x + 6, sy - 3, w - 12, 7, 2), '#a0623a', 2.5);                // the shelf
  }
}
// A cosy armchair facing the room. Origin at its front feet.
export function paintArmchair(ctx) {
  shadow(ctx, 44, 12);
  shape(ctx, rr(ctx, -40, -86, 80, 60, [26, 26, 8, 8]), '#3f7ae0', 3);              // back
  shape(ctx, rr(ctx, -46, -46, 22, 44, 10), '#3568c4', 3); shape(ctx, rr(ctx, 24, -46, 22, 44, 10), '#3568c4', 3);   // arms
  shape(ctx, rr(ctx, -26, -44, 52, 30, 8), '#4b88ea', 3);                           // seat cushion
  shape(ctx, rr(ctx, -34, -14, 68, 14, 5), '#3568c4', 3);                           // front
  for (const fx of [-30, 24]) shape(ctx, rr(ctx, fx, -2, 6, 6, 2), '#6e3f22', 2);
  fillOnly(ctx, el(ctx, -14, -74, 12, 6), 'rgba(255,255,255,.25)');
}
// A cosy bed with its headboard against the wall and the quilt toward the room. Origin at the foot.
export function paintBed(ctx) {
  const w = 150, len = 170;
  shadow(ctx, 84, 14);
  shape(ctx, rr(ctx, -w / 2 - 6, -len - 50, w + 12, 70, [22, 22, 4, 4]), '#a0623a', 3.5);   // headboard
  shape(ctx, rr(ctx, -w / 2, -len, w, len, 10), '#f4f1ea', 3);                               // mattress
  shape(ctx, rr(ctx, -w / 2 + 14, -len + 10, w - 28, 36, 14), '#ffffff', 3);                 // pillow
  fillOnly(ctx, el(ctx, 0, -len + 28, 28, 7), '#ece6da');
  // the patchwork quilt
  shape(ctx, rr(ctx, -w / 2 - 4, -len + 56, w + 8, len - 50, 10), '#e07a5f', 3);
  const patches = ['#f2c94c', '#e86aa6', '#7fd6b4', '#b9a3f0', '#f08a24', '#8ecbf5'];
  for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) {
    const pw = (w - 12) / 5, ph = (len - 74) / 4;
    fillOnly(ctx, rr(ctx, -w / 2 + 6 + col * pw + 2, -len + 64 + row * ph + 2, pw - 4, ph - 4, 4), patches[(row * 2 + col) % patches.length]);
  }
  line(ctx, [-w / 2 - 4, -len + 64, w / 2 + 4, -len + 64], OUT, 2.5);                       // quilt's folded top
  shape(ctx, rr(ctx, -w / 2 - 6, -12, w + 12, 18, 5), '#8a5230', 3);                         // footboard
}
// A glass trophy case with trophies on its shelves. Origin at the bottom centre.
export function paintTrophyCase(ctx) {
  const w = 120, h = 150, x = -w / 2, y = -h;
  shadow(ctx, 68, 12);
  shape(ctx, rr(ctx, x, y, w, h, 6), '#8a5230', 3.5);
  const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(210,240,255,.9)'); g.addColorStop(1, 'rgba(170,210,235,.9)');
  shape(ctx, rr(ctx, x + 10, y + 10, w - 20, h - 30, 4), g, 2.5);
  for (const sy of [y + 62, y + 108]) shape(ctx, rr(ctx, x + 10, sy, w - 20, 6, 2), '#a0623a', 2);
  // a gold cup, a star, a medal (more can go here as they are won)
  const cup = (cx, cy, c) => { shape(ctx, () => { ctx.moveTo(cx - 12, cy - 30); ctx.lineTo(cx + 12, cy - 30); ctx.quadraticCurveTo(cx + 10, cy - 12, cx, cy - 10); ctx.quadraticCurveTo(cx - 10, cy - 12, cx - 12, cy - 30); }, c, 2.5);
    shape(ctx, rr(ctx, cx - 3, cy - 11, 6, 6, 1), c, 2); shape(ctx, rr(ctx, cx - 9, cy - 5, 18, 5, 2), '#8a5230', 2);
    ctx.beginPath(); ctx.arc(cx - 13, cy - 24, 5, Math.PI / 2, Math.PI * 1.5); ctx.arc(cx + 13, cy - 24, 5, -Math.PI / 2, Math.PI / 2); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke(); };
  cup(x + 36, y + 62, '#f2c94c'); cup(x + 84, y + 108, '#c9c4cf');
  const star = (cx, cy, rad, c) => shape(ctx, () => { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? rad * .45 : rad; ctx.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } ctx.closePath(); }, c, 2.5);
  star(x + 86, y + 42, 13, '#f2c94c'); shape(ctx, rr(ctx, x + 78, y + 54, 16, 8, 2), '#8a5230', 2);
  line(ctx, [x + 30, y + 72, x + 36, y + 88, x + 42, y + 72], '#3f7ae0', 3); shape(ctx, el(ctx, x + 36, y + 96, 8, 8), '#d4a72c', 2.5);
  line(ctx, [x + 16, y + 16, x + 30, y + 30], 'rgba(255,255,255,.8)', 3);                    // glass shine
}
// A picture frame on the wall, centred at (0, 0), showing img (a drawing) or a little painted scene.
export function paintArtFrame(ctx, img, w = 120, h = 96, frame = '#d4a72c') {
  shape(ctx, rr(ctx, -w / 2 - 10, -h / 2 - 10, w + 20, h + 20, 4), frame, 3);
  shape(ctx, rr(ctx, -w / 2, -h / 2, w, h, 2), '#fbf7ee', 2);
  if (img) {   // fit the drawing inside, keeping its shape
    const s = Math.min((w - 8) / img.width, (h - 8) / img.height), dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  }
  fillOnly(ctx, rr(ctx, -w / 2 - 10, h / 2 + 10, w + 20, 6, 2), 'rgba(0,0,0,.15)');
}

// =============== outside ===============

// Grass with soft patches and tufts, filling w x h.
// Ground: a base colour, soft blotches and little tufts. pal: {base, blots: [a, b], tufts: [a, b]} (grass by default).
export const GRASS = {base: '#86c66f', blots: ['#7dbd66', '#8fcd77'], tufts: ['#66a855', '#5c9c4c']};
export function paintGrass(ctx, w, h, seed = 3, pal = GRASS) {
  const r = rng(seed);
  ctx.fillStyle = pal.base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 9000; i++) fillOnly(ctx, el(ctx, r() * w, r() * h, 40 + r() * 90, 22 + r() * 40), r() < .5 ? pal.blots[0] : pal.blots[1]);
  ctx.lineCap = 'round';
  for (let i = 0; i < w * h / 1400; i++) {
    const x = r() * w, y = r() * h; ctx.strokeStyle = r() < .5 ? pal.tufts[0] : pal.tufts[1]; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x - 6, y - 7); ctx.moveTo(x, y); ctx.lineTo(x, y - 9); ctx.moveTo(x + 4, y); ctx.lineTo(x + 6, y - 7); ctx.stroke();
  }
}
// A dirt path along points [[x, y], ...]: wide, soft-edged, with pebbles.
// A winding path. pal: [edge, path, middle, pebbles] (dirt by default).
export const DIRT = ['#a8814f', '#d9b27c', '#e4c08d', '#b9a184'];
export function paintPath(ctx, pts, width = 64, seed = 5, pal = DIRT) {
  const r = rng(seed), trace = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y); };
  ctx.lineJoin = ctx.lineCap = 'round';
  trace(); ctx.strokeStyle = pal[0]; ctx.lineWidth = width + 8; ctx.stroke();
  trace(); ctx.strokeStyle = pal[1]; ctx.lineWidth = width; ctx.stroke();
  trace(); ctx.strokeStyle = pal[2]; ctx.lineWidth = width * .45; ctx.stroke();
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 3; k++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], t = r(), x = x0 + (x1 - x0) * t + (r() - .5) * width * .7, y = y0 + (y1 - y0) * t + (r() - .5) * width * .7;
    shape(ctx, el(ctx, x, y, 3 + r() * 3, 2 + r() * 2), pal[3], 1.5);
  }
}
const PETALS = ['#ffffff', '#f7d24c', '#f28ab2', '#b9a3f0', '#ff9f5a'];
// A little flower (flat, painted into the ground).
export function paintFlower(ctx, x, y, c, s = 1) {
  for (let k = 0; k < 5; k++) { const a = k * TAU / 5; shape(ctx, el(ctx, x + Math.cos(a) * 4 * s, y + Math.sin(a) * 4 * s, 3.4 * s, 3.4 * s), c, 1.5); }
  fillOnly(ctx, el(ctx, x, y, 2.4 * s, 2.4 * s), '#f2a93b');
}
export const flowerColour = i => PETALS[i % PETALS.length];
// A round tree: trunk and clustered canopy. Origin at the trunk's base.
// A leafy tree. pal: {leaves: [3 shades], dark, hi} (green by default; snowy and dark-woods versions in src/regions.js).
export function paintTree(ctx, v = 0, pal = {leaves: ['#5aa64b', '#4f9a44', '#62ae4f'], dark: '#3f7f36', hi: '#7cc463'}) {
  const leaf = pal.leaves[v % 3], dark = pal.dark, hi = pal.hi;
  shadow(ctx, 46, 14);
  shape(ctx, () => { ctx.moveTo(-12, 0); ctx.quadraticCurveTo(-8, -30, -10, -58); ctx.lineTo(10, -58); ctx.quadraticCurveTo(8, -30, 14, 0); ctx.closePath(); }, '#8a5a36');
  const blobs = [[-30, -82, 30], [28, -84, 30], [0, -108, 36], [-18, -122, 24], [20, -124, 24], [0, -70, 28]];
  for (const [bx, by, br] of blobs) shape(ctx, el(ctx, bx, by, br, br * .92), leaf);
  for (const [bx, by, br] of blobs) fillOnly(ctx, el(ctx, bx, by + br * .35, br * .8, br * .45), dark);
  for (const [bx, by, br] of blobs.slice(0, 5)) fillOnly(ctx, el(ctx, bx - br * .3, by - br * .35, br * .35, br * .22), hi);
}
// A bush, optionally with berries. Origin at its base.
export function paintBush(ctx, v = 0, pal = {leaves: ['#5aa64b'], dark: '#4b9140', hi: '#7cc463', berries: true}) {
  shadow(ctx, 30, 9);
  for (const [bx, by, br] of [[-16, -16, 17], [14, -16, 17], [0, -28, 20]]) shape(ctx, el(ctx, bx, by, br, br * .9), pal.leaves[0]);
  fillOnly(ctx, el(ctx, 0, -10, 26, 8), pal.dark);
  fillOnly(ctx, el(ctx, -6, -36, 7, 4), pal.hi);
  if (v % 2 && pal.berries) for (const [bx, by] of [[-14, -20], [8, -30], [16, -14], [-2, -18]]) shape(ctx, el(ctx, bx, by, 3.5, 3.5), '#d9534f', 1.5);
}
// A grey rock. Origin at its base.
export function paintRock(ctx, v = 0) {
  const s = [1, .75, 1.2][v % 3];
  shadow(ctx, 26 * s, 8 * s);
  shape(ctx, () => { ctx.moveTo(-24 * s, 0); ctx.quadraticCurveTo(-28 * s, -22 * s, -8 * s, -30 * s); ctx.quadraticCurveTo(14 * s, -36 * s, 24 * s, -14 * s); ctx.quadraticCurveTo(28 * s, 0, 18 * s, 2 * s); ctx.closePath(); }, '#a7a4ad');
  fillOnly(ctx, () => { ctx.ellipse(-4 * s, -22 * s, 12 * s, 6 * s, -.3, 0, TAU); }, '#c4c1c9');
  fillOnly(ctx, () => { ctx.ellipse(6 * s, -4 * s, 16 * s, 4 * s, 0, 0, TAU); }, '#8e8b95');
}
// The hamster house from the drawing: pointed roof, two windows, a front door with a round knob.
// Origin at the bottom centre of the front wall; the door is at (0, 0).
export function paintHouse(ctx) {
  const w = 300, h = 190, x = -w / 2;
  shadow(ctx, 190, 26);
  shape(ctx, rr(ctx, x, -h, w, h, 4), '#f2dcae', 3.5);                                  // front wall
  for (let y = -h + 22; y < -4; y += 22) line(ctx, [x + 4, y, x + w - 4, y], '#e2c38f', 2);  // siding
  // roof: a tall triangle with an overhang, like the drawing
  shape(ctx, () => { ctx.moveTo(x - 46, -h + 12); ctx.lineTo(0, -h - 150); ctx.lineTo(-x + 46, -h + 12); ctx.closePath(); }, '#c0504d', 3.5);
  for (let k = 1; k < 5; k++) { const t = k / 5; line(ctx, [-(w / 2 + 46) * (1 - t), -h + 12 - 162 * t, (w / 2 + 46) * (1 - t), -h + 12 - 162 * t], '#a8443f', 2.5); }
  shape(ctx, el(ctx, 0, -h - 58, 22, 22), '#f6e7c2', 3);                                 // attic window
  line(ctx, [0, -h - 80, 0, -h - 36], '#8a5230', 3); line(ctx, [-22, -h - 58, 22, -h - 58], '#8a5230', 3);
  for (const s of [-1, 1]) {                                                               // two windows
    const wx = s * 88;
    shape(ctx, rr(ctx, wx - 30, -h + 48, 60, 72, 5), '#8a5230', 3);
    const g = ctx.createLinearGradient(0, -h + 54, 0, -h + 114); g.addColorStop(0, '#9fd8f5'); g.addColorStop(1, '#e2f5ff');
    shape(ctx, rr(ctx, wx - 23, -h + 55, 46, 58, 3), g, 2);
    line(ctx, [wx, -h + 55, wx, -h + 113], '#8a5230', 4); line(ctx, [wx - 23, -h + 84, wx + 23, -h + 84], '#8a5230', 4);
    shape(ctx, rr(ctx, wx - 34, -h + 118, 68, 12, 3), '#7aa35a', 2.5);                    // flower box
    for (let k = 0; k < 4; k++) paintFlower(ctx, wx - 24 + k * 16, -h + 116, PETALS[(k + 1) % 5], .8);
  }
  shape(ctx, rr(ctx, -34, -112, 68, 112, [30, 30, 0, 0]), '#a0623a', 3.5);               // door
  shape(ctx, rr(ctx, -26, -102, 52, 98, [24, 24, 0, 0]), '#b8743f', 2.5);
  shape(ctx, el(ctx, 14, -50, 6, 6), '#f2c94c', 2.5);                                     // round knob, as drawn
  shape(ctx, rr(ctx, -48, -4, 96, 12, 4), '#a7a4ad', 2.5);                                // step
}
// The dungeon entrance: a stone archway dug into a grassy mound. Origin at the doorway's bottom centre.
// mound: [colour, highlight] of the hill it's dug into; label: the sign over it.
export function paintDungeonGate(ctx, mound = ['#6fae5c', '#7dbd66'], label = 'DUNGEON') {
  shadow(ctx, 170, 30);
  shape(ctx, () => { ctx.moveTo(-180, 6); ctx.bezierCurveTo(-170, -150, 170, -150, 180, 6); ctx.closePath(); }, mound[0], 3.5);   // mound
  fillOnly(ctx, () => { ctx.moveTo(-150, -40); ctx.bezierCurveTo(-120, -120, 120, -120, 150, -40); ctx.lineTo(150, -20); ctx.bezierCurveTo(120, -96, -120, -96, -150, -20); ctx.closePath(); }, mound[1]);
  const stones = 9;
  for (let k = 0; k < stones; k++) {                                                       // the arch's stones
    const a0 = Math.PI + k * Math.PI / stones, a1 = a0 + Math.PI / stones;
    shape(ctx, () => { ctx.arc(0, -40, 86, a0, a1); ctx.arc(0, -40, 58, a1, a0, true); ctx.closePath(); }, k % 2 ? '#9a96a1' : '#aaa6b1', 3);
  }
  for (const s of [-1, 1]) shape(ctx, rr(ctx, s * 72 - 14, -40, 28, 44, 3), '#9a96a1', 3);  // pillars
  const g = ctx.createLinearGradient(0, -98, 0, 0); g.addColorStop(0, '#0d0a12'); g.addColorStop(1, '#2a2233');
  shape(ctx, () => { ctx.moveTo(-58, 4); ctx.lineTo(-58, -40); ctx.arc(0, -40, 58, Math.PI, 0); ctx.lineTo(58, 4); ctx.closePath(); }, g, 3);
  for (const s of [-1, 1]) {                                                               // torches
    shape(ctx, rr(ctx, s * 104 - 4, -70, 8, 22, 2), '#5c3b22', 2.5);
    fillOnly(ctx, el(ctx, s * 104, -78, 7, 11), '#ff8a2a'); fillOnly(ctx, el(ctx, s * 104, -76, 4, 7), '#ffd25a');
  }
  ctx.font = 'bold 14px system-ui, sans-serif'; const sw = Math.max(80, ctx.measureText(label).width + 24);
  shape(ctx, rr(ctx, -sw / 2, -150, sw, 26, 5), '#8a5230', 3);                             // a sign
  ctx.fillStyle = '#f2dcae'; ctx.textAlign = 'center'; ctx.fillText(label, 0, -132);
}

// A bare, twisty tree (snow, the red-moon town, the badlands). bark: [trunk, shade].
export function paintDeadTree(ctx, v = 0, bark = ['#6b5446', '#54402f'], snow = false) {
  shadow(ctx, 30, 10);
  const lean = [-1, 1, .4][v % 3];
  const limb = (x0, y0, x1, y1, w) => { line(ctx, [x0, y0, x1, y1], OUT, w + 5); line(ctx, [x0, y0, x1, y1], bark[0], w); };
  shape(ctx, () => { ctx.moveTo(-11, 0); ctx.quadraticCurveTo(-6, -50, -5 + lean * 6, -96); ctx.lineTo(5 + lean * 6, -96); ctx.quadraticCurveTo(6, -50, 12, 0); ctx.closePath(); }, bark[0]);
  limb(lean * 6, -90, -34, -128, 7); limb(lean * 6, -80, 36, -120, 7); limb(lean * 6, -96, lean * 10, -146, 6);
  limb(-22, -112, -40, -110, 4); limb(22, -104, 44, -104, 4); limb(-30, -122, -28, -142, 4); limb(28, -114, 34, -134, 4);
  fillOnly(ctx, () => { ctx.moveTo(4, 0); ctx.quadraticCurveTo(6, -40, 4 + lean * 4, -80); ctx.lineTo(8 + lean * 4, -80); ctx.quadraticCurveTo(10, -40, 10, 0); ctx.closePath(); }, bark[1]);
  if (snow) for (const [x, y, rx] of [[-30, -130, 9], [30, -123, 9], [lean * 10, -150, 7], [-38, -113, 6], [42, -107, 6]]) shape(ctx, el(ctx, x, y, rx, rx * .5), '#f4f8fb', 2);
}

// A broken stone column, for ruins. stone: [face, shade].
export function paintPillar(ctx, v = 0, stone = ['#b3aeb8', '#948f9b']) {
  shadow(ctx, 30, 10);
  const h = [96, 64, 120][v % 3];
  shape(ctx, rr(ctx, -30, -14, 60, 16, 3), stone[1]);
  shape(ctx, () => { ctx.moveTo(-20, -12); ctx.lineTo(-20, -h + 8); ctx.lineTo(-8, -h); ctx.lineTo(2, -h + 12); ctx.lineTo(12, -h + 4); ctx.lineTo(20, -h + 14); ctx.lineTo(20, -12); ctx.closePath(); }, stone[0]);
  for (const x of [-8, 4]) fillOnly(ctx, rr(ctx, x, -h + 18, 4, h - 34, 2), stone[1]);
  if (v % 3 === 1) shape(ctx, rr(ctx, 18, -12, 26, 12, 3), stone[0], 2.5);   // a fallen chunk
  fillOnly(ctx, el(ctx, -10, -30, 7, 3), '#6f9a52');                          // moss
}

// A wooden signpost with a name on it.
export function paintSign(ctx, v = 0, label = '') {
  shadow(ctx, 24, 7);
  shape(ctx, rr(ctx, -5, -70, 10, 72, 2), '#7a4e2c');
  ctx.font = 'bold 15px system-ui, sans-serif'; const w = ctx.measureText(label).width + 26;
  shape(ctx, () => { ctx.moveTo(-w / 2, -96); ctx.lineTo(w / 2 - 8, -96); ctx.lineTo(w / 2 + 6, -82); ctx.lineTo(w / 2 - 8, -68); ctx.lineTo(-w / 2, -68); ctx.closePath(); }, '#a8703f');
  ctx.fillStyle = '#fbe9c6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, -3, -81);
}

// The basic drawing helpers, for other painters in the same style (src/dungeon-art.js).
export {OUT, shape, fillOnly, line, rr, el, shadow};
