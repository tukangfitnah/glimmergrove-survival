// Glimmergrove — every tuning number and colour in one place.
// The world is a fixed 2560x1680 wildwood; the renderer shows a 1280x720
// window of it through a camera that follows Wren, so no rule below
// depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1680 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 90 s of daylight, 20 s of dusk, 40 s of night. */
export const DAY_LENGTH = 150;
export const DAY_PHASE = { day: 90, dusk: 110, night: 150 };
/** Survive until the dawn of this day to win the run. */
export const WIN_DAY = 6;

export const PLAYER = {
  radius: 16,
  speed: 215,
  reach: 96,
  swingSeconds: 0.38,
  swingArc: 1.9,
  hatchetDamage: 12,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second. */
  hungerDrain: 0.30,
  /** Health lost per second while starving. */
  starveDrain: 2.0,
  /** Health lost per second at night with no firelight nearby. */
  coldDrain: 1.1,
  /** Health regained per second while warm beside a campfire. */
  firesideHeal: 2.5,
  /** Light the player always carries (a small lantern glow). */
  lanternRadius: 90,
};

export const EAT = {
  berry: { hunger: 16, health: 0 },
  mushroom: { hunger: 10, health: 0 },
  meal: { hunger: 52, health: 16 },
};

export const NODE = {
  tree: { hits: 3, yield: 'wood', amount: 1, radius: 26 },
  rock: { hits: 3, yield: 'stone', amount: 1, radius: 24 },
  bush: { hits: 3, yield: 'berry', amount: 1, radius: 20, regrowSeconds: 45 },
  herbPatch: { hits: 2, yield: 'herb', amount: 1, radius: 16 },
  mushroom: { hits: 1, yield: 'mushroom', amount: 1, radius: 14 },
};

/** What each building costs, and what it does. */
export const BUILD = {
  campfire: {
    name: 'Campfire',
    key: '1',
    cost: { wood: 5, stone: 3 },
    radius: 22,
    lightRadius: 260,
    blurb: 'Warmth, light, and a place to cook.',
  },
  palisade: {
    name: 'Palisade',
    key: '2',
    cost: { wood: 4 },
    radius: 20,
    blurb: 'A stout wooden wall. Wolves cannot pass.',
  },
  torchpost: {
    name: 'Torch Post',
    key: '3',
    cost: { wood: 2, stone: 1 },
    radius: 12,
    lightRadius: 170,
    blurb: 'A standing torch that keeps the dark back.',
  },
};

/** What can be crafted from the pack, anywhere (meal needs a campfire near). */
export const CRAFT = {
  meal: {
    name: 'Cooked Meal',
    key: '4',
    cost: { meat: 1, mushroom: 1 },
    needsFire: true,
    blurb: 'Meat and mushroom, roasted over fire.',
  },
  bandage: {
    name: 'Bandage',
    key: '5',
    cost: { herb: 2 },
    needsFire: false,
    blurb: 'Herb poultice. Restores 30 health.',
  },
};

export const WOLF = {
  radius: 18,
  health: 30,
  speed: 132,
  speedNight: 148,
  damage: 7,
  biteSeconds: 1.35,
  /** Wolves keep this far from a lit fire. */
  fireKeepOut: 150,
  meatDrop: 2,
};

export const ITEMS = [
  { id: 'wood', name: 'Wood', color: '#a9713f' },
  { id: 'stone', name: 'Stone', color: '#9aa3ad' },
  { id: 'berry', name: 'Berry', color: '#d94f6a' },
  { id: 'herb', name: 'Herb', color: '#7bc96f' },
  { id: 'mushroom', name: 'Mushroom', color: '#e8b34b' },
  { id: 'meat', name: 'Meat', color: '#c96a4a' },
  { id: 'meal', name: 'Meal', color: '#f2a541' },
  { id: 'bandage', name: 'Bandage', color: '#f0e6d2' },
];

export const PALETTE = {
  grassDay: '#6fae4e',
  grassDusk: '#5d7a45',
  grassNight: '#24382a',
  grassDry: '#8aa653',
  dirt: '#8a6b48',
  pond: '#4d8fb5',
  pondNight: '#1d3a52',
  pine: '#2e6b34',
  pineDark: '#245628',
  oak: '#4d7a35',
  trunk: '#6b4a2f',
  rock: '#8d949c',
  rockDark: '#6e757e',
  berry: '#d94f6a',
  player: '#e8b34b',
  playerShirt: '#3f6fb5',
  wolf: '#3a3f4a',
  wolfEye: '#ffcf3f',
  fire: '#ff9a2a',
  ember: '#ff5a1f',
  panel: 'rgba(20, 26, 20, 0.82)',
  panelEdge: '#d8c08a',
  text: '#f4ead2',
  muted: '#b9ac8d',
  hp: '#e5534b',
  hunger: '#f2a541',
  skyDay: '#8ec8ee',
  skyDusk: '#e8915a',
  skyNight: '#0d1526',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'glimmergrove.best';
