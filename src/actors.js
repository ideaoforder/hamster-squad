// A sprite whose picture is redrawn every frame by plain canvas code: hamsters (hamster-rig.js) and
// the placeholder humans (paint.js). One canvas texture per actor, drawn at RES for crisp edges and
// shown at 1/RES, with the actor's feet at the image origin.
import {RES, HS} from './config.js';
import {paintHuman} from './paint.js';

let serial = 0;
export class LiveSprite {
  // w, h: picture size in game pixels; (ox, oy): where the feet are inside it
  constructor(scene, w, h, ox, oy) {
    this.scene = scene; this.w = w; this.h = h; this.ox = ox; this.oy = oy;
    this.key = 'live-' + (serial++);
    this.tex = scene.textures.createCanvas(this.key, w * RES, h * RES);
    this.image = scene.add.image(0, 0, this.key).setOrigin(ox / w, oy / h).setScale(1 / RES);
  }
  draw(paint) {
    const ctx = this.tex.context;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.w * RES, this.h * RES);
    ctx.setTransform(RES, 0, 0, RES, this.ox * RES, this.oy * RES);
    paint(ctx);
    this.tex.refresh();
  }
  destroy() { this.image.destroy(); this.scene.textures.remove(this.key); }
}

// A hamster: state is HamsterRig's draw state (facing, phase, moving, act, actT, down, fur, gear, dye).
export class HamsterSprite extends LiveSprite {
  constructor(scene, scale = HS) {
    const k = scale / HS;   // the canvas grows with the scale (title screen and portraits use other sizes)
    super(scene, Math.ceil(190 * k), Math.ceil(170 * k), Math.ceil(95 * k), Math.ceil(140 * k));
    this.scale = scale;
  }
  update(state, t) { this.draw(ctx => window.HamsterRig.draw(ctx, 0, 0, this.scale, state, t)); }
}

// A human enemy (placeholder art).
export class HumanSprite extends LiveSprite {
  constructor(scene) { super(scene, 180, 200, 90, 178); }
  update(e) { this.draw(ctx => paintHuman(ctx, e)); }
}
