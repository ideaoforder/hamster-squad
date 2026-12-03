// The four areas around the meadow, each haunted and ruled by one boss whose dungeon is at its heart.
// Plain data: how each area looks outside (ground, path, trees, the hill its dungeon gate is dug into),
// which monsters live there, its boss, and the tint its dungeon's tiles take.
// side: which edge of the meadow its path leaves from.

export const REGIONS = {
  frost: {
    name: 'Frostwood', side: 'north', boss: 'wendigo', monsters: ['bat', 'ghost', 'yeti'],
    ground: {base: '#e9f0f6', blots: ['#dde7f0', '#f5f9fc'], tufts: ['#c5d3e0', '#b8c8d8']},
    path: ['#8b9aad', '#c3cedb', '#d4dde7', '#9aa7b6'],
    trees: [['deadtree', 3], ['snowtree', 2]], bush: {leaves: ['#7f9aa6'], dark: '#6b8591', hi: '#eef4f8'},
    mound: ['#c8d6e3', '#e2eaf2'], tint: 0xdfe8ff, dead: ['#5e4d45', '#4a3b33'],
  },
  ruins: {
    name: 'Old Ruins', side: 'west', boss: 'tikbaling', monsters: ['troll', 'werewolf', 'booHag'],
    ground: {base: '#6f9a5a', blots: ['#668f52', '#78a463'], tufts: ['#557d45', '#4c733d']},
    path: ['#7d7484', '#a8a1ae', '#b8b2bd', '#8d8594'],
    trees: [['darktree', 3], ['pillar', 2]], bush: {leaves: ['#4e7f44'], dark: '#3f6b37', hi: '#6a9a5a'},
    mound: ['#5c8a4c', '#6c9a5a'], tint: 0xc9dcb4,
  },
  town: {
    name: 'Red Moon Town', side: 'east', boss: 'mothman', monsters: ['zombie', 'hoppingCorpse', 'skeleton'],
    ground: {base: '#8c7a84', blots: ['#82717b', '#978690'], tufts: ['#6e5f68', '#665760']},
    path: ['#5e4f57', '#a39098', '#b3a1a8', '#6e5d66'],
    trees: [['deadtree', 2], ['pillar', 2]], bush: {leaves: ['#6d5f6b'], dark: '#5a4e59', hi: '#8a7a87'},
    mound: ['#77656f', '#86737d'], tint: 0xe6b0b0, dead: ['#4b3a3e', '#3a2c30'],
  },
  sands: {
    name: 'Sunscorch Ruins', side: 'south', boss: 'manticore', monsters: ['chupacabra', 'skeleton', 'octo'],
    ground: {base: '#e2c48c', blots: ['#d8b97f', '#ebcf9a'], tufts: ['#c4a26a', '#b8955e']},
    path: ['#b08655', '#cfa46e', '#d9b27c', '#b99467'],
    trees: [['deadtree', 1], ['pillar', 3], ['rock', 2]], bush: {leaves: ['#9aa35a'], dark: '#808a48', hi: '#b8c070'},
    mound: ['#cfa86e', '#dcb87f'], tint: 0xffe2b8, dead: ['#7a5a3c', '#5f452e'],
  },
};
export const REGION_IDS = Object.keys(REGIONS);
