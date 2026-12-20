// input-controls.js — keyboard + mouse flight controls. Arrows/WASD bank and
// pitch, mouse position steers gently, W/S throttle, SPACE drops the rescue
// sled or crate, F flaps, C camera, P pause, M mute, ESC back to the hangar.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, active: false };
  const pressed = new Set();
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.active = true;
  });
  canvas.addEventListener('mousedown', () => pressed.add('MouseDrop'));
  return {
    // Continuous flight axes for this frame.
    axes() {
      let roll = 0, pitch = 0, throttle = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;
      if (keys.has('ArrowUp')) pitch -= 1;
      if (keys.has('ArrowDown')) pitch += 1;
      if (keys.has('KeyW')) throttle += 1;
      if (keys.has('KeyS')) throttle -= 1;
      if (mouse.active && roll === 0) roll = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.4));
      if (mouse.active && pitch === 0) pitch = Math.max(-1, Math.min(1, (0.5 - mouse.y) * 2.0));
      return { rollInput: roll, pitchInput: pitch, throttleDelta: throttle, flaps: keys.has('KeyF') };
    },
    // One-shot key presses, consumed by the caller.
    take(code) {
      const had = pressed.has(code);
      pressed.delete(code);
      return had;
    },
    held(code) { return keys.has(code); },
    clearPressed() { pressed.clear(); },
  };
}

export const CONTROL_HELP = [
  'ENTER fly · ↑↓ sortie · 1-4 airframe · B refits',
  'A/D or ←/→ bank · ↑/↓ pitch · mouse steers',
  'W/S throttle · SPACE drop sled/crate · F flaps',
  'C cockpit/chase · P pause · R restart · M mute · ESC hangar',
];
