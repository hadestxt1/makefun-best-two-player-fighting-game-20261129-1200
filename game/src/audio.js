// Tiny WebAudio sound effects, synthesized on the spot — no audio
// files, no network. Created lazily on the first user gesture; the
// staged screenshots never touch it.

let ctx = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

/** Call from a keydown/click handler so the browser allows sound. */
export function unlockAudio() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freqFrom, freqTo, dur, type, gain) {
  const c = ac();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freqFrom, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish; a failure never breaks the duel.
  }
}

function noise(dur, gain, lowpass) {
  const c = ac();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch {
    // See above.
  }
}

const SOUNDS = {
  hit() { tone(190, 70, 0.09, 'square', 0.16); noise(0.07, 0.12, 900); },
  heavyHit() { tone(140, 45, 0.16, 'square', 0.22); noise(0.14, 0.2, 700); },
  block() { tone(620, 520, 0.05, 'triangle', 0.1); },
  jump() { tone(280, 420, 0.09, 'sine', 0.07); },
  special() { tone(300, 900, 0.22, 'sawtooth', 0.1); },
  clash() { tone(500, 120, 0.2, 'sawtooth', 0.18); noise(0.16, 0.16, 2400); },
  ko() { tone(90, 30, 0.7, 'sine', 0.3); noise(0.5, 0.22, 400); },
  matchEnd() { tone(392, 392, 0.14, 'triangle', 0.14); setTimeout(() => tone(523, 523, 0.14, 'triangle', 0.14), 140); setTimeout(() => tone(659, 659, 0.3, 'triangle', 0.16), 280); },
  time() { tone(440, 440, 0.1, 'triangle', 0.12); },
  noMeter() { tone(160, 120, 0.08, 'square', 0.08); },
};

/** Play the named effect, if audio is available. Unknown names are ignored. */
export function sfx(name) {
  const fn = SOUNDS[name];
  if (fn) fn();
}
