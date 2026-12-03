// The locals: who lives where, and what they say. Their pictures are assets/villagers/<who>-<facing>.png,
// cut from ChatGPT turnarounds by tools/cut_turnaround.py. Walk up and press attack to talk; press again
// for their next line. at: 'shop' puts someone behind the shop's counter instead of by a path. Names and lines are placeholders: rewrite them freely.

export const VILLAGERS = [
  {who: 'mouse', name: 'Pip', area: 'meadow', lines: [
    'Off to the dungeons? Four of them, one past each signpost!',
    'Each one has a boss at the very bottom. Nobody has beaten them all.',
    'If you get knocked out, you wake up safe at home. Hamster rule!']},
  {who: 'squirrel', name: 'Hazel', area: 'meadow', lines: [
    'Brrr. I keep my hat on even in summer.',
    'Frostwood is north. Something with antlers walks there at night...',
    'Open treasure chests! They heal the whole team.']},
  {who: 'fox', name: 'Gerald', area: 'frost', lines: [
    'The Wendigo screeches before its bats come. Listen for it!',
    'The Yeti is slow. Hit it, then run!',
    'Watch for red circles on the floor. Step out of them!']},
  {who: 'snake', name: 'Sisssy', area: 'ruins', lines: [
    'Ssshh... hear the bells? That means the Tikbaling is about to charge.',
    'It runs straight until it bonks a wall. Then it gets dizzy!',
    'Hit it while it sees stars.']},
  {who: 'owl', name: 'Professor Hoot', area: 'town', lines: [
    'Hoo! Mothman circles high, then dives where the red mark is.',
    'After a dive, it rests a moment. That is your chance!',
    'The moon here is always red. I am writing a book about it.']},
  {who: 'raccoon', name: 'Bandit', area: 'sands', lines: [
    'Hot out here, huh? The Manticore likes it hot.',
    'If it crouches and a red spot appears, it is going to pounce!',
    'Its tail shoots spikes in a fan. Get close, or get far!']},

  // the meadow
  {who: 'raccoon-chef', name: 'Chef Remy', area: 'meadow', at: 'shop', lines: [   // runs the shop (src/shop.js)
    'Fresh fruit! Strange potions! Step right up!']},
  {who: 'squirrel-chef', name: 'Nutmeg', area: 'meadow', lines: [
    'I bake acorn muffins every morning. Smell that?',
    'Remy says his soup is better. It is NOT.']},
  {who: 'mouse-mechanic', name: 'Sprocket', area: 'meadow', lines: [
    'I fix things! Clocks, carts, doors that squeak...',
    'Hand me that wrench? Oh, you have a sword. Never mind.']},
  {who: 'mouse-tinker', name: 'Bolt', area: 'meadow', lines: [
    'Sprocket is my big sister. I am the better tinkerer.',
    'Someday I will build a flying machine!']},
  // Frostwood
  {who: 'fox-ranger', name: 'Bob', area: 'frost', lines: [
    'I keep watch over Frostwood. It is very quiet... too quiet.',
    'Antler tracks in the snow. The Wendigo was here.']},
  {who: 'owl-aviator', name: 'Captain Puff', area: 'frost', lines: [
    'I flew over the whole valley once! Then my goggles fogged up.',
    'From up high, the dungeon gate looks like a big frosty mouth.']},
  {who: 'mouse-explorer', name: 'Trek', area: 'frost', lines: [
    'I am going to map all four regions! This is my third try.',
    'Packed a snack. Packed a blanket. Forgot my map.']},
  // the Old Ruins
  {who: 'fox-scout', name: 'Fred', area: 'ruins', lines: [
    'These ruins were a castle once. A long, long time ago.',
    'Werewolves come out when the moon is up. Stay together!']},
  {who: 'owl-scholar', name: 'Dr. Feathers', area: 'ruins', lines: [
    'I study old stones. This one is VERY old. And very stone.',
    'The Tikbaling wears bells so everyone knows it is coming. How polite.']},
  {who: 'snake-sage', name: 'Irving', area: 'ruins', lines: [
    'Patience, little hamster. Wait for the charge, then strike.',
    'I am older than these ruins. Well, almost.']},
  {who: 'squirrel-ranger', name: 'Acorn', area: 'ruins', lines: [
    'Shh! I am tracking a troll. Its lantern went that way.',
    'Trolls throw fire from far away. Get close to them!']},
  // Red Moon Town
  {who: 'snake-wizard', name: 'Lucille', area: 'town', lines: [
    'The red moon makes my spells go a bit... wobbly.',
    'Zombies are slow. Do not let them corner you!']},
  {who: 'fox-wizard', name: 'Joe', area: 'town', lines: [
    'I am learning a spell to turn the moon back to white. Any day now.',
    'Hopping corpses hop. That is really all they do. Dodge!']},
  {who: 'raccoon-cook', name: 'Biscuit', area: 'town', lines: [
    'My shop closed when the moon went red. I still cook for friends!',
    'Remy in the meadow is my cousin. Do not tell him my recipe.']},
  // Sunscorch Ruins
  {who: 'squirrel-miner', name: 'Rocky', area: 'sands', lines: [
    'I dig for gems. Mostly I find more sand.',
    'The chupacabra crouches before it jumps. Watch for the line!']},
  {who: 'raccoon-miner', name: 'Digger', area: 'sands', lines: [
    'Rocky and I are digging to the other side of the world.',
    'Found a coin! Found a rock. Found another rock.']},
  {who: 'owl-detective', name: 'Inspector Hoots', area: 'sands', lines: [
    'Hmm. Paw prints, claw marks, and a scorpion tail. Elementary: a Manticore.',
    'Every clue leads to the dungeon gate.']},
  {who: 'snake-alchemist', name: 'V', area: 'sands', lines: [
    'This potion makes you strong! Or green. I forget which.',
    'Treasure chests heal everyone. Much safer than my potions.']},
];
