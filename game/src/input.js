// Garuda Cup — keyboard and mouse input. Keys are tracked as a held set; edges
// (a key pressed since the last read) are reported once through takeActions.
import { VIEW } from './config.js';

const KEY_UP = ['KeyW', 'ArrowUp'];
const KEY_DOWN = ['KeyS', 'ArrowDown'];
const KEY_LEFT = ['KeyA', 'ArrowLeft'];
const KEY_RIGHT = ['KeyD', 'ArrowRight'];
const KEY_SHOOT = ['Space', 'KeyJ'];
const KEY_PASS = ['KeyK', 'KeyX'];
const KEY_SPRINT = ['ShiftLeft', 'ShiftRight', 'KeyL'];

export function createInput(canvas) {
  const held = new Set();
  const edges = {
    confirm: false,
    pause: false,
    mute: false,
    restart: false,
    pass: false,
    shootDown: false,
    shootUp: false,
    click: null,
  };

  function logicalPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (KEY_UP.includes(event.code) || KEY_DOWN.includes(event.code) ||
        KEY_LEFT.includes(event.code) || KEY_RIGHT.includes(event.code) ||
        event.code === 'Space') {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter') edges.confirm = true;
    if (event.code === 'KeyP') edges.pause = true;
    if (event.code === 'KeyM') edges.mute = true;
    if (event.code === 'KeyR') edges.restart = true;
    if (KEY_PASS.includes(event.code)) edges.pass = true;
    if (KEY_SHOOT.includes(event.code)) edges.shootDown = true;
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (KEY_SHOOT.includes(event.code)) edges.shootUp = true;
  });

  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousedown', (event) => {
    edges.click = logicalPoint(event);
  });

  function direction() {
    let mx = 0;
    let my = 0;
    if (KEY_LEFT.some((k) => held.has(k))) mx -= 1;
    if (KEY_RIGHT.some((k) => held.has(k))) mx += 1;
    if (KEY_UP.some((k) => held.has(k))) my -= 1;
    if (KEY_DOWN.some((k) => held.has(k))) my += 1;
    if (mx !== 0 && my !== 0) {
      mx *= Math.SQRT1_2;
      my *= Math.SQRT1_2;
    }
    return { mx, my };
  }

  function takeActions() {
    const out = { ...edges, click: edges.click };
    edges.confirm = false;
    edges.pause = false;
    edges.mute = false;
    edges.restart = false;
    edges.pass = false;
    edges.shootDown = false;
    edges.shootUp = false;
    edges.click = null;
    return out;
  }

  function isShootHeld() {
    return KEY_SHOOT.some((k) => held.has(k));
  }

  function isSprintHeld() {
    return KEY_SPRINT.some((k) => held.has(k));
  }

  function clearHeld() {
    held.clear();
    edges.shootDown = false;
    edges.shootUp = false;
  }

  return { direction, takeActions, isShootHeld, isSprintHeld, clearHeld };
}
