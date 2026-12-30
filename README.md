# The Last Keep

A prototype of a single-player, party-based fantasy RPG with old-school tabletop rules. You take companions out of a failing fortress to fight through its cellars. Every night's rest costs the keep something, and every companion you take leaves a post empty.

This version tests one question: is choosing between pressing on and resting interesting? It has rolled characters, levels 1 and 2, an eight-room dungeon level with a branching route, three keep meters and five posts.

## Play

Open `index.html` in a browser. There is nothing to install or build.

## Files

- `engine.js`: rules, fights and the keep. It has no display code, and its state is plain JSON with seeded dice.
- `game.js`, `index.html`: the screens.
- `sim.js`: a simple bot that plays whole runs, for tuning.
- `test/`: rules tests.

## Develop

With Node.js installed:

```bash
npm test
```

```bash
npm run sim
```

Tuning numbers are in `START`, `TUNE` and `ROOMS` in `engine.js`.

## Known gaps

- Balance has only been checked with a simple bot, not by people.
- For the bot, win rates run from 51% to 94% depending on companions. Parties with only one fighter are weakest.
- Thieves and mages win less often than fighters and clerics.
- Levels stop at 2, and companions have fixed scores.
- House rules in combat, because new characters miss more than half the time by the book: the party gets +2 to hit, +2 more for each miss in a row (up to +6), and +1 in melee for each ally beside the target (up to +2). To balance it, enemies have 2 extra hit points per Hit Die and damage spells do 2 more.
- House rules in character creation: Intelligence 14 gives a second skill, and Charisma 13 gives one free soldier.
- Rule numbers were written from memory and need checking.
