# LILYPAD DUEL — Crane vs Toad

![bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)
![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mannn7/makefun-fighting-game/rank.svg)
![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mannn7/makefun-fighting-game/reward.svg)

A complete two-player fighting game on one keyboard, fought on a lily pond
at dusk. **SORA the Crane** (white heron: long reach, fast, light hits) duels
**GAMA the Toad** (green toad: short reach, slow, heavy hits) — best of 3
rounds, 60 seconds a round, first to 2 rounds takes the pond.

Built for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

## How to play

Open `game/index.html` in a desktop browser. Two players, one keyboard:

| | P1 — SORA the Crane | P2 — GAMA the Toad |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab | F — Peck Jab | , — Belly Bump |
| Special | G — Wing Sweep (ground) / Sky Plunge (air) / S+G Feather Fan | . — Croak Slam (ground) / Mud Hop (air) / ↓+. Tongue Lash |
| Super (full meter) | H — Thousand Feathers | / — Pond Quake |

Double-tap ←/→ (or A/D) to dash. P pauses, M returns to the menu,
R rematches after the winner screen.

## What is in the game

- **Two fighters with distinct movesets.** SORA: Peck Jab, Wing Sweep,
  Sky Plunge (anti-air launcher), Feather Fan (3-feather projectile),
  super Thousand Feathers (feather rain from the sky). GAMA: Belly Bump,
  Croak Slam (slow overhead, big damage), Tongue Lash (mid-range tongue
  shot), Mud Hop (forward leaping attack), super Pond Quake (ground
  shockwave that hits a grounded rival).
- **Real fighting-game systems.** Health bars, a 60-second round timer,
  best-of-3 round pips, a super meter that fills on hit and on block,
  blocking (chip damage, no knockback), dash (double-tap), jump,
  10-frame input buffering, hitstop (3–6 frames), hit sparks, screen
  shake, KO slow-motion, and a rematch flow.
- **A living stage.** A dusk lily pond: gradient sky, a low sun with a
  shimmering light path on the water, lily pads, lotus flowers, reeds, and
  ripples wherever something heavy lands.
- **Sound, synthesized.** Every effect (hits, blocks, jumps, KO, supers,
  round calls) is generated live with WebAudio — no audio files.
- **All art is drawn in canvas code.** No external assets, no network.

## Structure

```
game/
  index.html          the 1280×720 canvas page
  src/
    config.js         constants, palette, fighter definitions
    input.js          keyboard bindings, buffering, double-tap dash
    fighter.js        fighter state machine + canvas-drawn SORA and GAMA
    moves.js          move tables and the two supers
    stage.js          the dusk lily pond backdrop
    effects.js        hitstop, shake, sparks, ripples, banners
    audio.js          WebAudio synthesized sound effects
    game.js           match loop: timer, rounds, HUD, menus, poses
    main.js           boot, fixed-step loop, ?pose= / ?selftest=1 hooks
main.ts               the grader entry point (Node 22): copies game/ +
                      screenshots/ to the output dir, writes dossier.json
vendor/makefun-game.ts  vendored make.fun dossier library (unchanged)
```

## Run it

Serve the game folder and open it:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Or run the grader entry point and inspect the output:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Selftest

Open `game/index.html?selftest=1` in a browser: ten headless logic checks
(walk, jab hit, block, jump and land, meter fill, projectile, super spend,
KO and round pip, timer, round reset) print PASS/FAIL on the page.
