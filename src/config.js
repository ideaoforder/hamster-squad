// Game data: sizes, classes, monsters. No logic here.

export const W = 960, H = 540;
export const FL = 48, FR = 912, FT = 96, FB = 480;   // a dungeon room's floor: left, right, top, bottom (src/dungeon.js)
export const HS = .18;                               // hamster rig scale: the body is about 44 px wide
export const RES = 2;                                // live textures (hamsters) are drawn at 2x for crisp edges

export const CLASSES = {
  // Everyone has the same hearts (4, plus one per boss beaten: Game.maxHearts). armor: how much of a hit gets
  // through (the fighters up close take less); hits are rounded to half hearts.
  knight: {name: 'Knight', armor: .7, speed: 175, atkCd: .32, spCd: 4, color: '#d23b3b', special: 'Spin'},
  sorcerer: {name: 'Sorcerer', armor: 1, speed: 150, atkCd: .55, spCd: 10, color: '#8a4fd6', special: 'Fire Circle'},
  archer: {name: 'Archer', armor: 1, speed: 180, atkCd: .30, spCd: 4, color: '#3f9a4a', special: 'Arrow Barrage'},
  barbarian: {name: 'Barbarian', armor: .5, speed: 130, atkCd: .80, spCd: 10, color: '#d9782b', special: 'Ram'},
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

// Monsters. `art`: four pictures, assets/monsters/<art>-{front,back,left,right}.png, cut from a ChatGPT
// sheet by tools/cut_turnaround.py, `h` px tall on screen. ai picks the behaviour in Game.updateEnemy.
// touch: hurts on contact. fly: ignores props.
export const ETYPES = {
  bat: {art: 'eyeball-bat', h: 34, ai: 'flutter', hp: 1, speed: 150, r: 14, mass: .6, touch: 1, fly: true, coins: 1},
  skeleton: {art: 'skeleton', h: 68, ai: 'melee', hp: 5, speed: 82, r: 18, mass: 1.3, coins: 2},
  octo: {art: 'octo-eyeball', h: 58, ai: 'ranged', hp: 5, speed: 55, r: 22, mass: 1.6, touch: 1, coins: 3},
  ghost: {art: 'ghost', h: 60, ai: 'drift', hp: 4, speed: 55, r: 16, mass: 1, touch: 1, fly: true, coins: 2},
  yeti: {art: 'yeti', h: 88, ai: 'brute', hp: 14, speed: 55, r: 26, mass: 3, coins: 4},
  troll: {art: 'troll', h: 60, ai: 'ranged', hp: 4, speed: 75, r: 16, mass: 1, coins: 2},
  werewolf: {art: 'werewolf', h: 72, ai: 'melee', hp: 6, speed: 105, r: 18, mass: 1.4, coins: 2},
  booHag: {art: 'boo-hag', h: 64, ai: 'ranged', hp: 4, speed: 65, r: 16, mass: 1, fly: true, coins: 2},
  zombie: {art: 'zombie', h: 66, ai: 'chase', hp: 6, speed: 58, r: 17, mass: 1.4, touch: 1, coins: 2},
  hoppingCorpse: {art: 'hopping-corpse', h: 64, ai: 'hop', hp: 4, speed: 260, r: 16, mass: 1, touch: 1, coins: 2},
  chupacabra: {art: 'chupacabra', h: 48, ai: 'dash', hp: 3, speed: 430, r: 16, mass: 1, touch: 1, coins: 1},
  // bosses, one per region
  wendigo: {art: 'wendigo', h: 140, ai: 'brute', summons: 'bat', hp: 45, speed: 58, r: 34, mass: 4, boss: true, coins: 12, name: 'The Wendigo'},
  tikbaling: {art: 'tikbaling', h: 126, ai: 'charge', hp: 45, speed: 560, r: 32, mass: 4, touch: 2, boss: true, coins: 12, name: 'The Tikbaling'},
  mothman: {art: 'mothman', h: 120, ai: 'swoop', hp: 40, speed: 120, r: 32, mass: 4, fly: true, boss: true, coins: 12, name: 'Mothman'},
  manticore: {art: 'manticore', h: 120, ai: 'pounce', hp: 45, speed: 70, r: 34, mass: 4, touch: 1, boss: true, coins: 12, name: 'The Manticore'},
};

export const FONT = '"Lilita One", system-ui, sans-serif';
export const hex = c => parseInt(c.slice(1), 16);   // '#rrggbb' -> 0xrrggbb for Phaser
