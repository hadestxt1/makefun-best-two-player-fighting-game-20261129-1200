// ASH vs TEMPEST — Lantern Rooftop Duel: the browser entry point.
// A fixed-step loop (1/60 s) drives the world; the canvas draws it.
// With ?shot=title|fight|clash|ko the page instead stages that scene
// from the real rules and draws one frame, then sets
// window.__fightReady so a screenshot driver knows it is done.

import { H, STEP, W } from './config.js';
import { createInput, endFrame, keyDown, keyUp, wasPressed } from './input.js';
import { draw } from './render.js';
import { sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';
import {
  PHASE_FIGHT, PHASE_MATCH_END, PHASE_TITLE, createWorld, startMatch, stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = W;
canvas.height = H;

const input = createInput();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const staged = shotName ? stageShot(shotName) : null;

function say(text) {
  if (status) status.textContent = text;
}

if (staged) {
  // One staged frame, then signal the screenshot driver.
  draw(ctx, staged, 3.7);
  say(`Staged shot: ${shotName}.`);
  window.__fightReady = true;
} else {
  const world = createWorld(7);
  let last = performance.now();
  let acc = 0;

  window.addEventListener('keydown', (ev) => {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Slash', 'Comma', 'Period'].includes(ev.code)) ev.preventDefault();
    unlockAudio();
    keyDown(input, ev.code);
  });
  window.addEventListener('keyup', (ev) => keyUp(input, ev.code));
  canvas.addEventListener('click', () => {
    unlockAudio();
    if (world.phase === PHASE_TITLE) startMatch(world);
  });

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      if (world.phase === PHASE_TITLE && (wasPressed(input, 'Enter') || wasPressed(input, 'Space'))) {
        startMatch(world);
        say('Round 1 — ASH vs TEMPEST. Good luck, both of you.');
      } else if (world.phase === PHASE_MATCH_END && wasPressed(input, 'KeyR')) {
        startMatch(world);
        say('Rematch! Round 1.');
      }
      const events = stepWorld(world, input.p1, input.p2, STEP);
      for (const e of events) sfx(e);
      acc -= STEP;
      guard++;
    }
    if (guard >= 5) acc = 0;
    endFrame(input);
    draw(ctx, world, now / 1000);
    if (world.phase === PHASE_FIGHT) {
      const [a, b] = world.fighters;
      say(`${a.def.name} ${Math.max(0, Math.ceil(a.hp))} HP — ${b.def.name} ${Math.max(0, Math.ceil(b.hp))} HP — ${Math.ceil(world.timer)} seconds left, round ${world.round}.`);
    } else if (world.phase === PHASE_MATCH_END && world.winner) {
      say(`${world.winner.def.name} wins the match ${world.fighters[0].rounds}–${world.fighters[1].rounds}. Press R for a rematch.`);
    }
    requestAnimationFrame(frame);
  }
  say('ASH vs TEMPEST — Lantern Rooftop Duel. Press Enter or click to fight.');
  requestAnimationFrame(frame);
}
