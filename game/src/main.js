import { STEP, BEST_KEY } from './config.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot, autopilot } from './shots.js';

const params = new URLSearchParams(location.search);
const parsed = Number.parseInt(params.get('seed') ?? '1', 10);
const seed = Number.isFinite(parsed) ? parsed : 1;
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed), renderer = createRenderer(canvas), audio = createAudio();
window.__shotReady = false;
let screen = 'title', best = 'MAKE YOUR FIRST CUP RUN', bestMargin = -100, muted = false;
try {
  const saved = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
  if (saved && typeof saved.label === 'string' && Number.isFinite(saved.margin)) { best = saved.label; bestMargin = saved.margin; }
} catch { /* Private browsing still plays a complete match. */ }

if (params.has('shot')) {
  const scene = stageShot(params.get('shot'), world);
  let paints = 0;
  function paintShot() {
    renderer.draw(world.state, scene.screen, scene.best);
    if (++paints < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  const input = createInput(canvas, audio.unlock);
  let previous = performance.now(), accumulator = 0, queued = {};
  function start() {
    world.reset(); input.clear(); queued = {}; accumulator = 0; screen = 'play'; audio.play('whistle');
    status.textContent = 'Kick-off! Harimau Rimba attacks to the right.';
  }
  function finish() {
    screen = 'end';
    const s = world.state, margin = s.score[0] - s.score[1];
    status.textContent = `Full time. Rimba ${s.score[0]}, Elang ${s.score[1]}. Press R to restart.`;
    if (margin > bestMargin) {
      bestMargin = margin; best = `RIMBA ${s.score[0]} – ${s.score[1]} ELANG`;
      try { localStorage.setItem(BEST_KEY, JSON.stringify({ label: best, margin })); } catch { /* Session best survives without storage. */ }
    }
  }
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'KeyM') { muted = audio.toggle(); e.preventDefault(); }
    if (e.code === 'KeyP' && (screen === 'play' || screen === 'paused')) { screen = screen === 'play' ? 'paused' : 'play'; input.clear(); queued = {}; accumulator = 0; }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') { screen = 'paused'; input.clear(); queued = {}; }
  });
  function frame(now) {
    requestAnimationFrame(frame);
    const control = input.read();
    if ((screen === 'title' && control.start) || ((screen === 'end' || screen === 'play') && control.restart)) start();
    else if (screen === 'paused' && control.start) screen = 'play';
    else {
      // Keep edge-triggered actions until a simulation tick consumes them.
      if (control.pass) queued.pass = true;
      if (control.shoot !== undefined) { queued.shoot = control.shoot; queued.target = control.target; }
    }
    accumulator += Math.min(0.2, (now - previous) / 1000); previous = now;
    if (screen === 'title' || screen === 'play') {
      while (accumulator >= STEP) {
        if (screen === 'title') {
          world.step(STEP, autopilot(world.state));
          if (world.state.elapsed > 28) world.reset();
        } else {
          const events = world.step(STEP, { ...control, ...queued }); queued = {};
          // Discrete actions occur once even if a frame catches up several steps.
          control.pass = false; control.shoot = undefined; control.target = undefined;
          for (const event of events) audio.play(event);
          if (events.includes('goal')) status.textContent = `Goal! Rimba ${world.state.score[0]}, Elang ${world.state.score[1]}.`;
          if (world.state.over) { finish(); accumulator = 0; break; }
        }
        accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best, muted);
  }
  requestAnimationFrame(frame);
}
