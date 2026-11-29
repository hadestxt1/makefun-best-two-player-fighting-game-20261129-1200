// ASH vs TEMPEST: the duel itself. A fixed-step simulation (1/60 s)
// with no DOM in it, so the staged screenshots can drive it forward
// frame by frame and always land on the same picture.
//
// Phases: title -> intro (ROUND n / FIGHT!) -> fight -> roundEnd (K.O.)
// -> intro ... -> matchEnd (winner banner, R to rematch). A round ends
// by knockout or when the 60-second clock runs out; the fighter with
// more health takes a timed round, a dead tie replays it.

import {
  ATTACKS, FIGHTER_H, FIGHTER_HALF_W, GRAVITY, GROUND_Y, JUMP_SPEED,
  METER_MAX, PROJECTILE_SPEED, ROUND_TIME, ROUNDS_TO_WIN, SPECIAL_DMG,
  STEP, W, WALK_SPEED, FIGHTERS,
} from './config.js';
import { makeRng } from './rng.js';

export const PHASE_TITLE = 'title';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

function makeFighter(def, index, x) {
  return {
    def,
    index,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    hp: 100,
    hpShown: 100,
    meter: 0,
    rounds: 0,
    state: 'idle',
    stateT: 0,
    attack: null,
    attackT: 0,
    attackHasHit: false,
    hitstun: 0,
    onGround: true,
    blocking: false,
    walkPhase: 0,
    ko: false,
  };
}

export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  const world = {
    rng,
    seed,
    phase: PHASE_TITLE,
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    fighters: [makeFighter(FIGHTERS[0], 0, 430), makeFighter(FIGHTERS[1], 1, 850)],
    projectiles: [],
    particles: [],
    floats: [],
    hitstop: 0,
    shake: 0,
    banner: '',
    bannerSub: '',
    winner: null,
    roundWinner: null,
    events: [],
    time: 0,
  };
  return world;
}

/** Start the match from the title screen. */
export function startMatch(world) {
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  world.round = 1;
  world.winner = null;
  world.roundWinner = null;
  for (const f of world.fighters) {
    f.hp = 100;
    f.hpShown = 100;
    f.meter = 0;
    f.rounds = 0;
    f.ko = false;
  }
  resetPositions(world);
}

/** Fresh round: fighters back to their marks, clock full. */
function resetPositions(world) {
  const [a, b] = world.fighters;
  a.x = 430;
  b.x = 850;
  for (const f of world.fighters) {
    f.y = GROUND_Y;
    f.vx = 0;
    f.vy = 0;
    f.hp = 100;
    f.hpShown = 100;
    f.state = 'idle';
    f.stateT = 0;
    f.attack = null;
    f.attackT = 0;
    f.hitstun = 0;
    f.onGround = true;
    f.blocking = false;
    f.ko = false;
    f.facing = f.index === 0 ? 1 : -1;
  }
  world.timer = ROUND_TIME;
  world.projectiles = [];
  world.particles = [];
  world.floats = [];
  world.hitstop = 0;
  world.shake = 0;
}

function setState(f, state) {
  if (f.state === state) return;
  f.state = state;
  f.stateT = 0;
}

function spawnSparks(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const v = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.28 + world.rng() * 0.2, maxLife: 0.45, color,
      size: 2 + world.rng() * 3,
    });
  }
}

function spawnDust(world, x, y, n) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      kind: 'dust', x: x + (world.rng() - 0.5) * 40, y: y - world.rng() * 6,
      vx: (world.rng() - 0.5) * 90, vy: -20 - world.rng() * 40,
      life: 0.4 + world.rng() * 0.25, maxLife: 0.65, color: '#b9a58c',
      size: 4 + world.rng() * 5,
    });
  }
}

function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 0.8, maxLife: 0.8 });
}

