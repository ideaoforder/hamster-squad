// Code-drawn small things: coins, arrows, orbs. Each painter draws into a 2D canvas context and
// is baked into a Phaser texture once (bake()). Places and props are in src/kit.js; the dungeon uses
// the Tiny Dungeon tiles (src/dungeon.js).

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

// ---------- small things ----------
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

// Bake a painter into a Phaser texture. (ox, oy) is where the painter's origin sits in the canvas,
// so a sprite using the texture should use origin (ox / w, oy / h). Drawn at `res` for crisp scaling.
export function bake(scene, key, w, h, ox, oy, paint, res = 2) {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const ctx = c.getContext('2d'); ctx.scale(res, res); ctx.translate(ox, oy); paint(ctx);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, c);
  return {key, ox: ox / w, oy: oy / h, res};
}
