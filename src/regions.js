// The four areas around the meadow, each haunted and ruled by one boss whose dungeon is at its heart.
// Plain data: how each area looks outside (ground, path, trees, the hill its dungeon gate is dug into),
// which monsters live there, its boss, and the stone its dungeon is built from (src/dungeon-art.js).
// side: which edge of the meadow its path leaves from.

export const REGIONS = {
  frost: {
    name: 'Frostwood', side: 'north', boss: 'wendigo', monsters: ['bat', 'ghost', 'yeti'],
    ground: {base: '#e9f0f6', blots: ['#dde7f0', '#f5f9fc'], tufts: ['#c5d3e0', '#b8c8d8']},
    path: ['#8b9aad', '#c3cedb', '#d4dde7', '#9aa7b6'],
    trees: [['deadtree', 3], ['snowtree', 2]], bush: {leaves: ['#7f9aa6'], dark: '#6b8591', hi: '#eef4f8'},
    stone: {floor: ['#a9b8c8', '#b4c2d1', '#9eaebf'], grout: '#7a8a9c', wall: ['#8796ab', '#74839a', '#5f6d82', '#a6b4c6'], void: '#1d2430', accent: 'frost'}, dead: ['#5e4d45', '#4a3b33'],
  },
  ruins: {
    name: 'Old Ruins', side: 'west', boss: 'tikbaling', monsters: ['troll', 'werewolf', 'booHag'],
    ground: {base: '#6f9a5a', blots: ['#668f52', '#78a463'], tufts: ['#557d45', '#4c733d']},
    path: ['#7d7484', '#a8a1ae', '#b8b2bd', '#8d8594'],
    trees: [['darktree', 3], ['pillar', 2]], bush: {leaves: ['#4e7f44'], dark: '#3f6b37', hi: '#6a9a5a'},
    stone: {floor: ['#9c9a88', '#a8a693', '#918f7e'], grout: '#6f6d5f', wall: ['#7f8270', '#6c6f5e', '#575a4b', '#9a9c88'], void: '#1c2219', accent: 'moss'},
  },
  town: {
    name: 'Red Moon Town', side: 'east', boss: 'mothman', monsters: ['zombie', 'hoppingCorpse', 'skeleton'],
    ground: {base: '#8c7a84', blots: ['#82717b', '#978690'], tufts: ['#6e5f68', '#665760']},
    path: ['#5e4f57', '#a39098', '#b3a1a8', '#6e5d66'],
    trees: [['deadtree', 2], ['pillar', 2]], bush: {leaves: ['#6d5f6b'], dark: '#5a4e59', hi: '#8a7a87'},
    stone: {floor: ['#8a7480', '#95808b', '#7e6975'], grout: '#5c4a55', wall: ['#6e5a66', '#5d4b56', '#4a3a44', '#87727e'], void: '#1e1218', accent: 'banners'}, dead: ['#4b3a3e', '#3a2c30'],
  },
  sands: {
    name: 'Sunscorch Ruins', side: 'south', boss: 'manticore', monsters: ['chupacabra', 'skeleton', 'octo'],
    ground: {base: '#e2c48c', blots: ['#d8b97f', '#ebcf9a'], tufts: ['#c4a26a', '#b8955e']},
    path: ['#b08655', '#cfa46e', '#d9b27c', '#b99467'],
    trees: [['deadtree', 1], ['pillar', 3], ['rock', 2]], bush: {leaves: ['#9aa35a'], dark: '#808a48', hi: '#b8c070'},
    stone: {floor: ['#d9b98a', '#e2c497', '#ceac7c'], grout: '#a88a5f', wall: ['#c49d6a', '#ad8857', '#927145', '#dbb985'], void: '#2a1d12', accent: 'sand'}, dead: ['#7a5a3c', '#5f452e'],
  },
};
export const REGION_IDS = Object.keys(REGIONS);

// The Last Dungeon, behind the sealed gate in the meadow: it opens once all four bosses are beaten.
// Its monsters are the toughest of every region's, and at its heart all four bosses wait, one after another.
export const FINAL = {
  name: 'The Last Dungeon', monsters: ['skeleton', 'werewolf', 'yeti'], boss: 'rush',
  rush: ['wendigo', 'tikbaling', 'mothman', 'manticore'],
  stone: {floor: ['#4a4258', '#544b63', '#433b50'], grout: '#2e2838', wall: ['#5d536e', '#4b4259', '#3a3346', '#7a6f8c'], void: '#0e0a14', accent: 'banners'},
};
