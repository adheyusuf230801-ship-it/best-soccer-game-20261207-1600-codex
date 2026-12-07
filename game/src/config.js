// Logical stadium coordinates; simulation and drawing share the same geometry.
export const VIEW = { width: 1280, height: 800 };
export const PITCH = { left: 96, right: 1184, top: 190, bottom: 670, cy: 430, goalHalf: 66, depth: 28 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const PLAYER = { radius: 14, speed: 148, sprint: 221, drain: 0.29, refill: 0.19, tackle: 31 };
export const BALL = { radius: 6, friction: 0.65, gravity: 135, passSpeed: 440, shotSpeed: 660 };
export const TEAMS = [
  { name: 'HARIMAU RIMBA', short: 'RIMBA', color: '#ff8c32', dark: '#a83f1c', names: ['BAYU', 'JATI', 'RAKA', 'SURI', 'DARA'], numbers: [1, 4, 8, 7, 9] },
  { name: 'ELANG BIRU', short: 'ELANG', color: '#53b2ff', dark: '#175b9f', names: ['AWAN', 'BIMA', 'NILA', 'ARUN', 'LANG'], numbers: [1, 5, 6, 11, 10] },
];
export const BEST_KEY = 'rimba-cup.best.v1';
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
