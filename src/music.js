// Music: a looping track for wherever the party is, faded from one to the next.
// Drop files in assets/music/ and list their names in MUSIC_FILES (no extension; .mp3). Any place without
// its own track falls back along its chain: a region's dungeon -> 'dungeon'; a boss room -> 'boss'; and so on.
// Browsers only start sound after a tap or key press; the first one does it.
export const MUSIC_FILES = [];   // e.g. ['title', 'meadow', 'dungeon', 'boss']

const CHAINS = {
  title: ['title', 'house'], house: ['house', 'meadow'], meadow: ['meadow'],
  frost: ['frost', 'meadow'], ruins: ['ruins', 'meadow'], town: ['town', 'meadow'], sands: ['sands', 'meadow'],
};
// What should be playing now, given the game's state.
export function trackFor(g) {
  let chain;
  if (g.state === 'title') chain = CHAINS.title;
  else if (g.area === 'dungeon' && g.dungeon) {
    const r = g.dungeon.region, boss = g.room && g.room.kind === 'boss' && !g.room.cleared;
    chain = boss ? (r === 'final' ? ['final-boss', 'boss'] : ['boss-' + r, 'boss']) : ['dungeon-' + r, r === 'final' ? 'final' : 'dungeon', 'dungeon'];
  } else chain = CHAINS[g.area] || [g.area];
  return chain.find(n => MUSIC_FILES.includes(n)) || null;
}
export function loadMusic(scene) { for (const n of MUSIC_FILES) scene.load.audio('music-' + n, 'assets/music/' + n + '.mp3'); }

// Call every frame from one scene that stays running (the HUD).
export function updateMusic(scene, g) {
  const want = trackFor(g), M = scene.music || (scene.music = {name: null, sound: null});
  if (want === M.name) return;
  const old = M.sound;
  if (old) scene.tweens.add({targets: old, volume: 0, duration: 600, onComplete: () => old.destroy()});
  M.name = want; M.sound = null;
  if (!want || !scene.cache.audio.exists('music-' + want)) return;
  const s = scene.sound.add('music-' + want, {loop: true, volume: 0}); s.play();
  scene.tweens.add({targets: s, volume: .55, duration: 800});
  M.sound = s;
}
