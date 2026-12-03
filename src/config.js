// Game data: sizes, classes, monsters. No logic here.

export const W = 960, H = 540;
export const FL = 48, FR = 912, FT = 96, FB = 480;   // a dungeon room's floor: left, right, top, bottom (src/dungeon.js)
export const HS = .18;                               // hamster rig scale: the body is about 44 px wide
export const RES = 2;                                // live textures (hamsters) are drawn at 2x for crisp edges

export const CLASSES = {
  knight: {name: 'Knight', hp: 6, speed: 175, atkCd: .32, spCd: 4, color: '#d23b3b', special: 'Spin'},
  sorcerer: {name: 'Sorcerer', hp: 4, speed: 150, atkCd: .55, spCd: 10, color: '#8a4fd6', special: 'Fire Circle'},
  archer: {name: 'Archer', hp: 4, speed: 180, atkCd: .30, spCd: 4, color: '#3f9a4a', special: 'Arrow Barrage'},
  barbarian: {name: 'Barbarian', hp: 8, speed: 130, atkCd: .80, spCd: 10, color: '#d9782b', special: 'Ram'},
};
export const ORDER = ['knight', 'sorcerer', 'archer', 'barbarian'];
export const PCOL = ['#ff5a5a', '#4aa3ff', '#ffd23f', '#5ee06a'];   // player tag colours
// Each player slot's look until the hamster house has its dress-up wardrobe.
export const LOOKS = [
  {fur: ['#eda048', '#fcecc4'], dye: {primary: null, accent: null}},
  {fur: ['#9c9aa4', '#f1efec'], dye: {primary: null, accent: null}},
  {fur: ['#c8703a', '#f7dec2'], dye: {primary: null, accent: null}},
  {fur: ['#3f3b3d', '#f4f1ea'], dye: {primary: null, accent: null}},
];

// Monsters. Drawn ones have `art`: four pictures, assets/monsters/<art>-{front,back,left,right}.png, cut
// from a ChatGPT sheet by tools/cut_turnaround.py, `h` px tall on screen. The rest are still Tiny Dungeon
// frames (`tile`, drawn at `scale`; 3 = one 48 px tile). ai picks the behaviour in Game.updateEnemy.
// touch: hurts on contact. fly: ignores props. faces: -1 if the tile art faces left.
export const ETYPES = {
  // drawn
  bat: {art: 'eyeball-bat', h: 34, ai: 'flutter', hp: 1, speed: 150, r: 14, mass: .6, touch: 1, fly: true, coins: 1},
  skeleton: {art: 'skeleton', h: 68, ai: 'melee', hp: 5, speed: 82, r: 18, mass: 1.3, coins: 2},
  octo: {art: 'octo-eyeball', h: 58, ai: 'ranged', hp: 5, speed: 55, r: 22, mass: 1.6, touch: 1, coins: 3},
  // Tiny Dungeon stand-ins until their sheets come (tint: a colour wash to tell them apart)
  ghost: {tile: 121, ai: 'drift', hp: 4, speed: 55, r: 16, mass: 1, touch: 1, fly: true, coins: 2},
  yeti: {tile: 109, scale: 4.5, tint: 0xdfe8ff, ai: 'brute', hp: 14, speed: 55, r: 26, mass: 3, coins: 4},
  troll: {tile: 111, tint: 0xb8e0a0, ai: 'ranged', hp: 4, speed: 75, r: 16, mass: 1, coins: 2},
  werewolf: {tile: 124, scale: 3.5, ai: 'melee', hp: 6, speed: 105, r: 18, mass: 1.4, coins: 2},
  booHag: {tile: 84, tint: 0xe0d0ff, ai: 'ranged', hp: 4, speed: 65, r: 16, mass: 1, fly: true, coins: 2},
  zombie: {tile: 112, tint: 0xa8e0a0, ai: 'chase', hp: 6, speed: 58, r: 17, mass: 1.4, touch: 1, coins: 2},
  hoppingCorpse: {tile: 100, tint: 0xc4ccff, ai: 'hop', hp: 4, speed: 260, r: 16, mass: 1, touch: 1, coins: 2},
  chupacabra: {tile: 122, tint: 0xc0a0d0, ai: 'dash', hp: 3, speed: 430, r: 16, mass: 1, touch: 1, coins: 1},
  // bosses, one per region (stand-ins for now)
  wendigo: {tile: 87, scale: 6, tint: 0xf2e8d8, ai: 'brute', summons: 'bat', hp: 45, speed: 58, r: 34, mass: 4, boss: true, coins: 12, name: 'The Wendigo'},
  tikbaling: {tile: 85, scale: 6, tint: 0xe0c8a8, ai: 'charge', hp: 45, speed: 560, r: 32, mass: 4, touch: 2, boss: true, coins: 12, name: 'The Tikbaling'},
  mothman: {tile: 120, scale: 6, tint: 0x9a7f90, ai: 'swoop', hp: 40, speed: 120, r: 32, mass: 4, fly: true, boss: true, coins: 12, name: 'Mothman'},
  manticore: {tile: 110, scale: 6, tint: 0xf4bf6a, ai: 'pounce', hp: 45, speed: 70, r: 34, mass: 4, touch: 1, boss: true, coins: 12, name: 'The Manticore'},
};

export const FONT = '"Lilita One", system-ui, sans-serif';
export const hex = c => parseInt(c.slice(1), 16);   // '#rrggbb' -> 0xrrggbb for Phaser
