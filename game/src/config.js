// ASH vs TEMPEST — Lantern Rooftop Duel: the numbers every other
// module agrees on. Canvas 1280x720, the rooftop floor at y=560, a
// 60-second round, first to two rounds takes the match.

export const W = 1280;
export const H = 720;
export const GROUND_Y = 560;
export const FPS = 60;
export const STEP = 1 / FPS;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 2400;
export const WALK_SPEED = 280;
export const JUMP_SPEED = 880;
export const FIGHTER_HALF_W = 34;
export const FIGHTER_H = 168;

/** The two fighters: name, billing, and the palette render.js paints. */
export const FIGHTERS = [
  {
    name: 'ASH',
    title: 'Ember Brawler',
    body: '#b3122e',
    dark: '#6e0a1c',
    trim: '#ff7b00',
    glow: '#ffd166',
    skin: '#f0bd93',
    hair: '#2b0a0a',
    scarf: '#ff9f1c',
  },
  {
    name: 'TEMPEST',
    title: 'Storm Duelist',
    body: '#0a5e6e',
    dark: '#083b47',
    trim: '#48cae4',
    glow: '#90e0ef',
    skin: '#e3ac7c',
    hair: '#0e1e3a',
    scarf: '#4cc9f0',
  },
];

/** One move's timing (seconds), reach, damage and feel. */
export const ATTACKS = {
  jab: { startup: 0.07, active: 0.05, recovery: 0.12, range: 84, dmg: 5, kb: 150, hitstop: 0.05, meter: 7, stun: 0.26 },
  heavy: { startup: 0.16, active: 0.07, recovery: 0.22, range: 116, dmg: 11, kb: 360, hitstop: 0.09, meter: 11, stun: 0.44 },
  special: { startup: 0.2, active: 0.05, recovery: 0.3, range: 0, dmg: 0, kb: 0, hitstop: 0.06, meter: 0, stun: 0, cost: 30, projectile: true },
};

export const SPECIAL_DMG = 9;
export const PROJECTILE_SPEED = 720;
export const METER_MAX = 100;
