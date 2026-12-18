// Ashen Tide — the pure rules of the duel: the element wheel, damage,
// legal targets, spell resolution and the Warden's brain. Nothing here
// touches the canvas, so the same functions drive the game, the AI and
// the headless logic tests.

import { RULES, SUITS } from './config.js';
import { drawCards, healthLeft, isAlive } from './deck.js';

// +1 when the attacker's suit beats the defender's, -1 when it loses to
// it, 0 otherwise (same suit, or Star on either side).
export function elementEdge(attackerSuit, defenderSuit) {
  if (!attackerSuit || !defenderSuit) return 0;
  if (SUITS[attackerSuit].beats === defenderSuit) return 1;
  if (SUITS[defenderSuit].beats === attackerSuit) return -1;
  return 0;
}

// Damage one creature deals to another: its power, plus the element
// edge, minus one if the defender has Ward, never below zero.
export function strikeDamage(attacker, defender) {
  const edge = elementEdge(attacker.suit, defender.suit);
  const ward = defender.ability === 'ward' ? 1 : 0;
  return Math.max(0, attacker.power + edge - ward);
}

export function makeDuelist(name, life, deck) {
  return {
    name,
    life,
    maxLife: life,
    deck,
    hand: [],
    board: [null, null, null],
    energy: 0,
    maxEnergy: 0,
    fatigue: 0,
    stats: { played: 0, damageDealt: 0, creaturesLost: 0, spellsCast: 0 },
  };
}

export function boardCreatures(duelist) {
  return duelist.board.filter(Boolean);
}

export function emptyLanes(duelist) {
  const lanes = [];
  duelist.board.forEach((card, lane) => {
    if (!card) lanes.push(lane);
  });
  return lanes;
}

export function hasGuard(duelist) {
  return boardCreatures(duelist).some((card) => card.ability === 'guard');
}

// Where a ready creature may strike: any enemy creature, except that a
// Guard must be answered first; the enemy duelist only when no Guard
// stands. Returns { creatures: [lane...], face: boolean }.
export function legalTargets(attackerSide, defenderSide) {
  const guards = [];
  const others = [];
  defenderSide.board.forEach((card, lane) => {
    if (!card) return;
    if (card.ability === 'guard') guards.push(lane);
    else others.push(lane);
  });
  if (guards.length > 0) return { creatures: guards, face: false };
  return { creatures: others, face: true };
}

// Remove dead creatures from both boards. Returns the fallen, so the
// renderer can burst them into particles and the log can name them.
export function sweepDead(game) {
  const fallen = [];
  for (const side of [game.player, game.warden]) {
    side.board.forEach((card, lane) => {
      if (card && !isAlive(card)) {
        fallen.push({ card, side, lane });
        side.board[lane] = null;
        side.stats.creaturesLost += 1;
      }
    });
  }
  return fallen;
}

// One creature strikes another. Both deal damage at once (the defender
// answers with its own power and edge), Pierce spills the excess onto
// the defending duelist. Returns a report for animation and the log.
export function resolveStrike(game, attackerSide, attackerLane, defenderLane) {
  const defenderSide = attackerSide === game.player ? game.warden : game.player;
  const attacker = attackerSide.board[attackerLane];
  const defender = defenderSide.board[defenderLane];
  const dealt = strikeDamage(attacker, defender);
  const answered = strikeDamage(defender, attacker);
  defender.damage += dealt;
  attacker.damage += answered;
  attacker.ready = false;
  attackerSide.stats.damageDealt += dealt;
  let pierced = 0;
  if (attacker.ability === 'pierce' && dealt > healthLeft(defender) + dealt - dealt) {
    // healthLeft already reflects the blow; recompute the excess.
    const excess = dealt - (defender.health - (defender.damage - dealt));
    if (excess > 0) {
      pierced = excess;
      defenderSide.life -= excess;
      attackerSide.stats.damageDealt += excess;
    }
  }
  return { attacker, defender, dealt, answered, pierced };
}

export function resolveFaceStrike(game, attackerSide, attackerLane) {
  const defenderSide = attackerSide === game.player ? game.warden : game.player;
  const attacker = attackerSide.board[attackerLane];
  const dealt = attacker.power;
  defenderSide.life -= dealt;
  attacker.ready = false;
  attackerSide.stats.damageDealt += dealt;
  return { attacker, dealt };
}

