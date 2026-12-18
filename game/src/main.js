// Ashen Tide — a complete card duel against the Cinder Warden.
// Ember burns Thorn, Thorn drinks Tide, Tide quenches Ember, and Star
// stands outside the wheel. Play creatures into three lanes, spend
// energy that grows each round, strike with the element edge, and bring
// the Warden's life to zero before yours runs out.
//
// Mouse: click a hand card, then a glowing lane or target; click a ready
// creature, then what it should strike. Keyboard: 1-8 pick a hand card,
// Q/W/E choose a lane, F strikes the Warden, Space ends the turn,
// H shows help, M mutes, Esc cancels a selection.
//
// Screenshot positions (?shot=title|battle|victory|defeat&seed=7) compose
// real game states and render them with the same painters as live play.

import { CARD_BY_ID, DIFFICULTIES, PALETTE, RULES, STAGE, SUITS, SUIT_ORDER } from './config.js';
import { buildPlayerDeck, buildWardenDeck, drawCards, healthLeft, instantiate, makeRng } from './deck.js';
import {
  beginTurn, boardCreatures, canAfford, castSpell, elementEdge, emptyLanes,
  gameOver, hasGuard, legalTargets, makeDuelist, playCreature,
  resolveFaceStrike, resolveStrike, spellNeedsTarget, sweepDead,
  wardenNextAction,
} from './rules.js';
import {
  drawButton, drawCard, drawCardBack, drawPanel, drawPortrait, drawRoom,
  roundRect, suitGlyph, text, wrapText,
} from './paint.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const baseSeed = Number(params.get('seed')) || 20261218;

const BOARD = {
  laneCenters: [365, 535, 705],
  wardenY: 122,
  playerY: 330,
  cardW: 126,
  cardH: 176,
  slotW: 146,
  slotH: 192,
};
const HAND = { centerX: 535, y: 578, cardW: 132, cardH: 184 };

const game = {
  screen: 'title',
  difficulty: DIFFICULTIES[1],
  player: null,
  warden: null,
  round: 1,
  turn: 'player',
  selectedHand: null,
  selectedAttacker: null,
  message: 'Welcome to the lantern table.',
  log: [],
  result: null,
  aiTimer: 0,
  overTimer: 0,
  help: false,
  shake: 0,
  seed: baseSeed,
};

let mouse = { x: -100, y: -100 };
let hitRegions = [];
let particles = [];
let floaters = [];
let lunges = new Map();
let clock = shotMode ? 1.35 : 0;

const motes = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 173) % STAGE.width,
  y: (i * 211) % STAGE.height,
  r: 1 + (i % 3),
  speed: 4 + (i % 5) * 2,
  alpha: 0.16 + (i % 6) * 0.05,
  color: i % 3 === 0 ? PALETTE.tide : PALETTE.gold,
}));

function setMessage(message) {
  game.message = message;
  statusEl.textContent = message;
}

function logEvent(message) {
  game.log.unshift(message);
  game.log = game.log.slice(0, 9);
}

function laneCenter(lane, side) {
  return {
    x: BOARD.laneCenters[lane],
    y: (side === 'warden' ? BOARD.wardenY : BOARD.playerY) + BOARD.cardH / 2,
  };
}

function burst(x, y, color, count = 22, power = 130) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = power * (0.35 + Math.random() * 0.75);
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life: 0.65 + Math.random() * 0.4,
      age: 0,
      r: 2 + Math.random() * 3.5,
      color,
    });
  }
}

function floater(x, y, value, color) {
  floaters.push({ x, y, value, color, age: 0 });
}

function lunge(card, dx, dy) {
  if (card) lunges.set(card.uid, { dx, dy, age: 0 });
}

function startDuel(difficulty = game.difficulty, seed = baseSeed + Math.floor(Math.random() * 100000)) {
  game.difficulty = difficulty;
  game.seed = seed;
  const rng = makeRng(seed);
  game.player = makeDuelist('You', RULES.startingLife, buildPlayerDeck(rng));
  game.warden = makeDuelist('The Cinder Warden', difficulty.wardenLife, buildWardenDeck(rng));
  drawCards(game.player, RULES.openingHand, RULES.handLimit);
  drawCards(game.warden, RULES.openingHand, RULES.handLimit);
  game.round = 1;
  game.turn = 'player';
  game.selectedHand = null;
  game.selectedAttacker = null;
  game.result = null;
  game.log = [];
  game.screen = 'battle';
  game.help = false;
  particles = [];
  floaters = [];
  lunges = new Map();
  beginTurn(game, game.player);
  logEvent(`Round 1 — your move. Energy ${game.player.energy}.`);
  setMessage('Your turn. Click a card in your hand, then a glowing lane.');
  sfx.turn();
}

function checkEnd() {
  const result = gameOver(game);
  if (result && game.screen === 'battle') {
    game.result = result;
    game.overTimer = 1.1;
    if (result === 'win') sfx.win();
    else if (result === 'loss') sfx.loss();
    burst(535, 330, result === 'win' ? PALETTE.gold : PALETTE.danger, 70, 240);
    return true;
  }
  return false;
}

function afterResolution(events = []) {
  for (const event of events) logEvent(event);
  for (const fallen of sweepDead(game)) {
    const pos = laneCenter(fallen.lane, fallen.side === game.warden ? 'warden' : 'player');
    burst(pos.x, pos.y, SUITS[fallen.card.suit].color, 30, 170);
    logEvent(`${fallen.card.name} falls.`);
    sfx.death();
  }
  checkEnd();
}

function clearSelection() {
  game.selectedHand = null;
  game.selectedAttacker = null;
}

