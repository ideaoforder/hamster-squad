# Hamster Squad

A co-op dungeon crawler: hamsters vs humans. Four classes (Knight, Sorcerer, Archer, Barbarian),
dress-up hamsters with swappable hats, shirts, shoes, weapons and fur colours. Phaser web build for
iPads with controllers, up to 4 players.

- `prototype/index.html`: the first playable room (plain canvas, code-drawn art). Open it in a browser.
- `rig.html`: the hamster cutout rig with fur recolouring (walk, expressions, facings). Needs a web server
  (`python3 -m http.server`) because it reads the PNGs' pixels.
- `tools/cut_parts.py <task>`: cuts a raw parts sheet into `assets/` using the rows in `TODO.yml`.
- `TODO.yml`: what art to draw next, in order, with status.
- `art/SPEC.md`: how the art is drawn and why hamsters are a cutout rig.
- `art/raw/`: generated images, committed untouched.
- `assets/gear/rig.json`: where each hat, shirt, back item and shoe sits on the body, per facing. Edit it
  in rig.html's Fit mode, then "Copy rig JSON" and save it over this file.
