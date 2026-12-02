import {W, H} from './config.js';
import {Boot} from './scenes/boot.js';
import {Room} from './scenes/room.js';
import {Hud} from './scenes/hud.js';
import {Area} from './scenes/area.js';

window.__game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W, height: H, backgroundColor: '#15111c',
  resolution: Math.min(2, window.devicePixelRatio || 1),
  scale: {mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH},
  scene: [Boot, Area, Room, Hud],
});

// A mistake in one frame must never stop the whole game: an error thrown inside a frame would end the browser's
// animation loop and leave the picture frozen. Log it (window.__errors keeps the last few, for testing) and carry on.
window.__errors = [];
const step = window.__game.step;
window.__game.step = function (time, delta) {
  try { step.call(this, time, delta); }
  catch (e) { console.error(e); window.__errors.push(String(e && e.stack || e)); if (window.__errors.length > 20) window.__errors.shift(); }
};
