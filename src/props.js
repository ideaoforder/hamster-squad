// The prop library: every reusable thing that stands on the ground, by name, each a picture made
// once and reused wherever it appears (dungeon rooms, the meadow, the regions).
//
// Each prop is drawn in code, in the outlined house style, and can take a `look` (a region's stone) so
// the same statue is snowy in Frostwood and mossy in the Old Ruins. To use drawn art instead, put
// assets/props/<name>.png (drawn at 2x, standing on its bottom middle) and list the name in PROP_FILES:
// the picture then replaces the code for every look.
//
// Breakable props (crates, barrels, pots) can be smashed by any attack and may drop a coin or a heart.
import {OUT, shape, fillOnly, line, rr, el, shadow, shade} from './kit.js';

export const PROP_FILES = ['chest', 'chest-open', 'big-chest', 'big-chest-open', 'key', 'heart', 'barrel', 'crate', 'pot', 'statue', 'grave', 'cross',
  'entrance-frost', 'entrance-ruins', 'entrance-town', 'entrance-sands', 'entrance-mystery',
  'red-moon-fruit', 'sun-fruit', 'cold-fruit', 'balloon-fruit', 'magic-fruit', 'health-potion', 'poison-potion', 'strength-potion'];
// Dungeon entrances: how wide each stands (tools/fit_entrance.py), and how far its doorway sits off its middle.
// src/areas.js makes them solid either side of a doorway 100 px wide.
export const ENTRANCES = {frost: {w: 480, dx: -12, h: 302}, ruins: {w: 600, dx: 0, h: 388}, town: {w: 520, dx: 0, h: 336},
  sands: {w: 500, dx: 0, h: 312}, mystery: {w: 400, dx: 0, h: 258}, final: {w: 400, dx: 0, h: 300}};
const ALIAS = {crate2: 'crate'};   // props that share another's picture when it's drawn art

// name: [canvas w, h, origin x, origin y (its feet), painter(ctx, look), breakable]
const TILE = [64, 84, 32, 74];
export const PROPS = {
  barrel: [...TILE, (c, st) => paintProp(c, 'barrel', st || STONE), true],
  crate: [...TILE, (c, st) => paintProp(c, 'crate', st || STONE), true],
  crate2: [...TILE, (c, st) => paintProp(c, 'crate2', st || STONE), true],
  pot: [...TILE, (c, st) => paintProp(c, 'pot', st || STONE), true],
  grave: [...TILE, (c, st) => paintProp(c, 'grave', st || STONE)],
  cross: [...TILE, (c, st) => paintProp(c, 'cross', st || STONE)],
  statue: [...TILE, (c, st) => paintProp(c, 'statue', st || STONE)],
  chest: [72, 70, 36, 64, c => paintChest(c, false, false)],
  'chest-open': [72, 70, 36, 64, c => paintChest(c, true, false)],
  'big-chest': [72, 70, 36, 64, c => paintChest(c, false, true)],
  'big-chest-open': [72, 70, 36, 64, c => paintChest(c, true, true)],
  key: [40, 56, 20, 50, paintKey],
  heart: [36, 36, 18, 30, paintHeart],
  'entrance-frost': [440, 300, 220, 270, paintIceCave],
  'entrance-ruins': [440, 300, 220, 270, paintTemple],
  'entrance-town': [440, 300, 220, 270, paintCrypt],
  'entrance-sands': [440, 300, 220, 270, paintSandGate],
  'entrance-mystery': [440, 300, 220, 270, paintShiftingCave],
  'entrance-final': [440, 320, 220, 290, paintFinalGate],
  // the shop's goods (from the drawing in art/sketches/items.jpg)
  'red-moon-fruit': [48, 56, 24, 50, c => paintFruit(c, 'moon')], 'sun-fruit': [48, 56, 24, 50, c => paintFruit(c, 'sun')],
  'cold-fruit': [48, 56, 24, 50, c => paintFruit(c, 'cold')], 'balloon-fruit': [48, 56, 24, 50, c => paintFruit(c, 'balloon')],
  'magic-fruit': [48, 56, 24, 50, c => paintFruit(c, 'magic')],
  'health-potion': [48, 56, 24, 50, c => paintPotion(c, '#ff4d5e')], 'poison-potion': [48, 56, 24, 50, c => paintPotion(c, '#7ed957')],
  'strength-potion': [48, 56, 24, 50, c => paintPotion(c, '#ff9f2e')],
  'shop-stall': [320, 250, 160, 226, c => paintStall(c, 'SHOP', '#d23b3b')],
  'smith-stall': [320, 250, 160, 226, c => { paintStall(c, 'UPGRADES', '#3f6fb5'); paintSmithGoods(c); }],   // look: {beaten: [region ids]} lights its seals
};
export const breakable = name => !!(PROPS[name] && PROPS[name][5]);

