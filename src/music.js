// Music: a looping track for wherever the party is, faded from one to the next.
// Add a track with tools/add_music.py <track.wav> <name>: it writes assets/music/<name>.mp3 and prints the line for
// MUSIC below (the name and how long one loop is, in seconds; 0 plays the file through once).
// Any place without its own track falls back along its chain, ending at 'theme': a region's dungeon -> 'dungeon';
// a boss room -> 'boss'; a region -> 'meadow'; and so on.
// Looping is done with Web Audio directly (not Phaser's sound) so it is seamless: the file holds the loop with half
// a second of overlap each side (LEAD), and plays its middle over and over.
// Browsers only start sound after a tap or key press; the first one does it.
export const MUSIC = {
  theme: 89.302333,   // "Dungeon Hamsters" (Mark, Dec 2026)
};
const LEAD = 0.5, VOLUME = .55;

const CHAINS = {
  title: ['title', 'house', 'meadow'], house: ['house', 'meadow'], meadow: ['meadow'],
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
  return chain.concat('theme').find(n => n in MUSIC) || null;
}
export function loadMusic(scene) { for (const n of Object.keys(MUSIC)) scene.load.audio('music-' + n, 'assets/music/' + n + '.mp3'); }

// Call every frame from one scene that stays running (the HUD).
export function updateMusic(scene, g) {
  const want = trackFor(g), M = scene.music || (scene.music = {name: null, node: null});
  const S = scene.sound, ctx = S.context;
  if (want === M.name || !ctx || S.locked) return;   // (no Web Audio, or not unlocked by a tap yet)
  const old = M.node, now = ctx.currentTime;
  if (old) { old.gain.gain.cancelScheduledValues(now); old.gain.gain.setValueAtTime(old.gain.gain.value, now); old.gain.gain.linearRampToValueAtTime(0, now + .6); old.src.stop(now + .65); }
  M.name = want; M.node = null;
  const buf = want && scene.cache.audio.get('music-' + want);
  if (!buf || !buf.getChannelData) return;
  const src = ctx.createBufferSource(), gain = ctx.createGain(), len = MUSIC[want];
  src.buffer = buf;
  if (len) { src.loop = true; src.loopStart = LEAD; src.loopEnd = LEAD + len; }
  gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(VOLUME, now + .8);
  src.connect(gain); gain.connect(S.masterVolumeNode || ctx.destination);
  src.start(now, len ? LEAD : 0);
  M.node = {src, gain};
}
