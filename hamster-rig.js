// Dungeon Hamsters: the hamster cutout rig, shared by rig.html and the game.
//
//   await HamsterRig.load('')                    // base path to the folder holding assets/
//   HamsterRig.draw(ctx, x, y, scale, state, t)  // feet at (x, y); scale 1 = art pixels
//
// state: {
//   facing: 'front' | 'back' | 'side' | 'left',  // side faces right; left is side mirrored
//   moving, phase,                                // walk cycle: phase advances ~11/s while moving
//   act: null | 'attack' | 'hurt', actT,          // seconds since the act started (0.3 s / 0.45 s)
//   down,                                         // knocked out: lying down, eyes shut
//   fur: ['#fur1', '#fur2'],                       // optional, default golden
//   gear: {hat, shirt, back, shoes: class name or null, weapon: 'sword'|'hammer'|'staff'|'bow'|null},
//   dye: {primary, accent},                       // optional '#rrggbb' or null = as drawn
// }
// t is the running time in seconds (idle breathing and blinks).
//
// Art: assets/hamster/ (body parts), assets/gear/worn/ (gear cut from dressed sheets by
// tools/extract_worn.py, plus adjust.json nudges and dyes.json colour families), assets/gear/weapons/.
const HamsterRig = (() => {
  const PARTS = ['front-body', 'front-body-blink', 'front-body-shout', 'front-body-hurt', 'front-paw', 'front-foot',
    'back-body', 'back-paw', 'back-foot',
    'side-body', 'side-body-blink', 'side-body-shout', 'side-body-hurt', 'side-paw', 'side-foot'];
  const CLASSES = ['knight', 'sorcerer', 'archer', 'barbarian'];
  const SLOTS = ['hat', 'shirt', 'back', 'shoes'];
  const HAS = (c, sl) => !(c === 'sorcerer' && sl === 'back');   // the sorcerer has no back item
  const CLASS_WEAPON = {knight: 'sword', sorcerer: 'staff', archer: 'bow', barbarian: 'hammer'};
  const FUR_PRESETS = [['Golden', '#eda048', '#fcecc4'], ['Cinnamon', '#c8703a', '#f7dec2'], ['Grey', '#9c9aa4', '#f1efec'],
    ['Chocolate', '#7b4f35', '#ead5bb'], ['Snow', '#f2eee6', '#ffffff'], ['Panda', '#3f3b3d', '#f4f1ea'],
    ['Mint', '#7fd6b4', '#e8fff6'], ['Bubblegum', '#f59ac8', '#ffe6f3']];
  const DYE_SWATCHES = ['#d23b3b', '#f08a24', '#f2c94c', '#4caf50', '#2bb3a8', '#3f7ae0', '#8a4fd6', '#e86aa6', '#f4f1ea', '#3a3436', '#c9a227', '#8a8f99'];
  const outfit = cls => {const g = {}; for (const sl of SLOTS) g[sl] = cls && HAS(cls, sl) ? cls : null; g.weapon = cls ? CLASS_WEAPON[cls] : null; return g;};

  // ---------- colour helpers ----------
  const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function rgb2hsv(r, g, b) {r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
    if (d) {if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360;}
    return [h, mx ? d / mx : 0, mx];}
  function hsv2rgb(h, s, v) {const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];}
  const canvasOf = im => {const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return [c, x];};
  // Recolour an image's pixels: fn(h, s, v) returns [h, s, v] or null to leave a pixel alone.
  function recolour(im, fn) {
    const [c, x] = canvasOf(im), d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {if (!p[i + 3]) continue; const t = fn(...rgb2hsv(p[i], p[i + 1], p[i + 2]));
      if (t) {const [r, g, b] = hsv2rgb(...t); p[i] = r; p[i + 1] = g; p[i + 2] = b;}}
    x.putImageData(d, 0, 0); return c;
  }

  // ---------- assets ----------
  let base = '';
  const src = {}, WORN = {}, WORN_IMG = {}, WEAPON_IMG = {};
  let DYES = {}, WEAPON_SCALE = 1;
  const img = path => new Promise((ok, err) => {const i = new Image(); i.onload = () => ok(i); i.onerror = () => err(new Error('missing ' + path)); i.src = base + path;});
  const json = (path, fallback) => fetch(base + path).then(r => r.ok ? r.json() : fallback).catch(() => fallback);
  async function load(basePath = '') {
    base = basePath;
    await Promise.all(PARTS.map(n => img('assets/hamster/' + n + '.png').then(i => {src[n] = i;})));
    DYES = await json('assets/gear/worn/dyes.json', {});
    const adjust = await json('assets/gear/worn/adjust.json', {});
    await Promise.all(['front', 'back', 'side'].map(async f => {
      const m = await json('assets/gear/worn/' + f + '.json', {});
      for (const k in m) {const d = adjust[f + '/' + k]; if (d) {m[k].x += d.dx || 0; m[k].y += d.dy || 0;}}
      WORN[f] = m;
      await Promise.all(Object.keys(m).map(k => img('assets/gear/worn/' + f + '/' + k + '.png').then(i => {WORN_IMG[f + '/' + k] = i;}, () => {})));
    }));
    const wm = await json('assets/gear/weapons/parts.json', {});
    WEAPON_SCALE = wm._scale || 1;
    await Promise.all(Object.keys(WEAPONS).map(w => img('assets/gear/weapons/weapons-' + w + '.png').then(i => {WEAPON_IMG[w] = i;}, () => {})));
  }

  // ---------- fur ----------
  // Fur colours as drawn: Fur 1 about #EDA048, Fur 2 about #FCECC4. Their hues are reserved for fur.
  const REF1 = {s: .70, v: .93}, REF2 = {s: .22, v: .99};
  const furCache = new Map();
  function skin(fur) {
    const [f1, f2] = fur || FUR_PRESETS[0].slice(1), key = f1 + f2;
    if (furCache.has(key)) return furCache.get(key);
    const [h1, s1, v1] = rgb2hsv(...hex2rgb(f1)), [h2, s2, v2] = rgb2hsv(...hex2rgb(f2)), out = {};
    for (const n of PARTS) out[n] = recolour(src[n], (h, s, v) =>
      h >= 18 && h <= 42 && s > .48 && v > .3 ? [h1, Math.min(1, s1 * s / REF1.s), Math.min(1, v1 * v / REF1.v)]
      : h >= 22 && h <= 58 && s >= .07 && s <= .48 && v > .68 ? [h2, Math.min(1, s2 * s / REF2.s), Math.min(1, v2 * v / REF2.v)] : null);
    furCache.set(key, out); return out;
  }

  // ---------- dyes ----------
  // Each class's outfit has a primary and an accent colour family (dyes.json); a hamster's dyes
  // recolour those families on every piece it wears, keeping the drawn shading.
  const inFam = (f, h, s, v) => {if (f.grey) return s < .16 && v > .32; const [a, b] = f.h, inh = a < b ? (h >= a && h <= b) : (h >= a || h <= b);
    return inh && s >= f.smin && v > .25 && v <= (f.vmax || 1);};
  const dyeCache = new Map();
  function dyed(im, cls, dye) {
    if (!dye || (!dye.primary && !dye.accent) || !DYES[cls]) return im;
    const key = im.src + '|' + dye.primary + '|' + dye.accent; if (dyeCache.has(key)) return dyeCache.get(key);
    const fams = [];
    for (const role of ['primary', 'accent']) if (dye[role] && DYES[cls][role]) fams.push([DYES[cls][role], rgb2hsv(...hex2rgb(dye[role]))]);
    const c = recolour(im, (h, s, v) => {for (const [f, [th, ts, tv]] of fams) if (inFam(f, h, s, v))
      return [th, f.grey ? ts : Math.min(1, ts * s / f.ref.s), Math.min(1, tv * v / f.ref.v)]; return null;});
    dyeCache.set(key, c); return c;
  }

  // ---------- weapons ----------
  // grip: where the paw holds it, as a fraction of the sprite's width from the left.
  // rest: angle when idle, per facing (0 = pointing right, positive = clockwise).
  // Melee weapons wind up then chop through the aim direction; ranged ones snap to aim.
  const WEAPONS = {
    sword: {grip: .14, s: .66, rest: {front: -1.0, side: -1.05, back: -1.2}, melee: true, wind: .5, follow: .9},
    hammer: {grip: .12, s: .6, rest: {front: -.8, side: -1.25, back: -.95}, melee: true, wind: 1.0, follow: .8},
    staff: {grip: .2, s: .62, rest: {front: -1.5, side: -1.38, back: -1.5}, shot: 'orb'},
    bow: {grip: .82, s: .62, rest: {front: Math.PI, side: 0, back: Math.PI}, shot: 'arrow'},
  };
  const AIM = {front: Math.PI / 2, side: 0, back: -Math.PI / 2};
  const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  function weaponAngle(w, f, act, at) {
    const W = WEAPONS[w], rest = W.rest[f], aim = AIM[f];
    if (act !== 'attack') return rest;
    const t = Math.min(1, at / .3);
    if (W.melee) {const wind = rest - W.wind, end = aim + W.follow; return t < .3 ? rest + (wind - rest) * ease(t / .3) : wind + (end - wind) * ease((t - .3) / .7);}
    return rest + (aim - rest) * ease(Math.min(1, t / .35));
  }
  const gripRot = ang => ang - Math.PI;   // paw fingers point down in the sprite; turn them across the handle

  // ---------- the rig ----------
  // Part placement in art pixels from the body's bottom centre. The body is about 245 wide, 265 tall.
  const RIG = {
    front: {feet: [[-56, -12], [56, -12]], paws: [[-46, -62], [46, -62]]},
    back: {feet: [[-50, 4], [50, 4]], paws: [[-96, -78], [96, -78]]},
    side: {feet: [[46, -10]], backFoot: [-54, -10], paws: [[70, -58]]},
  };
  const PS = .72, FS = .8;   // paw and foot scale

  function draw(ctx, x, y, scale, st, t) {
    const S = skin(st.fur), gear = st.gear || {}, dye = st.dye || null;
    const wpn = !st.down && gear.weapon && WEAPONS[gear.weapon] && WEAPON_IMG[gear.weapon] ? gear.weapon : null;
    const f = st.facing === 'left' ? 'side' : (st.facing || 'front'), flip = st.facing === 'left', R = RIG[f];
    const ph = st.phase || 0, walking = !!st.moving && !st.down;
    const lift = k => walking ? Math.max(0, Math.sin(ph + k * Math.PI)) * 22 : 0;
    const bob = walking ? Math.abs(Math.sin(ph)) * 9 : 0;
    const act = st.down ? null : st.act, at = st.actT || 0;
    let sq = 1 + Math.sin(t * 2.6) * .018, lean = walking && f === 'side' ? Math.sin(ph * 2) * .03 : 0, thrust = 0, shakeX = 0;
    if (act === 'attack') {const k = Math.sin(Math.min(1, at / .3) * Math.PI); thrust = k; lean += f === 'side' ? k * .16 : 0; sq = 1 - k * .06;}
    if (act === 'hurt') {shakeX = Math.sin(at * 80) * 6 * Math.max(0, 1 - at / .45); sq = 1 + .08 * Math.max(0, 1 - at / .45);}
    let body = f + '-body';
    if (f !== 'back') {if (st.down) body += '-blink'; else if (act === 'attack') body += '-shout'; else if (act === 'hurt') body += '-hurt'; else if (t % 3.3 < .13) body += '-blink';}

    const part = (im, px, py, o = {}) => {ctx.save(); ctx.translate(px, py); if (o.rot) ctx.rotate(o.rot); if (o.flipX) ctx.scale(-1, 1); if (o.s) ctx.scale(o.s, o.s);
      if (o.dark) ctx.filter = 'brightness(0.82)'; ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore();};
    const has = (cls, slot) => !!(cls && WORN[f] && (WORN[f][cls + '-' + slot] || WORN[f][cls + '-' + slot + '-0']));
    const piece = (cls, key, dx, dy) => {const m = WORN[f][key], im = WORN_IMG[f + '/' + key]; if (m && im) ctx.drawImage(dyed(im, cls, dye), dx + m.x, dy + m.y);};
    const bodyT = () => {ctx.save(); ctx.translate(0, -bob); ctx.rotate(lean); ctx.scale(1 / sq, sq);};
    const worn = slot => {if (has(gear[slot], slot)) {bodyT(); piece(gear[slot], gear[slot] + '-' + slot, 0, 0); ctx.restore();}};
    const shoe = (i, px, py) => {if (has(gear.shoes, 'shoes')) piece(gear.shoes, gear.shoes + '-shoes-' + i, px, py);};
    const weapon = (hx, hy) => {const im = WEAPON_IMG[wpn], W = WEAPONS[wpn], k = WEAPON_SCALE * W.s, ww = im.width * k, hh = im.height * k;
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(wAng); ctx.translate(-recoil, 0); ctx.drawImage(im, -W.grip * ww, -hh / 2, ww, hh); ctx.restore();};
    const wAng = wpn ? weaponAngle(wpn, f, act, at) : 0, recoil = wpn && !WEAPONS[wpn].melee && act === 'attack' ? Math.sin(Math.min(1, at / .3) * Math.PI) * 14 : 0;

    ctx.save(); ctx.translate(x + shakeX * scale, y); ctx.scale(scale * (flip ? -1 : 1), scale);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 118, 30, 0, 0, Math.PI * 2); ctx.fill();
    if (st.down) {ctx.translate(0, -30); ctx.rotate(-1.35); ctx.translate(0, 30);}

    // behind the body
    if (f === 'side') {const bx = R.backFoot[0] + Math.cos(ph) * (walking ? 16 : 0), by = R.backFoot[1] - lift(1);
      part(S['side-foot'], bx, by, {dark: true, s: FS * .92}); shoe(1, bx, by);}
    if (f === 'back') {
      R.feet.forEach(([px, py], i) => {part(S['back-foot'], px, py - lift(i) * .6, {flipX: i === 0, s: FS * .85}); shoe(i, px, py - lift(i) * .6);});
      if (wpn) weapon(R.paws[1][0] - 14, R.paws[1][1] - bob);
      R.paws.forEach(([px, py], i) => part(S['back-paw'], px, py - bob + (walking ? Math.sin(ph + i * Math.PI) * 8 : 0), {flipX: i === 0, dark: true, s: PS}));
    }
    // body, squashed from its feet, then gear that sits on it
    bodyT(); const b = S[body]; ctx.drawImage(b, -b.width / 2, -b.height + 6); ctx.restore();
    worn('back'); worn('shirt');
    // in front of the body
    if (f === 'back') worn('hat');
    if (f === 'side') {
      const fx = R.feet[0][0] - Math.cos(ph) * (walking ? 16 : 0), fy = R.feet[0][1] - lift(0);
      part(S['side-foot'], fx, fy, {s: FS}); shoe(0, fx, fy);
      worn('hat');
      const hx = R.paws[0][0] + thrust * 46 + (walking ? Math.sin(ph) * 10 : 0), hy = R.paws[0][1] - bob - thrust * 6;
      if (wpn) weapon(hx, hy);
      part(S['side-paw'], hx, hy, {rot: wpn ? gripRot(wAng) : -thrust * .5, s: PS});
    }
    if (f === 'front') {
      R.feet.forEach(([px, py], i) => {part(S['front-foot'], px, py - lift(i), {flipX: i === 0, s: FS}); shoe(i, px, py - lift(i));});
      R.paws.forEach(([px, py], i) => (wpn && i === 1) || part(S['front-paw'], px + (i ? 1 : -1) * thrust * 10, py - bob + (walking ? Math.sin(ph + i * Math.PI) * 8 : 0) - thrust * 40, {flipX: i === 0, s: PS}));
      worn('hat');
      if (wpn) {const hx = 96 + thrust * 10, hy = -70 - bob + (walking ? Math.sin(ph + Math.PI) * 8 : 0) - thrust * 40;
        weapon(hx, hy); part(S['front-paw'], hx, hy, {s: PS, rot: gripRot(wAng)});}
    }
    ctx.restore();
  }

  // The facing that best matches a direction (radians, 0 = right, y down).
  const facingFor = a => {const c = Math.cos(a), s = Math.sin(a); return Math.abs(c) >= Math.abs(s) ? (c < 0 ? 'left' : 'side') : (s < 0 ? 'back' : 'front');};

  return {load, draw, facingFor, outfit, skin, CLASSES, SLOTS, HAS, CLASS_WEAPON, WEAPONS, AIM, FUR_PRESETS, DYE_SWATCHES};
})();

window.HamsterRig = HamsterRig;   // classic-script global, also reachable from ES modules as window.HamsterRig