function hurt(world, attacker, defender, dmg, kb, stun, hitstop, sparkColor) {
  const blocked = defender.state === 'block' && defender.onGround;
  const dealt = blocked ? 1 : dmg;
  defender.hp = Math.max(0, defender.hp - dealt);
  attacker.meter = Math.min(METER_MAX, attacker.meter + (blocked ? 2 : ATTACKS.jab.meter));
  defender.meter = Math.min(METER_MAX, defender.meter + (blocked ? 2 : 5));
  const hx = defender.x - defender.facing * 20;
  const hy = defender.y - FIGHTER_H * 0.62;
  if (blocked) {
    spawnSparks(world, hx, hy, '#cfe8ff', 6, 260);
    defender.vx = defender.facing * -70;
    world.events.push('block');
  } else {
    spawnSparks(world, hx, hy, sparkColor, dmg >= 10 ? 18 : 10, dmg >= 10 ? 520 : 380);
    defender.vx = defender.facing * -kb;
    defender.hitstun = stun;
    setState(defender, 'hit');
    world.hitstop = Math.max(world.hitstop, hitstop);
    world.shake = Math.max(world.shake, dmg >= 10 ? 10 : 5);
    addFloat(world, defender.x, defender.y - FIGHTER_H - 12, `-${dealt}`, sparkColor);
    world.events.push(dmg >= 10 ? 'heavyHit' : 'hit');
  }
  if (defender.hp <= 0) endRound(world, attacker, defender);
}

/** A knockout: the loser goes down, the round banner goes up. */
function endRound(world, winner, loser) {
  if (world.phase !== PHASE_FIGHT) return;
  loser.ko = true;
  setState(loser, 'ko');
  loser.vx = loser.facing * -260;
  world.phase = PHASE_ROUND_END;
  world.phaseT = 0;
  world.roundWinner = winner;
  world.banner = 'K.O.!';
  world.bannerSub = `${winner.def.name} takes round ${world.round}`;
  world.shake = 14;
  world.events.push('ko');
}

function endRoundTimeout(world) {
  if (world.phase !== PHASE_FIGHT) return;
  const [a, b] = world.fighters;
  world.phase = PHASE_ROUND_END;
  world.phaseT = 0;
  if (a.hp === b.hp) {
    world.roundWinner = null;
    world.banner = 'DRAW';
    world.bannerSub = `Round ${world.round} replayed — no one takes it`;
  } else {
    const winner = a.hp > b.hp ? a : b;
    world.roundWinner = winner;
    world.banner = 'TIME!';
    world.bannerSub = `${winner.def.name} takes round ${world.round} on health`;
    winner.rounds += 0; // rounds are awarded in finishRoundEnd, once
  }
  world.events.push('time');
}

/** After the round-end pause: award the round, or end the match. */
function finishRoundEnd(world) {
  const winner = world.roundWinner;
  if (winner) winner.rounds += 1;
  if (winner && winner.rounds >= ROUNDS_TO_WIN) {
    world.phase = PHASE_MATCH_END;
    world.phaseT = 0;
    world.winner = winner;
    world.banner = `${winner.def.name} WINS!`;
    world.bannerSub = `${winner.def.title} takes the rooftop — press R for a rematch`;
    world.events.push('matchEnd');
    return;
  }
  if (!winner) {
    // A draw replays the same round number.
    world.phase = PHASE_INTRO;
    world.phaseT = 0;
    resetPositions(world);
    return;
  }
  world.round += 1;
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  resetPositions(world);
}

function tryMeleeHit(world, attacker, defender, def) {
  if (attacker.attackHasHit) return;
  const reach = (defender.x - attacker.x) * attacker.facing;
  if (reach < -10 || reach > def.range + FIGHTER_HALF_W) return;
  if (Math.abs(defender.y - attacker.y) > 130) return;
  attacker.attackHasHit = true;
  hurt(world, attacker, defender, def.dmg, def.kb, def.stun, def.hitstop, attacker.def.glow);
}

