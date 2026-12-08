// Drawing the party, shared by every scene that shows hamsters walking around.
import {PCOL} from '../config.js';
import {HamsterSprite} from '../actors.js';

// views: a Map the scene keeps (game object -> its sprites). Marks each player's view as seen.
export function drawParty(scene, g, views) {
  const R = window.HamsterRig;
  for (const p of g.players) {
    let v = views.get(p);
    if (!v) {
      v = {ham: new HamsterSprite(scene), tag: scene.add.text(0, 0, '', {fontFamily: 'system-ui, sans-serif', fontStyle: 'bold', fontSize: '12px', color: PCOL[p.slot], stroke: '#15111c', strokeThickness: 3}).setOrigin(.5, 1)};
      views.set(p, v);
    }
    v.seen = true;
    v.ham.update({facing: R.facingFor(p.face), phase: p.walk, moving: (p.moving || p.ram > 0) && !p.menu.open, act: p.actName, actT: p.actT,
      down: p.down, fur: p.fur, gear: p.gear, dye: p.dye}, g.time + p.slot);
    const lift = p.buffs && p.buffs['balloon-fruit'] ? 18 + Math.sin(g.time * 3 + p.slot) * 4 : 0;   // the Balloon Fruit: floating
    v.ham.image.setPosition(p.x, p.y - lift).setDepth(p.y).setAlpha(p.inv > 0 && !p.down && (g.state !== 'town' || g.enemies.length) && Math.floor(g.time * 16) % 2 === 0 ? .45 : 1);
    v.tag.setText(p.down ? `P${p.slot + 1} help!` : `P${p.slot + 1}`).setPosition(p.x, p.y - lift - (p.gear.hat === 'sorcerer' ? 80 : 64)).setDepth(1e6 + 2);
  }
}

// Destroy the sprites of anything the scene no longer saw this frame.
export function forgetUnseen(views) {
  for (const [obj, v] of views) if (!v.seen) {
    for (const part of Object.values(v)) if (part && part.destroy) part.destroy();
    views.delete(obj);
  }
}
