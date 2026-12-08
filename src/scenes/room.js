// A dungeon room: runs the Game (src/game.js) and turns its state into sprites every frame.
// The room is painted by code (src/dungeon-art.js) in its region's stone, repainted whenever the
// party changes room or the doors open. Monsters are drawn art; hamsters are live textures (src/actors.js).
import {FONT, hex} from '../config.js';
import {drawParty, forgetUnseen} from './party.js';
import {drawFight, drawFightUnder, drawFightOver} from './fight.js';
import {showTouch} from '../input.js';
import {TS, LANE, etype} from '../dungeon.js';
import {REGIONS} from '../regions.js';
import {bake} from '../paint.js';
import {paintRoom, TORCHES} from '../dungeon-art.js';
import {addProp, propTexture} from '../props.js';

const TAU = Math.PI * 2, RES = 2;

export class Room extends Phaser.Scene {
  constructor() { super('room'); }

  create() {
    this.g = this.registry.get('game');
    this.cameras.main.setBackgroundColor('#2b1d16');
    this.bg = this.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(-10);   // floor and walls
    bake(this, 'torch-glow', 240, 240, 120, 120, c => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 120);
      g.addColorStop(0, 'rgba(255,170,70,.34)'); g.addColorStop(.35, 'rgba(255,150,60,.14)'); g.addColorStop(1, 'rgba(255,140,50,0)'); c.fillStyle = g; c.fillRect(-120, -120, 240, 240); }, 1);
    this.glows = TORCHES.map(([x, y]) => this.add.image(x, y - 14, 'torch-glow').setDepth(-9).setBlendMode(Phaser.BlendModes.ADD));   // torchlight
    this.things = [];                                                          // props, depth-sorted with everyone else
    this.built = null;
    this.chest = this.add.image(0, 0, '__DEFAULT').setOrigin(.5, 1).setVisible(false);
    this.key = this.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.under = this.add.graphics().setDepth(-3);
    this.over = this.add.graphics().setDepth(9000);
    this.views = new Map();   // game object -> sprite(s)
  }

  // Paint the room. Only redone when the room or its doors change.
  build(room) {
    const sig = this.g.roomSeq + ':' + room.cleared + ':' + (this.g.doorsChanged || 0);
    if (this.built === sig) return;
    const fresh = this.built === null || !this.built.startsWith(this.g.roomSeq + ':');
    this.built = sig;
    const D = this.g.dungeon, region = D.region, st = D.look.stone;
    bake(this, 'room-bg', 960, 528, 0, 0, c => paintRoom(c, room, room.cleared, st), RES);
    this.bg.setTexture('room-bg').setScale(1 / RES);
    for (const t of this.things) t.destroy();
    const lookId = st.floor[0];   // one set of prop pictures per kind of stone
    this.things = room.props.map(p => addProp(this, p.kind, p.c * TS + 24, (p.r + 1) * TS - 4, st, lookId).setDepth((p.r + 1) * TS - 6).setVisible(!p.broken));
    this.lookId = lookId; this.st = st;
    if (fresh) this.cameras.main.fadeIn(220, 20, 12, 10);
  }

  // A sprite for a game object, made the first time it is seen.
  view(obj, make) { let v = this.views.get(obj); if (!v) { v = make(); this.views.set(obj, v); } v.seen = true; return v; }

  update(time, delta) {
    const g = this.g, dt = Math.min(.033, delta / 1000), A = this.registry.get('art');
    g.update(dt);
    if (g.area !== 'dungeon') { this.scene.start('area'); return; }
    showTouch(g.players.some(p => p.dev === 'touch'), g.players.length > 0);
    if (g.shakeReq) { this.cameras.main.shake(200, g.shakeReq * .0018); g.shakeReq = 0; }
    for (const v of this.views.values()) v.seen = false;

    const room = g.room;
    this.build(room);
    const ch = room.chest;
    this.chest.setVisible(!!(ch && room.chestShown));
    const put = (img, name, x, y, s = 1) => { const t = propTexture(this, name, this.st, this.lookId); img.setTexture(t.key).setOrigin(t.ox, t.oy).setScale(t.scale * s).setPosition(x, y).setDepth(y); };
    if (ch && room.chestShown) put(this.chest, (ch.big ? 'big-chest' : 'chest') + (ch.open ? '-open' : ''), ch.x, ch.y, ch.big ? 1.25 : 1);
    const it = room.item, show = !!(it && it.shown && !it.taken);
    this.key.setVisible(show);
    if (show) put(this.key, 'key', it.x, it.y - Math.abs(Math.sin(g.time * 3)) * 6);
    room.props.forEach((p, i) => { if (p.broken && this.things[i].visible) this.things[i].setVisible(false); });
    // torchlight, flickering
    this.glows.forEach((im, k) => { const f = 1 + Math.sin(g.time * 9 + k * 3) * .06 + Math.sin(g.time * 23 + k) * .04; im.setScale(f).setAlpha(.85 + (f - 1) * 2); });

    drawParty(this, g, this.views);
    drawFight(this, g, this.views);
    forgetUnseen(this.views);
    this.drawUnder(g); this.drawOver(g);
  }

  // Floor-level marks: shadows, attack warnings, revive rings, the way home, open-door arrows.
  drawUnder(g) {
    const u = this.under, room = g.room; u.clear();
    drawFightUnder(u, g);
    if (g.portal) {   // the way home: a swirl of gold on the floor
      const {x, y} = g.portal, a = g.time * 3;
      u.fillStyle(0xffd23f, .18 + Math.sin(g.time * 5) * .06); u.fillEllipse(x, y, 96, 48);
      u.lineStyle(4, 0xffd23f, .9); for (let k = 0; k < 3; k++) { u.beginPath(); u.arc(x, y, 34 - k * 9, a + k, a + k + 2.2); u.strokePath(); }
    }
    if (room.cleared && room.kind !== 'start') {   // nudge: the doors are open
      const a = .35 + Math.sin(g.time * 6) * .3; u.fillStyle(0xffc846, a);
      const arrow = (cx, cy, dx, dy) => u.fillTriangle(cx + dx * 10, cy + dy * 10, cx - dy * 9 - dx * 6, cy + dx * 9 - dy * 6, cx + dy * 9 - dx * 6, cy - dx * 9 - dy * 6);
      const [ux0, ux1] = LANE.up, [ly0, ly1] = LANE.left, mx = (ux0 + ux1) / 2, my = (ly0 + ly1) / 2;
      for (const d of Object.keys(room.doors)) {
        if (d === 'up') arrow(mx, TS * 2 + 16, 0, -1); if (d === 'down') arrow(mx, TS * 10 - 16, 0, 1);
        if (d === 'left') arrow(TS + 16, my, -1, 0); if (d === 'right') arrow(TS * 19 - 16, my, 1, 0);
      }
    }
  }

  // Effects above everything: swooshes, fire ring, shockwaves, sparks, poofs, spin and ram trails, health bars.
  drawOver(g) {
    const o = this.over; o.clear();
    drawFightOver(o, g);
  }
}
