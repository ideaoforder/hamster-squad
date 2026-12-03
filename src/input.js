// Every input source reports the same shape: {mx, my, atk, sp, swap, item}, or null when not connected.
// Sources: 'kb1' (WASD J K Q, L item), 'kb2' (arrows , . /, ' item), 'touch' (on-screen stick and buttons), 'gp0'..'gp3'
// (A/X attack, B special, Y item, L/R swap).

const keys = new Set();
addEventListener('keydown', e => {
  keys.add(e.code);
  if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const K = c => keys.has(c) ? 1 : 0;

// iPads: a controller can also arrive as key presses (d-pad as arrows), which would add a ghost second player.
// So on tablets the keyboard is ignored while a controller is connected (lesson from Benji & Luna).
const tablet = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

export function pads() {
  try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []); } catch (e) { return []; }
}
const padCount = () => pads().filter(p => p && p.connected).length;
const keyboardOff = () => tablet && padCount() > 0;

// ---------- touch ----------
export const touch = {mx: 0, my: 0, atk: false, sp: false, swap: false, item: false, pause: false, tap: false};
const tEl = document.getElementById('touch'), base = document.getElementById('base'), knob = document.getElementById('knob');
let stick = null, sx0 = 0, sy0 = 0;
addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  touch.tap = true;
  if (e.target.classList.contains('tb') || e.clientX >= innerWidth * .55 || stick !== null) return;
  stick = e.pointerId; sx0 = e.clientX; sy0 = e.clientY;
  base.style.display = knob.style.display = 'block';
  base.style.left = knob.style.left = sx0 + 'px'; base.style.top = knob.style.top = sy0 + 'px';
});
addEventListener('pointermove', e => {
  if (e.pointerId !== stick) return;
  let dx = e.clientX - sx0, dy = e.clientY - sy0; const d = Math.hypot(dx, dy), m = 50;
  if (d > m) { dx *= m / d; dy *= m / d; }
  touch.mx = dx / m; touch.my = dy / m;
  if (Math.hypot(touch.mx, touch.my) < .2) touch.mx = touch.my = 0;
  knob.style.left = sx0 + dx + 'px'; knob.style.top = sy0 + dy + 'px';
});
const endStick = e => { if (e.pointerId !== stick) return; stick = null; touch.mx = touch.my = 0; base.style.display = knob.style.display = 'none'; };
addEventListener('pointerup', endStick); addEventListener('pointercancel', endStick);
for (const [id, k] of [['atk', 'atk'], ['sp', 'sp'], ['sw', 'swap'], ['it', 'item']]) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); touch[k] = true; el.classList.add('on'); });
  const up = () => { touch[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up); el.addEventListener('pointercancel', up);
}
const pauseEl = document.getElementById('pause');
pauseEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); touch.pause = true; });
pauseEl.addEventListener('pointerup', () => { touch.pause = false; }); pauseEl.addEventListener('pointercancel', () => { touch.pause = false; });
// Show the on-screen controls on touch screens, unless every player is on a controller or keyboard.
export function showTouch(anyTouchPlayer, anyPlayer) {
  tEl.style.display = isTouch && padCount() === 0 && (!anyPlayer || anyTouchPlayer) ? 'block' : 'none';
  pauseEl.style.display = isTouch && anyPlayer ? 'flex' : 'none';
}

// ---------- sources ----------
function gp(i) {
  const g = pads()[i]; if (!g || !g.connected) return null;
  const b = k => !!(g.buttons[k] && g.buttons[k].pressed);
  let mx = g.axes[0] || 0, my = g.axes[1] || 0;
  if (Math.hypot(mx, my) < .25) { mx = 0; my = 0; }
  if (b(14)) mx = -1; if (b(15)) mx = 1; if (b(12)) my = -1; if (b(13)) my = 1;
  return {mx, my, atk: b(0) || b(2) || b(7), sp: b(1) || b(6), item: b(3), swap: b(4) || b(5) || b(8), pause: b(9)};
}
const SOURCES = {
  kb1: () => keyboardOff() ? null : {mx: K('KeyD') - K('KeyA'), my: K('KeyS') - K('KeyW'), atk: !!(K('KeyJ') || K('Space')), sp: !!K('KeyK'), swap: !!K('KeyQ'), item: !!K('KeyL'), pause: !!(K('Escape') || K('KeyP') || K('Enter'))},
  kb2: () => keyboardOff() ? null : {mx: K('ArrowRight') - K('ArrowLeft'), my: K('ArrowDown') - K('ArrowUp'), atk: !!K('Comma'), sp: !!K('Period'), swap: !!K('Slash'), item: !!K('Quote')},
  touch: () => ({mx: touch.mx, my: touch.my, atk: touch.atk, sp: touch.sp, swap: touch.swap, item: touch.item, pause: touch.pause}),
};
export const read = id => id.startsWith('gp') ? gp(+id.slice(2)) : SOURCES[id]();
export function deviceIds() {
  const ids = ['kb1', 'kb2', 'touch']; const g = pads();
  for (let i = 0; i < g.length; i++) if (g[i] && g[i].connected) ids.push('gp' + i);
  return ids;
}
// True once per press of any pause button (Start, Esc/P/Enter, the on-screen button) on any source.
let pauseWas = true;
export function pausePressed() {
  const now = deviceIds().some(id => { const i = read(id); return i && i.pause; });
  const edge = now && !pauseWas; pauseWas = now; return edge;
}
// True when a source is asking to join: any button, or (keyboards) moving, or (touch) a tap.
export function wantsJoin(id) {
  const i = read(id); if (!i) return false;
  return i.atk || i.sp || i.swap || i.item || (id.startsWith('kb') && (i.mx || i.my)) || (id === 'touch' && touch.tap);
}
