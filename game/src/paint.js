// Ashen Tide — all painting. Cards, portraits, the lantern table and the
// title art are drawn from code on one canvas: gradients, silhouettes and
// glyphs, no image assets. The same painters render the live game and
// the composed screenshot positions, so a screenshot is the real game.

import { ABILITIES, PALETTE, STAGE, SUITS } from './config.js';
import { healthLeft } from './deck.js';

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function text(ctx, value, x, y, size, color, align = 'left', weight = '600', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function wrapText(ctx, value, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((entry, i) => {
    ctx.fillText(entry, x, y + i * lineHeight);
  });
  return Math.min(lines.length, maxLines);
}

// The suit glyphs: a flame, a wave, a leaf and a four-point star, drawn
// as paths so they stay crisp at any card size.
export function suitGlyph(ctx, suit, cx, cy, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.translate(cx, cy);
  const s = size;
  ctx.beginPath();
  if (suit === 'ember') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.7, s * 0.45, 0, s);
    ctx.bezierCurveTo(-s * 0.7, s * 0.45, -s * 0.75, -s * 0.25, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.25);
    ctx.bezierCurveTo(s * 0.35, s * 0.2, s * 0.3, s * 0.6, 0, s * 0.8);
    ctx.bezierCurveTo(-s * 0.3, s * 0.6, -s * 0.35, s * 0.2, 0, -s * 0.25);
    ctx.fill();
  } else if (suit === 'tide') {
    ctx.lineWidth = s * 0.34;
    ctx.lineCap = 'round';
    for (const dy of [-s * 0.45, s * 0.35]) {
      ctx.beginPath();
      ctx.moveTo(-s, dy);
      ctx.bezierCurveTo(-s * 0.4, dy - s * 0.7, s * 0.4, dy + s * 0.7, s, dy);
      ctx.stroke();
    }
  } else if (suit === 'thorn') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.8, s * 0.7, 0, s);
    ctx.bezierCurveTo(-s * 0.8, s * 0.7, -s * 0.9, -s * 0.5, 0, -s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,25,0.65)';
    ctx.lineWidth = s * 0.16;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.8);
    ctx.lineTo(0, s * 0.85);
    ctx.stroke();
  } else {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI) / 4;
      const radius = i % 2 === 0 ? s : s * 0.34;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function ellipse(ctx, cx, cy, rx, ry, color, rotation = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fill();
}

function triangle(ctx, x1, y1, x2, y2, x3, y3, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
}

