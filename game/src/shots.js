// The staged scenes behind ?shot=title|fight|clash|ko. Each one plays
// the real rules forward from a fresh world with a fixed seed, steered
// by scripted inputs, so the frame is what a real game looks like and
// the same seed always gives the same frame. Nothing here is drawn by
// hand: the screenshots are renders of the game itself.
//
// Shots:
//   title — the title screen, both fighters posing.
//   fight — mid-round: both fighters trading blows at mid-health.
//   clash — both lantern blasts fired at once, meeting mid-screen.
//   ko    — the knockout: TEMPEST down, ASH standing, K.O. banner up.

import { STEP } from './config.js';
import { emptyInput } from './input.js';
import { createWorld, PHASE_INTRO, PHASE_ROUND_END, startMatch, stepWorld } from './world.js';

const IDLE = emptyInput();

function step(world, in1, in2, n) {
  for (let i = 0; i < n; i++) stepWorld(world, in1, in2, STEP);
}

/** Step through the ROUND/FIGHT intro with no inputs. */
function throughIntro(world) {
  while (world.phase === PHASE_INTRO) stepWorld(world, IDLE, IDLE, STEP);
}

/** Walk both fighters toward each other until they are in jab range. */
function closeIn(world, maxFrames = 240) {
  for (let i = 0; i < maxFrames; i++) {
    const [a, b] = world.fighters;
    if (Math.abs(a.x - b.x) <= 100) return true;
    stepWorld(world, { ...IDLE, right: true }, { ...IDLE, left: true }, STEP);
  }
  return false;
}

/** Press one attack for fighter `who`, then wait out its recovery. */
function attackOnce(world, who, kind) {
  const in1 = who === 0 ? { ...IDLE, [kind]: true } : IDLE;
  const in2 = who === 1 ? { ...IDLE, [kind]: true } : IDLE;
  const f = world.fighters[who];
  stepWorld(world, in1, in2, STEP);
  for (let i = 0; i < 60; i++) {
    if (f.state !== 'attack') break;
    stepWorld(world, IDLE, IDLE, STEP);
  }
}

function stageFight() {
  const world = createWorld(7);
  startMatch(world);
  throughIntro(world);
  closeIn(world);
  attackOnce(world, 0, 'jab');
  closeIn(world);
  attackOnce(world, 1, 'jab');
  closeIn(world);
  attackOnce(world, 0, 'heavy');
  closeIn(world);
  attackOnce(world, 1, 'heavy');
  closeIn(world);
  attackOnce(world, 0, 'jab');
  // Freeze on ASH's next jab the instant it lands, sparks fresh.
  closeIn(world);
  stepWorld(world, { ...IDLE, jab: true }, IDLE, STEP);
  let guard = 0;
  while (!world.fighters[0].attackHasHit && guard < 30) {
    stepWorld(world, IDLE, IDLE, STEP);
    guard++;
  }
  step(world, IDLE, IDLE, 3);
  return world;
}

function stageClash() {
  const world = createWorld(11);
  startMatch(world);
  throughIntro(world);
  // Trade jabs to build meter (each landed jab is +7 for the hitter,
  // +5 for the one hit): eight rounds of trading clears the 30 cost.
  for (let round = 0; round < 8; round++) {
    closeIn(world);
    attackOnce(world, 0, 'jab');
    closeIn(world);
    attackOnce(world, 1, 'jab');
  }
  // Walk apart so the blasts have room to meet mid-screen.
  step(world, { ...IDLE, left: true }, { ...IDLE, right: true }, 55);
  step(world, { ...IDLE, special: true }, { ...IDLE, special: true }, 1);
  // Let the two blasts fly until they collide (they spawn 12 frames
  // into the special, so wait until they exist before watching for
  // them to be gone).
  let seen = false;
  for (let i = 0; i < 90; i++) {
    stepWorld(world, IDLE, IDLE, STEP);
    if (world.projectiles.length > 0) seen = true;
    else if (seen) break;
  }
  step(world, IDLE, IDLE, 2);
  return world;
}

function stageKo() {
  const world = createWorld(21);
  startMatch(world);
  throughIntro(world);
  // ASH works TEMPEST over with heavies while TEMPEST stands still —
  // ten heavies at 11 damage end the round. Close in before each one,
  // since every landed heavy knocks TEMPEST back across the roof.
  let guard = 0;
  while (world.phase !== PHASE_ROUND_END && guard < 40) {
    closeIn(world);
    attackOnce(world, 0, 'heavy');
    guard++;
  }
  // A few frames into the K.O. banner, TEMPEST flat on the roof.
  step(world, IDLE, IDLE, 14);
  return world;
}

/**
 * Build the world for a staged shot name. Returns the world ready to
 * draw, or null for an unknown name (the live game then runs instead).
 */
export function stageShot(name) {
  switch (name) {
    case 'title':
      return createWorld(7);
    case 'fight':
      return stageFight();
    case 'clash':
      return stageClash();
    case 'ko':
      return stageKo();
    default:
      return null;
  }
}
