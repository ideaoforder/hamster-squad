// The locals: who lives where, and what they say. Their pictures are assets/villagers/<who>-<facing>.png,
// cut from ChatGPT turnarounds by tools/cut_turnaround.py. Walk up and press attack to talk; press again
// for their next line. Names and lines are placeholders: rewrite them freely.

export const VILLAGERS = [
  {who: 'mouse', name: 'Pip', area: 'meadow', lines: [
    'Off to the dungeons? Four of them, one past each signpost!',
    'Each one has a boss at the very bottom. Nobody has beaten them all.',
    'If you get knocked out, you wake up safe at home. Hamster rule!']},
  {who: 'squirrel', name: 'Hazel', area: 'meadow', lines: [
    'Brrr. I keep my hat on even in summer.',
    'Frostwood is north. Something with antlers walks there at night...',
    'Open treasure chests! They heal the whole team.']},
  {who: 'fox', name: 'Rusty', area: 'frost', lines: [
    'The Wendigo screeches before its bats come. Listen for it!',
    'The Yeti is slow. Hit it, then run!',
    'Watch for red circles on the floor. Step out of them!']},
  {who: 'snake', name: 'Sssally', area: 'ruins', lines: [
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
];