function spawnProjectile(world, attacker) {
  const dir = attacker.facing;
  world.projectiles.push({
    x: attacker.x + dir * 60,
    y: attacker.y - FIGHTER_H * 0.6,
    vx: dir * PROJECTILE_SPEED,
    owner: attacker.index,
    color: attacker.def.trim,
    glow: attacker.def.glow,
    life: 1.4,
  });
  world.events.push('special');
}

function startAttack(world, f, kind) {
  const def = ATTACKS[kind];
  if (kind === 'special' && f.meter < def.cost) {
    world.events.push('noMeter');
    return;
  }
  if (kind === 'special') f.meter -= def.cost;
  f.attack = kind;
  f.attackT = 0;
  f.attackHasHit = false;
  setState(f, 'attack');
}

function updateFighter(world, f, foe, input, dt) {
  f.stateT += dt;
  if (f.state === 'ko') {
    f.vx *= 0.86;
    f.x += f.vx * dt;
    f.x = Math.max(50, Math.min(W - 50, f.x));
    return;
  }
  if (f.hitstun > 0) {
    f.hitstun -= dt;
    f.vx *= 1 - 5 * dt;
    if (f.hitstun <= 0 && f.state === 'hit') setState(f, 'idle');
  }
  if (world.hitstop > 0) return;

  const busy = f.state === 'attack' || f.state === 'hit';
  // Face the foe whenever free to act.
  if (!busy) f.facing = foe.x >= f.x ? 1 : -1;

  if (!busy && f.onGround) {
    if (input.down) {
      setState(f, 'block');
      f.blocking = true;
      f.vx = 0;
    } else {
      f.blocking = false;
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir !== 0) {
        f.vx = dir * WALK_SPEED;
        setState(f, 'walk');
        f.walkPhase += dt * 11;
      } else {
        f.vx = 0;
        setState(f, 'idle');
      }
      if (input.jump) {
        f.vy = -JUMP_SPEED;
        f.onGround = false;
        setState(f, 'jump');
        spawnDust(world, f.x, GROUND_Y, 5);
        world.events.push('jump');
      }
    }
  }

  if (!busy && f.onGround && !input.down) {
    if (input.jab) startAttack(world, f, 'jab');
    else if (input.heavy) startAttack(world, f, 'heavy');
    else if (input.special) startAttack(world, f, 'special');
  }

  if (f.state === 'attack' && f.attack) {
    const def = ATTACKS[f.attack];
    f.attackT += dt;
    const inActive = f.attackT >= def.startup && f.attackT < def.startup + def.active;
    if (inActive) {
      if (f.attack === 'special' && !f.attackHasHit) {
        f.attackHasHit = true;
        spawnProjectile(world, f);
      } else if (f.attack !== 'special') {
        tryMeleeHit(world, f, foe, def);
      }
    }
    const total = def.startup + def.active + def.recovery;
    if (f.attackT >= total) {
      f.attack = null;
      setState(f, 'idle');
    }
  }

  // Gravity and floor.
  f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= GROUND_Y) {
    if (!f.onGround && f.vy > 300) spawnDust(world, f.x, GROUND_Y, 4);
    f.y = GROUND_Y;
    f.vy = 0;
    f.onGround = true;
    if (f.state === 'jump') setState(f, 'idle');
  }
  f.x = Math.max(50, Math.min(W - 50, f.x));
}

function separate(world) {
  const [a, b] = world.fighters;
  if (a.state === 'ko' || b.state === 'ko') return;
  const overlap = FIGHTER_HALF_W * 2 - Math.abs(a.x - b.x);
  if (overlap > 0 && Math.abs(a.y - b.y) < 120) {
    const push = overlap / 2 + 1;
    if (a.x < b.x) {
      a.x -= push;
      b.x += push;
    } else {
      a.x += push;
      b.x -= push;
    }
    a.x = Math.max(50, Math.min(W - 50, a.x));
    b.x = Math.max(50, Math.min(W - 50, b.x));
  }
}

