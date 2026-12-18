// Ashen Tide — shared constants: stage geometry, palette, the four suits,
// and the full card catalogue. Everything visual in the game is drawn from
// code; there are no image or audio assets and no network requests.

export const STAGE = {
  width: 1280,
  height: 800,
  cardW: 132,
  cardH: 184,
  slotW: 148,
  slotH: 196,
};

export const PALETTE = {
  ink: '#171126',
  deep: '#221637',
  felt: '#2c1e4a',
  feltEdge: '#3b2a63',
  parchment: '#f6ead2',
  parchmentDim: '#d9c8a3',
  gold: '#e8b64c',
  goldBright: '#ffd97a',
  ember: '#ff7a45',
  emberDeep: '#c33d1e',
  tide: '#3ec6d8',
  tideDeep: '#146b8a',
  thorn: '#7ed957',
  thornDeep: '#2e7d32',
  star: '#c792ff',
  starDeep: '#6a3fb5',
  danger: '#ff5470',
  heal: '#69e58a',
  muted: '#b8a9d9',
};

// The four suits. Ember burns Thorn, Thorn drinks Tide, Tide quenches
// Ember. Star stands outside the wheel: it never gains or suffers the
// advantage bonus, which makes Star cards the steady, predictable picks.
export const SUITS = {
  ember: {
    name: 'Ember',
    color: PALETTE.ember,
    deep: PALETTE.emberDeep,
    beats: 'thorn',
    motto: 'Burns Thorn',
  },
  tide: {
    name: 'Tide',
    color: PALETTE.tide,
    deep: PALETTE.tideDeep,
    beats: 'ember',
    motto: 'Quenches Ember',
  },
  thorn: {
    name: 'Thorn',
    color: PALETTE.thorn,
    deep: PALETTE.thornDeep,
    beats: 'tide',
    motto: 'Drinks Tide',
  },
  star: {
    name: 'Star',
    color: PALETTE.star,
    deep: PALETTE.starDeep,
    beats: null,
    motto: 'Outside the wheel',
  },
};

export const SUIT_ORDER = ['ember', 'tide', 'thorn', 'star'];

// Abilities a creature can carry. The text is printed on the card, so a
// player who has never seen the game can still read every rule that
// matters straight off the hand.
export const ABILITIES = {
  guard: 'Guard — strike this first',
  swift: 'Swift — strikes at once',
  surge: 'Surge — draw when played',
  mend: 'Mend — heal 3 when played',
  pierce: 'Pierce — excess hits duelist',
  ward: 'Ward — takes 1 less damage',
};

