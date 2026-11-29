// ASH vs TEMPEST: every pixel, drawn from the world state with the
// 2D canvas. Dusk rooftop, paper lanterns, a neon sign, two fighters
// drawn as original vector figures — no images, no assets, nothing
// loaded over the network.

import { FIGHTER_H, GROUND_Y, H, ROUND_TIME, ROUNDS_TO_WIN, W } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE, attackProgress } from './world.js';

/** The skyline, fixed once: deterministic, no RNG at draw time. */
const BUILDINGS = [
  { x: -40, w: 150, h: 210, lit: [1, 0, 1, 1, 0, 0, 1, 0] },
  { x: 90, w: 110, h: 300, lit: [0, 1, 0, 0, 1, 1, 0, 1] },
  { x: 190, w: 170, h: 250, lit: [1, 1, 0, 1, 0, 1, 0, 0] },
  { x: 350, w: 120, h: 340, lit: [0, 0, 1, 0, 1, 0, 1, 1] },
  { x: 460, w: 180, h: 230, lit: [1, 0, 0, 1, 1, 0, 0, 1] },
  { x: 630, w: 130, h: 310, lit: [0, 1, 1, 0, 0, 1, 1, 0] },
  { x: 750, w: 160, h: 260, lit: [1, 0, 1, 1, 0, 0, 1, 0] },
  { x: 900, w: 120, h: 330, lit: [0, 1, 0, 0, 1, 1, 0, 1] },
  { x: 1010, w: 170, h: 240, lit: [1, 1, 0, 1, 0, 1, 0, 0] },
  { x: 1170, w: 150, h: 290, lit: [0, 0, 1, 0, 1, 0, 1, 1] },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#1b1035');
  sky.addColorStop(0.45, '#57244a');
  sky.addColorStop(0.75, '#c65a3c');
  sky.addColorStop(1, '#f2a35e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y + 2);
  // Low sun, half sunk behind the skyline.
  const sun = ctx.createRadialGradient(640, 470, 8, 640, 470, 190);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sun.addColorStop(0.5, 'rgba(255, 140, 66, 0.55)');
  sun.addColorStop(1, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(380, 240, 520, 320);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(640, 470, 46, 0, Math.PI * 2);
  ctx.fill();
  // Drifting embers in the dusk air.
  ctx.fillStyle = 'rgba(255, 190, 90, 0.5)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173 + t * 12) % (W + 40) - 20;
    const y = 60 + ((i * 97) % 380) + Math.sin(t * 0.7 + i) * 14;
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(ctx) {
  for (const b of BUILDINGS) {
    ctx.fillStyle = '#241533';
    ctx.fillRect(b.x, GROUND_Y - b.h, b.w, b.h);
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < b.lit.length; i++) {
      if (!b.lit[i]) continue;
      const wx = b.x + 14 + (i % 4) * 34;
      const wy = GROUND_Y - b.h + 22 + Math.floor(i / 4) * 52;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(wx, wy, 16, 22);
    }
    ctx.globalAlpha = 1;
  }
}

function drawLantern(ctx, x, y, s, color, t, sway) {
  ctx.save();
  ctx.translate(x + Math.sin(t * 0.9 + sway) * 4, y);
  ctx.strokeStyle = '#1d1210';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.5);
  ctx.lineTo(0, -s * 0.6);
  ctx.stroke();
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.9);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = glow;
  ctx.fillRect(-s * 2, -s * 2, s * 4, s * 4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.62, s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.2, -s * 0.3, s * 0.2, s * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a1f12';
  ctx.fillRect(-s * 0.3, -s - 2, s * 0.6, 5);
  ctx.fillRect(-s * 0.3, s - 3, s * 0.6, 5);
  ctx.restore();
}

function drawArena(ctx, t) {
  drawSky(ctx, t);
  drawSkyline(ctx);
  // Rooftop floor.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  floor.addColorStop(0, '#3d2b4f');
  floor.addColorStop(0.25, '#2c1f3a');
  floor.addColorStop(1, '#1a1226');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 160, GROUND_Y);
    ctx.lineTo(i * 160 - 60, H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y + 46);
  ctx.lineTo(W, GROUND_Y + 46);
  ctx.stroke();
  // Neon sign over the door at the back.
  ctx.save();
  ctx.shadowColor = '#ff2e88';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ff7ab8';
  ctx.font = '700 26px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANTERN ROOFTOP', 640, 162);
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = '600 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— EST. 1998 · NO REFUNDS FOR BROKEN LANTERNS —', 640, 184);
  // Paper lanterns strung across the roof.
  drawLantern(ctx, 120, 190, 26, '#ff5a3c', t, 0);
  drawLantern(ctx, 330, 165, 20, '#ffb03c', t, 2);
  drawLantern(ctx, 1160, 190, 26, '#ff5a3c', t, 4);
  drawLantern(ctx, 950, 165, 20, '#ffb03c', t, 1);
  // Roof edge details: vents and a pigeon that minds its business.
  ctx.fillStyle = '#241533';
  ctx.fillRect(70, GROUND_Y - 46, 90, 46);
  ctx.fillRect(1120, GROUND_Y - 38, 80, 38);
  ctx.fillStyle = '#8d7fa8';
  ctx.beginPath();
  ctx.ellipse(1050, GROUND_Y - 4, 12, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1060, GROUND_Y - 12, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpark(ctx, p) {
  const a = p.life / p.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = p.size * 0.8;
  ctx.beginPath();
  ctx.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size * 0.5 * a, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFighter(ctx, f, t) {
  const d = f.def;
  const prog = attackProgress(f);
  const inActive = f.attack && prog > 0.25 && prog < 0.6;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    // Flat on the rooftop, stars circling.
    ctx.translate(0, -14);
    ctx.rotate(f.facing * -0.06);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 74, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.body;
    roundRect(ctx, -70, -26, 140, 30, 12);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(78, -14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.hair;
    ctx.beginPath();
    ctx.arc(84, -20, 13, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = t * 2 + (i * Math.PI * 2) / 3;
      const sx = 78 + Math.cos(a) * 30;
      const sy = -44 + Math.sin(a) * 8;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  const crouch = f.state === 'block' || (f.state === 'crouch');
  const squash = crouch ? 0.78 : 1;
  const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin(t * 2 + f.index) * 1.5;
  const lean = f.state === 'hit' ? -0.22 * f.facing : f.state === 'attack' ? 0.1 * f.facing : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 52, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(f.facing, 1);
  ctx.rotate(lean);
  ctx.translate(0, -FIGHTER_H * squash + bob * 0.4);
  ctx.scale(1, squash);
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;
  const airTuck = f.state === 'jump' ? 0.5 : 0;
  // Legs.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 96);
  ctx.lineTo(-10 + legSwing, 164 - airTuck * 40);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, 96);
  ctx.lineTo(12 - legSwing, 164 - airTuck * 30);
  ctx.stroke();
  // Heavy kick: the front leg snaps out.
  if (f.attack === 'heavy' && inActive) {
    ctx.strokeStyle = d.trim;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(6, 96);
    ctx.lineTo(108, 62);
    ctx.stroke();
    ctx.fillStyle = d.glow;
    ctx.beginPath();
    ctx.arc(112, 60, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Torso: gi top with belt and trim.
  ctx.fillStyle = d.body;
  roundRect(ctx, -26, 34, 52, 66, 10);
  ctx.fill();
  ctx.fillStyle = d.trim;
  ctx.fillRect(-26, 34, 52, 7);
  ctx.fillStyle = '#241533';
  ctx.fillRect(-26, 88, 52, 9);
  // Back arm.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-14, 48);
  ctx.lineTo(-30, 84);
  ctx.stroke();
  // Front arm: jab snaps it straight out, special throws both forward.
  const armReach = f.attack === 'jab' && inActive ? 66 : f.attack === 'special' && prog > 0.3 && prog < 0.75 ? 58 : 26;
  const armY = f.attack === 'jab' && inActive ? 58 : 74;
  ctx.strokeStyle = d.body;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(14, 48);
  ctx.lineTo(14 + armReach, armY);
  ctx.stroke();
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(14 + armReach, armY, 8, 0, Math.PI * 2);
  ctx.fill();
  if (f.attack === 'special' && prog > 0.3 && prog < 0.75) {
    ctx.fillStyle = d.glow;
    ctx.globalAlpha = 0.7 + Math.sin(t * 30) * 0.2;
    ctx.beginPath();
    ctx.arc(14 + armReach + 10, armY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Head, hair, scarf.
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(4, 16, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.hair;
  if (f.index === 0) {
    // Ash: spiked ember hair.
    ctx.beginPath();
    ctx.moveTo(-12, 14);
    ctx.lineTo(-18, -8);
    ctx.lineTo(-8, -2);
    ctx.lineTo(-4, -16);
    ctx.lineTo(4, -4);
    ctx.lineTo(12, -14);
    ctx.lineTo(14, 0);
    ctx.lineTo(20, 8);
    ctx.lineTo(12, 14);
    ctx.closePath();
    ctx.fill();
  } else {
    // Tempest: swept hair, headband and a tail that streams behind.
    ctx.beginPath();
    ctx.arc(2, 8, 17, Math.PI * 0.95, Math.PI * 1.95);
    ctx.lineTo(18, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = d.trim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(20, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.quadraticCurveTo(-34, 10 + Math.sin(t * 5) * 6, -44, 22 + Math.sin(t * 5 + 1) * 8);
    ctx.stroke();
  }
  // Eyes: a glare at the foe.
  ctx.fillStyle = '#1a1226';
  ctx.beginPath();
  ctx.arc(12, 14, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Scarf fluttering behind.
  ctx.strokeStyle = d.scarf;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-16, 40);
  ctx.quadraticCurveTo(-38, 44 + Math.sin(t * 4 + f.index * 2) * 5, -52, 34 + Math.sin(t * 4 + f.index) * 8);
  ctx.stroke();
  // Block shimmer.
  if (f.state === 'block') {
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(4, 84, 62, -Math.PI * 0.75, Math.PI * 0.25);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.shadowColor = p.glow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(4, 0, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, ghost, color, flip) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = '#3a2b4d';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  const gw = Math.max(0, Math.min(1, ghost)) * w;
  const fw = Math.max(0, Math.min(1, frac)) * w;
  ctx.fillStyle = '#e8e8e8';
  if (flip) {
    roundRect(ctx, x + w - gw, y, gw, h, 4);
  } else {
    roundRect(ctx, x, y, gw, h, 4);
  }
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffb703');
  ctx.fillStyle = grad;
  if (flip) {
    roundRect(ctx, x + w - fw, y, fw, h, 4);
  } else {
    roundRect(ctx, x, y, fw, h, 4);
  }
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world) {
  const [a, b] = world.fighters;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Names and health.
  ctx.font = '700 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(a.def.name, 40, 44);
  ctx.font = '600 14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = a.def.trim;
  ctx.fillText(a.def.title, 40, 64);
  ctx.textAlign = 'right';
  ctx.font = '700 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.def.name, W - 40, 44);
  ctx.font = '600 14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = b.def.trim;
  ctx.fillText(b.def.title, W - 40, 64);
  ctx.textAlign = 'left';
  bar(ctx, 40, 72, 500, 20, a.hp / 100, a.hpShown / 100, '#e63946', false);
  bar(ctx, W - 540, 72, 500, 20, b.hp / 100, b.hpShown / 100, '#2a9d8f', true);
  // Round pips.
  for (let i = 0; i < ROUNDS_TO_WIN; i++) {
    ctx.fillStyle = i < a.rounds ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(52 + i * 26, 110, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.rounds ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(W - 52 - i * 26, 110, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.arc(640, 82, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, 82, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = world.timer <= 10 ? '#ff5964' : '#ffffff';
  ctx.font = '700 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), 640, 93);
  // Meter bars.
  ctx.textAlign = 'left';
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('LANTERN', 40, H - 44);
  ctx.textAlign = 'right';
  ctx.fillText('LANTERN', W - 40, H - 44);
  ctx.textAlign = 'left';
  bar(ctx, 40, H - 36, 300, 12, a.meter / 100, a.meter / 100, a.def.trim, false);
  bar(ctx, W - 340, H - 36, 300, 12, b.meter / 100, b.meter / 100, b.def.trim, true);
  // Controls hint.
  ctx.textAlign = 'center';
  ctx.font = '600 13px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G heavy · H blast   |   P2: ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / blast', 640, H - 12);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const big = world.phase === PHASE_ROUND_END || world.phase === PHASE_MATCH_END;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = big ? '#ff2e63' : '#ffd166';
  ctx.shadowBlur = 30;
  ctx.fillStyle = big ? '#ff5964' : '#ffd166';
  ctx.font = `900 ${big ? 92 : 64}px "Trebuchet MS", sans-serif`;
  ctx.fillText(world.banner, 640, 330);
  ctx.restore();
  if (world.bannerSub) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 22px "Trebuchet MS", sans-serif';
    ctx.fillText(world.bannerSub, 640, 372);
    ctx.restore();
  }
}

function drawTitle(ctx, world, t) {
  drawArena(ctx, t);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff7b00';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 96px "Trebuchet MS", sans-serif';
  ctx.fillText('ASH vs TEMPEST', 640, 250);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— LANTERN ROOFTOP DUEL —', 640, 300);
  ctx.font = '600 19px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('Two fighters. One rooftop. Best of three rounds, sixty seconds a round.', 640, 348);
  // The fighters pose on the roof.
  const a = world.fighters[0];
  const b = world.fighters[1];
  const savedA = { ...a, x: 400, y: GROUND_Y, state: 'idle', attack: null };
  const savedB = { ...b, x: 880, y: GROUND_Y, state: 'idle', attack: null };
  drawFighter(ctx, savedA, t);
  drawFighter(ctx, savedB, t);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const blink = Math.sin(t * 4) > -0.2;
  if (blink) ctx.fillText('PRESS ENTER TO FIGHT', 640, 640);
  ctx.font = '600 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('P1  A/D move · W jump · S block · F jab · G heavy · H blast', 640, 672);
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / blast', 640, 694);
}

function drawMatchEnd(ctx, world, t) {
  drawArena(ctx, t);
  const w = world.winner;
  if (w) {
    const posed = { ...w, x: 640, y: GROUND_Y, state: 'idle', attack: null, facing: 1 };
    drawFighter(ctx, posed, t);
  }
  drawBanner(ctx, world);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 18px "Trebuchet MS", sans-serif';
  ctx.fillText(`Final score — ASH ${world.fighters[0].rounds} : ${world.fighters[1].rounds} TEMPEST`, 640, 420);
  ctx.restore();
}

/** Draw the whole frame. `t` is wall seconds for idle animation. */
export function draw(ctx, world, t) {
  ctx.save();
  if (world.shake > 0.4) {
    ctx.translate(Math.sin(t * 91) * world.shake * 0.5, Math.cos(t * 83) * world.shake * 0.4);
  }
  if (world.phase === PHASE_TITLE) {
    drawTitle(ctx, world, t);
    ctx.restore();
    return;
  }
  if (world.phase === PHASE_MATCH_END) {
    drawMatchEnd(ctx, world, t);
    ctx.restore();
    return;
  }
  drawArena(ctx, t);
  for (const p of world.projectiles) drawProjectile(ctx, p, t);
  for (const f of world.fighters) drawFighter(ctx, f, t);
  for (const p of world.particles) {
    if (p.kind === 'spark') drawSpark(ctx, p);
    else {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  for (const fl of world.floats) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
    ctx.fillStyle = fl.color;
    ctx.font = '900 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fl.text, fl.x, fl.y);
    ctx.restore();
  }
  drawHud(ctx, world);
  if (world.phase === PHASE_INTRO || world.phase === PHASE_ROUND_END) drawBanner(ctx, world);
  ctx.restore();
}