// Put a creature from hand into a lane, paying its cost and firing its
// when-played ability. Assumes the move is legal; callers check first.
export function playCreature(game, side, handIndex, lane) {
  const [card] = side.hand.splice(handIndex, 1);
  side.energy -= card.cost;
  card.damage = 0;
  card.ready = card.ability === 'swift';
  card.justPlayed = 1;
  side.board[lane] = card;
  side.stats.played += 1;
  const events = [];
  if (card.ability === 'surge') {
    const drawn = drawCards(side, 1, RULES.handLimit);
    events.push(drawn > 0 ? `${card.name} surges: ${side.name} draws a card.` : `${card.name} surges, but the deck is empty.`);
  }
  if (card.ability === 'mend') {
    side.life = Math.min(side.maxLife, side.life + 3);
    events.push(`${card.name} mends ${side.name} for 3 life.`);
  }
  return { card, events };
}

// Resolve a spell. `targetLane` is an enemy lane for damage/freeze
// spells, or -1 for the enemy duelist; ignored by the others.
export function castSpell(game, side, handIndex, targetLane) {
  const foe = side === game.player ? game.warden : game.player;
  const [card] = side.hand.splice(handIndex, 1);
  side.energy -= card.cost;
  side.stats.played += 1;
  side.stats.spellsCast += 1;
  const events = [];
  if (card.spell === 'damage') {
    if (targetLane >= 0 && foe.board[targetLane]) {
      foe.board[targetLane].damage += card.amount;
      events.push(`${card.name} hits ${foe.board[targetLane].name} for ${card.amount}.`);
    } else {
      foe.life -= card.amount;
      events.push(`${card.name} hits ${foe.name} for ${card.amount}.`);
    }
    side.stats.damageDealt += card.amount;
  } else if (card.spell === 'freeze') {
    const target = foe.board[targetLane];
    if (target) {
      target.damage += card.amount;
      target.frozen = 1;
      target.ready = false;
      events.push(`${card.name} freezes ${target.name} for ${card.amount}.`);
      side.stats.damageDealt += card.amount;
    }
  } else if (card.spell === 'draw') {
    const drawn = drawCards(side, card.amount, RULES.handLimit);
    events.push(`${card.name}: ${side.name} draws ${drawn} card${drawn === 1 ? '' : 's'}.`);
  } else if (card.spell === 'buff') {
    for (const creature of boardCreatures(side)) {
      creature.power += card.amount;
      creature.health += card.amount;
    }
    events.push(`${card.name}: ${side.name}'s creatures gain +${card.amount}/+${card.amount}.`);
  } else if (card.spell === 'heal') {
    side.life = Math.min(side.maxLife, side.life + card.amount);
    const drawn = drawCards(side, 1, RULES.handLimit);
    events.push(`${card.name} restores ${card.amount} life${drawn ? ' and draws a card' : ''}.`);
  }
  return { card, events };
}

export function spellNeedsTarget(card) {
  return card.kind === 'spell' && (card.spell === 'damage' || card.spell === 'freeze');
}

export function canAfford(side, card) {
  return card.cost <= side.energy;
}

// Start-of-turn bookkeeping for one side: energy grows by one each round
// up to the cap, creatures wake (unless frozen), and the duelist draws.
// An empty deck bites: fatigue grows by one every empty draw.
export function beginTurn(game, side, energyBonus = 0) {
  side.maxEnergy = Math.min(RULES.maxEnergy, RULES.startingEnergy + game.round - 1 + energyBonus);
  side.energy = side.maxEnergy;
  for (const card of boardCreatures(side)) {
    if (card.frozen > 0) {
      card.frozen -= 1;
      card.ready = false;
    } else {
      card.ready = true;
    }
    card.justPlayed = 0;
  }
  const events = [];
  if (game.round > 1 || side === game.warden) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      side.life -= side.fatigue;
      events.push(`${side.name}'s deck is empty: fatigue deals ${side.fatigue}.`);
    } else {
      drawCards(side, 1, RULES.handLimit);
    }
  }
  return events;
}

