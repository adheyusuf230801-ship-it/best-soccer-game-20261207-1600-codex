import { VIEW } from './config.js';

export function createInput(canvas, awaken) {
  const keys = new Set();
  let start = false, restart = false, pass = false, shoot, target;
  const accepted = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyX','KeyR','Enter']);
  window.addEventListener('keydown', e => {
    if (!accepted.has(e.code)) return;
    e.preventDefault(); awaken();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Enter') start = true;
    if (e.code === 'KeyR') restart = true;
    if (e.code === 'KeyX') pass = true;
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'Space' && keys.has('Space')) shoot = true;
    keys.delete(e.code);
  });
  canvas.addEventListener('pointerdown', e => {
    awaken(); start = true;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    target = { x: (e.clientX - rect.left - (rect.width - VIEW.width * scale) / 2) / scale, y: (e.clientY - rect.top - (rect.height - VIEW.height * scale) / 2) / scale };
    shoot = 0.64;
    canvas.focus();
  });
  function clear() { keys.clear(); pass = false; shoot = undefined; target = undefined; }
  window.addEventListener('blur', clear);
  return {
    clear,
    read() {
      const result = {
        x: Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')),
        y: Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')),
        sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'), charge: keys.has('Space'),
        start, restart, pass, shoot, target,
      };
      start = restart = pass = false; shoot = target = undefined;
      return result;
    },
  };
}
