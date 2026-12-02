# Dungeon Hamsters art spec

Read this before drawing anything. `TODO.yml` says what to draw next; this file says how.

## The big difference from Benji & Luna: hamsters are a cutout rig

Benji & Luna used one finished sprite per frame. That does not work for dress-up: a hat drawn into 30
separate frames by an image generator lands in 30 slightly different places, and every outfit
multiplies the frame count.

So the hamster is drawn as **parts**, and the game animates it in code:

- The **body** is one round blob (ears and face included). Walking, idling and attacking are bob,
  squash and lean applied by the game, the way the prototype already moves.
- **Paws and feet** are separate little sprites the game swings for walk cycles and attacks.
- **Equipment** is one static sprite per facing direction. The game pins it to the body using
  anchor points in `art/rig.yml` (head, torso, back, feet, hand; Claude writes and tunes that file when the art is imported), so nothing has to line up by hand
  across frames. A new hat is 3 drawings, not 30.
- **Weapons** are one sprite each, drawn pointing right. The game rotates them for swings and aim.
- **Fur 1 / Fur 2** are recoloured by the game, not drawn as separate layers (see Palette).

This keeps the hamsters round and bouncy, which suits them, and makes every new item cheap.

## Style (approved Style E: Flat Cartoon)

- Bold, even dark outlines on every shape. Rounded, chunky forms. Minimal shading: one flat shadow tone
  per colour at most, no gradients, no texture, no soft airbrush.
- Zelda / Gauntlet three-quarter top-down view: you see the front of a character and a bit of the top.
- Cute and readable at small size. The whole hamster is about 40 px wide on a 960x540 screen.

## Facings

Three facings. Left is the side facing mirrored by the game.

| Facing  | Name in files | What you see                                             |
|---------|---------------|----------------------------------------------------------|
| down    | `front`       | Face toward the camera (the main view)                   |
| up      | `back`        | Back of the hamster, no face                             |
| right   | `side`        | Three-quarter profile facing right, one eye visible      |

## Palette (needed for fur recolouring)

The base hamster is drawn in these exact flat colours. The game swaps the two fur families for any
fur colour the player picks, so **these hues must not appear anywhere else on the hamster** (eyes, nose,
outline, equipment).

| Role            | Colour    | Where                                                    |
|-----------------|-----------|----------------------------------------------------------|
| Fur 1           | `#E8A04C` | Main coat: back, top of head, outer ears, sides          |
| Fur 1 shadow    | `#C47C32` | Underside of the coat only, one flat band                |
| Fur 2           | `#FFF1D6` | Belly, muzzle, cheeks, paws and feet                     |
| Fur 2 shadow    | `#E6CFA8` | One flat band under the belly                            |
| Inner ear, nose | `#F29AA6` | Inner ears, nose, paw pads                               |
| Eyes            | `#1E1A1C` | Eyes (with one small pure white `#FFFFFF` glint each)    |
| Outline         | `#2B1D16` | Every outline                                            |

Equipment can use any colours except the fur and inner-ear colours above.

## Sizes

**Update after the base sheet:** the approved base hamster is drawn at about **6x** (front body about
245 px wide, 265 px tall, in `art/raw/hamster-base.png`). That is now the scale for everything: multiply
the 4x sizes below by 1.5, or simply draw each piece at the size it would be on those bodies.

On screen (960x540) the plain front-facing body is about 40 px wide. Everything else is drawn **at the
same scale as that body** so the game can use it without resizing (sizes below are the original 4x figures):

| Part                      | Drawn size (4x), roughly                     |
|---------------------------|----------------------------------------------|
| Body, front               | 160 w x 144 h                                |
| Paw (forepaw)             | 28 x 24                                      |
| Foot                      | 36 x 24                                      |
| Hat                       | wider than the head top, up to 180 w; a wizard hat can stand up to 160 h |
| Shirt                     | covers the lower 55% of the body, same width |
| Back item (cape, quiver)  | up to body size                              |
| Shoes                     | same size as a foot, slightly bigger         |
| Sword                     | 150 long                                     |
| Hammer                    | 160 long, head about 70 tall                 |
| Staff                     | 190 long                                     |
| Bow                       | 120 tall                                     |
| Bandit (human)            | about 300 tall standing (75 px on screen)    |
| Brute (human)             | about 480 tall standing (120 px on screen)   |

## Sheet rules (same lessons as the cat sheets)

1. **Commit the image exactly as generated** to `art/raw/` on the `chatgpt/sprites` branch, with the
   file name `TODO.yml` gives. Do not crop, re-grid or tidy it afterwards. The cutter finds each sprite
   by its outline.
2. **Rows as listed in `TODO.yml`, items left to right**, with a clear gap of background between every
   sprite (at least 10% of the sprite's width) and between rows. Nothing may touch.
3. **Flat background `#FF00FF`**, nothing else in the image: no labels, swatches, shadows, borders,
   sparkles or speed lines.
4. **Same scale for every sprite in the sheet, and across sheets.** Each equipment sheet starts every
   row with a plain base body in that facing, as a size reference; the cutter skips it.
5. **Hard, clean edges.** No soft blur at outlines.
6. **No effects baked in.** Slashes, fire, dust and sparkles are their own sheet.
7. Equipment is drawn **on its own**, as it would sit on the hamster, but without the hamster
   (a hat seen from the front, with its underside shaped to sit on a round head).

## Layer order the game uses

Back to front, for the front and side facings: back item, body, feet/shoes, shirt, paws, hat, weapon.
For the back facing the back item and weapon are drawn last, over the body. You do not need to do
anything for this; it is why capes and quivers are their own `back` slot.

## Humans

Humans are not customisable, so they are ordinary frame-by-frame sheets like the Animal Control
officers: facing right (the game mirrors), one row per animation, same Style E outlines and scale as
the hamsters, feet on the same line in every frame. Rows and counts are in `TODO.yml`.
