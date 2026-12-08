// A calm area (the hamster house, the meadow): painted from its data in src/areas.js with the scene kit,
// the camera following the party. Runs the Game while it is showing; hands over to the dungeon room
// or to another area when the party travels.
import {addProp} from '../props.js';
import {W, H, FONT} from '../config.js';
import {AREAS} from '../areas.js';
import * as K from '../kit.js';
import {showTouch} from '../input.js';
import {drawParty, forgetUnseen} from './party.js';
import {drawFight, drawFightUnder, drawFightOver} from './fight.js';

// How to paint each kind of ground and prop. Props: [width, height, origin x, origin y, painter].
const GROUND = {
  planks: (c, d) => K.paintPlanks(c, d.w, d.h), backWall: (c, d) => K.paintBackWall(c, d.w, d.h), sideWall: (c, d) => K.paintSideWall(c, d.w, d.h),
  rug: (c, d) => K.paintRug(c, d.rx, d.ry, d.colours), doorway: c => K.paintDoorway(c), wallWindow: c => K.paintWallWindow(c),
  artFrame: (c, d, scene) => K.paintArtFrame(c, scene.textures.exists(d.img) ? scene.textures.get(d.img).getSourceImage() : null, d.fw, d.fh, d.frame),
  grass: (c, d) => K.paintGrass(c, d.w, d.h, d.seed, d.pal || undefined), path: (c, d) => K.paintPath(c, d.pts, 64, d.seed || 5, d.pal || undefined),
  flowers: (c, d) => d.list.forEach(([x, y, i]) => K.paintFlower(c, x, y, K.flowerColour(i))),
};
// Painters get (ctx, variant, prop); outdoor props carry their area's look (src/regions.js).
const SNOWY = {leaves: ['#e8f0f6', '#dfe9f1', '#f1f6fa'], dark: '#b9c9d8', hi: '#ffffff'};
const DARK = {leaves: ['#3f6f3a', '#376534', '#467a40'], dark: '#2b5228', hi: '#5c8c4e'};
const PROPS = {
  wardrobe: [150, 210, 75, 196, K.paintWardrobe], dresser: [160, 160, 80, 146, K.paintDresser], mirror: [80, 210, 40, 196, K.paintMirror],
  lamp: [70, 170, 35, 160, K.paintLamp], tree: [140, 180, 70, 166, (c, v) => K.paintTree(c, v)], rock: [80, 66, 40, 54, K.paintRock],
  bush: [80, 66, 40, 54, (c, v, p) => K.paintBush(c, v, p.look && p.look.bush || undefined)],
  snowtree: [140, 180, 70, 166, (c, v) => K.paintTree(c, v, SNOWY)], darktree: [140, 180, 70, 166, (c, v) => K.paintTree(c, v, DARK)],
  deadtree: [130, 180, 65, 166, (c, v, p) => K.paintDeadTree(c, v, p.look.dead, p.look.side === 'north')],
  pillar: [100, 150, 50, 136, (c, v) => K.paintPillar(c, v)], sign: [260, 110, 130, 100, (c, v, p) => K.paintSign(c, v, p.label)],
  house: [440, 420, 220, 384, K.paintHouse],
  bookshelf: [140, 210, 70, 196, K.paintBookshelf], armchair: [110, 110, 55, 96, K.paintArmchair], bed: [180, 250, 90, 236, K.paintBed],
  trophyCase: [150, 170, 75, 158, K.paintTrophyCase],
};
const RES = 2;

function canvasTexture(scene, key, w, h, res, paint) {
  if (scene.textures.exists(key)) return;
  const c = document.createElement('canvas'); c.width = Math.ceil(w * res); c.height = Math.ceil(h * res);
  const ctx = c.getContext('2d'); ctx.scale(res, res); paint(ctx);
  scene.textures.addCanvas(key, c);
}

export class Area extends Phaser.Scene {
  constructor() { super('area'); }

  create() {
    const g = this.g = this.registry.get('game'), A = this.A = AREAS[g.area];
    // the ground, painted once per area into one texture (at 1x for big outdoor areas)
    const gres = A.w * A.h > 1.2e6 ? 1 : RES;
    canvasTexture(this, 'ground-' + A.id, A.w, A.h, gres, ctx => {
      for (const d of A.ground) { ctx.save(); if (d.x !== undefined) ctx.translate(d.x, d.y); GROUND[d.paint](ctx, d, this); ctx.restore(); }
    });
    this.add.image(0, 0, 'ground-' + A.id).setOrigin(0).setScale(1 / gres).setDepth(-10);
    // props, each kind and variant baked once, standing at their base so they sort with the hamsters
    const ps = A.propScale || 1;   // an area can draw its furniture smaller (the house does)
    for (const p of A.props) {
      if (p.kind === 'lib') { addProp(this, p.name, p.x, p.y); continue; }   // anything else from the prop library
      if (p.kind === 'entrance') {   // from the prop library (src/props.js); the Last Dungeon's seals show the bosses beaten
        const beaten = g.beaten.filter(id => id !== 'final').sort();
        addProp(this, p.name, p.x, p.y, {beaten}, p.name === 'entrance-final' ? 'b' + beaten.join('-') : undefined); continue;
      }
      const [w, h, ox, oy, paint] = PROPS[p.kind], key = ['prop', p.kind, p.v || 0, ps, A.id, p.label || ''].join('-');
      canvasTexture(this, key, w * ps, h * ps, RES, ctx => { ctx.scale(ps, ps); ctx.translate(ox, oy); paint(ctx, p.v || 0, p); });
      this.add.image(p.x, p.y, key).setOrigin(ox / w, oy / h).setScale(1 / RES).setDepth(p.y);
    }
    // the locals: four facings each, turning to look at whoever is nearby
    this.npcs = (A.npcs || []).map(n => ({n, img: this.add.image(n.x, n.y, n.who + '-front').setOrigin(.5, 1).setScale(.5).setDepth(n.y), look: 'front'}));
    this.bubble = this.add.graphics().setDepth(1e6 + 5);
    this.bubbleName = this.add.text(0, 0, '', {fontFamily: FONT, fontSize: '16px', color: '#8a4b20'}).setDepth(1e6 + 6).setOrigin(.5, 0);
    this.bubbleText = this.add.text(0, 0, '', {fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '15px', color: '#2b1d16', align: 'center', wordWrap: {width: 260}}).setDepth(1e6 + 6).setOrigin(.5, 0);
    this.prompts = A.interact.map(i => this.add.text(i.x, i.y - 210, 'Attack: ' + i.label, {fontFamily: FONT, fontSize: '18px', color: '#ffffff', stroke: '#1a1222', strokeThickness: 5}).setOrigin(.5).setDepth(1e6 + 4).setVisible(false));
    // fights (werewolves at night) and the dark: a blue shade over the world, under the name tags and speech
    this.under = this.add.graphics().setDepth(-3); this.over = this.add.graphics().setDepth(1e6 + 1);
    this.dark = this.add.graphics().setDepth(1e6);
    const cam = this.cameras.main; cam.setBounds(0, 0, Math.max(W, A.w), Math.max(H, A.h));
    this.views = new Map();
    this.centre(true);
  }