function playerPlayCreature(handIndex, lane) {
  const card = game.player.hand[handIndex];
  const { card: played, events } = playCreature(game, game.player, handIndex, lane);
  const pos = laneCenter(lane, 'player');
  burst(pos.x, pos.y, SUITS[played.suit].color, 18, 110);
  logEvent(`You play ${played.name} (${card.cost} energy).`);
  afterResolution(events);
  clearSelection();
  sfx.play();
  setMessage(played.ability === 'swift'
    ? `${played.name} is Swift — it may strike right away. Click it, then a target.`
    : `${played.name} takes the lane. Play more, strike, or end your turn.`);
}

function playerCastSpell(handIndex, targetLane) {
  const card = game.player.hand[handIndex];
  const { events } = castSpell(game, game.player, handIndex, targetLane);
  if (targetLane >= 0) {
    const pos = laneCenter(targetLane, 'warden');
    burst(pos.x, pos.y, SUITS[card.suit].color, 34, 190);
    floater(pos.x, pos.y - 70, `-${card.amount}`, PALETTE.danger);
  } else if (card.spell === 'damage') {
    burst(110, 175, SUITS[card.suit].color, 34, 190);
    floater(110, 105, `-${card.amount}`, PALETTE.danger);
  } else {
    burst(535, 660, SUITS[card.suit].color, 26, 140);
    if (card.spell === 'heal') sfx.heal();
  }
  afterResolution(events);
  clearSelection();
  sfx.spell();
  setMessage(`${card.name} resolves.`);
}

function playerStrike(lane, targetLane) {
  const attacker = game.player.board[lane];
  const defender = game.warden.board[targetLane];
  const edge = elementEdge(attacker.suit, defender.suit);
  const from = laneCenter(lane, 'player');
  const to = laneCenter(targetLane, 'warden');
  lunge(attacker, (to.x - from.x) * 0.35, -62);
  const report = resolveStrike(game, game.player, lane, targetLane);
  burst(to.x, to.y, PALETTE.ember, 24, 160);
  floater(to.x, to.y - 78, `-${report.dealt}`, PALETTE.danger);
  if (report.answered > 0) floater(from.x, from.y - 78, `-${report.answered}`, '#ffb3c1');
  if (report.pierced > 0) floater(110, 105, `-${report.pierced} pierce`, PALETTE.danger);
  logEvent(`${attacker.name} strikes ${defender.name} for ${report.dealt}${edge > 0 ? ' (element edge +1)' : edge < 0 ? ' (element edge -1)' : ''}.`);
  afterResolution();
  clearSelection();
  sfx.strike();
  setMessage(report.pierced > 0 ? `Pierce! ${report.pierced} spills onto the Warden.` : 'A clean strike.');
}

function playerFaceStrike(lane) {
  const attacker = game.player.board[lane];
  lunge(attacker, -70, -90);
  const report = resolveFaceStrike(game, game.player, lane);
  burst(110, 175, PALETTE.ember, 30, 180);
  floater(110, 100, `-${report.dealt}`, PALETTE.danger);
  game.shake = 0.25;
  logEvent(`${attacker.name} strikes the Warden for ${report.dealt}.`);
  afterResolution();
  clearSelection();
  sfx.strike();
  sfx.hurt();
  setMessage(`The Warden reels at ${Math.max(0, game.warden.life)} life.`);
}

function endPlayerTurn() {
  if (game.turn !== 'player' || game.screen !== 'battle' || game.result) return;
  clearSelection();
  game.turn = 'warden';
  const events = beginTurn(game, game.warden, game.difficulty.wardenEnergyBonus);
  afterResolution(events);
  logEvent(`Round ${game.round} — the Warden moves.`);
  setMessage('The Cinder Warden considers the table...');
  game.aiTimer = 0.85;
  sfx.turn();
}

function wardenStep() {
  if (game.result) return;
  const action = wardenNextAction(game);
  const side = game.warden;
  if (action.type === 'play') {
    const { card, events } = playCreature(game, side, action.handIndex, action.lane);
    const pos = laneCenter(action.lane, 'warden');
    burst(pos.x, pos.y, SUITS[card.suit].color, 18, 110);
    logEvent(`Warden plays ${card.name}.`);
    afterResolution(events);
    sfx.play();
  } else if (action.type === 'spell') {
    const card = side.hand[action.handIndex];
    const { events } = castSpell(game, side, action.handIndex, action.targetLane);
    if (action.targetLane >= 0) {
      const pos = laneCenter(action.targetLane, 'player');
      burst(pos.x, pos.y, SUITS[card.suit].color, 32, 180);
      floater(pos.x, pos.y - 78, `-${card.amount}`, PALETTE.danger);
    } else if (card.spell === 'damage') {
      burst(110, 640, SUITS[card.suit].color, 32, 180);
      floater(110, 565, `-${card.amount}`, PALETTE.danger);
      game.shake = 0.25;
    }
    afterResolution(events);
    sfx.spell();
  } else if (action.type === 'strike') {
    const attacker = side.board[action.lane];
    const defender = game.player.board[action.targetLane];
    const from = laneCenter(action.lane, 'warden');
    const to = laneCenter(action.targetLane, 'player');
    lunge(attacker, (to.x - from.x) * 0.35, 62);
    const report = resolveStrike(game, side, action.lane, action.targetLane);
    burst(to.x, to.y, PALETTE.thorn, 24, 160);
    floater(to.x, to.y - 78, `-${report.dealt}`, PALETTE.danger);
    if (report.answered > 0) floater(from.x, from.y - 78, `-${report.answered}`, '#ffb3c1');
    if (report.pierced > 0) floater(110, 565, `-${report.pierced} pierce`, PALETTE.danger);
    logEvent(`${attacker.name} strikes ${defender.name} for ${report.dealt}.`);
    afterResolution();
    sfx.strike();
  } else if (action.type === 'face') {
    const attacker = side.board[action.lane];
    lunge(attacker, -70, 90);
    const report = resolveFaceStrike(game, side, action.lane);
    burst(110, 640, PALETTE.thorn, 30, 180);
    floater(110, 565, `-${report.dealt}`, PALETTE.danger);
    game.shake = 0.3;
    logEvent(`${attacker.name} strikes you for ${report.dealt}.`);
    afterResolution();
    sfx.strike();
    sfx.hurt();
  } else {
    game.round += 1;
    game.turn = 'player';
    const events = beginTurn(game, game.player);
    afterResolution(events);
    logEvent(`Round ${game.round} — your move. Energy ${game.player.energy}.`);
    setMessage(`Round ${game.round}. Your energy refills to ${game.player.energy}; you draw a card.`);
    sfx.turn();
    sfx.draw();
    return;
  }
  if (!game.result) game.aiTimer = 0.78;
}

