# Dungeon Hamsters

A co-op, Zelda-style dungeon crawler starring hamsters. Four classes (Knight, Sorcerer, Archer, Barbarian),
dress-up hamsters with swappable hats, shirts, shoes, weapons and fur colours. Phaser web build for
iPads with controllers, up to 4 players.

- `index.html`: the game (Phaser 4, vendored in `vendor/`). Code in `src/`:
  - `game.js`: the rules (players, classes, monsters, rooms, combat, pause) as plain data and logic, no drawing.
  - `dungeon.js`: a region's dungeon floor, generated from the world's seed (the Shifting Cave in the meadow is new
    every visit): a long main path with side branches, small locked doors whose keys drop in rooms before them, and a
    boss door opened by the Big Key; screen-sized rooms joined by doors, a treasure room,
    a boss room; doors shut until a room's monsters are beaten.
  - `dungeon-art.js`: paints dungeon rooms in code, in each region's stone (`stone` in `regions.js`).
  - `props.js`: the prop library: chests, keys, hearts, breakable crates/barrels/pots, statues, gravestones, and a
    dungeon entrance for each region. Each is one reusable picture (per region look); drawn art can replace any of
    them (`PROP_FILES`, `assets/props/<name>.png`).
  - `wardrobe.js`: the dress-up screen's logic (class, hat, shirt, back, shoes, fur, primary, accent); looks saved per player slot.
  - `kit.js`: the scene kit: code-drawn places and props in the hamsters' style (house inside and out, wardrobe,
    dresser, mirror, rug, grass, path, trees, bushes, rocks, flowers, dungeon gate).
  - `areas.js`: places as data: the hamster house (from `art/sketches/`), the meadow, and the four regions, generated from seeds.
  - `shop.js`: Remy's shop in the meadow: what it sells (fruit and potions from `art/sketches/items.jpg`), prices,
    and the shop menu. Each player carries up to 3 items; the item button uses the first. Effects are in `Game.useItem`.
    Sprocket's workshop next door sells upgrades (`UPGRADES`): weapon (more damage), armor (less damage taken) and
    special (shorter cooldown), three levels each, kept per player slot.
  - `music.js`: background music, looped seamlessly with Web Audio. Add a track with
    `tools/add_music.py <loop.wav> <name>` and list it in `MUSIC`. Tracks are picked by place (`title`, `house`,
    `meadow`, `frost`/`ruins`/`town`/`sands`, `dungeon` or `dungeon-<region>`, `boss` or `boss-<region>`, `final`,
    `final-boss`), falling back to the plainer name and finally `theme`, and crossfade.
  - `villagers.js`: the locals (who, where, their name and what they say). Walk up and press attack to talk.
  - `regions.js`: the four regions around the meadow (Frostwood, Old Ruins, Red Moon Town, Sunscorch Ruins): their colours,
    monsters, boss and dungeon tint. Each boss rules one region; its dungeon is at the region's far end.
  - `paint.js`: code-drawn small things (coins, arrows, magic orbs).
  - `actors.js`: live sprites redrawn each frame: hamsters via `hamster-rig.js`.
  - `scenes/`: `boot` (load and bake), `area` (house and meadow, camera follows the party), `room` (a dungeon room, its monsters and the map),
    `hud` (panels, wardrobe, title, banners), `party` (drawing the hamsters, shared), `fight` (drawing monsters, shots
    and effects, shared by rooms and areas).
- `hamster-rig.js`: the hamster rig (body parts, fur, worn gear, dyes, weapons), shared by the game and `rig.html`.
- `rig.html`: dress-up test bench for the rig: fur, outfits, primary/accent dyes, weapons, facings.
  Both pages need a web server (`python3 -m http.server`) because they read the PNGs' pixels.
- `tools/cut_parts.py <task>`: cuts a raw parts sheet into `assets/` using the rows in `TODO.yml`.
- `TODO.yml`: what art to draw next, in order, with status.
- `art/SPEC.md`: how the art is drawn and why hamsters are a cutout rig.
- `art/raw/`: generated images, committed untouched.
- `art/sketches/`: drawings the game is built from.
- `tools/extract_worn.py <facing> <sheet>`: cuts gear out of a dressed 4x4 sheet into `assets/gear/worn/`.
  Hand nudges go in `assets/gear/worn/adjust.json`, dye colour families in `assets/gear/worn/dyes.json`.
- `tools/cut_props.py <sheet> rows,cols name:height ...`: cuts a grid of single props on magenta into `assets/props/`
  (then list them in `PROP_FILES` in `src/props.js`).
- `tools/fit_entrance.py <png> <name> <width>`: fits a drawn dungeon entrance (transparent background) into
  `assets/props/entrance-<name>.png` and reports its doorway's width and offset (`ENTRANCES` in `src/props.js`).
- `tools/monster_sheet.py [out.pdf] [--fonts dir]`: a printable Monster Book (every enemy and boss, its numbers from
  `ETYPES`, what it does now, and lines to write what it should do).
- `tools/cut_turnaround.py <sheet> <name> <height> [--out dir] [--crop x0,y0,x1,y1]`: cuts a 2x2 magenta turnaround
  (front, back, left, right) into four pictures: monsters into `assets/monsters/` (`art` in `ETYPES`), villagers into
  `assets/villagers/`.

## Rules of thumb

- Everyone starts with 4 hearts and gets one more for each boss beaten (8 at most). Knights and Barbarians take less
  damage instead of having more hearts (`armor` in `CLASSES`).
- Class is locked once you head into a dungeon; it unlocks when you're knocked out (swap while down) or back home after a wipe.
- Day and night: 3 minutes of day, 1½ of night (`DAY`, `NIGHT` in `game.js`). At night about half the locals in the
  meadow and each region (not the shopkeepers) turn into werewolves; beat one and they turn back, a bit confused, and
  stay themselves until the next night. Everyone else changes back at dawn. Knocked out at night: you wake up at home.
- Dungeon rooms have pits and stone blocks (`obstacles` in `dungeon.js`); boss and treasure rooms have a stepped dais.

## Saves

The browser keeps the world's seed (`dungeon-hamsters-world`), which bosses are beaten, each dungeon's progress
(rooms cleared, doors unlocked, keys, chests, smashed pots: `dungeon-hamsters-progress`), each player's outfit, coins, upgrades, and what's in each bag.
The Last Dungeon's gate in the meadow opens once all four bosses are beaten; at its heart they all come back, one
after another.
Pause and hold special to start a new world (outfits are kept; everything else starts over).
