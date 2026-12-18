// Ashen Tide — seeded randomness, deck building and card instances.
// A seed in the URL (?seed=7) makes a whole duel reproducible, which is
// how the screenshots and the logic tests pin down exact positions.

import { CATALOGUE, PLAYER_SUITS, WARDEN_SUITS } from './config.js';

// Mulberry32: tiny, fast, good enough for shuffling a 20-card deck, and
// identical in every browser, so a seed means the same duel everywhere.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

let instanceCounter = 0;

// A card instance is a catalogue card plus the mutable battle state:
// damage taken, buffs, whether it may still strike this turn, and a
// freeze counter. The catalogue itself is never mutated.
export function instantiate(template) {
  instanceCounter += 1;
  return {
    uid: instanceCounter,
    id: template.id,
    name: template.name,
    suit: template.suit,
    kind: template.kind,
    cost: template.cost,
    power: template.power ?? 0,
    health: template.health ?? 0,
    damage: 0,
    ability: template.ability ?? null,
    spell: template.spell ?? null,
    amount: template.amount ?? 0,
    text: template.text ?? null,
    flavour: template.flavour,
    art: template.art,
    ready: false,
    frozen: 0,
    justPlayed: 0,
  };
}

export function buildDeck(suits, rng) {
  const templates = CATALOGUE.filter((card) => suits.includes(card.suit));
  const doubled = [...templates, ...templates];
  return shuffle(doubled.map(instantiate), rng);
}

export function buildPlayerDeck(rng) {
  return buildDeck(PLAYER_SUITS, rng);
}

export function buildWardenDeck(rng) {
  return buildDeck(WARDEN_SUITS, rng);
}

// Remaining health of a creature on the table.
export function healthLeft(card) {
  return card.health - card.damage;
}

export function isAlive(card) {
  return healthLeft(card) > 0;
}

// Draw up to `count` cards into a hand, respecting the hand limit.
// Returns how many were actually drawn; an empty deck means fatigue,
// which the rules module turns into life loss.
export function drawCards(duelist, count, handLimit) {
  let drawn = 0;
  for (let i = 0; i < count; i += 1) {
    if (duelist.deck.length === 0) break;
    if (duelist.hand.length >= handLimit) break;
    duelist.hand.push(duelist.deck.pop());
    drawn += 1;
  }
  return drawn;
}