  // Keep the party in view: aim at the middle of everyone who is walking around.
  centre(snap) {
    const ps = this.g.players.filter(p => !p.menu.open), cam = this.cameras.main;
    const pts = ps.length ? ps : this.g.players.length ? this.g.players : null;
    const [x, y] = pts ? [pts.reduce((a, p) => a + p.x, 0) / pts.length, pts.reduce((a, p) => a + p.y - 30, 0) / pts.length] : (Object.values(this.A.entries)[0]);
    const tx = x - W / 2, ty = y - H / 2;
    if (snap) cam.setScroll(tx, ty); else cam.setScroll(cam.scrollX + (tx - cam.scrollX) * .12, cam.scrollY + (ty - cam.scrollY) * .12);
  }

  update(time, delta) {
    const g = this.g, dt = Math.min(.033, delta / 1000);
    g.update(dt);
    if (g.area === 'dungeon') { this.scene.start('room'); return; }
    if (g.area !== this.A.id) { this.scene.restart(); return; }
    showTouch(g.players.some(p => p.dev === 'touch'), g.players.length > 0);
    if (g.shakeReq) { this.cameras.main.shake(200, g.shakeReq * .0018); g.shakeReq = 0; }
    for (const v of this.views.values()) v.seen = false;
    drawParty(this, g, this.views);
    drawFight(this, g, this.views);
    forgetUnseen(this.views);
    this.under.clear(); drawFightUnder(this.under, g); this.over.clear(); drawFightOver(this.over, g);
    const cam = this.cameras.main;   // (moved with the camera: it covers the whole view)
    const dk = (this.A.id === 'house' ? .3 : .6) * g.darkness(); this.dark.clear();
    if (dk > 0) { this.dark.fillStyle(0x0c1440, dk); this.dark.fillRect(cam.scrollX - 40, cam.scrollY - 40, W + 80, H + 80); }
    // the prompt floats over the head of whoever is standing at the thing
    this.A.interact.forEach((i, k) => { const p = !(g.speech && g.speech.npc === i.npc) && g.players.find(p => p.near === i && !p.menu.open);
      this.prompts[k].setVisible(!!p); if (p) this.prompts[k].setPosition(p.x, p.y - 92 + Math.sin(g.time * 4) * 3); });
    this.drawLocals(g);
    this.centre(false);
  }

  drawLocals(g) {
    for (const v of this.npcs) {
      const {n} = v; v.img.setVisible(!n.wolf); if (n.wolf) continue;   // out as a werewolf tonight
      const near = g.players.filter(p => !p.menu.open).sort((a, b) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(b.x - n.x, b.y - n.y))[0];
      if (near && Math.hypot(near.x - n.x, near.y - n.y) < 240) {   // look at the nearest hamster
        const dx = near.x - n.x, dy = near.y - n.y;
        v.look = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : 'front';
      } else v.look = ['front', 'left', 'front', 'right'][Math.floor((g.time + n.x * .01) / 2.5) % 4];   // look about
      v.img.setTexture(n.who + '-' + v.look).setPosition(n.x, n.y).setDepth(n.y).setScale(.5, .5 * (1 + Math.sin(g.time * 3 + n.x) * .015));
    }
    const s = g.speech, o = this.bubble; o.clear();
    this.bubbleName.setVisible(!!s); this.bubbleText.setVisible(!!s);
    if (!s) return;
    this.bubbleName.setText(s.npc.name); this.bubbleText.setText(s.text || s.npc.lines[s.i]);
    const w = Math.max(this.bubbleText.width, this.bubbleName.width) + 28, h = this.bubbleText.height + 40, x = s.npc.x, y = s.npc.y - 78 - h;
    o.fillStyle(0x2b1d16, 1); o.fillRoundedRect(x - w / 2 - 3, y - 3, w + 6, h + 6, 14); o.fillTriangle(x - 12, y + h, x + 12, y + h, x, y + h + 16);
    o.fillStyle(0xfff6e4, 1); o.fillRoundedRect(x - w / 2, y, w, h, 12); o.fillTriangle(x - 8, y + h - 2, x + 8, y + h - 2, x, y + h + 11);
    this.bubbleName.setPosition(x, y + 8); this.bubbleText.setPosition(x, y + 30);
  }
}
