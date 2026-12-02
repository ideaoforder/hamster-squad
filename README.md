# Dungeon Hamsters

A co-op dungeon crawler: hamsters vs humans. Four classes (Knight, Sorcerer, Archer, Barbarian),
dress-up hamsters with swappable hats, shirts, shoes, weapons and fur colours. Phaser web build for
iPads with controllers, up to 4 players.

- `game.html`: the playable room, with the rigged hamsters (humans still code-drawn).
- `hamster-rig.js`: the hamster rig (body parts, fur, worn gear, dyes, weapons), shared by the game and `rig.html`.
- `rig.html`: dress-up test bench for the rig: fur, outfits, primary/accent dyes, weapons, facings.
  Both pages need a web server (`python3 -m http.server`) because they read the PNGs' pixels.
- `tools/cut_parts.py <task>`: cuts a raw parts sheet into `assets/` using the rows in `TODO.yml`.
- `TODO.yml`: what art to draw next, in order, with status.
- `art/SPEC.md`: how the art is drawn and why hamsters are a cutout rig.
- `art/raw/`: generated images, committed untouched.
- `tools/extract_worn.py <facing> <sheet>`: cuts gear out of a dressed 4x4 sheet into `assets/gear/worn/`.
  Hand nudges go in `assets/gear/worn/adjust.json`, dye colour families in `assets/gear/worn/dyes.json`.
