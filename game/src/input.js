// Mouse and keyboard, in logical playfield coordinates. The canvas fills the window and
// the 1280x720 field is scaled to fit, so client pixels are mapped through the same fit
// the renderer uses. Pointer events feed the game loop; keys are edge-detected per frame.
import { FIELD } from './config.js';

export function createInput(canvas) {
  const keysDown = new Set();
  const keysPressed = new Set();
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, down: false, rightDown: false, moved: false };
  let wheelDelta = 0;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
  }

  function onPointerMove(event) {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  }

  function onPointerDown(event) {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    if (event.button === 2) mouse.rightDown = true;
    else mouse.down = true;
    mouse.moved = true;
  }

  function onPointerUp(event) {
    if (event.button === 2) mouse.rightDown = false;
    else mouse.down = false;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keysDown.add(event.code);
    keysPressed.add(event.code);
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    keysDown.delete(event.code);
  }

  function onWheel(event) {
    wheelDelta += event.deltaY;
    event.preventDefault();
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    mouse,
    down(code) { return keysDown.has(code); },
    /** True once for the frame after the key went down, then cleared by takePressed(). */
    pressed(code) { return keysPressed.has(code); },
    takePressed() {
      const out = new Set(keysPressed);
      keysPressed.clear();
      return out;
    },
    takeWheel() {
      const d = wheelDelta;
      wheelDelta = 0;
      return d;
    },
    driveDirection() {
      const left = keysDown.has('KeyA') || keysDown.has('ArrowLeft');
      const right = keysDown.has('KeyD') || keysDown.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
  };
}
