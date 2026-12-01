// Keyboard and mouse. The firefly is steered one of two ways, whichever the player touched last:
// held WASD/arrow keys give a direction, or the mouse cursor gives a point to chase. One-shot
// presses (start, pause, restart, mute) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export const STEER_KEYS = 'keys';
export const STEER_MOUSE = 'mouse';

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

/**
 * Listen on the window and the canvas. `toField(clientX, clientY)` maps a mouse position to pond
 * coordinates (the renderer knows the scale).
 */
export function createInput(canvas, toField) {
  const held = { up: false, down: false, left: false, right: false };
  const cursor = { x: 640, y: 360 };
  let mode = STEER_MOUSE;
  let actions = 0;

  function setKey(code, down) {
    if (UP.has(code)) held.up = down;
    else if (DOWN.has(code)) held.down = down;
    else if (LEFT.has(code)) held.left = down;
    else if (RIGHT.has(code)) held.right = down;
    else return false;
    if (down) mode = STEER_KEYS;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (setKey(event.code, true)) {
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    setKey(event.code, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = toField(event.clientX, event.clientY);
    cursor.x = point.x;
    cursor.y = point.y;
    mode = STEER_MOUSE;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    cursor.x = point.x;
    cursor.y = point.y;
    mode = STEER_MOUSE;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** What the firefly should do this step: a direction (keys) or a point to chase (mouse). */
    steering() {
      if (mode === STEER_KEYS) {
        return {
          mode,
          dx: (held.right ? 1 : 0) - (held.left ? 1 : 0),
          dy: (held.down ? 1 : 0) - (held.up ? 1 : 0),
        };
      }
      return { mode, x: cursor.x, y: cursor.y };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
