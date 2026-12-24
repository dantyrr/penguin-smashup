// Everything you can tune without touching game code.

export const GOAL = 0.5;              // share of the island that wins the round
export const SLOTS = 2;               // power-ups you can carry

// Speeds are in island squares a second. The island is about 200 squares across.
export const SPEED = 15;
export const FAST = 1.65, SLUGGISH = 0.45;
export const SECONDS = { chili: 5, shell: 7, cold: 5, safe: 2.5, dizzy: 1.1 };
export const EGG_SIZE = 10;

export const POWERS = {
  chili: { name: 'Hot chili', blurb: 'Zoom! You’re much faster for 5 seconds.' },
  shell: { name: 'Turtle shell', blurb: 'For 7 seconds nobody can bite you. Whoever tries bounces off, dizzy.' },
  cold: { name: 'Cold snap', blurb: 'Snakes hate the cold. Every rival turns sluggish for 5 seconds.' },
  egg: { name: 'Big egg', blurb: 'Cracks open and claims a big patch of land right where you are.' },
  skin: { name: 'Spare skin', blurb: 'Works by itself. Get bitten and you slip out of your skin, safe at home.' },
};
export const POWER_KEYS = Object.keys(POWERS);

// radius: island size. ways: the computer snakes' habits (see js/ai.js).
//   react: seconds between decisions   sight: how far they notice prey   nerve: how risky a hunt they accept
//   hunt: chance they go for prey      grudge: chance they'll hunt you too   truce: seconds before they start   caution: how early they run home
//   pack: how many may hunt you at once
//   manners: chance they steer around your body instead of blundering over it
//   loop: how far from home they roam  oops: chance they miss a danger   tricks: how well they use power-ups
export const LEVELS = {
  easy: {
    name: 'Easy', place: 'Sunny Meadow', line: '4 sleepy rivals. Start with a spare skin, and your own tail is safe.',
    radius: 78, rivals: 4, pace: 0.8, selfBite: false, skins: 1, items: 6, itemEvery: 4, respawn: 9, theme: 'meadow',
    ways: { react: 0.5, sight: 20, nerve: 0.5, hunt: 0.2, pack: 1, grudge: 0.25, truce: 25, manners: 0.85, caution: 0.7, loop: [6, 13], oops: 0.35, tricks: 0 },
  },
  medium: {
    name: 'Medium', place: 'Dusty Dunes', line: '6 rivals who hunt, and who grab power-ups too.',
    radius: 90, rivals: 6, pace: 0.93, selfBite: true, skins: 0, items: 6, itemEvery: 5, respawn: 7, theme: 'dunes',
    ways: { react: 0.28, sight: 22, nerve: 0.6, hunt: 0.35, pack: 1, grudge: 0.5, truce: 15, manners: 0.7, caution: 0.9, loop: [9, 22], oops: 0.15, tricks: 0.5 },
  },
  hard: {
    name: 'Hard', place: 'Volcano Night', line: '7 fast hunters who never sleep. Power-ups are rare.',
    radius: 102, rivals: 7, pace: 1, selfBite: true, skins: 0, items: 5, itemEvery: 7, respawn: 5, theme: 'volcano',
    ways: { react: 0.12, sight: 30, nerve: 0.75, hunt: 0.5, pack: 2, grudge: 0.8, truce: 8, manners: 0.4, caution: 1.15, loop: [10, 28], oops: 0.03, tricks: 1 },
  },
};
export const LEVEL_KEYS = Object.keys(LEVELS);

// Snakes. `mark` is the pattern on the snake and on its land:
// 0 scales, 1 diamonds, 2 stripes, 3 spots, 4 zigzag, 5 checks, 6 rainbow, 7 gold, 8 stars
export const SKINS = {
  ember: { name: 'Ember', a: '#ff5a52', b: '#b8262e', c: '#ffd9a8', mark: 1 },
  bluebell: { name: 'Bluebell', a: '#2f9bff', b: '#1557b8', c: '#c9f0ff', mark: 3 },
  peony: { name: 'Peony', a: '#ff6db0', b: '#bf2d78', c: '#fff0c9', mark: 4 },
  rainbow: { name: 'Prism', a: '#ff5f7a', b: '#7a3fd0', c: '#ffffff', mark: 6, win: 'easy' },
  gold: { name: 'Goldie', a: '#ffc62e', b: '#b87400', c: '#fff6cf', mark: 7, win: 'medium' },
  galaxy: { name: 'Nebula', a: '#5a3fc0', b: '#2a1a70', c: '#ffe27a', mark: 8, win: 'hard' },
  // rivals only
  sunny: { a: '#ffb81f', b: '#b66e00', c: '#7a3b00', mark: 2 },
  violet: { a: '#9a63ff', b: '#5a2cc0', c: '#ffd0f5', mark: 0 },
  orange: { a: '#ff8a2a', b: '#b84a00', c: '#fff0b0', mark: 5 },
  teal: { a: '#14bfae', b: '#0a7470', c: '#fff3a6', mark: 4 },
  cocoa: { a: '#a4623f', b: '#633318', c: '#ffd08a', mark: 1 },
  milk: { a: '#f4ecdf', b: '#b09c86', c: '#ff7a6b', mark: 3 },
  navy: { a: '#4257d6', b: '#22307f', c: '#8ff0ff', mark: 2 },
  rose: { a: '#ff7f9f', b: '#b83a62', c: '#ffffff', mark: 5 },
  sky: { a: '#4fc4ff', b: '#1c7cb8', c: '#ffffff', mark: 0 },
  cherry: { a: '#e8404a', b: '#8f1526', c: '#ffc0b0', mark: 2 },
};
export const PLAYER_SKINS = Object.keys(SKINS).filter((k) => SKINS[k].name);

// Who shows up, and in which colours. A rival never wears a colour close to yours.
export const RIVALS = [
  { name: 'Noodle', skins: ['violet', 'milk'] }, { name: 'Miss Hiss', skins: ['cherry', 'navy'] },
  { name: 'Boa Constructor', skins: ['orange', 'teal'] }, { name: 'Sir Slithers', skins: ['sky', 'cocoa'] },
  { name: 'Fang', skins: ['milk', 'rose'] }, { name: 'Wiggles', skins: ['rose', 'sunny'] },
  { name: 'Monty', skins: ['cocoa', 'violet'] },
];
export const CLOSE = {
  ember: ['cherry', 'orange', 'rose'], bluebell: ['sky', 'navy'], peony: ['rose', 'violet'],
  rainbow: ['rose', 'cherry'], gold: ['sunny', 'orange'], galaxy: ['violet', 'navy'],
};