// A procedural portrait per card: a deep suit-coloured sky, a moon or
// sun disc, layered hills, and a silhouette creature built from a small
// kit of shapes (ears, horns, wings, fins, a shell, a canopy...).
export function cardArt(ctx, card, x, y, w, h) {
  const suit = SUITS[card.suit];
  ctx.save();
  roundRect(ctx, x, y, w, h, 8);
  ctx.clip();
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, suit.deep);
  sky.addColorStop(1, PALETTE.ink);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  // Stars / embers / spores depending on the suit.
  ctx.fillStyle = 'rgba(255,246,220,0.8)';
  for (let i = 0; i < 22; i += 1) {
    const px = x + ((i * 47 + card.name.length * 13) % Math.max(1, w - 8)) + 4;
    const py = y + ((i * 29 + 7) % Math.max(1, h * 0.62)) + 3;
    ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 16;
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.globalAlpha = 1;
  ellipse(ctx, x + w * 0.78, y + h * 0.24, w * 0.13, w * 0.13, 'rgba(255,233,184,0.92)');
  ellipse(ctx, x + w * 0.74, y + h * 0.21, w * 0.11, w * 0.11, suit.deep);
  // Hills.
  ctx.fillStyle = 'rgba(10,6,24,0.55)';
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.62, x + w * 0.62, y + h * 0.86);
  ctx.quadraticCurveTo(x + w * 0.85, y + h * 0.7, x + w, y + h * 0.88);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  const cx = x + w / 2;
  const cy = y + h * 0.58;
  const u = w / 100;
  const body = '#140d26';
  const rim = suit.color;
  const art = card.art;

  if (art === 'meteor' || art === 'nova') {
    ellipse(ctx, cx, cy - 8 * u, 17 * u, 17 * u, rim);
    ellipse(ctx, cx, cy - 8 * u, 10 * u, 10 * u, '#fff3cf');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3 * u;
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 22 * u, cy - 8 * u + Math.sin(a) * 22 * u);
      ctx.lineTo(cx + Math.cos(a) * 34 * u, cy - 8 * u + Math.sin(a) * 34 * u);
      ctx.stroke();
    }
  } else if (art === 'wave' || art === 'gust') {
    ctx.strokeStyle = rim;
    ctx.lineCap = 'round';
    for (let row = 0; row < 3; row += 1) {
      ctx.lineWidth = (5 - row) * u;
      ctx.beginPath();
      const baseY = cy - 14 * u + row * 15 * u;
      ctx.moveTo(x + 12 * u, baseY);
      ctx.bezierCurveTo(cx - 18 * u, baseY - 18 * u, cx + 18 * u, baseY + 18 * u, x + w - 12 * u, baseY - 6 * u);
      ctx.stroke();
    }
    ellipse(ctx, cx + 22 * u, cy - 22 * u, 5 * u, 5 * u, '#ffffff');
  } else if (art === 'bloom' || art === 'moon') {
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      ellipse(ctx, cx + Math.cos(a) * 16 * u, cy - 6 * u + Math.sin(a) * 16 * u, 13 * u, 8 * u, rim, a);
    }
    ellipse(ctx, cx, cy - 6 * u, 9 * u, 9 * u, '#fff3cf');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 4 * u);
    ctx.quadraticCurveTo(cx - 6 * u, cy + 22 * u, cx, y + h);
    ctx.stroke();
  } else {
    // Creature silhouette: body, head, then the telling accessories.
    const winged = ['phoenix', 'bird', 'sprite', 'imp'].includes(art);
    if (winged) {
      triangle(ctx, cx - 8 * u, cy - 6 * u, cx - 42 * u, cy - 30 * u, cx - 34 * u, cy + 8 * u, body);
      triangle(ctx, cx + 8 * u, cy - 6 * u, cx + 42 * u, cy - 30 * u, cx + 34 * u, cy + 8 * u, body);
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.6 * u;
      ctx.beginPath();
      ctx.moveTo(cx - 42 * u, cy - 30 * u);
      ctx.lineTo(cx - 34 * u, cy + 8 * u);
      ctx.moveTo(cx + 42 * u, cy - 30 * u);
      ctx.lineTo(cx + 34 * u, cy + 8 * u);
      ctx.stroke();
    }
    if (art === 'turtle' || art === 'leviathan') {
      ellipse(ctx, cx, cy + 4 * u, 34 * u, 20 * u, body);
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4 * u, 34 * u, 20 * u, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ellipse(ctx, cx + 38 * u, cy - 2 * u, 9 * u, 8 * u, body);
      triangle(ctx, cx - 30 * u, cy - 8 * u, cx - 46 * u, cy - 26 * u, cx - 20 * u, cy - 2 * u, body);
    } else if (art === 'oak') {
      ctx.fillStyle = body;
      ctx.fillRect(cx - 6 * u, cy - 4 * u, 12 * u, 34 * u);
      ellipse(ctx, cx, cy - 22 * u, 30 * u, 22 * u, body);
      ellipse(ctx, cx - 24 * u, cy - 10 * u, 18 * u, 14 * u, body);
      ellipse(ctx, cx + 24 * u, cy - 10 * u, 18 * u, 14 * u, body);
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.6 * u;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 22 * u, 30 * u, 22 * u, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    } else if (art === 'hound') {
      ellipse(ctx, cx, cy + 6 * u, 30 * u, 15 * u, body);
      ellipse(ctx, cx + 30 * u, cy - 8 * u, 12 * u, 10 * u, body);
      triangle(ctx, cx + 24 * u, cy - 16 * u, cx + 20 * u, cy - 30 * u, cx + 32 * u, cy - 18 * u, body);
      triangle(ctx, cx - 28 * u, cy, cx - 44 * u, cy - 18 * u, cx - 24 * u, cy + 10 * u, body);
      ctx.fillStyle = body;
      ctx.fillRect(cx - 22 * u, cy + 14 * u, 7 * u, 18 * u);
      ctx.fillRect(cx + 14 * u, cy + 14 * u, 7 * u, 18 * u);
    } else {
      // Upright figures: imp, brute, lancer, squire, duelist, oracle,
      // knight, sprite, phoenix, bird.
      ellipse(ctx, cx, cy + 14 * u, 17 * u, 22 * u, body);
      ellipse(ctx, cx, cy - 16 * u, 13 * u, 13 * u, body);
      if (art === 'imp' || art === 'brute') {
        triangle(ctx, cx - 11 * u, cy - 24 * u, cx - 22 * u, cy - 40 * u, cx - 4 * u, cy - 28 * u, body);
        triangle(ctx, cx + 11 * u, cy - 24 * u, cx + 22 * u, cy - 40 * u, cx + 4 * u, cy - 28 * u, body);
      }
      if (art === 'bird' || art === 'phoenix') {
        triangle(ctx, cx + 10 * u, cy - 18 * u, cx + 26 * u, cy - 13 * u, cx + 10 * u, cy - 9 * u, rim);
        triangle(ctx, cx - 6 * u, cy + 30 * u, cx - 20 * u, cy + 46 * u, cx + 4 * u, cy + 34 * u, body);
        triangle(ctx, cx + 6 * u, cy + 30 * u, cx + 20 * u, cy + 46 * u, cx - 4 * u, cy + 34 * u, body);
      }
      if (art === 'lancer' || art === 'knight' || art === 'duelist') {
        ctx.strokeStyle = '#e9e2ff';
        ctx.lineWidth = 3 * u;
        ctx.beginPath();
        ctx.moveTo(cx + 18 * u, cy + 26 * u);
        ctx.lineTo(cx + 34 * u, cy - 34 * u);
        ctx.stroke();
        triangle(ctx, cx + 34 * u, cy - 42 * u, cx + 29 * u, cy - 28 * u, cx + 39 * u, cy - 28 * u, '#e9e2ff');
        triangle(ctx, cx - 12 * u, cy - 26 * u, cx, cy - 44 * u, cx + 12 * u, cy - 26 * u, rim);
      }
      if (art === 'squire' || art === 'knight') {
        ctx.fillStyle = rim;
        ctx.beginPath();
        ctx.moveTo(cx - 30 * u, cy - 8 * u);
        ctx.lineTo(cx - 12 * u, cy - 8 * u);
        ctx.lineTo(cx - 12 * u, cy + 16 * u);
        ctx.quadraticCurveTo(cx - 21 * u, cy + 28 * u, cx - 30 * u, cy + 16 * u);
        ctx.closePath();
        ctx.fill();
      }
      if (art === 'oracle' || art === 'sprite') {
        ellipse(ctx, cx, cy - 34 * u, 15 * u, 5 * u, 'rgba(255,240,200,0.9)');
        ellipse(ctx, cx + 24 * u, cy + 2 * u, 7 * u, 7 * u, rim);
        ellipse(ctx, cx + 24 * u, cy + 2 * u, 3.5 * u, 3.5 * u, '#fff3cf');
      }
    }
    // Eyes: two lantern dots.
    ellipse(ctx, cx - 5 * u, cy - 17 * u, 1.9 * u, 2.4 * u, PALETTE.goldBright);
    ellipse(ctx, cx + 5 * u, cy - 17 * u, 1.9 * u, 2.4 * u, PALETTE.goldBright);
  }
  ctx.restore();
}