// ---- input -----------------------------------------------------------

function addHit(x, y, w, h, action, data = {}) {
  hitRegions.push({ x, y, w, h, action, ...data });
}

function handLayout() {
  const count = game.player ? game.player.hand.length : 0;
  const spacing = count <= 5 ? 140 : Math.max(92, 640 / count);
  const total = spacing * Math.max(0, count - 1) + HAND.cardW;
  const startX = HAND.centerX - total / 2;
  return { spacing, startX };
}

function handleAction(region) {
  ensureAudio();
  const { action } = region;
  if (action === 'start') {
    startDuel(game.difficulty, shotMode ? baseSeed : undefined);
    return;
  }
  if (action === 'difficulty') {
    game.difficulty = DIFFICULTIES[region.index];
    sfx.select();
    return;
  }
  if (action === 'rematch') {
    startDuel(game.difficulty);
    return;
  }
  if (action === 'title') {
    game.screen = 'title';
    game.result = null;
    return;
  }
  if (action === 'help') {
    game.help = !game.help;
    sfx.select();
    return;
  }
  if (action === 'mute') {
    toggleMute();
    return;
  }
  if (game.screen !== 'battle' || game.turn !== 'player' || game.result || game.help) return;

  if (action === 'end-turn') {
    endPlayerTurn();
    return;
  }
  if (action === 'hand') {
    const card = game.player.hand[region.index];
    if (!card) return;
    if (!canAfford(game.player, card)) {
      setMessage(`${card.name} costs ${card.cost}; you have ${game.player.energy} energy.`);
      sfx.deny();
      return;
    }
    if (game.selectedHand === region.index && card.kind === 'spell' && !spellNeedsTarget(card)) {
      playerCastSpell(region.index, -1);
      return;
    }
    game.selectedHand = region.index;
    game.selectedAttacker = null;
    sfx.select();
    if (card.kind === 'creature') {
      setMessage(emptyLanes(game.player).length
        ? `${card.name} selected — click a glowing lane to play it.`
        : 'All three lanes are full. Strike with a creature first.');
    } else if (spellNeedsTarget(card)) {
      setMessage(card.spell === 'freeze'
        ? `${card.name} selected — click an enemy creature to freeze it.`
        : `${card.name} selected — click an enemy creature, or the Warden.`);
    } else {
      setMessage(`${card.name} selected — click it again to cast.`);
    }
    return;
  }
  if (action === 'lane') {
    if (game.selectedHand !== null) {
      const card = game.player.hand[game.selectedHand];
      if (card && card.kind === 'creature' && !game.player.board[region.lane]) {
        playerPlayCreature(game.selectedHand, region.lane);
      }
    }
    return;
  }
  if (action === 'own-creature') {
    const card = game.player.board[region.lane];
    if (card && card.ready) {
      game.selectedAttacker = region.lane;
      game.selectedHand = null;
      sfx.select();
      const targets = legalTargets(game.player, game.warden);
      setMessage(hasGuard(game.warden)
        ? `${card.name} ready — a Guard blocks the Warden. Click the Guard.`
        : `${card.name} ready — click an enemy creature, or the Warden.`);
      void targets;
    } else if (card) {
      setMessage(card.frozen > 0
        ? `${card.name} is frozen this turn.`
        : `${card.name} cannot strike yet — creatures wake next round, unless Swift.`);
      sfx.deny();
    }
    return;
  }
  if (action === 'enemy-creature') {
    if (game.selectedAttacker !== null) {
      const targets = legalTargets(game.player, game.warden);
      if (targets.creatures.includes(region.lane)) {
        playerStrike(game.selectedAttacker, region.lane);
      } else {
        setMessage('A Guard must be answered first.');
        sfx.deny();
      }
    } else if (game.selectedHand !== null) {
      const card = game.player.hand[game.selectedHand];
      if (card && spellNeedsTarget(card)) playerCastSpell(game.selectedHand, region.lane);
    }
    return;
  }
  if (action === 'warden-face') {
    if (game.selectedAttacker !== null) {
      if (legalTargets(game.player, game.warden).face) {
        playerFaceStrike(game.selectedAttacker);
      } else {
        setMessage('A Guard blocks the way to the Warden.');
        sfx.deny();
      }
    } else if (game.selectedHand !== null) {
      const card = game.player.hand[game.selectedHand];
      if (card && card.spell === 'damage') playerCastSpell(game.selectedHand, -1);
      else if (card && card.spell === 'freeze') {
        setMessage('Undertow needs a creature to freeze.');
        sfx.deny();
      }
    }
  }
}

canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse = {
    x: ((event.clientX - rect.left) / rect.width) * STAGE.width,
    y: ((event.clientY - rect.top) / rect.height) * STAGE.height,
  };
});

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * STAGE.width;
  const y = ((event.clientY - rect.top) / rect.height) * STAGE.height;
  for (let i = hitRegions.length - 1; i >= 0; i -= 1) {
    const region = hitRegions[i];
    if (x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) {
      handleAction(region);
      return;
    }
  }
  if (game.screen === 'battle') clearSelection();
});

window.addEventListener('keydown', (event) => {
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === 'm') { toggleMute(); return; }
  if (key === 'h') { game.help = !game.help; return; }
  if (game.help) {
    if (key === 'escape' || key === 'enter') game.help = false;
    return;
  }
  if (game.screen === 'title' && (key === 'enter' || key === ' ')) {
    event.preventDefault();
    startDuel(game.difficulty);
    return;
  }
  if (game.screen === 'over' && key === 'enter') {
    startDuel(game.difficulty);
    return;
  }
  if (game.screen !== 'battle' || game.turn !== 'player' || game.result) return;
  if (key === 'escape') { clearSelection(); return; }
  if (key === ' ') { event.preventDefault(); endPlayerTurn(); return; }
  const digit = Number(key);
  if (digit >= 1 && digit <= 8) {
    handleAction({ action: 'hand', index: digit - 1 });
    return;
  }
  const laneKeys = { q: 0, w: 1, e: 2 };
  if (key in laneKeys) {
    const lane = laneKeys[key];
    if (game.selectedAttacker !== null && game.warden.board[lane]) {
      handleAction({ action: 'enemy-creature', lane });
    } else if (game.selectedHand !== null) {
      const card = game.player.hand[game.selectedHand];
      if (card && spellNeedsTarget(card) && game.warden.board[lane]) {
        handleAction({ action: 'enemy-creature', lane });
      } else {
        handleAction({ action: 'lane', lane });
      }
    } else if (game.player.board[lane]) {
      handleAction({ action: 'own-creature', lane });
    }
    return;
  }
  if (key === 'f') handleAction({ action: 'warden-face' });
});

// ---- drawing ---------------------------------------------------------

function drawEnergy(side, x, y, label) {
  text(ctx, label, x, y - 16, 12, PALETTE.parchmentDim, 'left', '700', 'Verdana, sans-serif');
  for (let i = 0; i < side.maxEnergy; i += 1) {
    const cx = x + 12 + i * 26;
    const filled = i < side.energy;
    ctx.save();
    ctx.translate(cx, y + 8);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = filled ? PALETTE.gold : 'rgba(184,169,217,0.25)';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeStyle = filled ? PALETTE.goldBright : 'rgba(184,169,217,0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
  }
  text(ctx, `${side.energy}/${side.maxEnergy}`, x + 16 + side.maxEnergy * 26, y + 9, 15, PALETTE.goldBright, 'left', '700');
}

function drawDeckPile(side, x, y, suit) {
  drawCardBack(ctx, x, y, 54, 76, suit);
  text(ctx, `${side.deck.length}`, x + 27, y + 92, 14, PALETTE.parchment, 'center', '700');
  text(ctx, 'DECK', x + 27, y + 108, 9, PALETTE.muted, 'center', '700', 'Verdana, sans-serif');
}

function drawSlot(lane, sideName, highlight) {
  const cx = BOARD.laneCenters[lane];
  const top = sideName === 'warden' ? BOARD.wardenY : BOARD.playerY;
  const x = cx - BOARD.slotW / 2;
  const y = top - 8;
  ctx.save();
  ctx.fillStyle = highlight ? 'rgba(255,217,122,0.16)' : 'rgba(12,8,28,0.42)';
  roundRect(ctx, x, y, BOARD.slotW, BOARD.slotH, 16);
  ctx.fill();
  ctx.strokeStyle = highlight ? PALETTE.goldBright : 'rgba(184,169,217,0.35)';
  ctx.lineWidth = highlight ? 3 : 1.5;
  ctx.setLineDash(highlight ? [] : [7, 6]);
  ctx.stroke();
  ctx.restore();
  if (highlight) text(ctx, 'PLAY HERE', cx, y + BOARD.slotH / 2, 13, PALETTE.goldBright, 'center', '700', 'Verdana, sans-serif');
}

function drawBoardCreature(card, lane, sideName, opts = {}) {
  const cx = BOARD.laneCenters[lane];
  const top = sideName === 'warden' ? BOARD.wardenY : BOARD.playerY;
  const lungeState = lunges.get(card.uid);
  let dx = 0;
  let dy = 0;
  if (lungeState) {
    const t = Math.min(1, lungeState.age / 0.45);
    const wave = Math.sin(t * Math.PI);
    dx = lungeState.dx * wave;
    dy = lungeState.dy * wave;
  }
  const bob = shotMode ? 0 : Math.sin(clock * 2 + lane * 1.3 + (sideName === 'warden' ? 2 : 0)) * 2;
  drawCard(
    ctx, card,
    cx - BOARD.cardW / 2 + dx,
    top + dy + bob,
    BOARD.cardW, BOARD.cardH,
    {
      selected: opts.selected,
      playable: opts.targetable,
      frozen: card.frozen > 0,
      exhausted: sideName === 'player' && game.turn === 'player' && !card.ready && card.frozen === 0,
      dimmed: opts.dimmed,
    },
  );
  if (card.ready && sideName === 'player' && game.turn === 'player') {
    text(ctx, 'READY', cx, top - 16, 11, PALETTE.heal, 'center', '700', 'Verdana, sans-serif');
  }
  addHit(cx - BOARD.cardW / 2, top, BOARD.cardW, BOARD.cardH,
    sideName === 'player' ? 'own-creature' : 'enemy-creature', { lane });
}