export function gameOver(game) {
  if (game.warden.life <= 0 && game.player.life <= 0) return 'draw';
  if (game.warden.life <= 0) return 'win';
  if (game.player.life <= 0) return 'loss';
  return null;
}

// ---- The Warden's brain ---------------------------------------------
// A small, legible heuristic: spend energy on the best creatures first,
// remove threats with spells when the trade is good, take favourable
// strikes, answer Guards, and go for the face when it is lethal or
// free. It plans one action at a time so the renderer can animate each.

export function wardenNextAction(game) {
  const side = game.warden;
  const foe = game.player;
  const playable = side.hand
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => canAfford(side, card));

  // Lethal check: ready power plus burn in hand ends the duel now.
  const readyPower = boardCreatures(side)
    .filter((card) => card.ready)
    .reduce((sum, card) => sum + card.power, 0);
  const burn = playable
    .filter(({ card }) => card.spell === 'damage')
    .reduce((sum, { card }) => sum + card.amount, 0);
  const faceOpen = !hasGuard(foe);
  if (faceOpen && readyPower + burn >= foe.life && readyPower > 0) {
    const striker = side.board.findIndex((card) => card && card.ready);
    return { type: 'face', lane: striker };
  }

  // Play the most expensive affordable creature into the first lane.
  const lanes = emptyLanes(side);
  const creatures = playable
    .filter(({ card }) => card.kind === 'creature')
    .sort((a, b) => b.card.cost - a.card.cost);
  if (lanes.length > 0 && creatures.length > 0) {
    return { type: 'play', handIndex: creatures[0].index, lane: lanes[0] };
  }

  // Removal: burn the scariest enemy creature we can actually kill.
  const removal = playable.filter(({ card }) => card.spell === 'damage' || card.spell === 'freeze');
  const threats = foe.board
    .map((card, lane) => ({ card, lane }))
    .filter(({ card }) => card && card.power >= 3)
    .sort((a, b) => b.card.power - a.card.power);
  for (const { card, index } of removal) {
    const target = threats.find(({ card: foeCard }) => card.amount >= healthLeft(foeCard));
    if (target) return { type: 'spell', handIndex: index, targetLane: target.lane };
  }

  // Value spells when the board or hand makes them worthwhile.
  for (const { card, index } of playable) {
    if (card.spell === 'buff' && boardCreatures(side).length >= 2) {
      return { type: 'spell', handIndex: index, targetLane: -1 };
    }
    if (card.spell === 'draw' && side.hand.length <= 4) {
      return { type: 'spell', handIndex: index, targetLane: -1 };
    }
    if (card.spell === 'heal' && side.life <= side.maxLife - 5) {
      return { type: 'spell', handIndex: index, targetLane: -1 };
    }
  }

  // Strikes: favourable trades first, then the face, then any Guard.
  const targets = legalTargets(side, foe);
  for (let lane = 0; lane < side.board.length; lane += 1) {
    const attacker = side.board[lane];
    if (!attacker || !attacker.ready) continue;
    let best = null;
    for (const targetLane of targets.creatures) {
      const defender = foe.board[targetLane];
      const dealt = strikeDamage(attacker, defender);
      const answered = strikeDamage(defender, attacker);
      const kills = dealt >= healthLeft(defender);
      const survives = answered < healthLeft(attacker);
      const score = (kills ? 4 : 0) + (survives ? 2 : 0) + defender.power - attacker.power;
      if (kills && (!best || score > best.score)) best = { targetLane, score };
    }
    if (best) return { type: 'strike', lane, targetLane: best.targetLane };
    if (targets.face) return { type: 'face', lane };
    if (targets.creatures.length > 0) {
      // A Guard blocks the way; chip the weakest one.
      const weakest = targets.creatures
        .slice()
        .sort((a, b) => healthLeft(foe.board[a]) - healthLeft(foe.board[b]))[0];
      return { type: 'strike', lane, targetLane: weakest };
    }
  }

  // Nothing else: throw remaining burn at the face if energy would rot.
  const leftoverBurn = playable.find(({ card }) => card.spell === 'damage');
  if (leftoverBurn && side.energy >= leftoverBurn.card.cost && creatures.length === 0) {
    return { type: 'spell', handIndex: leftoverBurn.index, targetLane: -1 };
  }
  return { type: 'end' };
}
