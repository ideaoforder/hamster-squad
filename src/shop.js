// The shops: Remy's fruit stand in the meadow, and what it sells; and Sprocket's workshop (upgrades). The items come from the drawing in
// art/sketches/items.jpg. Each player carries up to BAG items; the item button uses the first one.
// What each item does is in Game.useItem (src/game.js); names, prices and blurbs are here.
// Plain logic; the HUD draws the shop (src/scenes/hud.js).
import {read} from './input.js';

export const BAG = 3;
export const ITEMS = {
  'health-potion': {name: 'Health Potion', price: 5, blurb: 'Fills your hearts right up.'},
  'strength-potion': {name: 'Strength Potion', price: 8, blurb: 'Hit twice as hard for 20 seconds.'},
  'poison-potion': {name: 'Poison Potion', price: 6, blurb: 'Throw it: a cloud that hurts monsters.'},
  'red-moon-fruit': {name: 'Red Moon Fruit', price: 12, blurb: 'For 30 seconds, every monster you beat gives you a heart.'},
  'sun-fruit': {name: 'Sun Fruit', price: 10, blurb: 'BOOM! A ring of sun-fire all around you.'},
  'cold-fruit': {name: 'Cold Fruit', price: 10, blurb: 'Freezes every monster in the room for a while.'},
  'balloon-fruit': {name: 'Balloon Fruit', price: 8, blurb: 'Float! Nothing can touch you for 12 seconds.'},
  'magic-fruit': {name: 'Magic Fruit', price: 15, blurb: 'Your special is always ready for 15 seconds.'},
};
export const STOCK = Object.keys(ITEMS);
// how long a timed item lasts (seconds)
export const BUFFS = {'strength-potion': 20, 'red-moon-fruit': 30, 'balloon-fruit': 12, 'magic-fruit': 15};

// Sprocket's workshop: three upgrades per hamster, three levels each. What they do is in src/game.js
// (Game.up: weapon damage, armour, special recharge).
export const UPGRADES = {
  weapon: {name: 'Weapon', blurb: 'Hit harder: more damage with every attack and special.', levels: ['', 'Sharp', 'Sharper', 'Legendary']},
  armor: {name: 'Armor', blurb: 'Tougher: monsters take less of your hearts.', levels: ['', 'Padded', 'Plated', 'Mighty']},
  special: {name: 'Special', blurb: 'Your special recharges faster.', levels: ['', 'Quick', 'Quicker', 'Quickest']},
};
export const UP_COST = [15, 30, 50];
export const UP_IDS = Object.keys(UPGRADES);

export const newShop = (kind = 'shop') => ({open: false, kind, row: 0, dir: '', hold: 0, atk: true, sp: true, msg: '', msgT: 0});

// Moves held past a short delay repeat. Attack buys, special leaves. Returns players who left.
export function stepShop(g, players, dt) {
  const left = [];
  for (const p of players) {
    const m = p.shop, i = read(p.dev) || {mx: 0, my: 0, atk: false, sp: false};
    const dy = Math.abs(i.my) > .5 ? Math.sign(i.my) : 0, dx = Math.abs(i.mx) > .5 ? Math.sign(i.mx) : 0;
    const atk = i.atk && !m.atk, sp = i.sp && !m.sp; m.atk = i.atk; m.sp = i.sp; m.msgT -= dt;
    const dir = dy ? 'y' + dy : dx ? 'x' + dx : '';
    let go = false;
    if (dir !== m.dir) { m.dir = dir; m.hold = 0; go = !!dir; }
    else if (dir) { m.hold += dt; if (m.hold > .35) { m.hold -= .12; go = true; } }
    if (sp) { m.open = false; left.push(p); continue; }
    const list = m.kind === 'smith' ? UP_IDS : STOCK;
    if (go) m.row = (m.row + (dy || dx) + list.length) % list.length;
    if (atk && m.kind === 'smith') {
      const id = UP_IDS[m.row], lvl = (p.upgrades[id] || 0);
      if (lvl >= 3) { m.msg = 'Fully upgraded!'; m.msgT = 1.6; }
      else if (g.coins < UP_COST[lvl]) { m.msg = 'Not enough coins!'; m.msgT = 1.6; }
      else { g.coins -= UP_COST[lvl]; p.upgrades = {...p.upgrades, [id]: lvl + 1}; m.msg = UPGRADES[id].levels[lvl + 1] + ' ' + UPGRADES[id].name.toLowerCase() + '!'; m.msgT = 1.6; g.saveStuff(); }
    } else if (atk) {
      const id = STOCK[m.row], it = ITEMS[id];
      if (p.bag.length >= BAG) { m.msg = 'Your bag is full!'; m.msgT = 1.6; }
      else if (g.coins < it.price) { m.msg = 'Not enough coins!'; m.msgT = 1.6; }
      else { g.coins -= it.price; p.bag.push(id); m.msg = 'Bought ' + it.name + '!'; m.msgT = 1.6; g.saveStuff(); }
    }
  }
  return left;
}