function drawWheel(cx, cy, r) {
  const order = ['ember', 'thorn', 'tide'];
  order.forEach((suit, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    suitGlyph(ctx, suit, x, y, 15, SUITS[suit].color);
    const nextAngle = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / 3;
    const mx = cx + Math.cos((angle + nextAngle) / 2) * r * 0.92;
    const my = cy + Math.sin((angle + nextAngle) / 2) * r * 0.92;
    text(ctx, '›', mx, my, 22, PALETTE.gold, 'center', '700');
  });
  suitGlyph(ctx, 'star', cx, cy, 12, SUITS.star.color);
}

function drawSidePanel() {
  const x = 1002;
  drawPanel(ctx, x, 92, 256, 402);
  text(ctx, 'THE ELEMENT WHEEL', x + 128, 118, 13, PALETTE.goldBright, 'center', '700', 'Verdana, sans-serif');
  drawWheel(x + 62, 172, 38);
  ctx.font = '600 12.5px Verdana, sans-serif';
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'left';
  wrapText(ctx, 'Ember burns Thorn. Thorn drinks Tide. Tide quenches Ember. Star stands outside.', x + 116, 140, 132, 17, 5);
  text(ctx, 'Edge: +1 damage dealt,', x + 20, 232, 12.5, PALETTE.muted, 'left', '600', 'Verdana, sans-serif');
  text(ctx, '-1 when the wheel turns on you.', x + 20, 250, 12.5, PALETTE.muted, 'left', '600', 'Verdana, sans-serif');
  ctx.strokeStyle = 'rgba(232,182,76,0.4)';
  ctx.beginPath();
  ctx.moveTo(x + 18, 270);
  ctx.lineTo(x + 238, 270);
  ctx.stroke();
  text(ctx, 'DUEL LOG', x + 128, 290, 13, PALETTE.goldBright, 'center', '700', 'Verdana, sans-serif');
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'left';
  let ly = 314;
  for (const entry of game.log.slice(0, 7)) {
    const used = wrapText(ctx, `• ${entry}`, x + 18, ly, 222, 15, 2);
    ly += used * 15 + 5;
    if (ly > 478) break;
  }
}