function updateProjectiles(world, dt) {
  for (const p of world.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    if (world.rng() < 0.6) {
      world.particles.push({
        kind: 'spark', x: p.x, y: p.y + (world.rng() - 0.5) * 20,
        vx: -p.vx * 0.05, vy: (world.rng() - 0.5) * 60,
        life: 0.2, maxLife: 0.2, color: p.glow, size: 2,
      });
    }
  }
  // Projectile meets projectile: both burst, neither lands.
  for (let i = 0; i < world.projectiles.length; i++) {
    for (let j = i + 1; j < world.projectiles.length; j++) {
      const a = world.projectiles[i];
      const b = world.projectiles[j];
      if (a.owner !== b.owner && Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 50) {
        spawnSparks(world, (a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 22, 480);
        world.shake = Math.max(world.shake, 8);
        world.hitstop = Math.max(world.hitstop, 0.08);
        world.events.push('clash');
        a.life = 0;
        b.life = 0;
      }
    }
  }
  // Projectile meets a fighter.
  for (const p of world.projectiles) {
    if (p.life <= 0) continue;
    const foe = world.fighters[1 - p.owner];
    const attacker = world.fighters[p.owner];
    if (!foe.ko && Math.abs(p.x - foe.x) < FIGHTER_HALF_W + 14 && Math.abs(p.y - (foe.y - FIGHTER_H * 0.55)) < 90) {
      p.life = 0;
      hurt(world, attacker, foe, SPECIAL_DMG, 260, 0.36, 0.07, p.glow);
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < W + 40);
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.kind === 'dust' ? -30 * dt : 500 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const fl of world.floats) {
    fl.life -= dt;
    fl.y -= 55 * dt;
  }
  world.floats = world.floats.filter((f) => f.life > 0);
}

/** One fixed step. `in1`/`in2` are the two players' input objects. */
export function stepWorld(world, in1, in2, dt = STEP) {
  world.time += dt;
  world.events = [];
  if (world.hitstop > 0) world.hitstop -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  // The health bars drain toward the real value a beat behind the hit.
  for (const f of world.fighters) {
    if (f.hpShown > f.hp) f.hpShown = Math.max(f.hp, f.hpShown - dt * 55);
    else f.hpShown = f.hp;
  }

  switch (world.phase) {
    case PHASE_TITLE:
      break;
    case PHASE_INTRO: {
      world.phaseT += dt;
      if (world.phaseT < 0.9) world.banner = `ROUND ${world.round}`;
      else world.banner = 'FIGHT!';
      if (world.phaseT >= 1.4) {
        world.phase = PHASE_FIGHT;
        world.phaseT = 0;
        world.banner = '';
        world.bannerSub = '';
      }
      break;
    }
    case PHASE_FIGHT: {
      world.timer -= dt;
      if (world.timer <= 0) {
        world.timer = 0;
        endRoundTimeout(world);
        break;
      }
      updateFighter(world, world.fighters[0], world.fighters[1], in1, dt);
      updateFighter(world, world.fighters[1], world.fighters[0], in2, dt);
      separate(world);
      updateProjectiles(world, dt);
      break;
    }
    case PHASE_ROUND_END: {
      world.phaseT += dt;
      // The loser stays down; the winner idles.
      updateFighter(world, world.fighters[0], world.fighters[1], { left: false, right: false, jump: false, down: false, jab: false, heavy: false, special: false }, dt);
      updateFighter(world, world.fighters[1], world.fighters[0], { left: false, right: false, jump: false, down: false, jab: false, heavy: false, special: false }, dt);
      updateProjectiles(world, dt);
      if (world.phaseT >= 2.3) finishRoundEnd(world);
      break;
    }
    case PHASE_MATCH_END: {
      world.phaseT += dt;
      break;
    }
    default:
      break;
  }
  updateParticles(world, dt);
  return world.events;
}

/** How far into the current attack (0..1) a fighter is, for posing. */
export function attackProgress(f) {
  if (!f.attack) return 0;
  const def = ATTACKS[f.attack];
  const total = def.startup + def.active + def.recovery;
  return Math.min(1, f.attackT / total);
}