// Make (once) and return the texture for a prop in a look: {key, ox, oy, scale}. RES: pictures are
// made at 2x for crisp edges. lookId names the look (a region), so each look is made once.
export function propTexture(scene, name, look, lookId = 'plain') {
  const file = PROP_FILES.includes(ALIAS[name] || name) && 'propfile-' + (ALIAS[name] || name);
  if (file && scene.textures.exists(file)) {   // drawn art, with a soft shadow under it like the code-drawn ones
    const key = 'prop-' + name + '-file';
    if (!scene.textures.exists(key)) {
      const img = scene.textures.get(file).getSourceImage(), w = img.width, h = img.height, pad = 16;
      const c = document.createElement('canvas'); c.width = w + pad * 2; c.height = h + pad;
      const ctx = c.getContext('2d'); ctx.fillStyle = 'rgba(40,20,10,.28)';
      ctx.beginPath(); ctx.ellipse(c.width / 2, h - 4, w * .42, Math.max(8, w * .12), 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(img, pad, 0);
      scene.textures.addCanvas(key, c);
    }
    const src = scene.textures.get(key).getSourceImage(), E = ENTRANCES[name.replace('entrance-', '')], dx = E ? E.dx * 2 : 0;
    return {key, ox: (src.width / 2 + dx) / src.width, oy: (src.height - 16) / src.height, scale: .5, w: src.width / 2, h: src.height / 2};
  }
  const [w, h, ox, oy, paint] = PROPS[name];
  const key = 'prop-' + name + '-' + lookId;
  if (!scene.textures.exists(key)) {
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
    const ctx = c.getContext('2d'); ctx.scale(2, 2); ctx.translate(ox, oy); paint(ctx, look);
    scene.textures.addCanvas(key, c);
  }
  return {key, ox: ox / w, oy: oy / h, scale: .5, w, h};
}
// Put a prop in a scene: an image standing at (x, y), depth-sorted by its feet.
export function addProp(scene, name, x, y, look, lookId) {
  const t = propTexture(scene, name, look, lookId);
  return scene.add.image(x, y, t.key).setOrigin(t.ox, t.oy).setScale(t.scale).setDepth(y);
}
// Load any drawn prop pictures (call from a scene's preload).
export function loadPropFiles(scene) { for (const n of PROP_FILES) scene.load.image('propfile-' + n, 'assets/props/' + n + '.png'); }
// (drawn art is shared by every region; the code-drawn versions take the region's stone)

const STONE = {wall: ['#9a96a1', '#7d7986', '#5f5b68', '#b8b4bf'], floor: ['#8d8994'], accent: ''};

// Props, stood on their tile's bottom middle. pal: the region's stone.
function paintProp(ctx, kind, st) {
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
  } else if (kind === 'pot') {
    shape(ctx, () => { ctx.moveTo(-9, -36); ctx.lineTo(9, -36); ctx.lineTo(8, -30); ctx.quadraticCurveTo(22, -24, 16, -8); ctx.quadraticCurveTo(12, -2, 0, -2); ctx.quadraticCurveTo(-12, -2, -16, -8); ctx.quadraticCurveTo(-22, -24, -8, -30); ctx.closePath(); }, '#c46a3c');
    shape(ctx, el(ctx, 0, -36, 10, 3.5), '#8a4526', 2); line(ctx, [-15, -18, 15, -18], '#e8b07a', 3); fillOnly(ctx, el(ctx, -8, -24, 3, 5), '#e08a5a');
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

// A small key, lying on the floor (it bobs; the scene moves it).
function paintKey(ctx) {
  shadow(ctx, 12, 4);
  ctx.beginPath(); ctx.arc(0, -36, 8, 0, Math.PI * 2); ctx.strokeStyle = OUT; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.stroke();
  shape(ctx, rr(ctx, -3, -28, 6, 24, 2), '#ffd23f', 2.5);
  for (const y of [-12, -6]) shape(ctx, rr(ctx, 2, y, 8, 4, 1), '#ffd23f', 2);
}

// The treasure chest, shut or open. big: the Big Key's chest (dark red with gold).
function paintChest(ctx, open, big) {
  shadow(ctx, 30, 8);
  const body = big ? '#8a2a36' : '#a8692f', lid = big ? '#a3333f' : '#b8773a', back = big ? '#6b1f2a' : '#8a5226';
  shape(ctx, rr(ctx, -28, -32, 56, 30, 4), body);
  for (const x of [-20, 20]) line(ctx, [x, -32, x, -2], '#d4a72c', 5);
  if (open) {
    shape(ctx, rr(ctx, -26, -36, 52, 8, 3), '#2b1608');
    fillOnly(ctx, el(ctx, 0, -36, 18, 5), '#ffd23f'); for (const x of [-10, 0, 10]) shape(ctx, el(ctx, x, -38, 5, 3), '#ffe066', 1.5);
    shape(ctx, () => { ctx.moveTo(-28, -36); ctx.lineTo(-24, -60); ctx.lineTo(24, -60); ctx.lineTo(28, -36); ctx.closePath(); }, back);
  } else {
    shape(ctx, () => { ctx.moveTo(-28, -30); ctx.quadraticCurveTo(-28, -52, 0, -52); ctx.quadraticCurveTo(28, -52, 28, -30); ctx.closePath(); }, lid);
    for (const x of [-20, 20]) line(ctx, [x, -30, x, -50], '#d4a72c', 5);
    shape(ctx, rr(ctx, -6, -36, 12, 13, 2), '#d4a72c', 2.5); fillOnly(ctx, el(ctx, 0, -30, 2, 2.5), OUT);
  }
}

// A heart (dropped by smashed pots and crates): picks one hamster up by a heart.
function paintHeart(ctx) {
  shadow(ctx, 10, 3);
  shape(ctx, () => { ctx.moveTo(0, -4); ctx.bezierCurveTo(-18, -14, -12, -30, 0, -22); ctx.bezierCurveTo(12, -30, 18, -14, 0, -4); ctx.closePath(); }, '#ff5a6e', 2.5);
  fillOnly(ctx, el(ctx, -6, -20, 3, 2), '#ffc2cb');
}

// ---------- dungeon entrances: one for each region, all the same size and with the opening in the
// same place (src/areas.js makes the sides solid and the opening walkable) ----------
const opening = (ctx, fill) => {   // the dark way in, 116 wide, its foot at y = 4
  const g = ctx.createLinearGradient(0, -100, 0, 4); g.addColorStop(0, '#07050a'); g.addColorStop(1, fill || '#2a2233');
  shape(ctx, () => { ctx.moveTo(-58, 4); ctx.lineTo(-58, -40); ctx.arc(0, -40, 58, Math.PI, 0); ctx.lineTo(58, 4); ctx.closePath(); }, g, 3);
};
const plaque = (ctx, label, y = -150, col = '#8a5230') => {
  ctx.font = 'bold 14px system-ui, sans-serif'; const sw = Math.max(80, ctx.measureText(label).width + 24);
  shape(ctx, rr(ctx, -sw / 2, y, sw, 26, 5), col, 3); ctx.fillStyle = '#f2dcae'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(label, 0, y + 18);
};
const torch = (ctx, x, y) => { shape(ctx, rr(ctx, x - 4, y, 8, 22, 2), '#5c3b22', 2.5); fillOnly(ctx, el(ctx, x, y - 8, 7, 11), '#ff8a2a'); fillOnly(ctx, el(ctx, x, y - 6, 4, 7), '#ffd25a'); };

function paintIceCave(ctx) {      // Frostwood: a cave mouth in a snowy rock, icicles and ice crystals
  shadow(ctx, 190, 30);
  shape(ctx, () => { ctx.moveTo(-200, 6); ctx.lineTo(-180, -80); ctx.lineTo(-120, -150); ctx.lineTo(-40, -190); ctx.lineTo(50, -180); ctx.lineTo(130, -140); ctx.lineTo(185, -70); ctx.lineTo(200, 6); ctx.closePath(); }, '#7e8da2', 3.5);
  fillOnly(ctx, () => { ctx.moveTo(-170, -90); ctx.lineTo(-118, -146); ctx.lineTo(-40, -186); ctx.lineTo(48, -176); ctx.lineTo(126, -136); ctx.lineTo(178, -76); ctx.lineTo(120, -110); ctx.lineTo(40, -150); ctx.lineTo(-50, -156); ctx.lineTo(-120, -124); ctx.closePath(); }, '#f4f8fb');
  for (const [x, y, s] of [[-150, -20, 1], [150, -30, 1.2], [-110, -70, .8]]) shape(ctx, () => { ctx.moveTo(x, y); ctx.lineTo(x - 10 * s, y - 30 * s); ctx.lineTo(x, y - 54 * s); ctx.lineTo(x + 10 * s, y - 30 * s); ctx.closePath(); }, '#bfe6ff', 2.5);
  opening(ctx, '#2a3446');
  for (let x = -50; x <= 50; x += 20) shape(ctx, () => { ctx.moveTo(x - 7, -94 + Math.abs(x) * .5); ctx.lineTo(x, -70 + Math.abs(x) * .4); ctx.lineTo(x + 7, -94 + Math.abs(x) * .5); ctx.closePath(); }, '#dff1ff', 2);
  plaque(ctx, 'FROSTWOOD', -230, '#5a6a80');
}
function paintTemple(ctx) {       // the Old Ruins: a mossy temple front, steps, columns, vines
  shadow(ctx, 200, 30);
  for (let k = 0; k < 3; k++) shape(ctx, rr(ctx, -190 + k * 14, -6 - k * 12, 380 - k * 28, 14, 2), k % 2 ? '#a7a593' : '#b3b19f', 2.5);
  shape(ctx, rr(ctx, -150, -170, 300, 136, 3), '#9c9a88', 3);
  for (let y = -160; y < -40; y += 22) for (let x = -150 + (y % 44 ? 0 : 25); x < 150; x += 50) line(ctx, [x, y, x + 46, y], '#857f6e', 2);
  shape(ctx, () => { ctx.moveTo(-176, -168); ctx.lineTo(0, -232); ctx.lineTo(176, -168); ctx.closePath(); }, '#b3b19f', 3);
  shape(ctx, el(ctx, 0, -190, 16, 12), '#7f8270', 2.5);
  for (const x of [-128, -92, 92, 128]) { shape(ctx, rr(ctx, x - 12, -164, 24, 130, 2), '#c2c0ad', 3); for (const dx of [-4, 4]) line(ctx, [x + dx, -156, x + dx, -42], '#a3a18f', 2); }
  opening(ctx, '#262a1f');
  for (const [x, l] of [[-140, 70], [100, 50], [36, 40]]) { line(ctx, [x, -168, x + 6, -168 + l * .5, x - 2, -168 + l], '#3f6b37', 4); for (let y = -160; y < -168 + l; y += 12) shape(ctx, el(ctx, x + (y % 24 ? 7 : -5), y, 6, 4), '#6a9a5a', 1.5); }
  plaque(ctx, 'OLD RUINS', -262, '#6c6f5e');
}
function paintCrypt(ctx) {        // Red Moon Town: a crypt with a pointed arch, gargoyles and red banners
  shadow(ctx, 190, 30);
  shape(ctx, () => { ctx.moveTo(-170, 6); ctx.lineTo(-170, -150); ctx.lineTo(-120, -150); ctx.lineTo(0, -230); ctx.lineTo(120, -150); ctx.lineTo(170, -150); ctx.lineTo(170, 6); ctx.closePath(); }, '#6e5a66', 3.5);
  for (let y = -140; y < 0; y += 22) for (let x = -170 + (y % 44 ? 0 : 20); x < 170; x += 40) line(ctx, [x, y, x + 36, y], '#5a4752', 2);
  shape(ctx, () => { ctx.moveTo(-74, 4); ctx.lineTo(-74, -60); ctx.quadraticCurveTo(-70, -120, 0, -150); ctx.quadraticCurveTo(70, -120, 74, -60); ctx.lineTo(74, 4); ctx.closePath(); }, '#87727e', 3);
  const g = ctx.createLinearGradient(0, -130, 0, 4); g.addColorStop(0, '#07050a'); g.addColorStop(1, '#2a1a22');
  shape(ctx, () => { ctx.moveTo(-58, 4); ctx.lineTo(-58, -56); ctx.quadraticCurveTo(-54, -108, 0, -132); ctx.quadraticCurveTo(54, -108, 58, -56); ctx.lineTo(58, 4); ctx.closePath(); }, g, 3);
  for (const s of [-1, 1]) {
    shape(ctx, () => { ctx.moveTo(s * 120 - 20, -150); ctx.lineTo(s * 120 + 20, -150); ctx.lineTo(s * 120 + 20, -60); ctx.lineTo(s * 120 + 10, -72); ctx.lineTo(s * 120, -56); ctx.lineTo(s * 120 - 10, -72); ctx.lineTo(s * 120 - 20, -60); ctx.closePath(); }, '#a8323a', 2.5);
    shape(ctx, el(ctx, s * 120, -120, 8, 8), '#e9c46a', 2);
    shape(ctx, () => { ctx.moveTo(s * 150 - 14, -150); ctx.lineTo(s * 150 - 12, -172); ctx.lineTo(s * 150 - 4, -164); ctx.lineTo(s * 150 + 4, -164); ctx.lineTo(s * 150 + 12, -172); ctx.lineTo(s * 150 + 14, -150); ctx.closePath(); }, '#5d4b56', 2.5);
    fillOnly(ctx, el(ctx, s * 150 - 4, -158, 1.8, 1.8), '#ff5a5a'); fillOnly(ctx, el(ctx, s * 150 + 4, -158, 1.8, 1.8), '#ff5a5a');
  }
  plaque(ctx, 'RED MOON TOWN', -262, '#5d4b56');
}
function paintSandGate(ctx) {     // Sunscorch: a sandstone gate, stepped like a pyramid, with a sun disc
  shadow(ctx, 200, 30);
  for (let k = 0; k < 4; k++) shape(ctx, rr(ctx, -190 + k * 26, -40 - k * 44, 380 - k * 52, 46, 2), k % 2 ? '#d1ad78' : '#dbb985', 3);
  shape(ctx, rr(ctx, -84, -150, 168, 154, 3), '#c49d6a', 3);
  shape(ctx, el(ctx, 0, -180, 22, 22), '#f2c94c', 3);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; line(ctx, [Math.cos(a) * 28, -180 + Math.sin(a) * 28, Math.cos(a) * 38, -180 + Math.sin(a) * 38], '#f2c94c', 4); }
  for (const s of [-1, 1]) { shape(ctx, rr(ctx, s * 104 - 14, -120, 28, 124, 2), '#e2c497', 3); shape(ctx, rr(ctx, s * 104 - 18, -128, 36, 12, 2), '#d1ad78', 2.5); torch(ctx, s * 150, -60); }
  opening(ctx, '#3a2a18');
  fillOnly(ctx, el(ctx, -60, 2, 50, 8), 'rgba(236,206,150,.9)'); fillOnly(ctx, el(ctx, 90, 2, 40, 7), 'rgba(236,206,150,.9)');
  plaque(ctx, 'SUNSCORCH RUINS', -244, '#927145');
}
function paintShiftingCave(ctx) { // the Shifting Cave: a rocky mound with a swirling purple way in
  shadow(ctx, 180, 30);
  shape(ctx, () => { ctx.moveTo(-190, 6); ctx.bezierCurveTo(-190, -120, -80, -180, 0, -178); ctx.bezierCurveTo(90, -176, 190, -120, 190, 6); ctx.closePath(); }, '#8f8a94', 3.5);
  for (const [x, y, rx] of [[-130, -50, 26], [120, -70, 30], [-70, -140, 22], [70, -140, 18], [150, -20, 18]]) shape(ctx, el(ctx, x, y, rx, rx * .7), '#a29da7', 2.5);
  opening(ctx, '#2a1640');
  ctx.save(); ctx.beginPath(); ctx.moveTo(-58, 4); ctx.lineTo(-58, -40); ctx.arc(0, -40, 58, Math.PI, 0); ctx.lineTo(58, 4); ctx.clip();
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(0, -36, 44 - k * 10, 30 - k * 7, 0, k, k + 4.2); ctx.strokeStyle = ['#b06bff', '#8a4bdc', '#d49bff', '#6b35b0'][k]; ctx.lineWidth = 5; ctx.stroke(); }
  ctx.restore();
  for (const [x, y] of [[-30, -120], [40, -110], [0, -150]]) { fillOnly(ctx, el(ctx, x, y, 3, 3), '#e2c8ff'); }
  plaque(ctx, 'SHIFTING CAVE', -214, '#5f5b68');
}
function paintFinalGate(ctx, look) {   // the Last Dungeon: a great dark gate with four seals, one per boss
  const beaten = (look && look.beaten) || [];
  shadow(ctx, 200, 30);
  shape(ctx, () => { ctx.moveTo(-190, 6); ctx.lineTo(-190, -150); ctx.lineTo(-150, -150); ctx.lineTo(-150, -200); ctx.lineTo(-110, -200); ctx.lineTo(-110, -160); ctx.lineTo(-40, -200); ctx.lineTo(0, -250); ctx.lineTo(40, -200); ctx.lineTo(110, -160); ctx.lineTo(110, -200); ctx.lineTo(150, -200); ctx.lineTo(150, -150); ctx.lineTo(190, -150); ctx.lineTo(190, 6); ctx.closePath(); }, '#4b4259', 3.5);
  for (let y = -140; y < 0; y += 22) for (let x = -190 + (y % 44 ? 0 : 20); x < 190; x += 40) line(ctx, [x, y, x + 36, y], '#3a3346', 2);
  shape(ctx, () => { ctx.moveTo(-80, 4); ctx.lineTo(-80, -60); ctx.quadraticCurveTo(-76, -130, 0, -160); ctx.quadraticCurveTo(76, -130, 80, -60); ctx.lineTo(80, 4); ctx.closePath(); }, '#5d536e', 3);
  const open = beaten.length >= 4, g = ctx.createLinearGradient(0, -140, 0, 4);
  g.addColorStop(0, open ? '#3a1d5c' : '#07050a'); g.addColorStop(1, open ? '#8a4bdc' : '#1a1422');
  shape(ctx, () => { ctx.moveTo(-58, 4); ctx.lineTo(-58, -56); ctx.quadraticCurveTo(-54, -112, 0, -138); ctx.quadraticCurveTo(54, -112, 58, -56); ctx.lineTo(58, 4); ctx.closePath(); }, g, 3);
  if (!open) {   // chains across the way in
    for (const [a, b] of [[[-58, -100], [58, -20]], [[58, -100], [-58, -20]]]) { line(ctx, [a[0], a[1], b[0], b[1]], OUT, 9); line(ctx, [a[0], a[1], b[0], b[1]], '#8a8d99', 5); }
    shape(ctx, rr(ctx, -14, -70, 28, 24, 4), '#8a8d99', 3); fillOnly(ctx, el(ctx, 0, -60, 3.5, 3.5), OUT);
  }
  const seals = [['frost', '#8fd3ff'], ['ruins', '#7ed957'], ['town', '#ff5a6e'], ['sands', '#ffd23f']];
  seals.forEach(([id, col], k) => {   // a seal for each boss: dark until it's beaten
    const x = [-150, -110, 110, 150][k], y = [-110, -60, -60, -110][k], lit = beaten.includes(id);
    shape(ctx, el(ctx, x, y, 15, 15), '#2e2838', 3);
    shape(ctx, el(ctx, x, y, 10, 10), lit ? col : '#4a4258', 2.5);
    if (lit) fillOnly(ctx, el(ctx, x - 3, y - 3, 3, 3), 'rgba(255,255,255,.8)');
  });
  ctx.font = 'bold 14px system-ui, sans-serif'; const label = 'THE LAST DUNGEON', sw = ctx.measureText(label).width + 24;
  shape(ctx, rr(ctx, -sw / 2, -284, sw, 26, 5), '#3a3346', 3); ctx.fillStyle = '#e2c8ff'; ctx.textAlign = 'center'; ctx.fillText(label, 0, -266);
}