function drawBattle() {
  const { player, warden } = game;
  // Header.
  text(ctx, 'ASHEN TIDE', 34, 34, 21, PALETTE.goldBright, 'left', '700');
  text(ctx, `${game.difficulty.name} duel · seed ${game.seed}`, 34, 60, 12, PALETTE.muted, 'left', '600', 'Verdana, sans-serif');
  text(ctx, `ROUND ${game.round}`, 430, 30, 15, PALETTE.parchment, 'center', '700', 'Verdana, sans-serif');
  text(
    ctx,
    game.turn === 'player' ? 'YOUR TURN' : 'WARDEN’S TURN',
    430, 54, 13,
    game.turn === 'player' ? PALETTE.heal : PALETTE.danger,
    'center', '700', 'Verdana, sans-serif',
  );
  // Warden hand: small backs along the top, count labelled beside them.
  const wardenHandCount = warden.hand.length;
  const backSpacing = 30;
  const backStart = 610 - ((wardenHandCount - 1) * backSpacing) / 2 - 19;
  for (let i = 0; i < wardenHandCount; i += 1) {
    drawCardBack(ctx, backStart + i * backSpacing, 18, 38, 54, i % 2 ? 'thorn' : 'star');
  }
  if (wardenHandCount > 0) {
    text(ctx, `Warden’s hand · ${wardenHandCount}`, 610, 86, 11.5, PALETTE.muted, 'center', '600', 'Verdana, sans-serif');
  }

  // Portraits and piles.
  drawPortrait(ctx, 'warden', 110, 190, 56, warden.life, warden.maxLife);
  text(ctx, 'THE CINDER WARDEN', 110, 282, 13, PALETTE.parchment, 'center', '700', 'Verdana, sans-serif');
  text(ctx, 'Thorn & Star', 110, 300, 11.5, PALETTE.muted, 'center', '600', 'Verdana, sans-serif');
  addHit(44, 124, 132, 150, 'warden-face');
  drawEnergy(warden, 34, 330, 'WARDEN ENERGY');
  drawDeckPile(warden, 902, 132, 'thorn');
  text(ctx, 'WARDEN', 929, 118, 10, PALETTE.muted, 'center', '700', 'Verdana, sans-serif');

  drawPortrait(ctx, 'player', 110, 618, 56, player.life, player.maxLife);
  text(ctx, 'YOU · TIDE-CALLER', 110, 710, 13, PALETTE.parchment, 'center', '700', 'Verdana, sans-serif');
  text(ctx, 'Ember & Tide', 110, 728, 11.5, PALETTE.muted, 'center', '600', 'Verdana, sans-serif');
  drawEnergy(player, 34, 492, 'YOUR ENERGY');
  drawDeckPile(player, 902, 592, 'tide');
  text(ctx, 'YOURS', 929, 578, 10, PALETTE.muted, 'center', '700', 'Verdana, sans-serif');

  // Boards.
  const selectedCard = game.selectedHand !== null ? player.hand[game.selectedHand] : null;
  const targets = game.selectedAttacker !== null
    ? legalTargets(player, warden)
    : { creatures: [], face: false };
  for (let lane = 0; lane < RULES.lanes; lane += 1) {
    drawSlot(lane, 'warden', false);
    const foe = warden.board[lane];
    if (foe) {
      const targetable = targets.creatures.includes(lane)
        || (selectedCard && spellNeedsTarget(selectedCard));
      drawBoardCreature(foe, lane, 'warden', { targetable, dimmed: game.selectedAttacker !== null && !targets.creatures.includes(lane) });
    }
  }
  for (let lane = 0; lane < RULES.lanes; lane += 1) {
    const canPlayHere = selectedCard && selectedCard.kind === 'creature' && !player.board[lane];
    drawSlot(lane, 'player', Boolean(canPlayHere));
    if (canPlayHere) {
      addHit(BOARD.laneCenters[lane] - BOARD.slotW / 2, BOARD.playerY - 8, BOARD.slotW, BOARD.slotH, 'lane', { lane });
    }
    const own = player.board[lane];
    if (own) drawBoardCreature(own, lane, 'player', { selected: game.selectedAttacker === lane });
  }

  // Message ribbon between the board and the hand.
  drawPanel(ctx, 252, 518, 566, 36, 0.85);
  let messageSize = 14.5;
  ctx.font = `600 ${messageSize}px Georgia, serif`;
  while (ctx.measureText(game.message).width > 546 && messageSize > 10) {
    messageSize -= 0.5;
    ctx.font = `600 ${messageSize}px Georgia, serif`;
  }
  text(ctx, game.message, 535, 537, messageSize, PALETTE.parchment, 'center', '600');

  drawSidePanel();

  // Player hand.
  const { spacing, startX } = handLayout();
  player.hand.forEach((card, index) => {
    const x = startX + index * spacing;
    const hovered = mouse.x >= x && mouse.x <= x + HAND.cardW && mouse.y >= HAND.y && mouse.y <= HAND.y + HAND.cardH;
    const lift = game.selectedHand === index ? -26 : hovered && game.turn === 'player' ? -12 : 0;
    drawCard(ctx, card, x, HAND.y + lift, HAND.cardW, HAND.cardH, {
      selected: game.selectedHand === index,
      playable: game.turn === 'player' && canAfford(player, card),
      dimmed: !canAfford(player, card),
    });
    text(ctx, String(index + 1), x + HAND.cardW / 2, HAND.y + HAND.cardH + 14 + lift, 11, PALETTE.muted, 'center', '700', 'Verdana, sans-serif');
    addHit(x, HAND.y + lift, HAND.cardW, HAND.cardH, 'hand', { index });
  });
  if (player.hand.length === 0) {
    text(ctx, 'Your hand is empty — end the turn and draw.', 535, HAND.y + 80, 16, PALETTE.muted, 'center', '600');
  }

  // Controls.
  const endRect = { x: 1018, y: 540, w: 224, h: 58 };
  drawButton(ctx, endRect, game.turn === 'player' ? 'End Turn (Space)' : 'Warden is moving...', {
    primary: game.turn === 'player',
    disabled: game.turn !== 'player',
    hover: mouse.x >= endRect.x && mouse.x <= endRect.x + endRect.w && mouse.y >= endRect.y && mouse.y <= endRect.y + endRect.h,
    size: 18,
  });
  addHit(endRect.x, endRect.y, endRect.w, endRect.h, 'end-turn');
  const helpRect = { x: 1018, y: 612, w: 106, h: 44 };
  const muteRect = { x: 1136, y: 612, w: 106, h: 44 };
  drawButton(ctx, helpRect, 'Help (H)', { size: 15 });
  drawButton(ctx, muteRect, isMuted() ? 'Unmute (M)' : 'Mute (M)', { size: 15 });
  addHit(helpRect.x, helpRect.y, helpRect.w, helpRect.h, 'help');
  addHit(muteRect.x, muteRect.y, muteRect.w, muteRect.h, 'mute');
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  wrapText(ctx, 'Click a card, then a lane or target. Click a READY creature to strike. Guards must be answered first.', 1018, 682, 224, 16, 4);
}

function heroCards() {
  return ['phoenix-adept', 'leviathan-calf', 'comet-knight', 'elder-oak', 'magma-brute']
    .map((id) => instantiate(CARD_BY_ID.get(id)));
}