// The catalogue. kind is 'creature' or 'spell'. Creatures have power and
// health; spells resolve at once and never take a lane. `art` names the
// procedural portrait the painter draws for the card.
export const CATALOGUE = [
  // Ember — fast, hot, fragile.
  { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', kind: 'creature', cost: 1, power: 2, health: 1, ability: 'swift', art: 'imp', flavour: 'It giggles as the curtains catch.' },
  { id: 'ash-hound', name: 'Ash Hound', suit: 'ember', kind: 'creature', cost: 2, power: 3, health: 2, ability: null, art: 'hound', flavour: 'Tracks by the smell of smoke.' },
  { id: 'magma-brute', name: 'Magma Brute', suit: 'ember', kind: 'creature', cost: 4, power: 5, health: 4, ability: 'pierce', art: 'brute', flavour: 'The floor remembers its footsteps.' },
  { id: 'phoenix-adept', name: 'Phoenix Adept', suit: 'ember', kind: 'creature', cost: 5, power: 4, health: 5, ability: 'mend', art: 'phoenix', flavour: 'Every ending is a rehearsal.' },
  { id: 'emberfall', name: 'Emberfall', suit: 'ember', kind: 'spell', cost: 3, spell: 'damage', amount: 4, art: 'meteor', text: 'Deal 4 damage to a foe or the Warden', flavour: 'The sky keeps its promises.' },
  // Tide — control, card draw, steady bodies.
  { id: 'reef-sprite', name: 'Reef Sprite', suit: 'tide', kind: 'creature', cost: 1, power: 1, health: 2, ability: 'surge', art: 'sprite', flavour: 'It trades secrets for shiny shells.' },
  { id: 'tide-lancer', name: 'Tide Lancer', suit: 'tide', kind: 'creature', cost: 3, power: 3, health: 4, ability: null, art: 'lancer', flavour: 'The current points her spear.' },
  { id: 'leviathan-calf', name: 'Leviathan Calf', suit: 'tide', kind: 'creature', cost: 6, power: 6, health: 7, ability: 'guard', art: 'leviathan', flavour: 'Still growing. Still polite.' },
  { id: 'undertow', name: 'Undertow', suit: 'tide', kind: 'spell', cost: 2, spell: 'freeze', amount: 2, art: 'wave', text: 'Deal 2 damage and freeze a foe for a turn', flavour: 'The sea always collects.' },
  { id: 'second-wind', name: 'Second Wind', suit: 'tide', kind: 'spell', cost: 2, spell: 'draw', amount: 2, art: 'gust', text: 'Draw 2 cards', flavour: 'Breathe in. Begin again.' },
  // Thorn — tough guards and quiet growth.
  { id: 'bramble-squire', name: 'Bramble Squire', suit: 'thorn', kind: 'creature', cost: 1, power: 1, health: 3, ability: 'guard', art: 'squire', flavour: 'His shield is a hedge with opinions.' },
  { id: 'mossback', name: 'Mossback', suit: 'thorn', kind: 'creature', cost: 3, power: 2, health: 6, ability: 'guard', art: 'turtle', flavour: 'A hill that decided to walk.' },
  { id: 'thorn-duelist', name: 'Thorn Duelist', suit: 'thorn', kind: 'creature', cost: 4, power: 4, health: 4, ability: 'ward', art: 'duelist', flavour: 'She fences with a rose stem.' },
  { id: 'elder-oak', name: 'Elder Oak', suit: 'thorn', kind: 'creature', cost: 7, power: 7, health: 8, ability: 'mend', art: 'oak', flavour: 'It was old when the tide was young.' },
  { id: 'wild-growth', name: 'Wild Growth', suit: 'thorn', kind: 'spell', cost: 3, spell: 'buff', amount: 2, art: 'bloom', text: 'Your creatures gain +2/+2', flavour: 'Spring, but louder.' },
  // Star — outside the wheel, reliable numbers.
  { id: 'starling', name: 'Starling', suit: 'star', kind: 'creature', cost: 2, power: 2, health: 3, ability: 'swift', art: 'bird', flavour: 'It navigates by gossip and starlight.' },
  { id: 'oracle', name: 'Pale Oracle', suit: 'star', kind: 'creature', cost: 3, power: 2, health: 4, ability: 'surge', art: 'oracle', flavour: 'She already knows you will ask.' },
  { id: 'comet-knight', name: 'Comet Knight', suit: 'star', kind: 'creature', cost: 5, power: 5, health: 5, ability: 'pierce', art: 'knight', flavour: 'His lance arrives before he does.' },
  { id: 'nova-burst', name: 'Nova Burst', suit: 'star', kind: 'spell', cost: 4, spell: 'damage', amount: 5, art: 'nova', text: 'Deal 5 damage to a foe or the Warden', flavour: 'A small sun, briefly rude.' },
  { id: 'starlight-mend', name: 'Starlight Mend', suit: 'star', kind: 'spell', cost: 2, spell: 'heal', amount: 6, art: 'moon', text: 'Restore 6 life and draw a card', flavour: 'The night shift patches you up.' },
];

export const CARD_BY_ID = new Map(CATALOGUE.map((card) => [card.id, card]));

// Each duelist brings two copies of every card of two suits: the player
// mixes Ember with Tide (fire and water, the ashen tide of the title),
// the Warden mixes Thorn with Star. 20-card decks, no duplicates beyond
// the pair, so every draw is a card the player can learn.
export const PLAYER_SUITS = ['ember', 'tide'];
export const WARDEN_SUITS = ['thorn', 'star'];

export const RULES = {
  startingLife: 30,
  openingHand: 5,
  lanes: 3,
  handLimit: 8,
  startingEnergy: 3,
  maxEnergy: 8,
};

// Life totals are tuned by simulation: a greedy scripted player wins
// roughly a third of Warden duels, so a thinking player who trades with
// the element edge has a fair, winnable fight.
export const DIFFICULTIES = [
  { id: 'apprentice', name: 'Apprentice', wardenLife: 22, wardenEnergyBonus: 0, blurb: 'The Warden holds back. Learn the wheel.' },
  { id: 'warden', name: 'Warden', wardenLife: 27, wardenEnergyBonus: 0, blurb: 'A fair duel at the lantern table.' },
  { id: 'archon', name: 'Archon', wardenLife: 34, wardenEnergyBonus: 1, blurb: 'The Warden starts a step ahead.' },
];