// ---------- the shop and its goods ----------
const stem = (ctx, x, y) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, y - 12, x + 9, y - 14); ctx.quadraticCurveTo(x + 14, y - 14, x + 13, y - 9);
  ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2.5; ctx.stroke(); };
function paintFruit(ctx, kind) {
  shadow(ctx, 14, 4);
  if (kind === 'moon') {          // a round red moon, craters and all
    shape(ctx, el(ctx, 0, -18, 16, 16), '#d23b3b'); fillOnly(ctx, el(ctx, -5, -24, 4, 5), '#ff8a7a');
    for (const [x, y, r] of [[-6, -14, 4], [6, -22, 3.5], [5, -10, 2.5]]) shape(ctx, el(ctx, x, y, r, r * .8), '#a82a2a', 1.5);
    stem(ctx, 0, -33);
  } else if (kind === 'sun') {    // petals like sun rays, a sleepy sun face
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; shape(ctx, el(ctx, Math.cos(a) * 11, -18 + Math.sin(a) * 11, 8, 8), '#ffb020', 2); }
    shape(ctx, el(ctx, 0, -18, 11, 11), '#ffd23f', 2.5);
    line(ctx, [-6, -20, -2, -20], OUT, 2); line(ctx, [2, -20, 6, -20], OUT, 2); ctx.beginPath(); ctx.arc(0, -16, 4, .2, Math.PI - .2); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
    stem(ctx, 0, -35);
  } else if (kind === 'cold') {   // a lumpy icy fruit with a snowflake
    shape(ctx, () => { ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-20, -24, -8, -32); ctx.quadraticCurveTo(4, -38, 12, -28); ctx.quadraticCurveTo(20, -14, 12, -4); ctx.quadraticCurveTo(0, 2, -14, -6); ctx.closePath(); }, '#9fd8ff');
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; line(ctx, [Math.cos(a) * -8, -18 + Math.sin(a) * -8, Math.cos(a) * 8, -18 + Math.sin(a) * 8], '#ffffff', 2.5); }
    fillOnly(ctx, el(ctx, -6, -26, 3, 4), '#e6f6ff'); stem(ctx, 2, -36);
  } else if (kind === 'balloon') { // round and shiny, tied off at the bottom like a balloon
    shape(ctx, el(ctx, 0, -22, 15, 16), '#ff7ac8'); fillOnly(ctx, el(ctx, -6, -28, 4, 6), '#ffc2e6');
    shape(ctx, () => { ctx.moveTo(-4, -6); ctx.lineTo(4, -6); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); }, '#e0559f', 2);
    fillOnly(ctx, el(ctx, 0, -3, 1.8, 1.8), OUT); stem(ctx, 0, -38);
  } else {                         // magic: a dark pear with swirling spots and sparkles
    shape(ctx, () => { ctx.moveTo(0, -36); ctx.quadraticCurveTo(-8, -34, -9, -24); ctx.quadraticCurveTo(-18, -16, -14, -6); ctx.quadraticCurveTo(-8, 0, 0, 0); ctx.quadraticCurveTo(8, 0, 14, -6); ctx.quadraticCurveTo(18, -16, 9, -24); ctx.quadraticCurveTo(8, -34, 0, -36); ctx.closePath(); }, '#4a2a7a');
    for (const [x, y] of [[-6, -12], [5, -16], [-1, -24], [7, -7]]) shape(ctx, el(ctx, x, y, 3, 3), '#b06bff', 1.5);
    for (const [x, y] of [[-14, -32], [14, -28]]) { line(ctx, [x - 4, y, x + 4, y], '#ffe066', 2); line(ctx, [x, y - 4, x, y + 4], '#ffe066', 2); }
    stem(ctx, 0, -36);
  }
}
function paintPotion(ctx, liquid) {   // a round flask with a long neck and a cork
  shadow(ctx, 14, 4);
  shape(ctx, () => { ctx.moveTo(-4, -40); ctx.lineTo(-4, -26); ctx.arc(0, -14, 14, -Math.PI / 2 - .3, Math.PI * 1.5 + .3); ctx.lineTo(4, -40); ctx.closePath(); }, '#e9f4f7');
  ctx.save(); ctx.beginPath(); ctx.arc(0, -14, 12.5, 0, Math.PI * 2); ctx.clip();
  fillOnly(ctx, () => { ctx.moveTo(-14, -16); for (let x = -14; x <= 14; x += 7) ctx.lineTo(x, -16 + (x / 7 % 2 ? -3 : 0)); ctx.lineTo(14, 0); ctx.lineTo(-14, 0); ctx.closePath(); }, liquid);
  ctx.restore(); fillOnly(ctx, el(ctx, -5, -20, 2.5, 4), 'rgba(255,255,255,.8)');
  shape(ctx, rr(ctx, -6, -46, 12, 8, 2), '#a8703f', 2);
}
function paintStall(ctx, sign, stripe) {   // a stand: a counter under a striped awning, a sign on top
  shadow(ctx, 150, 22);
  for (const x of [-136, 130]) shape(ctx, rr(ctx, x - 3, -196, 9, 196, 2), '#8a5a32', 2.5);
  // the counter
  shape(ctx, rr(ctx, -140, -70, 280, 70, 5), '#b98345', 3);
  for (let x = -130; x < 135; x += 32) line(ctx, [x, -62, x, -6], '#8a5a32', 2);
  shape(ctx, rr(ctx, -148, -82, 296, 16, 4), '#a8703f', 3);
  // (the goods on the counter are props of their own: src/areas.js puts them there)
  // the awning, red and cream stripes with a scalloped edge
  ctx.save(); ctx.beginPath(); ctx.moveTo(-160, -170); ctx.lineTo(-140, -220); ctx.lineTo(140, -220); ctx.lineTo(160, -170); ctx.closePath(); ctx.clip();
  for (let k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? '#fbe9c6' : stripe; ctx.fillRect(-160 + k * 32, -222, 32, 56); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-160, -170); ctx.lineTo(-140, -220); ctx.lineTo(140, -220); ctx.lineTo(160, -170); ctx.closePath(); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
  for (let k = 0; k < 10; k++) shape(ctx, () => { ctx.moveTo(-160 + k * 32, -170); ctx.arc(-144 + k * 32, -170, 16, Math.PI, 0, true); ctx.closePath(); }, k % 2 ? '#fbe9c6' : stripe, 2.5);
  // the sign
  ctx.font = 'bold 18px system-ui, sans-serif'; const sw = ctx.measureText(sign).width + 36; shape(ctx, rr(ctx, -sw / 2, -248, sw, 30, 6), '#8a5230', 3);
  ctx.fillStyle = '#fbe9c6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sign, 0, -233);
}
function paintSmithGoods(ctx) {      // Sprocket's counter: an anvil, a sword, a shield, a gear
  shape(ctx, () => { ctx.moveTo(-130, -82); ctx.lineTo(-126, -96); ctx.lineTo(-90, -96); ctx.lineTo(-74, -104); ctx.lineTo(-70, -96); ctx.lineTo(-78, -90); ctx.lineTo(-96, -90); ctx.lineTo(-100, -82); ctx.closePath(); }, '#5b5d68', 2.5);
  ctx.save(); ctx.translate(-40, -84); ctx.rotate(-.5);
  shape(ctx, () => { ctx.moveTo(-3, 0); ctx.lineTo(-3, -34); ctx.lineTo(0, -40); ctx.lineTo(3, -34); ctx.lineTo(3, 0); ctx.closePath(); }, '#d9dde6', 2); shape(ctx, rr(ctx, -9, -2, 18, 4, 1), '#d4a72c', 2); shape(ctx, rr(ctx, -2, 2, 4, 9, 1), '#7a4e2c', 2);
  ctx.restore();
  shape(ctx, () => { ctx.moveTo(60, -112); ctx.lineTo(86, -112); ctx.lineTo(86, -96); ctx.quadraticCurveTo(84, -84, 73, -80); ctx.quadraticCurveTo(62, -84, 60, -96); ctx.closePath(); }, '#3f6fb5', 2.5);
  line(ctx, [73, -110, 73, -84], '#d4a72c', 3);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; shape(ctx, rr(ctx, 118 + Math.cos(a) * 11 - 3, -96 + Math.sin(a) * 11 - 3, 6, 6, 1), '#a8aab4', 1.5); }
  shape(ctx, el(ctx, 118, -96, 10, 10), '#a8aab4', 2); fillOnly(ctx, el(ctx, 118, -96, 4, 4), OUT);
}
