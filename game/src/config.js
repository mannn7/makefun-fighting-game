// LILYPAD DUEL — Crane vs Toad: shared constants for the whole game.
// One job: every number the fighters, the stage and the HUD agree on.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 566; // y of the fighters' feet on the big lily pad
export const ARENA_LEFT = 90;
export const ARENA_RIGHT = 1190;
export const GRAVITY = 0.85;
export const TIMER_START = 60; // seconds per round
export const ROUNDS_TO_WIN = 2; // best of 3
export const SUPER_COST = 100; // super meter max
export const HITSTOP_MAX = 6; // frames of freeze on a heavy hit

// Palette: dusk over a lily pond. Fighters stay bright against dark water.
export const COLORS = {
  skyTop: '#ff9a5c',
  skyMid: '#c96a9e',
  skyLow: '#4a2d63',
  sun: '#ffe9a8',
  sunGlow: 'rgba(255, 214, 130, 0.55)',
  waterTop: '#2a5a8a',
  waterLow: '#0d2138',
  pad: '#3f9e4d',
  padDark: '#2c7a38',
  flower: '#ff7eb6',
  flowerCore: '#ffd76a',
  reed: '#1d4d2b',
  hudBack: 'rgba(8, 14, 30, 0.72)',
  hudEdge: '#f5d76e',
  soraBody: '#f4f7ff',
  soraWing: '#8fb4e2',
  soraBeak: '#ff9a3c',
  soraLeg: '#2b2b3a',
  gamaBody: '#58b368',
  gamaDark: '#2f7a44',
  gamaBelly: '#ffd76a',
  spark: '#ffe14d',
  koRed: '#ff3b30',
};

// Per-fighter body plan: size, speed, jump, and draw colors.
export const FIGHTER_DEFS = {
  sora: {
    id: 'sora',
    name: 'SORA',
    title: 'the Crane',
    bodyW: 62,
    bodyH: 118,
    walkSpeed: 4.4,
    jumpVel: -15.5,
    dashSpeed: 11,
    colors: { body: COLORS.soraBody, wing: COLORS.soraWing, accent: COLORS.soraBeak, leg: COLORS.soraLeg },
  },
  gama: {
    id: 'gama',
    name: 'GAMA',
    title: 'the Toad',
    bodyW: 96,
    bodyH: 84,
    walkSpeed: 3.1,
    jumpVel: -13,
    dashSpeed: 9,
    colors: { body: COLORS.gamaBody, wing: COLORS.gamaDark, accent: COLORS.gamaBelly, leg: COLORS.gamaDark },
  },
};

// HUD text shown on the title screen and the pause overlay.
export const TITLE = 'LILYPAD DUEL';
export const SUBTITLE = 'Crane vs Toad — a duel on the lily pond at dusk';
