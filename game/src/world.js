import { PITCH as F, PLAYER, BALL, TEAMS, MATCH_SECONDS, clamp, distance } from './config.js';
import { createRandom } from './random.js';

const HOME = [[45, 240], [300, 150], [300, 335], [480, 105], [490, 365]];
const direction = team => team === 0 ? 1 : -1;
const goalX = team => team === 0 ? F.right + 10 : F.left - 10;
const unit = (x, y) => { const m = Math.hypot(x, y) || 1; return [x / m, y / m]; };

export function createWorld(seed = 1) {
  let random;
  const state = {};
  function reset() {
    random = createRandom(seed);
    Object.assign(state, { seed, elapsed: 0, remaining: MATCH_SECONDS, over: false, score: [0, 0], shots: [0, 0], goals: [], players: [], controlled: 4, charge: 0, celebration: 0, shake: 0, particles: [], popups: [], events: [], message: 'FIND THE GAP. MAKE YOUR RUN.', messageTime: 3, lastTeam: 0, kickoffTeam: 0, possessionTime: 0 });
    for (let team = 0; team < 2; team++) for (let role = 0; role < 5; role++) {
      state.players.push({ id: team * 5 + role, team, role, name: TEAMS[team].names[role], number: TEAMS[team].numbers[role], x: 0, y: 0, vx: 0, vy: 0, facingX: direction(team), facingY: 0, stamina: 1, cooldown: 0, held: 0, gait: 0 });
    }
    state.ball = { x: 640, y: F.cy, vx: 0, vy: 0, z: 0, vz: 0, owner: null, last: 4, lock: 0, trail: [] };
    kickoff(0);
  }
  function kickoff(team) {
    for (const p of state.players) {
      const h = HOME[p.role];
      p.x = p.team === 0 ? F.left + h[0] : F.right - h[0];
      p.y = F.top + h[1]; p.vx = p.vy = 0; p.held = 0; p.cooldown = 0.5;
    }
    const p = state.players[team * 5 + 4];
    p.x = 640 - direction(team) * 23; p.y = F.cy;
    Object.assign(state.ball, { x: 640, y: F.cy, vx: 0, vy: 0, z: 0, vz: 0, owner: p.id, last: p.id, lock: 0.45, trail: [] });
    state.controlled = team === 0 ? p.id : 4;
    state.charge = 0;
  }
  function say(text, seconds = 2) { state.message = text; state.messageTime = seconds; }
  function bestPass(p) {
    let best = null, value = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== p.team || mate.id === p.id || mate.role === 0) continue;
      const d = distance(p, mate);
      if (d < 45 || d > 620) continue;
      let clearance = 180;
      for (const foe of state.players) if (foe.team !== p.team) {
        const dx = mate.x - p.x, dy = mate.y - p.y;
        const t = clamp(((foe.x - p.x) * dx + (foe.y - p.y) * dy) / (d * d), 0.1, 1);
        clearance = Math.min(clearance, Math.hypot(foe.x - p.x - dx * t, foe.y - p.y - dy * t));
      }
      const score = clearance * 1.7 + (mate.x - p.x) * direction(p.team) * 0.45 - d * 0.09;
      if (score > value) { value = score; best = mate; }
    }
    return best;
  }
  function kick(p, power, target, pass = false) {
    const b = state.ball;
    if (b.owner !== p.id || p.cooldown > 0) return;
    let tx = target?.x ?? goalX(p.team), ty = target?.y ?? F.cy;
    if (!pass && !target) {
      // Long range and tired legs widen the shot cone; blue forwards also misjudge shots.
      const spread = Math.max(0, Math.abs(tx - p.x) - 220) * 0.19 + (1 - p.stamina) * 52 + (p.team === 1 ? 36 : 12);
      ty += (random() - 0.5) * spread * 2;
    }
    const [nx, ny] = unit(tx - b.x, ty - b.y);
    const speed = pass ? BALL.passSpeed : 300 + BALL.shotSpeed * power;
    b.owner = null; b.last = p.id; b.vx = nx * speed; b.vy = ny * speed;
    b.vz = pass ? 5 : 12 + power * 72; b.z = 1; b.lock = 0.19;
    p.cooldown = 0.4; p.held = 0;
    state.lastTeam = p.team;
    state.events.push('kick');
    if (!pass) {
      const gy = b.y + (goalX(p.team) - b.x) * ny / (nx || 0.001);
      if (Math.abs(gy - F.cy) < F.goalHalf) state.shots[p.team]++;
      say(power > 0.7 ? 'DRIVEN SHOT!' : 'SHOT AWAY', 1.3);
    } else {
      say('THROUGH THE LINES', 1.2);
      state.popups.push({ x: p.x, y: p.y - 38, text: 'PASS →', life: 0.9, team: p.team });
    }
  }
  function passBall(p) {
    const mate = bestPass(p);
    if (mate) kick(p, 0, { x: mate.x + mate.vx * 0.35 + direction(p.team) * 32, y: mate.y + mate.vy * 0.3 }, true);
    else kick(p, 0.1, { x: p.x + p.facingX * 180, y: p.y + p.facingY * 180 }, true);
  }
  function move(p, x, y, sprint, dt, speedScale = 1) {
    const length = Math.hypot(x, y);
    const running = sprint && length > 0.1 && p.stamina > 0.08;
    p.stamina = clamp(p.stamina + (running ? -PLAYER.drain : PLAYER.refill) * dt, 0, 1);
    const speed = (running ? PLAYER.sprint : PLAYER.speed) * (p.role === 0 ? 0.82 : 1) * speedScale;
    const [nx, ny] = length > 0.06 ? unit(x, y) : [0, 0];
    p.vx += (nx * speed - p.vx) * Math.min(1, dt * 12);
    p.vy += (ny * speed - p.vy) * Math.min(1, dt * 12);
    p.x = clamp(p.x + p.vx * dt, F.left + 13, F.right - 13);
    p.y = clamp(p.y + p.vy * dt, F.top + 14, F.bottom - 14);
    if (length > 0.1) { p.facingX = nx; p.facingY = ny; }
    p.gait += Math.hypot(p.vx, p.vy) * dt * 0.09;
  }
  function ai(p, dt) {
    const b = state.ball, owner = state.players[b.owner];
    const dir = direction(p.team);
    const own = owner?.team === p.team;
    const margin = state.score[p.team] - state.score[1 - p.team];
    const closing = p.role !== 0 && !own && distance(p, b) < 220;
    let tx, ty;
    if (p.role === 0) {
      tx = p.team === 0 ? F.left + 27 : F.right - 27;
      ty = clamp(b.y, F.cy - 60, F.cy + 60);
      if (b.owner === p.id) { p.held += dt; if (p.held > 0.65) passBall(p); }
    } else if (b.owner === p.id) {
      p.held += dt;
      tx = goalX(p.team); ty = F.cy + Math.sin(state.elapsed * 0.6 + p.id) * 45;
      if (Math.abs(tx - p.x) < 320 && p.held > 0.6) kick(p, 0.48 + random() * 0.21);
      else if (p.held > 1.5 && state.players.some(f => f.team !== p.team && distance(f, p) < 65)) passBall(p);
    } else {
      const squad = state.players.filter(f => f.team === p.team && f.role !== 0 && f.id !== b.owner);
      squad.sort((a, c) => distance(a, b) - distance(c, b));
      if ((!own && squad[0]?.id === p.id) || (b.owner === null && squad[1]?.id === p.id && distance(p, b) < 210)) {
        tx = b.x + b.vx * 0.12; ty = b.y + b.vy * 0.12;
      } else {
        const base = HOME[p.role];
        const advance = own ? 210 : -20;
        tx = (p.team === 0 ? F.left + base[0] : F.right - base[0]) + (b.x - 640) * 0.4 + dir * advance;
        ty = F.top + base[1] + (b.y - F.cy) * 0.22 + Math.sin(state.elapsed * 0.8 + p.id) * 24;
        if (!own && owner && p.role < 3) { tx = owner.x - dir * 110; ty = F.top + base[1] + (owner.y - F.cy) * 0.4; }
      }
    }
    // Small score-aware adjustments keep a trailing side engaged.
    if (margin >= 2 && p.role !== 0 && b.owner !== p.id) tx -= dir * 16;
    move(p, tx - p.x, ty - p.y, closing && p.stamina > 0.45, dt, closing && margin <= -2 ? 1.04 : 1);
  }
  function scoreGoal(team) {
    state.score[team]++;
    const scorer = state.players[state.ball.last];
    const name = scorer.team === team ? scorer.name : `${scorer.name} (OG)`;
    state.goals.push({ team, name, time: Math.ceil(state.elapsed), number: scorer.number });
    state.celebration = 2.7; state.shake = 1; state.kickoffTeam = 1 - team;
    state.ball.owner = null; state.ball.vx = state.ball.vy = 0;
    state.events.push('goal'); say(`${name} · ${TEAMS[team].short} ${state.score[team]}`, 3);
    state.popups.push({ x: state.ball.x, y: state.ball.y - 25, text: '+1 GOOOL!', life: 2.7, team });
    for (let i = 0; i < 130; i++) state.particles.push({ x: 640, y: 260, vx: (random() - 0.5) * 650, vy: -random() * 280, life: 1.5 + random() * 2, color: i % 3 === 0 ? '#fff0c6' : TEAMS[team].color, spin: random() * 6 });
  }
  function ballPhysics(dt) {
    const b = state.ball;
    b.lock = Math.max(0, b.lock - dt);
    const owner = state.players[b.owner];
    if (owner) {
      const [nx, ny] = unit(owner.facingX * 0.5 + direction(owner.team) * 0.5, owner.facingY * 0.6);
      b.x = owner.x + nx * 19; b.y = owner.y + ny * 19; b.z = Math.abs(Math.sin(owner.gait)) * 1.5;
      b.vx = owner.vx; b.vy = owner.vy;
      state.possessionTime += dt;
      for (const foe of state.players) {
        const pressing = foe.role !== 0 && foe.id !== state.controlled && state.score[owner.team] - state.score[foe.team] >= 2;
        if (foe.team !== owner.team && distance(foe, owner) < PLAYER.tackle + (pressing ? 2 : 0) && foe.cooldown <= 0 && owner.held > (pressing ? 0.47 : 0.55)) {
        if (random() < dt * (foe.team === 0 ? 2.5 : 1.45)) {
          b.owner = foe.id; foe.held = 0; owner.cooldown = 0.75; state.charge = 0;
          say('CLEAN TAKEAWAY', 1); state.events.push('tackle'); break;
        }
        }
      }
      return;
    }
    const oldX = b.x, oldY = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const friction = Math.exp(-BALL.friction * dt * (b.z > 1 ? 0.16 : 1));
    b.vx *= friction; b.vy *= friction;
    b.vz -= BALL.gravity * dt; b.z += b.vz * dt;
    if (b.z < 0) { b.z = 0; b.vz = Math.abs(b.vz) > 8 ? -b.vz * 0.35 : 0; }
    for (const x of [F.left, F.right]) for (const y of [F.cy - F.goalHalf, F.cy + F.goalHalf]) {
      if (b.z >= 40) continue;
      // Sweep the ball against the round post: a fast shot must not skip its front face.
      const dx = b.x - oldX, dy = b.y - oldY, px = oldX - x, py = oldY - y;
      const a = dx * dx + dy * dy, q = 2 * (px * dx + py * dy), r = px * px + py * py - 121;
      const discriminant = q * q - 4 * a * r;
      let hit = r <= 0 ? 0 : a > 0 && discriminant >= 0 ? (-q - Math.sqrt(discriminant)) / (2 * a) : -1;
      if (hit < 0 || hit > 1) continue;
      const [nx, ny] = unit(oldX + dx * hit - x, oldY + dy * hit - y);
      const dot = b.vx * nx + b.vy * ny;
      if (dot >= 0) continue;
      b.vx -= 1.8 * dot * nx; b.vy -= 1.8 * dot * ny;
      b.x = x + nx * 11.1 + b.vx * dt * (1 - hit);
      b.y = y + ny * 11.1 + b.vy * dt * (1 - hit);
      state.events.push('post');
    }
    if (b.y < F.top + 6 || b.y > F.bottom - 6) { b.y = clamp(b.y, F.top + 6, F.bottom - 6); b.vy *= -0.76; }
    if (b.x < F.left || b.x > F.right) {
      if (Math.abs(b.y - F.cy) < F.goalHalf - 5 && b.z < 40) {
        if (b.x < F.left - 12 || b.x > F.right + 12) { scoreGoal(b.x > 640 ? 0 : 1); return; }
      } else { b.x = clamp(b.x, F.left + 6, F.right - 6); b.vx *= -0.72; if (b.z >= 40) say('OVER THE BAR', 1.5); }
    }
    if (b.lock <= 0 && b.z < 17) {
      const candidates = [...state.players].sort((a, c) => distance(a, b) - distance(c, b));
      for (const p of candidates) if (p.cooldown <= 0 && distance(p, b) < 24) {
        // An occasional heavy blue touch leaves a loose ball to press.
        if (p.team === 1 && random() < 0.17 && Math.hypot(b.vx, b.vy) > 150) {
          b.vx = direction(p.team) * 160; b.vy = (random() - 0.5) * 200; b.lock = 0.32; p.cooldown = 0.28;
        } else { b.owner = p.id; b.last = p.id; b.vz = 0; p.held = 0; state.lastTeam = p.team; }
        break;
      }
    }
  }
  function step(dt, input = {}) {
    state.events = [];
    if (state.over) return state.events;
    state.elapsed = Math.min(MATCH_SECONDS, state.elapsed + dt);
    state.remaining = Math.max(0, MATCH_SECONDS - state.elapsed);
    state.messageTime = Math.max(0, state.messageTime - dt);
    state.shake = Math.max(0, state.shake - dt * 1.7);
    for (const part of state.particles) { part.x += part.vx * dt; part.y += part.vy * dt; part.vy += 220 * dt; part.life -= dt; part.spin += dt * 5; }
    state.particles = state.particles.filter(p => p.life > 0);
    for (const pop of state.popups) { pop.life -= dt; pop.y -= dt * 18; }
    state.popups = state.popups.filter(p => p.life > 0);
    if (state.remaining <= 0) { state.over = true; state.charge = 0; state.events.push('whistle'); return state.events; }
    if (state.celebration > 0) {
      state.celebration -= dt;
      if (state.celebration <= 0) { kickoff(state.kickoffTeam); state.events.push('whistle'); }
      return state.events;
    }
    const b = state.ball;
    const orangeOwner = state.players[b.owner]?.team === 0 ? b.owner : null;
    const nearest = state.players.filter(p => p.team === 0 && p.role !== 0).sort((a, c) => distance(a, b) - distance(c, b))[0];
    const next = orangeOwner ?? nearest.id;
    if (next !== state.controlled) { state.controlled = next; state.charge = 0; }
    for (const p of state.players) {
      p.cooldown = Math.max(0, p.cooldown - dt);
      if (p.id === state.controlled) {
        p.held += dt;
        move(p, input.x || 0, input.y || 0, input.sprint, dt);
        if (input.charge && b.owner === p.id) state.charge = Math.min(1, state.charge + dt / 0.85);
        if (input.pass) { passBall(p); state.charge = 0; }
        if (input.shoot !== undefined) {
          const power = typeof input.shoot === 'number' ? input.shoot : state.charge;
          if (power < 0.15 && !input.target) kick(p, 0, { x: p.x + p.facingX * 230, y: p.y + p.facingY * 230 }, true);
          else kick(p, power, input.target);
          state.charge = 0;
        }
      } else ai(p, dt);
    }
    // Soft player separation stops stacks without trapping a dribbler.
    for (let i = 0; i < state.players.length; i++) for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i], c = state.players[j], d = distance(a, c);
      if (d > 0 && d < 26) {
        const push = (26 - d) * 0.23, nx = (c.x - a.x) / d, ny = (c.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
      }
    }
    ballPhysics(dt);
    b.trail.unshift({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 12) b.trail.pop();
    return state.events;
  }
  reset();
  return { state, reset, step, bestPass };
}