function drawTitle() {
  text(ctx, 'ASHEN TIDE', 640, 108, 84, PALETTE.goldBright, 'center', '700');
  text(ctx, 'A DUEL OF EMBER & TIDE', 640, 162, 20, PALETTE.parchment, 'center', '700', 'Verdana, sans-serif');
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.fillText('Outwit the Cinder Warden at the lantern table — three lanes, four suits, one turning wheel.', 640, 194);

  const cards = heroCards();
  cards.forEach((card, i) => {
    const angle = (i - 2) * 0.09;
    const x = 640 + (i - 2) * 158 - 72;
    const y = 232 + Math.abs(i - 2) * 16;
    ctx.save();
    ctx.translate(x + 72, y + 100);
    ctx.rotate(angle);
    ctx.translate(-72, -100);
    drawCard(ctx, card, 0, 0, 144, 200, { playable: i === 2 });
    ctx.restore();
  });

  drawPanel(ctx, 150, 486, 980, 118);
  const columns = [
    ['1 · PLAY', 'Spend growing energy to place creatures in three lanes and cast spells.'],
    ['2 · TURN THE WHEEL', 'Ember burns Thorn, Thorn drinks Tide, Tide quenches Ember: +1 damage with the edge.'],
    ['3 · STRIKE', 'Ready creatures hit foes or the Warden. Guards must be answered first. First to zero life falls.'],
  ];
  columns.forEach(([title, body], i) => {
    const x = 186 + i * 322;
    text(ctx, title, x, 516, 15, PALETTE.goldBright, 'left', '700', 'Verdana, sans-serif');
    ctx.font = '600 14px Verdana, sans-serif';
    ctx.fillStyle = PALETTE.parchment;
    ctx.textAlign = 'left';
    wrapText(ctx, body, x, 544, 292, 19, 3);
  });

  DIFFICULTIES.forEach((difficulty, i) => {
    const rect = { x: 330 + i * 216, y: 626, w: 196, h: 52 };
    const active = game.difficulty.id === difficulty.id;
    drawButton(ctx, rect, `${difficulty.name} · ${difficulty.wardenLife} life`, {
      primary: active,
      size: 16,
      hover: mouse.x >= rect.x && mouse.x <= rect.x + rect.w && mouse.y >= rect.y && mouse.y <= rect.y + rect.h,
    });
    addHit(rect.x, rect.y, rect.w, rect.h, 'difficulty', { index: i });
  });
  text(ctx, game.difficulty.blurb, 640, 696, 14, PALETTE.muted, 'center', '600', 'Verdana, sans-serif');
  const startRect = { x: 500, y: 716, w: 280, h: 60 };
  drawButton(ctx, startRect, 'Begin the Duel', {
    primary: true,
    size: 22,
    hover: mouse.x >= startRect.x && mouse.x <= startRect.x + startRect.w && mouse.y >= startRect.y && mouse.y <= startRect.y + startRect.h,
  });
  addHit(startRect.x, startRect.y, startRect.w, startRect.h, 'start');
}

function drawOver() {
  const won = game.result === 'win';
  const drew = game.result === 'draw';
  drawPortrait(ctx, won ? 'player' : 'warden', 640, 196, 82,
    won ? game.player.life : game.warden.life,
    won ? game.player.maxLife : game.warden.maxLife);
  text(
    ctx,
    drew ? 'THE TIDE TAKES BOTH' : won ? 'VICTORY AT THE LANTERN TABLE' : 'THE WARDEN PREVAILS',
    640, 330, 46,
    won ? PALETTE.goldBright : PALETTE.danger,
    'center', '700',
  );
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.fillText(
    drew
      ? 'Both duelists fall as the last lantern gutters.'
      : won
        ? 'The Cinder Warden bows, and the tide goes out carrying embers.'
        : 'Thorn and starlight close over the table. Shuffle, and try the wheel again.',
    640, 368,
  );

  drawPanel(ctx, 360, 402, 560, 196);
  const rows = [
    ['Rounds fought', String(game.round)],
    ['Your life / Warden life', `${Math.max(0, game.player.life)} / ${Math.max(0, game.warden.life)}`],
    ['Cards you played', String(game.player.stats.played)],
    ['Damage you dealt', String(game.player.stats.damageDealt)],
    ['Creatures you lost', String(game.player.stats.creaturesLost)],
    ['Spells you cast', String(game.player.stats.spellsCast)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 434 + i * 28;
    text(ctx, label, 404, y, 15, PALETTE.muted, 'left', '600', 'Verdana, sans-serif');
    text(ctx, value, 876, y, 16, PALETTE.parchment, 'right', '700', 'Verdana, sans-serif');
  });

  const cards = heroCards().slice(0, 3);
  cards.forEach((card, i) => {
    ctx.save();
    ctx.translate(150 + i * 86, 470);
    ctx.rotate((i - 1) * 0.12);
    drawCard(ctx, card, -52, -72, 104, 144, {});
    ctx.restore();
    ctx.save();
    ctx.translate(1130 - i * 86, 470);
    ctx.rotate((1 - i) * 0.12);
    drawCardBack(ctx, -52, -72, 104, 144, i % 2 ? 'thorn' : 'star');
    ctx.restore();
  });

  const rematchRect = { x: 430, y: 632, w: 200, h: 56 };
  const titleRect = { x: 650, y: 632, w: 200, h: 56 };
  drawButton(ctx, rematchRect, 'Duel Again', { primary: true, size: 19 });
  drawButton(ctx, titleRect, 'Title Screen', { size: 19 });
  addHit(rematchRect.x, rematchRect.y, rematchRect.w, rematchRect.h, 'rematch');
  addHit(titleRect.x, titleRect.y, titleRect.w, titleRect.h, 'title');
  text(ctx, `Difficulty: ${game.difficulty.name} · seed ${game.seed}`, 640, 718, 13, PALETTE.muted, 'center', '600', 'Verdana, sans-serif');
}

function drawHelp() {
  ctx.fillStyle = 'rgba(10,6,24,0.72)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  drawPanel(ctx, 300, 92, 680, 616, 0.97);
  text(ctx, 'HOW TO DUEL', 640, 138, 34, PALETTE.goldBright, 'center', '700');
  drawWheel(430, 232, 52);
  ctx.font = '600 15px Verdana, sans-serif';
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'left';
  const lines = [
    'Ember burns Thorn, Thorn drinks Tide, Tide quenches Ember.',
    'With the edge your creature deals +1; against it, -1.',
    'Star cards never gain or suffer the edge.',
    '',
    'Each round your energy refills and grows (3, 4, 5 ... up to 8)',
    'and you draw a card. Play creatures into the three lanes,',
    'cast spells, then strike with every READY creature.',
    '',
    'A creature waits a round before striking, unless it is Swift.',
    'Guard creatures must be struck before the duelist behind them.',
    'Pierce spills excess damage onto the duelist. Ward blunts 1.',
    'When a deck runs out, fatigue bites harder every round.',
    '',
    'Mouse: click a card, then a lane or target.',
    'Keys: 1-8 hand · Q/W/E lanes · F strike Warden · Space end turn.',
  ];
  lines.forEach((line, i) => {
    if (line) ctx.fillText(line, 356, 322 + i * 23);
  });
  const closeRect = { x: 540, y: 640, w: 200, h: 48 };
  drawButton(ctx, closeRect, 'Back to the Duel', { primary: true, size: 17 });
  addHit(closeRect.x, closeRect.y, closeRect.w, closeRect.h, 'help');
}

