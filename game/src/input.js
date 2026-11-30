// Emberfall: keyboard and mouse. WASD / arrows move, E gathers, Space swings the
// axe, Q eats a berry, F cooks at a fire, B builds a campfire, N builds a shelter,
// C opens the craft panel. Clicks on the canvas attack toward the mouse or press a
// HUD button; Enter starts, R restarts after the end.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // Movement direction read each frame, normalised in the caller.
    dx: 0,
    dy: 0,
    // Clicks waiting to be consumed, in canvas pixels: { x, y }.
    clicks: [],
    mouse: { x: 0, y: 0 },
    // Edge-triggered verbs, set on keydown and cleared by the consumer.
    pressed: new Set(),
  };

  const keyName = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyName(e));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    input.mouse = toCanvas(e);
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    input.mouse = p;
    input.clicks.push(p);
  });

  return input;
}

/** Read the held movement keys into input.dx / input.dy (-1, 0 or 1 each). */
export function readMovement(input) {
  const k = input.keys;
  const left = k.has('a') || k.has('ArrowLeft');
  const right = k.has('d') || k.has('ArrowRight');
  const up = k.has('w') || k.has('ArrowUp');
  const down = k.has('s') || k.has('ArrowDown');
  input.dx = (right ? 1 : 0) - (left ? 1 : 0);
  input.dy = (down ? 1 : 0) - (up ? 1 : 0);
}

/** True once when the key was pressed since the last check; consumes it. */
export function wasPressed(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

/** Take the next unconsumed click, or null. */
export function nextClick(input) {
  return input.clicks.shift() ?? null;
}
