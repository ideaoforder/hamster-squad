// The wardrobe: each player dresses their hamster with their own controller or keys.
// Opened at the wardrobe. Up/down picks a row, left/right changes it, attack (or special) is done.
// Plain logic; the HUD draws it. Looks are saved per player slot in localStorage.
import {ORDER, CLASSES, LOOKS} from './config.js';
import {read} from './input.js';

const R = () => window.HamsterRig;
const cap = s => s[0].toUpperCase() + s.slice(1);
export const ROWS = ['class', 'hat', 'shirt', 'back', 'shoes', 'fur', 'primary', 'accent', 'ready'];
export const ROW_LABEL = {class: 'Class', hat: 'Hat', shirt: 'Shirt', back: 'Back', shoes: 'Shoes', fur: 'Fur', primary: 'Primary', accent: 'Accent', ready: ''};
const DYE_NAMES = {'#d23b3b': 'Red', '#f08a24': 'Orange', '#f2c94c': 'Yellow', '#4caf50': 'Green', '#2bb3a8': 'Teal', '#3f7ae0': 'Blue',
  '#8a4fd6': 'Purple', '#e86aa6': 'Pink', '#f4f1ea': 'White', '#3a3436': 'Black', '#c9a227': 'Gold', '#8a8f99': 'Silver'};

// The choices for a row, and the player's current one.
function options(row) {
  const r = R();
  if (row === 'class') return ORDER;
  if (r.SLOTS.includes(row)) return [null, ...r.CLASSES.filter(c => r.HAS(c, row))];
  if (row === 'fur') return r.FUR_PRESETS.map(f => f[1] + f[2]);
  if (row === 'primary' || row === 'accent') return [null, ...r.DYE_SWATCHES];
  return [];
}
function current(p, row) {
  if (row === 'class') return p.cls;
  if (R().SLOTS.includes(row)) return p.gear[row] || null;
  if (row === 'fur') return p.fur[0] + p.fur[1];
  if (row === 'primary' || row === 'accent') return p.dye[row] || null;
}
export function valueLabel(p, row) {
  const v = current(p, row);
  if (row === 'class') return CLASSES[v].name + (p.classLocked ? ' (locked)' : '');
  if (R().SLOTS.includes(row)) return v ? cap(v) : 'None';
  if (row === 'fur') { const f = R().FUR_PRESETS.find(f => f[1] + f[2] === v); return f ? f[0] : 'Custom'; }
  if (row === 'primary' || row === 'accent') return v ? DYE_NAMES[v] || v : 'As drawn';
  return 'Press attack when done';
}
// The swatch to show beside a colour row, or null.
export function swatch(p, row) {
  if (row === 'fur') return p.fur;
  if (row === 'primary' || row === 'accent') return p.dye[row] ? [p.dye[row]] : null;
  return null;
}

function change(p, row, dir) {
  const opts = options(row); if (!opts.length) return;
  const i = Math.max(0, opts.indexOf(current(p, row))), v = opts[(i + dir + opts.length) % opts.length];
  if (row === 'class') {   // a new class brings its own outfit and weapon; pieces can be swapped after
    if (p.classLocked) return;   // only after being knocked out (Game.swapClass)
    p.cls = v; p.gear = R().outfit(v);
  } else if (R().SLOTS.includes(row)) p.gear = {...p.gear, [row]: v};
  else if (row === 'fur') { const f = R().FUR_PRESETS.find(f => f[1] + f[2] === v); p.fur = [f[1], f[2]]; }
  else p.dye = {...p.dye, [row]: v};
}

// ---------- looks, saved per slot ----------
const KEY = 'dungeon-hamsters-looks';
function saved() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
export function lookFor(slot) {
  const s = saved()[slot], d = LOOKS[slot];
  const look = {cls: ORDER[slot], gear: R().outfit(ORDER[slot]), fur: d.fur.slice(), dye: {...d.dye}};
  if (s && CLASSES[s.cls] && s.gear && s.fur && s.dye) Object.assign(look, {cls: s.cls, gear: s.gear, fur: s.fur, dye: s.dye});
  return look;
}
export function saveLooks(players) {
  const all = saved();
  for (const p of players) all[p.slot] = {cls: p.cls, gear: p.gear, fur: p.fur, dye: p.dye};
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
}

// ---------- input ----------
// Moves held past a short delay repeat, so a stick held down scrolls through choices.
// Returns the players who closed the wardrobe this step.
export function stepWardrobe(players, dt) {
  const closed = [];
  for (const p of players) {
    const m = p.menu, i = read(p.dev) || {mx: 0, my: 0, atk: false, sp: false};
    const dx = Math.abs(i.mx) > .5 ? Math.sign(i.mx) : 0, dy = Math.abs(i.my) > .5 ? Math.sign(i.my) : 0;
    const atk = i.atk && !m.atk, sp = i.sp && !m.sp; m.atk = i.atk; m.sp = i.sp;
    const dir = dx || dy ? (dx ? 'x' + dx : 'y' + dy) : '';
    let go = false;
    if (dir !== m.dir) { m.dir = dir; m.hold = 0; go = !!dir; }
    else if (dir) { m.hold += dt; if (m.hold > .35) { m.hold -= .12; go = true; } }
    if (atk || sp) { m.open = false; closed.push(p); continue; }
    if (!go) continue;
    if (dy) m.row = (m.row + dy + ROWS.length) % ROWS.length;
    else if (dx) change(p, ROWS[m.row], dx);
  }
  return closed;
}
export const newMenu = () => ({open: false, row: 0, ready: false, dir: '', hold: 0, atk: true, sp: true});
