import { VIEW, PITCH as F, TEAMS, MATCH_SECONDS, clamp } from './config.js';

const INK = '#0c2422', CREAM = '#fff3d7', MUTED = '#9db9a5', GOLD = '#e9e99d';
const clock = value => `${Math.floor(Math.ceil(value) / 60)}:${String(Math.ceil(value) % 60).padStart(2, '0')}`;

export function createRenderer(canvas) {
  const c = canvas.getContext('2d');
  let scale = 1, ox = 0, oy = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    ox = (canvas.width - VIEW.width * scale) / 2; oy = (canvas.height - VIEW.height * scale) / 2;
  }
  function rect(x, y, w, h, color, r = 0) {
    c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
  }
  function line(x, y, xx, yy, color, width = 1) {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(x, y); c.lineTo(xx, yy); c.stroke();
  }
  function circle(x, y, r, color, stroke = false, width = 1) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    if (stroke) { c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
    else { c.fillStyle = color; c.fill(); }
  }
  function text(value, x, y, size = 14, color = CREAM, weight = 500, align = 'left') {
    c.fillStyle = color; c.font = `${weight} ${size}px "Trebuchet MS", Arial, sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(value, x, y);
  }
  function tracking(value, x, y, size, color, space = 3) {
    c.fillStyle = color; c.font = `700 ${size}px Arial, sans-serif`; c.textAlign = 'left';
    for (const letter of value) { c.fillText(letter, x, y); x += c.measureText(letter).width + space; }
  }
  function tiger(x, y, size, color) {
    c.save(); c.translate(x, y); c.scale(size / 40, size / 40);
    c.fillStyle = color; c.beginPath(); c.moveTo(-18, -18); c.lineTo(-5, -12); c.lineTo(5, -12); c.lineTo(18, -18); c.lineTo(16, 9); c.lineTo(0, 22); c.lineTo(-16, 9); c.closePath(); c.fill();
    line(-13, -5, -5, 0, INK, 3); line(13, -5, 5, 0, INK, 3); line(-14, 5, -7, 7, INK, 3); line(14, 5, 7, 7, INK, 3);
    c.fillStyle = INK; c.beginPath(); c.moveTo(-4, 9); c.lineTo(4, 9); c.lineTo(0, 14); c.fill(); c.restore();
  }
  function eagle(x, y, size, color) {
    c.save(); c.translate(x, y); c.scale(size / 40, size / 40);
    c.fillStyle = color; c.beginPath(); c.moveTo(-22, -12); c.lineTo(-5, -4); c.lineTo(0, -14); c.lineTo(5, -4); c.lineTo(22, -12); c.lineTo(14, 9); c.lineTo(4, 6); c.lineTo(0, 20); c.lineTo(-4, 6); c.lineTo(-14, 9); c.closePath(); c.fill(); c.restore();
  }
  function jungle() {
    // Palm fronds and the floodlit haze are code-drawn stadium scenery.
    for (const side of [-1, 1]) {
      c.save(); c.translate(side < 0 ? 5 : 1275, 70); c.scale(side < 0 ? 1 : -1, 1);
      for (let k = 0; k < 6; k++) {
        c.save(); c.rotate(-0.6 + k * 0.24); c.fillStyle = k % 2 ? '#123b30' : '#194735';
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(82, -62, 164, -2); c.quadraticCurveTo(72, -22, 0, 0); c.fill(); c.restore();
      }
      c.restore();
    }
  }
  function crowd(s) {
    rect(58, 145, 1164, 30, '#142c28', 8);
    rect(58, 688, 1164, 27, '#142c28', 8);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 122; i++) {
      const x = 67 + i * 9.45 + row % 2 * 3;
      const cheer = s.celebration > 0 ? Math.abs(Math.sin(s.elapsed * 18 + i)) * 8 : Math.sin(s.elapsed * 1.5 + i * 0.7) * 1.2;
      const color = ['#547561', '#b9b99b', '#c9814c', '#698e9c', '#345749'][(i * 7 + row * 3) % 5];
      for (const top of [true, false]) {
        const y = (top ? 149 : 692) + row * 8 - cheer;
        rect(x - 1.5, y + 2, 4, 5, color, 1); circle(x + 0.4, y, 2.1, color);
        if (s.celebration > 0 && i % 3 === 0) { line(x - 1, y + 3, x - 5, y - 4, color, 1.4); line(x + 2, y + 3, x + 6, y - 4, color, 1.4); }
      }
    }
    for (const [x, label] of [[180, 'RIMBA • RUMAH KITA'], [502, 'PLAY WITH HEART'], [840, 'THE JUNGLE IS ALIVE']]) {
      rect(x - 20, 171, 285, 16, '#183c31'); tracking(label, x, 179, 8, '#9ec18f', 2);
    }
  }
  function goal(left) {
    const x = left ? F.left - F.depth : F.right;
    rect(x, F.cy - F.goalHalf, F.depth, F.goalHalf * 2, '#c3e9d914', 2);
    for (let i = 0; i <= 4; i++) line(x + i * 7, F.cy - F.goalHalf, x + i * 7, F.cy + F.goalHalf, '#c0e5d365');
    for (let i = 0; i <= 13; i++) line(x, F.cy - F.goalHalf + i * 10, x + F.depth, F.cy - F.goalHalf + i * 10, '#c0e5d365');
    c.strokeStyle = '#e5f4d7'; c.lineWidth = 3; c.strokeRect(x, F.cy - F.goalHalf, F.depth, F.goalHalf * 2);
    line(left ? F.left : F.right, F.cy - F.goalHalf - 3, left ? F.left : F.right, F.cy + F.goalHalf + 3, '#fff8e5', 5);
  }
  function pitch(s) {
    rect(77, 185, 1126, 495, '#020e1166', 8);
    rect(F.left - 7, F.top - 7, F.right - F.left + 14, F.bottom - F.top + 14, '#51794e', 3);
    const grass = c.createLinearGradient(0, F.top, 0, F.bottom);
    grass.addColorStop(0, '#34784c'); grass.addColorStop(0.5, '#317e49'); grass.addColorStop(1, '#226540');
    rect(F.left, F.top, F.right - F.left, F.bottom - F.top, grass);
    for (let i = 0; i < 12; i++) if (i % 2 === 0) rect(F.left + i * (F.right - F.left) / 12, F.top, (F.right - F.left) / 12, F.bottom - F.top, '#b4dc7820');
    for (let i = 0; i < 2300; i++) {
      const x = F.left + ((i * 157 + 19) % 1088), y = F.top + ((i * 97 + 31) % 480);
      rect(x, y, 1, i % 3 + 1, i % 2 ? '#d5eaa10b' : '#102f2c16');
    }
    c.strokeStyle = '#edf5cebb'; c.lineWidth = 2;
    c.strokeRect(F.left, F.top, F.right - F.left, F.bottom - F.top);
    line(640, F.top, 640, F.bottom, '#edf5ceaa', 2); circle(640, F.cy, 70, '#edf5ceaa', true, 2); circle(640, F.cy, 3, '#f0f5d1');
    for (const left of [true, false]) {
      const x = left ? F.left : F.right - 146;
      c.strokeStyle = '#edf5cebb'; c.strokeRect(x, F.cy - 132, 146, 264);
      c.strokeRect(left ? F.left : F.right - 52, F.cy - 79, 52, 158);
      circle(left ? F.left + 106 : F.right - 106, F.cy, 2.5, '#edf5cebb');
      c.beginPath(); c.arc(left ? F.left + 106 : F.right - 106, F.cy, 70, left ? -1 : Math.PI - 1, left ? 1 : Math.PI + 1); c.stroke();
      goal(left);
      for (const y of [F.top, F.bottom]) {
        const xx = left ? F.left : F.right;
        line(xx, y, xx, y - 16, '#f0e3bb', 2);
        c.fillStyle = '#f5c56d'; c.beginPath(); c.moveTo(xx, y - 16); c.lineTo(xx + (left ? 12 : -12), y - 12); c.lineTo(xx, y - 7); c.fill();
      }
    }
    // Soft stadium lighting, strongest around the centre circle.
    const light = c.createRadialGradient(640, 390, 80, 640, 430, 620);
    light.addColorStop(0, '#dfffb808'); light.addColorStop(1, '#061c222b');
    rect(F.left, F.top, F.right - F.left, F.bottom - F.top, light);
    for (const p of [...s.players].sort((a, b) => a.y - b.y)) player(p, s);
    ball(s);
  }
  function player(p, s) {
    const selected = p.id === s.controlled, color = TEAMS[p.team].color;
    const x = p.x, y = p.y;
    c.fillStyle = '#061e2360'; c.beginPath(); c.ellipse(x + 4, y + 9, 17, 8, -0.2, 0, Math.PI * 2); c.fill();
    if (selected) {
      circle(x, y + 2, 23, '#eaf695', true, 2.4);
      c.fillStyle = GOLD; c.beginPath(); c.moveTo(x - 5, y - 38); c.lineTo(x + 5, y - 38); c.lineTo(x, y - 30); c.fill();
    }
    const stride = Math.sin(p.gait) * 4;
    line(x - 5, y + 5, x - 6 - stride, y + 15, '#102b2b', 6);
    line(x + 5, y + 5, x + 6 + stride, y + 15, '#102b2b', 6);
    line(x - 8 - stride, y + 15, x - 3 - stride, y + 15, '#fff3dc', 3);
    line(x + 4 + stride, y + 15, x + 9 + stride, y + 15, '#fff3dc', 3);
    line(x - 10, y - 7, x - 16, y + 1 + stride, '#d0a173', 5);
    line(x + 10, y - 7, x + 16, y + 1 - stride, '#d0a173', 5);
    rect(x - 11, y - 13, 22, 24, TEAMS[p.team].dark, 7);
    rect(x - 11, y - 14, 22, 20, p.role === 0 ? '#dabd65' : color, 6);
    rect(x - 11, y - 9, 3, 13, '#ffffff40', 1);
    text(String(p.number), x, y - 2, 13, '#fff9e5', 900, 'center');
    circle(x, y - 19, 7.6, '#d9aa7c');
    c.fillStyle = '#23302a'; c.beginPath(); c.arc(x, y - 21, 7.5, Math.PI, Math.PI * 2); c.fill();
    if (selected) {
      rect(x - 22, y + 27, 44, 5, '#0b2926', 2);
      rect(x - 21, y + 28, 42 * p.stamina, 3, p.stamina > 0.25 ? GOLD : '#ff8758', 1);
      text(p.name, x, y + 44, 10, '#f2f4cf', 800, 'center');
      if (s.charge > 0) {
        circle(x, y + 2, 27, '#f6eeb8', true, 1);
        c.beginPath(); c.arc(x, y + 2, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.charge); c.lineWidth = 4; c.strokeStyle = '#ffba60'; c.stroke();
      }
    }
  }
  function ball(s) {
    const b = s.ball;
    if (Math.hypot(b.vx, b.vy) > 180) for (let i = b.trail.length - 1; i >= 1; i--) {
      const t = b.trail[i]; circle(t.x, t.y - t.z, Math.max(1.3, 6 - i * 0.35), `rgba(6,26,28,${(12 - i) / 33})`);
    }
    c.fillStyle = '#061b2399'; c.beginPath(); c.ellipse(b.x + 3, b.y + 5, Math.max(2.5, 8 - b.z * 0.07), Math.max(1.5, 4 - b.z * 0.03), 0, 0, Math.PI * 2); c.fill();
    const y = b.y - b.z;
    c.save(); c.shadowColor = '#ffffffcc'; c.shadowBlur = 10;
    circle(b.x, y - 0.5, 7.2, '#fffef0');
    c.restore();
    circle(b.x, y - 0.5, 7.2, '#102523', true, 1.3);
    c.save(); c.translate(b.x, y - 0.5); c.rotate((b.x + b.y) * 0.04);
    c.fillStyle = '#223735'; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; c.lineTo(Math.cos(a) * 2.8, Math.sin(a) * 2.8); } c.fill();
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; circle(Math.cos(a) * 5.3, Math.sin(a) * 5.3, 1.3, '#223735'); }
    c.restore();
    if (b.z > 12) { circle(b.x, b.y + 3, 12, '#f5f1b466', true, 1); }
  }
  function hud(s, screen, muted) {
    tracking('FIVE A SIDE. ALL HEART.', 37, 30, 9, MUTED, 2.4);
    tiger(49, 79, 34, '#ff9c45');
    text('RIMBA CUP', 77, 78, 23, CREAM, 900);
    tracking('JUNGLE NIGHT SERIES', 78, 104, 8, '#9cbd9b', 1.7);
    rect(363, 48, 554, 75, '#091f20', 12); rect(365, 50, 4, 71, TEAMS[0].color, 2); rect(911, 50, 4, 71, TEAMS[1].color, 2);
    tiger(397, 85, 25, TEAMS[0].color); text('RIMBA', 422, 85, 22, '#ffb16d', 800);
    text(`${s.score[0]}`, 579, 84, 40, CREAM, 900, 'center'); text('–', 640, 82, 27, '#79968a', 500, 'center'); text(`${s.score[1]}`, 701, 84, 40, CREAM, 900, 'center');
    text('ELANG', 752, 85, 22, '#8dc9f7', 800); eagle(879, 84, 25, TEAMS[1].color);
    rect(936, 48, 125, 75, '#e9edb6', 12);
    text(clock(s.remaining), 998, 80, 30, INK, 900, 'center');
    text(s.over ? 'FULL TIME' : s.elapsed < MATCH_SECONDS / 2 ? '1ST HALF' : '2ND HALF', 998, 105, 9, '#38534a', 800, 'center');
    text('LOCAL CUP / 01', 1238, 30, 10, MUTED, 700, 'right');
    rect(1090, 64, 152, 35, '#244339', 18); text(muted ? 'M  SOUND OFF' : 'M  STADIUM ON', 1166, 82, 10, '#c7d5ad', 700, 'center');
    text('HARIMAU RIMBA', 100, 136, 10, '#d6c49e', 700); text('ELANG BIRU', 1180, 136, 10, '#abcbd2', 700, 'right');
    text('FIRST TO THE FINAL WHISTLE', 640, 137, 9, '#a6be9f', 700, 'center');
    const barY = 734;
    rect(34, barY - 8, 1212, 49, '#102d28', 10);
    const controls = [['W A S D', 'MOVE', 57], ['SHIFT', 'SPRINT', 268], ['SPACE', 'HOLD → SHOOT', 447], ['X', 'THROUGH PASS', 720], ['CLICK', 'AIM + SHOOT', 971]];
    for (const [key, label, x] of controls) {
      const w = key.length > 5 ? 80 : key.length > 1 ? 62 : 29;
      rect(x, barY + 2, w, 25, '#25483b', 4); text(key, x + w / 2, barY + 15, 10, '#e7ecc9', 800, 'center');
      text(label, x + w + 12, barY + 15, 10, '#a3b99c', 700);
    }
    tracking('RIMBA • OUR FIELD, OUR GAME', 36, 785, 8, '#72947e', 1.6);
    text(screen === 'title' ? 'A TWO-MINUTE ESCAPE INTO THE BEAUTIFUL GAME' : s.messageTime > 0 ? s.message : 'DRAW THE PRESS. RELEASE THE RUNNER.', 1244, 785, 9, '#b6c4a0', 700, 'right');
  }
  function title(best) {
    rect(338, 229, 604, 382, '#061e20eF', 18);
    c.strokeStyle = '#74956c'; c.lineWidth = 1; c.strokeRect(351, 242, 578, 356);
    rect(539, 211, 202, 33, '#e4e99f', 16); text('THE JUNGLE IS CALLING', 640, 228, 10, INK, 900, 'center');
    tiger(640, 281, 39, '#ffa24c');
    tracking('WELCOME TO THE', 548, 325, 10, '#b7c99f', 2);
    text('RIMBA CUP', 640, 377, 70, '#fff0d1', 900, 'center');
    text('Five players. Two minutes. One wild little cup.', 640, 429, 16, '#c5d0b3', 500, 'center');
    line(399, 457, 881, 457, '#44634c');
    text('MOVE  WASD / ↑↓←→     SPRINT  SHIFT     PASS  X', 640, 482, 12, '#e1e6bf', 700, 'center');
    text('Hold SPACE for power · release to shoot · click to aim', 640, 505, 12, '#a9bda3', 500, 'center');
    rect(449, 531, 382, 43, '#f7a45c', 7); text('CLICK OR PRESS ENTER TO START  →', 640, 553, 13, '#162f29', 900, 'center');
    text(`BEST RESULT  /  ${best}`, 640, 589, 10, '#a9c094', 700, 'center');
  }
  function fullTime(s) {
    rect(306, 218, 668, 420, '#071f22f5', 18);
    rect(511, 201, 258, 34, '#e6ebad', 17); text('THE FINAL WHISTLE', 640, 219, 11, INK, 900, 'center');
    const win = s.score[0] > s.score[1], draw = s.score[0] === s.score[1];
    text(win ? 'THE JUNGLE ROARS.' : draw ? 'HONOURS EVEN.' : 'WE GO AGAIN.', 640, 269, 31, CREAM, 900, 'center');
    tiger(416, 332, 40, '#ff9c45'); eagle(864, 332, 40, '#7cc7ff');
    text(`${s.score[0]}  –  ${s.score[1]}`, 640, 332, 62, '#fff1d0', 900, 'center');
    text('HARIMAU RIMBA', 416, 374, 12, '#ffb16e', 800, 'center'); text('ELANG BIRU', 864, 374, 12, '#94ceef', 800, 'center');
    line(350, 400, 930, 400, '#365248');
    text('SHOTS ON TARGET', 640, 426, 10, '#a9bc9f', 700, 'center');
    text(String(s.shots[0]), 396, 426, 20, CREAM, 800, 'center'); text(String(s.shots[1]), 884, 426, 20, CREAM, 800, 'center');
    text('GOALSCORERS', 350, 462, 9, '#9caf95', 700);
    if (s.goals.length === 0) text('A battle of the defences. No goals this time.', 350, 489, 12, '#d8e1c0');
    // Aggregate every scorer so even a high-scoring match keeps its whole record visible.
    for (let team = 0; team < 2; team++) {
      const scorers = new Map();
      for (const g of s.goals) if (g.team === team) {
        const entry = scorers.get(g.name) || { count: 0, time: g.time };
        entry.count++; entry.time = g.time; scorers.set(g.name, entry);
      }
      const spacing = Math.min(16, 68 / Math.max(1, scorers.size));
      let row = 0;
      for (const [name, entry] of scorers) {
        const x = team === 0 ? 350 : 655, y = 481 + row++ * spacing;
        circle(x + 4, y, 3, TEAMS[team].color);
        text(`${name}${entry.count > 1 ? ` ×${entry.count}` : ''}  ${clock(entry.time)}`, x + 16, y, Math.min(11, spacing), '#d5dfbf', 700);
      }
    }
    rect(447, 553, 386, 43, '#f6a35d', 6); text('PRESS R TO RESTART  ↻', 640, 575, 14, INK, 900, 'center');
    text('A FRESH KICK-OFF. ANOTHER CHANCE.', 640, 616, 9, '#a6b991', 700, 'center');
  }
  function draw(s, screen = 'play', best = 'MAKE YOUR FIRST CUP RUN', muted = false) {
    c.setTransform(1, 0, 0, 1, 0, 0); rect(0, 0, canvas.width, canvas.height, '#091c1b');
    c.setTransform(scale, 0, 0, scale, ox, oy);
    const bg = c.createLinearGradient(0, 0, 0, 800); bg.addColorStop(0, '#193d30'); bg.addColorStop(1, '#0b2525');
    rect(0, 0, 1280, 800, bg); jungle(); crowd(s);
    c.save();
    if (s.shake > 0) c.translate(Math.sin(s.elapsed * 93) * s.shake * 5, Math.cos(s.elapsed * 107) * s.shake * 4);
    pitch(s); c.restore();
    for (const p of s.particles) { c.save(); c.translate(p.x, p.y); c.rotate(p.spin); c.globalAlpha = Math.min(1, p.life); rect(-3, -2, 7, 4, p.color, 1); c.restore(); }
    for (const p of s.popups) {
      c.font = '900 16px "Trebuchet MS", Arial, sans-serif';
      const halfWidth = c.measureText(p.text).width / 2;
      const third = (F.right - F.left) / 3;
      const x = clamp(p.x, F.left + third + halfWidth, F.right - third - halfWidth);
      text(p.text, x, p.y, 16, TEAMS[p.team].color, 900, 'center');
    }
    hud(s, screen, muted);
    if (screen === 'title') title(best);
    else if (screen === 'end') fullTime(s);
    else if (screen === 'paused') {
      rect(450, 332, 380, 150, '#0b2423ee', 12); text('TAKE A BREATHER', 640, 380, 25, CREAM, 900, 'center'); text('Press P or Enter to return to the pitch', 640, 432, 13, '#d6dfb5', 500, 'center');
    } else if (s.celebration > 0) {
      rect(430, 302, 420, 136, '#112e26ec', 10);
      text('GOOOL!', 640, 351, 64, '#f5ecae', 900, 'center');
      text(s.message, 640, 410, 14, '#f8b26b', 800, 'center');
    }
  }
  resize(); window.addEventListener('resize', resize);
  return { draw };
}
