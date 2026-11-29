// Keyboard input for two players on one keyboard, plus the menu keys.
// Player 1: A/D move, W jump, S crouch-block, F jab, G heavy kick,
// H lantern blast. Player 2: arrows move/jump/crouch, comma jab,
// period heavy kick, slash lantern blast. Enter starts, R rematches.

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  down: 'KeyS',
  jab: 'KeyF',
  heavy: 'KeyG',
  special: 'KeyH',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  down: 'ArrowDown',
  jab: 'Comma',
  heavy: 'Period',
  special: 'Slash',
};

const EMPTY = { left: false, right: false, jump: false, down: false, jab: false, heavy: false, special: false };

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    p1: { ...EMPTY },
    p2: { ...EMPTY },
  };
}

/** Feed a DOM key event into the input state. */
export function keyDown(input, code) {
  if (!input.keys.has(code)) input.pressed.add(code);
  input.keys.add(code);
  sync(input);
}

export function keyUp(input, code) {
  input.keys.delete(code);
  sync(input);
}

function read(keys, map) {
  const out = { ...EMPTY };
  for (const [action, code] of Object.entries(map)) out[action] = keys.has(code);
  return out;
}

function sync(input) {
  input.p1 = read(input.keys, P1_KEYS);
  input.p2 = read(input.keys, P2_KEYS);
}

/** True once for a key pressed since the last frame, then consumed. */
export function wasPressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** Clear the edge-triggered presses at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
}

/** An input object with no keys held, for autopilot and idle frames. */
export function emptyInput() {
  return { ...EMPTY };
}