function drawFx(dt) {
  for (const particle of particles) {
    const alpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const item of floaters) {
    const alpha = Math.max(0, 1 - item.age / 1.15);
    ctx.globalAlpha = alpha;
    text(ctx, item.value, item.x, item.y - item.age * 42, 24, item.color, 'center', '700', 'Verdana, sans-serif');
  }
  ctx.globalAlpha = 1;
  void dt;
}

function render() {
  hitRegions = [];
  ctx.save();
  if (game.shake > 0 && !shotMode) {
    const mag = game.shake * 18;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawRoom(ctx, clock, motes);
  if (game.screen === 'title') drawTitle();
  else if (game.screen === 'battle') drawBattle();
  else if (game.screen === 'over') drawOver();
  drawFx(0);
  if (game.help) drawHelp();
  ctx.restore();
}

function update(dt) {
  if (!shotMode) clock += dt;
  for (const mote of motes) {
    mote.y -= mote.speed * dt;
    mote.x += Math.sin(clock + mote.y * 0.02) * 6 * dt;
    if (mote.y < -6) {
      mote.y = STAGE.height + 6;
      mote.x = Math.random() * STAGE.width;
    }
  }
  particles = particles.filter((particle) => {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 190 * dt;
    return particle.age < particle.life;
  });
  floaters = floaters.filter((item) => {
    item.age += dt;
    return item.age < 1.15;
  });
  for (const [uid, state] of lunges) {
    state.age += dt;
    if (state.age > 0.45) lunges.delete(uid);
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
  if (game.screen === 'battle' && game.turn === 'warden' && !game.result && !shotMode) {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) wardenStep();
  }
  if (game.result && game.screen === 'battle') {
    game.overTimer -= dt;
    if (game.overTimer <= 0) game.screen = 'over';
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(shotMode ? 0 : dt);
  render();
  requestAnimationFrame(frame);
}

// ---- composed screenshot positions -----------------------------------
// Each position is a real game state, built with the same constructors
// and rules as live play, then rendered by the same painters.

function place(side, id, lane, opts = {}) {
  const card = instantiate(CARD_BY_ID.get(id));
  card.damage = opts.damage ?? 0;
  card.ready = Boolean(opts.ready);
  card.frozen = opts.frozen ?? 0;
  if (opts.buff) {
    card.power += opts.buff;
    card.health += opts.buff;
  }
  side.board[lane] = card;
  return card;
}

function composeShot() {
  if (shotMode === 'title') {
    game.screen = 'title';
    return;
  }
  startDuel(DIFFICULTIES[1], baseSeed);
  if (shotMode === 'battle') {
    game.round = 5;
    game.player.life = 22;
    game.warden.life = 19;
    game.player.energy = 5;
    game.player.maxEnergy = 7;
    game.warden.energy = 2;
    game.warden.maxEnergy = 7;
    game.player.hand = ['emberfall', 'reef-sprite', 'phoenix-adept', 'undertow', 'ash-hound']
      .map((id) => instantiate(CARD_BY_ID.get(id)));
    game.warden.hand = ['thorn-duelist', 'starlight-mend', 'mossback', 'comet-knight']
      .map((id) => instantiate(CARD_BY_ID.get(id)));
    place(game.warden, 'mossback', 0, { damage: 2 });
    place(game.warden, 'thorn-duelist', 1, { damage: 1 });
    place(game.warden, 'starling', 2, { ready: true });
    place(game.player, 'tide-lancer', 0, { ready: true });
    place(game.player, 'magma-brute', 1, { ready: true, damage: 1 });
    place(game.player, 'cinder-imp', 2, { ready: true });
    game.selectedAttacker = 1;
    game.log = [
      'Round 5 — your move. Energy 5.',
      'Warden plays Starling.',
      'Magma Brute strikes Mossback for 4.',
      'You play Tide Lancer (3 energy).',
      'Thorn Duelist strikes you for 4.',
    ];
    setMessage('Magma Brute ready — Ember burns Thorn: strike the Duelist for 6, Pierce spills over.');
    return;
  }
  if (shotMode === 'victory' || shotMode === 'defeat') {
    const won = shotMode === 'victory';
    game.round = won ? 9 : 11;
    game.player.life = won ? 14 : 0;
    game.warden.life = won ? 0 : 11;
    game.player.stats = { played: 13, damageDealt: 34, creaturesLost: 5, spellsCast: 4 };
    game.result = won ? 'win' : 'loss';
    game.screen = 'over';
  }
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / STAGE.width, window.innerHeight / STAGE.height);
  canvas.style.width = `${Math.floor(STAGE.width * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE.height * scale)}px`;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();
if (shotMode) composeShot();
render();
requestAnimationFrame(frame);

// Exposed for the headless logic tests and curious players in devtools.
window.__ashenTide = {
  game,
  startDuel,
  wardenStep,
  endPlayerTurn,
  boardCreatures,
  healthLeft,
  SUIT_ORDER,
};
