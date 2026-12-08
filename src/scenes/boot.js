// Loads the hamster art (hamster-rig.js) and the title font, bakes the code-drawn art into textures,
// then starts the room with the HUD on top.
import {W, H, ETYPES} from '../config.js';
import {VILLAGERS} from '../villagers.js';
import {loadPropFiles} from '../props.js';
import {loadMusic} from '../music.js';
import {Game} from '../game.js';
import {bake, paintCoin, paintArrow, paintOrb} from '../paint.js';

export class Boot extends Phaser.Scene {
  constructor() { super('boot'); }

  preload() {
    // his drawings, for the frames in the hamster house's art space
    for (const n of ['hamster-design', 'house-inside', 'house-outside']) this.load.image('sketch-' + n, 'assets/sketches/' + n + '.jpg');
    // monsters and villagers, four facings each (tools/cut_turnaround.py)
    const four = (dir, name) => { for (const f of ['front', 'back', 'left', 'right']) this.load.image(name + '-' + f, dir + name + '-' + f + '.png'); };
    for (const T of Object.values(ETYPES)) four('assets/monsters/', T.art);
    for (const v of VILLAGERS) four('assets/villagers/', v.who);
    loadPropFiles(this);   // drawn prop pictures, where there are any (src/props.js)
    loadMusic(this);       // music, where there is any (src/music.js)
  }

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
    A.coin = bake(this, 'coin', 16, 16, 8, 8, paintCoin);
    A.arrow = bake(this, 'arrow', 36, 12, 18, 6, c => paintArrow(c, false));
    A.earrow = bake(this, 'earrow', 36, 12, 18, 6, c => paintArrow(c, true));
    A.orb = bake(this, 'orb', 32, 32, 16, 16, paintOrb);
    return A;
  }
}
