// LILYPAD DUEL — the move tables. One job: what each fighter can do.
// Every move names its reach, its timing and its damage, so a round rewards
// reading the opponent: long reach is slow, short reach hits hard, and the
// projectile keeps a turtling rival honest. yOff is the attack box height
// above the fighter's feet; range is how far it reaches from the body edge.

export const MOVES = {
  sora: {
    jab: {
      key: 'jab', name: 'Peck Jab', kind: 'strike',
      damage: 5, range: 82, height: 56, yOff: 96,
      startup: 4, active: 4, recovery: 8, hitstop: 3, push: 3, meter: 6,
      blurb: 'a quick beak jab, the fastest poke in the pond',
    },
    sweep: {
      key: 'sweep', name: 'Wing Sweep', kind: 'strike',
      damage: 9, range: 142, height: 58, yOff: 96,
      startup: 11, active: 5, recovery: 17, hitstop: 5, push: 6, meter: 10,
      blurb: 'a long wing arc: huge reach, slow to come back',
    },
    plunge: {
      key: 'plunge', name: 'Sky Plunge', kind: 'dive',
      damage: 12, range: 64, height: 74, yOff: 60,
      startup: 6, active: 12, recovery: 14, hitstop: 6, push: 8, meter: 12, launch: true,
      blurb: 'a diving kick from above that launches the rival skyward',
    },
    fan: {
      key: 'fan', name: 'Feather Fan', kind: 'projectile',
      damage: 4, range: 0, height: 30, yOff: 100,
      startup: 9, active: 2, recovery: 18, hitstop: 3, push: 2, meter: 8, cooldown: 150,
      blurb: 'three feathers that fan out across the pond',
    },
  },
  gama: {
    bump: {
      key: 'bump', name: 'Belly Bump', kind: 'strike',
      damage: 11, range: 72, height: 56, yOff: 78,
      startup: 8, active: 5, recovery: 14, hitstop: 5, push: 7, meter: 10,
      blurb: 'a heavy close bump: short reach, big hurt',
    },
    tongue: {
      key: 'tongue', name: 'Tongue Lash', kind: 'projectile',
      damage: 6, range: 0, height: 26, yOff: 62,
      startup: 10, active: 2, recovery: 16, hitstop: 3, push: 3, meter: 8, cooldown: 140,
      blurb: 'a sticky tongue shot that reaches mid-pond',
    },
    slam: {
      key: 'slam', name: 'Croak Slam', kind: 'overhead',
      damage: 15, range: 86, height: 84, yOff: 130,
      startup: 16, active: 4, recovery: 22, hitstop: 6, push: 9, meter: 14,
      blurb: 'a slow overhead slam: the hardest single hit in the game',
    },
    hop: {
      key: 'hop', name: 'Mud Hop', kind: 'hop',
      damage: 10, range: 66, height: 60, yOff: 70,
      startup: 5, active: 14, recovery: 12, hitstop: 5, push: 6, meter: 10,
      blurb: 'a leaping body attack that closes the gap',
    },
  },
};

// The super attacks: one cinematic finisher per fighter, fired at full meter.
export const SUPERS = {
  sora: {
    key: 'super', name: 'Thousand Feathers', damage: 3, hits: 12,
    blurb: 'a storm of feathers rains over the whole pond',
  },
  gama: {
    key: 'super', name: 'Pond Quake', damage: 18, hits: 1,
    blurb: 'the pond itself shakes: a shockwave no jump can dodge',
  },
};

// Lookup helper: the move table for a fighter id ('sora' | 'gama').
export function movesFor(fighterId) {
  return MOVES[fighterId];
}

// The four move keys in menu order, for the controls card and the HUD legend.
export function moveKeys(fighterId) {
  return Object.keys(MOVES[fighterId]);
}
