// Screenshot scenes are actual fixed-step matches, driven through the same public input.
import { STEP, PITCH as F, distance } from './config.js';

export function autopilot(state) {
  const p = state.players[state.controlled], b = state.ball;
  if (!p) return {};
  if (b.owner === p.id) {
    const marked = state.players.some(f => f.team === 1 && distance(f, p) < 68);
    const range = F.right - p.x;
    if (range < 310 && p.cooldown <= 0 && p.held > 0.55) return { x: 1, y: (F.cy - p.y) / 120, shoot: 0.58 };
    if (marked && p.held > 0.9 && p.cooldown <= 0) return { x: 1, pass: true };
    return { x: 1, y: (F.cy - p.y) / 180, sprint: range > 330 && p.stamina > 0.4 };
  }
  return { x: b.x + b.vx * 0.16 - p.x, y: b.y + b.vy * 0.16 - p.y, sprint: distance(p, b) > 90 && p.stamina > 0.35 };
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < 5 / STEP; i++) world.step(STEP, autopilot(world.state));
    return { screen: 'title', best: 'MAKE YOUR FIRST CUP RUN' };
  }
  const end = name === 'end';
  for (let i = 0; i < 125 / STEP; i++) {
    world.step(STEP, autopilot(world.state));
    const s = world.state;
    // Second half, after a real goal; pause on a real moving ball away from kick-off.
    if (!end && s.elapsed >= 74 && s.score[0] + s.score[1] > 0 && s.celebration <= 0 && s.ball.owner === null && s.ball.z > 4 && Math.abs(s.ball.x - 640) > 150) break;
    if (s.over) break;
  }
  return { screen: world.state.over ? 'end' : 'play', best: 'CUP RUN COMPLETE' };
}
