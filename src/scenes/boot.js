// Loads the hamster art (hamster-rig.js) and the title font, bakes the code-drawn art into textures,
// then starts the room with the HUD on top.
import {W, H, OBST} from '../config.js';
import {Game} from '../game.js';
import {bake, paintRoom, paintProp, paintChest, paintSpikes, paintGlow, paintFlame, paintCoin, paintArrow, paintOrb} from '../paint.js';

export class Boot extends Phaser.Scene {
  constructor() { super('boot'); }

  // His drawings, for the frames in the hamster house's art space.
  preload() { for (const n of ['hamster-design', 'house-inside', 'house-outside']) this.load.image('sketch-' + n, 'assets/sketches/' + n + '.jpg'); }

  create() {
    const msg = this.add.text(W / 2, H / 2, 'Loading hamsters…', {fontFamily: 'system-ui, sans-serif', fontSize: '18px', color: '#e6dcf5'}).setOrigin(.5);
    const font = document.fonts ? document.fonts.load('40px "Lilita One"').catch(() => {}) : Promise.resolve();
    Promise.all([window.HamsterRig.load(''), font]).then(() => {
      this.registry.set('art', this.bakeArt());
      this.registry.set('game', new Game());   // one game for the whole session; scenes show parts of it
      msg.destroy();
      this.scene.start('area');   // the hamster house, with the title over it
      this.scene.launch('hud');
    }, e => msg.setText('Could not load the hamster art: ' + e.message).setColor('#ff6b6b'));
  }

  // Every static picture, drawn once. Returns {name: {key, ox, oy, res}}; see paint.js bake().
  bakeArt() {
    const A = {};
    A['room-closed'] = bake(this, 'room-closed', W, H, 0, 0, c => paintRoom(c, false));
    A['room-open'] = bake(this, 'room-open', W, H, 0, 0, c => paintRoom(c, true));
    A.glow = bake(this, 'glow', 360, 360, 180, 180, c => paintGlow(c, 180, '255,170,70'), 1);
    A.flame = bake(this, 'flame', 20, 30, 10, 22, paintFlame);
    for (const o of OBST) { const k = 'prop-' + o.k + '-' + o.r, w = o.r * 2 + 12, h = o.r * 2.6 + 12;
      if (!A[k]) A[k] = bake(this, k, w, h, w / 2, h - 8, c => paintProp(c, o.k, o.r)); }
    A['chest-closed'] = bake(this, 'chest-closed', 60, 60, 30, 52, c => paintChest(c, false));
    A['chest-open'] = bake(this, 'chest-open', 60, 60, 30, 52, c => paintChest(c, true));
    for (const s of ['down', 'warn', 'up']) A['spikes-' + s] = bake(this, 'spikes-' + s, 70, 58, 35, 29, c => paintSpikes(c, s));
    A.coin = bake(this, 'coin', 16, 16, 8, 8, paintCoin);
    A.arrow = bake(this, 'arrow', 36, 12, 18, 6, c => paintArrow(c, false));
    A.earrow = bake(this, 'earrow', 36, 12, 18, 6, c => paintArrow(c, true));
    A.orb = bake(this, 'orb', 32, 32, 16, 16, paintOrb);
    return A;
  }
}
