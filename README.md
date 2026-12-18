# ashen-tide-card-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/safianzien/ashen-tide-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/safianzien/ashen-tide-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Ashen Tide** is a complete single-player card duel against the Cinder
Warden, played at a lantern-lit table in a desktop browser. You bring
Ember and Tide; the Warden brings Thorn and Star. Three lanes, energy
that grows every round, and one turning element wheel decide the duel:
**Ember burns Thorn, Thorn drinks Tide, Tide quenches Ember** — striking
with the edge deals +1 damage, striking against it deals −1, and Star
cards stand outside the wheel entirely, steady and predictable.

## The game

- **20-card decks** built from a 20-card catalogue (two copies each of
  ten cards per duelist), every card with its cost, power, health,
  suit, ability and flavour printed on its face.
- **Creatures** take one of three lanes and strike from the next round,
  unless they are **Swift**. **Guard** creatures must be answered
  before the duelist behind them; **Pierce** spills excess damage onto
  the duelist; **Ward** blunts a point of damage; **Surge** draws;
  **Mend** restores life.
- **Spells** burn, freeze, draw, buff the whole board, or heal.
- **Energy** refills and grows each round (3 → 8). An empty deck means
  growing **fatigue** damage, so no duel stalls forever.
- **The Warden** plays a legible heuristic: it develops its board,
  removes your scariest creature when the trade is good, takes
  favourable strikes, answers Guards, and goes for the face when it is
  lethal. Three difficulties (Apprentice 22 life, Warden 27, Archon 34
  with an energy head start), tuned by simulating hundreds of duels.
- **Presentation**: every card portrait, the table, the lanterns and
  both duelists are drawn from code on one canvas; every sound is
  synthesised with WebAudio. No image or audio assets, no libraries,
  no network requests. Particles, floating damage, lunging strikes,
  a duel log, a help overlay, and full keyboard play
  (1–8 hand, Q/W/E lanes, F strike the Warden, Space end turn,
  H help, M mute).
- A `?seed=` in the URL makes a whole duel reproducible.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

To hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json` with the vendored make.fun library.

## Layout

- `game/index.html` — the page; one canvas, one module script.
- `game/src/config.js` — palette, the four suits, the card catalogue.
- `game/src/deck.js` — seeded RNG, deck building, card instances.
- `game/src/rules.js` — the element wheel, damage, legal targets,
  spell resolution, and the Warden's brain (pure, testable).
- `game/src/paint.js` — cards, procedural portraits, table, portraits.
- `game/src/audio.js` — generated WebAudio sound effects.
- `game/src/main.js` — screens, input, animation, screenshot positions.
- `main.ts` — copies the game out and builds the dossier.
- `vendor/makefun-game.ts` — the kit library, unchanged.
- `screenshots/` — title, mid-duel table, victory and defeat, all real
  renders of the game's own code.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
