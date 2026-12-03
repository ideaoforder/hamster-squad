// Loads the hamster art (hamster-rig.js) and the title font, bakes the code-drawn art into textures,
// then starts the room with the HUD on top.
import {W, H, ETYPES} from '../config.js';
import {VILLAGERS} from '../villagers.js';
import {Game} from '../game.js';
import {bake, paintCoin, paintArrow, paintOrb} from '../paint.js';

export class Boot extends Phaser.Scene {
  constructor() { super('boot'); }

  preload() {
    // his drawings, for the frames in the hamster house's art space
    for (const n of ['hamster-design', 'house-inside', 'house-outside']) this.load.image('sketch-' + n, 'assets/sketches/' + n + '.jpg');
    // the dungeon's tiles and monsters (Kenney's Tiny Dungeon, CC0)
    // drawn monsters, four facings each (tools/cut_monster.py)
    for (const T of Object.values(ETYPES)) if (T.art) for (const f of ['front', 'back', 'left', 'right']) this.load.image(T.art + '-' + f, 'assets/monsters/' + T.art + '-' + f + '.png');
    for (const v of VILLAGERS) for (const f of ['front', 'back', 'left', 'right']) this.load.image(v.who + '-' + f, 'assets/villagers/' + v.who + '-' + f + '.png');
    this.load.spritesheet('td', 'assets/tiny-dungeon/tiles-padded.png', {frameWidth: 16, frameHeight: 16, margin: 1, spacing: 2});   // tools/pad_tiles.py
  }

  create() {
    const msg = this.add.text(W / 2, H / 2, 'Loading hamsters…', {fontFamily: 'system-ui, sans-serif', fontSize: '18px', color: '#e6dcf5'}).setOrigin(.5);
    const font = document.fonts ? document.fonts.load('40px "Lilita One"').catch(() => {}) : Promise.resolve();
    Promise.all([window.HamsterRig.load(''), font]).then(() => {
      this.textures.get('td').setFilter(1);   // crisp pixels when scaled up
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
