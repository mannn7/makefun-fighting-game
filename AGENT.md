# AGENT.md — LILYPAD DUEL

Notes for the next agent (or human) working on this entry.

## What this is

A two-player fighting game built from scratch for the make.fun bounty
`best-two-player-fighting-game-20261129-1200` ($100). One keyboard, two
fighters: SORA the Crane vs GAMA the Toad, duelling on a lily pond at dusk.
Best of 3 rounds, 60 seconds a round.

## How to run it

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080 — press Enter to duel
```

Grader entry point (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/dossier.json; run twice and compare sha256 — must be identical
```

## Hooks for screenshots and tests

- `game/index.html?pose=cover` — mid-duel, Wing Sweep connecting.
- `game/index.html?pose=super` — GAMA's Pond Quake, SORA blocking.
- `game/index.html?pose=ko` — K.O. banner, SORA down, GAMA standing.
- `game/index.html?pose=title` — title screen with both fighters.
- `game/index.html?selftest=1` — 10 headless logic checks, PASS/FAIL on
  the page and in the title.

## Layout of the code

- `game/src/config.js` — constants and fighter definitions (tune reach,
  damage, speeds here).
- `game/src/moves.js` — the move tables; every move is one object
  (startup / active / recovery / damage / range / push / launch).
- `game/src/fighter.js` — state machine (idle, walk, jump, attack, block,
  hit, ko, win, super, dash) and all canvas drawing of both fighters.
- `game/src/game.js` — the match: timer, rounds, super weather, hit
  resolution, HUD, menus, poses. `resolveHits()` is shared by the live
  loop and the selftest.
- `game/src/input.js` — P1/P2 key maps, 10-frame input buffer, double-tap
  dash detection.
- `game/src/effects.js` — hitstop, shake, sparks, ripples, feather rain,
  banners, floating damage numbers.
- `game/src/audio.js` — WebAudio synth; every call is guarded so a
  headless run never throws.
- `main.ts` — copies game/ + screenshots/ to the output dir and writes
  dossier.json. It clears only the CONTENTS of the output dir (loop
  readdirSync + rmSync each entry) — NEVER rmSync the output dir itself,
  because in the grader /output is a mount point and removing it fails
  with EACCES (this killed the physics-sandbox v2 entry).

## Rules that must not be broken

- All files were written via agent write/edit tools only — never via shell
  (the kit counts authored lines from write/edit messages).
- No git commands were run in this directory; the entry must stay a fresh
  build, not a rewrite of an old entry.
- `vendor/makefun-game.ts` is a byte-identical copy of the kit file.
- Screenshots are real renders of this game code in headless Chrome,
  1280×720, each ≤ 256 KiB.
