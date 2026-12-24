// Everything you can tune without touching game code.

export const TEAMS = [
  { key: 'blue', name: 'Blue', colour: '#3f78cf', dark: '#234a8f', soft: '#dbe8ff' },
  { key: 'red', name: 'Red', colour: '#e8604f', dark: '#a83a35', soft: '#ffe1da' },
];
export const SQUAD = 3;

export const POWERS = {
  giant: { name: 'Giant penguin', icon: 'giant', hint: 'Tap the penguin you want to supersize.', blurb: 'One penguin goes enormous for a round.' },
  banana: { name: 'Banana peel', icon: 'banana', hint: 'Tap the ice to hide a banana peel.', blurb: 'Whoever slides over it goes flying.' },
  ball: { name: 'Bowling ball', icon: 'ball', hint: 'Pull back on the bowling ball to aim it.', blurb: 'Heavy, fast, and only good for one roll.' },
  walrus: { name: 'Sleepy walrus', icon: 'walrus', hint: 'He’ll wander through. Nobody knows from where!', blurb: 'He sleepwalks straight across the ice.' },
};
export const POWER_KEYS = Object.keys(POWERS);
export const HAND_LIMIT = 3;

export const UPGRADES = {
  grip: { name: 'Grippy boots', icon: 'boot', text: 'Your penguins slide less after they get bumped.', per: (n) => `${n * 22}% more grip` },
  saver: { name: 'Edge saver', icon: 'buoy', text: 'The first penguin to go over the edge climbs back on.', per: (n) => `${n} save${n > 1 ? 's' : ''} per match` },
  belly: { name: 'Big belly', icon: 'fish', text: 'Heavier penguins hit harder and get pushed less.', per: (n) => `${n * 10}% heavier` },
  power: { name: 'Rocket flippers', icon: 'rocket', text: 'Launch faster and slide farther.', per: (n) => `${n * 7}% faster` },
  bag: { name: 'Goodie bag', icon: 'gift', text: 'Start every match with extra power-ups.', per: (n) => `${n} extra power-up${n > 1 ? 's' : ''}` },
};
export const UPGRADE_COST = { grip: [70, 140, 260], saver: [90, 180, 320], belly: [70, 140, 260], power: [70, 140, 260], bag: [100, 220] };

export const HATS = {
  beanie: { name: 'Bobble hat', cost: 60 },
  party: { name: 'Party hat', cost: 90 },
  propeller: { name: 'Propeller cap', cost: 140 },
  viking: { name: 'Viking helmet', cost: 200 },
  wizard: { name: 'Wizard hat', cost: 260 },
  crown: { name: 'Royal crown', cost: 400 },
};

// tries: shots considered per penguin. wobble: aiming error in degrees. foresight: imagined replies from you.
export const RIVALS = {
  easy: { name: 'Pip', level: 'Easy', hat: 'party', line: 'Just learned to slide.', tries: 5, wobble: 24, foresight: 0, power: 0.45, prize: 40 },
  medium: { name: 'Olga', level: 'Medium', hat: 'viking', line: 'Loves a good bonk.', tries: 20, wobble: 9, foresight: 1, power: 0.75, prize: 60 },
  hard: { name: 'Merlin', level: 'Hard', hat: 'wizard', line: 'Sees three smashes ahead.', tries: 60, wobble: 2, foresight: 4, power: 1, prize: 90 },
};

export const REWARD = { win: 60, draw: 40, lose: 30, knockout: 5, coin: 5 };
