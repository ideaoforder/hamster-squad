// Game data: sizes, classes, enemies, waves and the one room's layout. No logic here.

export const W = 960, H = 540;
export const FL = 56, FR = 904, FT = 96, FB = 494;   // floor bounds: left, right, top, bottom
export const HS = .18;                               // hamster rig scale: the body is about 44 px wide
export const RES = 2;                                // live textures (hamsters, humans) are drawn at 2x for crisp edges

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

export const ETYPES = {
  bandit: {hp: 4, speed: 95, r: 19, mass: 1},
  archer: {hp: 3, speed: 75, r: 18, mass: 1},
  brute: {hp: 16, speed: 58, r: 34, mass: 3},
};
export const WAVES = [[['bandit', 3]], [['bandit', 2], ['archer', 2]], [['brute', 1], ['bandit', 2], ['archer', 1]]];

// The room
export const OBST = [{x: 110, y: 150, r: 18, k: 'barrel'}, {x: 150, y: 136, r: 18, k: 'barrel'}, {x: 196, y: 148, r: 15, k: 'crate'},
  {x: 852, y: 146, r: 15, k: 'crate'}, {x: 110, y: 452, r: 18, k: 'barrel'}, {x: 852, y: 452, r: 18, k: 'barrel'}, {x: 812, y: 462, r: 13, k: 'pot'}];
export const SPIKES = [{x: 310, y: 180, off: 0}, {x: 650, y: 400, off: 1.5}, {x: 310, y: 404, off: .75}, {x: 650, y: 186, off: 2.25}];
export const CHEST = {x: 800, y: 300, r: 18};
export const SPAWNS = [[480, FT + 12], [480, FB - 12], [FL + 14, 295], [FR - 14, 295]];
export const TORCHES = [[300, FT - 40], [660, FT - 40], [300, FB + 22], [660, FB + 22]];
export const SPAWN_PTS = [[300, 300], [350, 250], [350, 350], [250, 300]];

export const FONT = '"Lilita One", system-ui, sans-serif';
export const hex = c => parseInt(c.slice(1), 16);   // '#rrggbb' -> 0xrrggbb for Phaser
