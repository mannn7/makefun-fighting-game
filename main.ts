// LILYPAD DUEL — the entry point the grader runs (Node 22, standard
// library only). It hands the game in: copies game/ and screenshots/ from
// beside this file into the output directory and writes dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// One rule this file never breaks: it never removes the output directory
// itself. In the grader /output is a mount point the program may not remove
// (rmSync on it fails with EACCES and the whole run fails). It clears only
// the directory's CONTENTS, entry by entry, then copies the game in.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty (competition.yaml): only
// text_max_bytes shapes the dossier's bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearContents(dir) {
  // Remove each entry inside the directory, never the directory itself.
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

mkdirSync(out, { recursive: true });
clearContents(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; say which cap and which path
  // it tripped on, and exit 1. The grader keeps a run's output from you, so
  // a local run is where you read this before you submit.
  console.error(`dossier refused: ${err.message}${err.limit ? ` (cap: ${err.limit})` : ''}`);
  process.exitCode = 1;
}