// One card face. Options: selected (gold lift ring), playable (soft
// glow), dimmed (cannot afford / exhausted), faceDown handled elsewhere,
// exhausted (grey wash + "spent"), frozen (ice wash).
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const suit = SUITS[card.suit];
  ctx.save();
  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x + 3, y + 6, w, h, 12);
    ctx.fill();
  }
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, PALETTE.parchment);
  body.addColorStop(1, '#e7d3ac');
  ctx.fillStyle = body;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = opts.selected ? PALETTE.goldBright : suit.deep;
  ctx.lineWidth = opts.selected ? 4 : 2.5;
  ctx.stroke();
  if (opts.playable && !opts.selected) {
    ctx.strokeStyle = 'rgba(255,217,122,0.75)';
    ctx.lineWidth = 2;
    roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 14);
    ctx.stroke();
  }
  // Header band in the suit colour, with the cost gem.
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = suit.deep;
  ctx.fillRect(x, y, w, h * 0.155);
  ctx.fillStyle = suit.color;
  ctx.fillRect(x, y + h * 0.155, w, 3);
  ctx.restore();
  ellipse(ctx, x + 17, y + 17, 14, 14, PALETTE.ink);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 17, y + 17, 14, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, String(card.cost), x + 17, y + 18, 17, PALETTE.goldBright, 'center', '700');
  // Shrink the name until it fits between the cost gem and the glyph.
  let nameSize = Math.min(15, w * 0.115);
  ctx.font = `700 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(card.name).width > w - 66 && nameSize > 9) {
    nameSize -= 0.5;
    ctx.font = `700 ${nameSize}px Georgia, serif`;
  }
  text(ctx, card.name, x + 36, y + 18, nameSize, '#fff8e7', 'left', '700');
  suitGlyph(ctx, card.suit, x + w - 15, y + 17, 8, '#fff8e7');

  cardArt(ctx, card, x + 8, y + h * 0.185, w - 16, h * 0.40);

  const typeLine = card.kind === 'creature'
    ? `${suit.name} creature`
    : `${suit.name} spell`;
  text(ctx, typeLine.toUpperCase(), x + w / 2, y + h * 0.625, 10.5, suit.deep, 'center', '700', 'Verdana, sans-serif');

  ctx.fillStyle = '#3a2a18';
  ctx.font = '600 11.5px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rules = card.kind === 'spell'
    ? card.text
    : (card.ability ? ABILITIES[card.ability] : 'No ability — honest numbers.');
  wrapText(ctx, rules, x + w / 2, y + h * 0.685, w - 16, 14, 3);

  // Flavour sits in the narrow column between the power/health badges
  // (spells have only the centre badge, so theirs runs wider).
  ctx.fillStyle = 'rgba(90,64,32,0.85)';
  ctx.font = 'italic 9.5px Georgia, serif';
  if (card.kind === 'creature') {
    wrapText(ctx, card.flavour, x + w / 2, y + h * 0.845, w - 78, 11.5, 3);
  } else {
    wrapText(ctx, card.flavour, x + w / 2, y + h * 0.82, w - 28, 11.5, 2);
  }

  if (card.kind === 'creature') {
    // Power (sword side, left) and remaining health (right).
    const hurt = card.damage > 0;
    ellipse(ctx, x + 18, y + h - 18, 15, 15, '#8a5a12');
    text(ctx, String(card.power), x + 18, y + h - 17, 16, '#fff8e7', 'center', '700');
    text(ctx, 'PWR', x + 18, y + h - 34, 7.5, '#8a5a12', 'center', '700', 'Verdana, sans-serif');
    ellipse(ctx, x + w - 18, y + h - 18, 15, 15, hurt ? PALETTE.danger : '#2e7d32');
    text(ctx, String(Math.max(0, healthLeft(card))), x + w - 18, y + h - 17, 16, '#fff8e7', 'center', '700');
    text(ctx, 'HP', x + w - 18, y + h - 34, 7.5, hurt ? PALETTE.danger : '#2e7d32', 'center', '700', 'Verdana, sans-serif');
  } else {
    ellipse(ctx, x + w / 2, y + h - 18, 15, 15, suit.deep);
    suitGlyph(ctx, card.suit, x + w / 2, y + h - 18, 9, '#fff8e7');
  }

  if (opts.dimmed) {
    ctx.fillStyle = 'rgba(23,17,38,0.45)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
  }
  if (opts.frozen) {
    ctx.fillStyle = 'rgba(140,220,255,0.35)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    text(ctx, 'FROZEN', x + w / 2, y + h * 0.5, 15, '#eaf9ff', 'center', '700', 'Verdana, sans-serif');
  }
  if (opts.exhausted) {
    text(ctx, 'SPENT', x + w / 2, y + 12, 10, PALETTE.parchmentDim, 'center', '700', 'Verdana, sans-serif');
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h, suit = 'star') {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x + 3, y + 6, w, h, 12);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#3b2a63');
  grad.addColorStop(1, '#1c1233');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232,182,76,0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 9);
  ctx.stroke();
  suitGlyph(ctx, suit, x + w / 2, y + h / 2 - (w >= 70 ? 8 : 0), Math.min(w, h) * 0.24, PALETTE.gold);
  if (w >= 70) {
    text(ctx, 'ASHEN TIDE', x + w / 2, y + h / 2 + h * 0.26, 11, PALETTE.parchmentDim, 'center', '700', 'Verdana, sans-serif');
  }
  ctx.restore();
}

// The room: deep violet walls, hanging lanterns, a felt table with a
// gold-rimmed duelling circle, drifting ember motes.
export function drawRoom(ctx, time, motes) {
  const { width, height } = STAGE;
  const wall = ctx.createLinearGradient(0, 0, 0, height);
  wall.addColorStop(0, '#241743');
  wall.addColorStop(0.55, PALETTE.deep);
  wall.addColorStop(1, PALETTE.ink);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, height);
  // Lanterns.
  for (let i = 0; i < 7; i += 1) {
    const lx = 90 + i * 185;
    const sway = Math.sin(time * 0.7 + i * 1.7) * 6;
    const ly = 44 + (i % 2) * 26;
    ctx.strokeStyle = 'rgba(232,182,76,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx + sway, ly - 16);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx + sway, ly, 2, lx + sway, ly, 64);
    glow.addColorStop(0, 'rgba(255,196,86,0.5)');
    glow.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx + sway - 64, ly - 64, 128, 128);
    ellipse(ctx, lx + sway, ly, 13, 17, '#ffca6a');
    ellipse(ctx, lx + sway, ly, 8, 12, '#fff0c4');
    ctx.fillStyle = '#5a3d10';
    ctx.fillRect(lx + sway - 9, ly - 20, 18, 5);
    ctx.fillRect(lx + sway - 9, ly + 15, 18, 5);
  }
  // Table.
  const table = ctx.createRadialGradient(width / 2, height * 0.52, 120, width / 2, height * 0.52, 760);
  table.addColorStop(0, '#46317a');
  table.addColorStop(0.7, PALETTE.felt);
  table.addColorStop(1, '#20143d');
  ctx.fillStyle = table;
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.54, 640, 400, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232,182,76,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.54, 612, 376, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Ember motes.
  for (const mote of motes) {
    ctx.globalAlpha = mote.alpha;
    ellipse(ctx, mote.x, mote.y, mote.r, mote.r, mote.color);
  }
  ctx.globalAlpha = 1;
}

export function drawButton(ctx, rect, label, opts = {}) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(ctx, x + 2, y + 4, w, h, 12);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (opts.primary) {
    grad.addColorStop(0, '#f2c14e');
    grad.addColorStop(1, '#c98a1d');
  } else if (opts.disabled) {
    grad.addColorStop(0, '#4a3d6e');
    grad.addColorStop(1, '#372b55');
  } else {
    grad.addColorStop(0, '#54408c');
    grad.addColorStop(1, '#3b2a63');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = opts.hover && !opts.disabled ? PALETTE.goldBright : 'rgba(232,182,76,0.7)';
  ctx.lineWidth = opts.hover && !opts.disabled ? 3 : 2;
  ctx.stroke();
  text(
    ctx,
    label,
    x + w / 2,
    y + h / 2 + 1,
    opts.size ?? 17,
    opts.primary ? '#2a1a05' : (opts.disabled ? PALETTE.muted : '#fff8e7'),
    'center',
    '700',
  );
  ctx.restore();
}

export function drawPanel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.save();
  ctx.fillStyle = `rgba(24,16,44,${alpha})`;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// A duelist portrait medallion: the player is a hooded tide-caller, the
// Warden a thorn-crowned keeper. Drawn once per frame from shapes.
export function drawPortrait(ctx, who, cx, cy, r, life, maxLife) {
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.5);
  glow.addColorStop(0, who === 'warden' ? 'rgba(126,217,87,0.35)' : 'rgba(62,198,216,0.35)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const sky = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  sky.addColorStop(0, who === 'warden' ? '#1d4023' : '#123a52');
  sky.addColorStop(1, PALETTE.ink);
  ctx.fillStyle = sky;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  // Shoulders and hood / crown.
  ellipse(ctx, cx, cy + r * 0.95, r * 0.78, r * 0.62, '#140d26');
  ellipse(ctx, cx, cy - r * 0.08, r * 0.52, r * 0.6, '#1e1436');
  ellipse(ctx, cx, cy - r * 0.02, r * 0.36, r * 0.44, '#e8c39a');
  if (who === 'warden') {
    for (let i = -2; i <= 2; i += 1) {
      triangle(
        ctx,
        cx + i * r * 0.22 - r * 0.09, cy - r * 0.52,
        cx + i * r * 0.26, cy - r * (0.95 - Math.abs(i) * 0.1),
        cx + i * r * 0.22 + r * 0.09, cy - r * 0.52,
        PALETTE.thornDeep,
      );
    }
    ellipse(ctx, cx - r * 0.14, cy - r * 0.06, r * 0.05, r * 0.07, '#20301a');
    ellipse(ctx, cx + r * 0.14, cy - r * 0.06, r * 0.05, r * 0.07, '#20301a');
    ctx.strokeStyle = '#7a4a2b';
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.3, r * 0.16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.strokeStyle = PALETTE.tide;
    ctx.lineWidth = r * 0.09;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.08, r * 0.5, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ellipse(ctx, cx - r * 0.14, cy - r * 0.06, r * 0.05, r * 0.07, '#20303a');
    ellipse(ctx, cx + r * 0.14, cy - r * 0.06, r * 0.05, r * 0.07, '#20303a');
    ctx.strokeStyle = '#7a4a2b';
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.14, r * 0.16, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    suitGlyph(ctx, 'ember', cx + r * 0.52, cy + r * 0.42, r * 0.16, PALETTE.ember);
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Life heart badge.
  ellipse(ctx, cx + r * 0.78, cy + r * 0.78, r * 0.42, r * 0.42, life <= 8 ? PALETTE.danger : '#8c1d2f');
  ctx.strokeStyle = '#fff8e7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx + r * 0.78, cy + r * 0.78, r * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, String(Math.max(0, life)), cx + r * 0.78, cy + r * 0.8, r * 0.52, '#fff8e7', 'center', '700');
  // Life bar under the medallion.
  const bw = r * 2.1;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, cx - bw / 2, cy + r + 8, bw, 9, 5);
  ctx.fill();
  ctx.fillStyle = life <= 8 ? PALETTE.danger : PALETTE.heal;
  const frac = Math.max(0, Math.min(1, life / maxLife));
  if (frac > 0) {
    roundRect(ctx, cx - bw / 2, cy + r + 8, bw * frac, 9, 5);
    ctx.fill();
  }
}
