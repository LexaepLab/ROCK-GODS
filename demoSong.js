// ROCK GODS · Pista de demostración ORIGINAL "Ensayo en la Cochera".
// Se sintetiza en tiempo real (no usa grabaciones). Devuelve:
//   events: sonidos a programar {t, f(at, run)}
//   grid:   rejilla rítmica de candidatos a nota {t, s, sub, inten, m} que usa el generador de mapas.
import { AudioEngine as A } from './audioEngine.js';

export const DEMO_SONG = {
  id: 'demo_cochera', title: 'Ensayo en la Cochera', artist: 'ROCK GODS · pista original',
  bpm: 140, builtin: true,
};

const SECTIONS = [ // [nombre, compases, intensidad, progresión]
  ['verso', 8, 0.45, [40, 40, 43, 45]],
  ['coro', 8, 0.8, [45, 43, 40, 38]],
  ['verso', 8, 0.5, [40, 40, 43, 45]],
  ['coro', 8, 0.85, [45, 43, 40, 38]],
  ['puente', 8, 0.95, [40, 41, 40, 38]],
  ['final', 8, 1, [45, 43, 40, 38]],
];
const TONES = [0, 7, 12, 15, 19];

export function buildDemo() {
  const beat = 60 / DEMO_SONG.bpm, step = beat / 4, events = [], grid = [];
  const bars = [['intro', 0, 0, [40]], ['intro', 0, 0, [40]]];
  SECTIONS.forEach(([name, n, inten, prog]) => { for (let i = 0; i < n; i++) bars.push([name, i, inten, prog]); });
  bars.push(['fin', 0, 0, [40]]);

  bars.forEach(([sec, bi, inten, prog], b) => {
    const root = prog[bi % prog.length];
    for (let s = 0; s < 16; s++) {
      const t = (b * 16 + s) * step, E = f => events.push({ t, f });
      if (sec === 'intro') { if (s % 4 === 0) E(at => A.click(at, null, s === 0)); continue; }
      if (sec === 'fin') { if (s === 0) E((at, r) => { A.crash(at, r.bus); A.kick(at, r.bus); A.chug(at, r.gIn, 52, 2.8, 1); A.bass(at, r.bus, 40, 2.8); }); continue; }
      const heavy = sec === 'puente', big = sec === 'coro' || sec === 'final';
      // batería
      if (s === 0 && (bi === 0 || (big && bi % 4 === 0) || (heavy && bi % 2 === 0))) E((at, r) => A.crash(at, r.bus));
      const kick = heavy || sec === 'final' ? s % 2 === 0 : big ? [0, 3, 8, 10].includes(s) : [0, 8, 10].includes(s);
      if (kick) E((at, r) => A.kick(at, r.bus, heavy ? 0.7 : 1));
      if (s === 4 || s === 12) E((at, r) => A.snare(at, r.bus));
      if (s % 2 === 0) E((at, r) => A.hat(at, r.bus, big && s % 4 === 0));
      if (s % 2 === 0) E((at, r) => A.bass(at, r.bus, root, step * 1.7));
      // guitarra rítmica
      if (heavy) { if ([0, 2, 3].includes(s % 4)) E((at, r) => A.chug(at, r.gIn, root + 12, step * 0.85, s % 4 === 0 ? 0.95 : 0.6)); }
      else if (big) { if (s === 0 || s === 8) E((at, r) => A.chug(at, r.gIn, root + 12, beat * 1.9, 1)); if (s === 14) E((at, r) => A.chug(at, r.gIn, root + 12, step, 0.7)); }
      else if (s % 2 === 0) E((at, r) => A.chug(at, r.gIn, root + 12, step * 1.6, s % 4 === 0 ? 0.9 : 0.55));
      // rejilla de notas jugables
      const sub = s % 4 === 0 ? 0 : s % 2 === 0 ? 1 : 2;
      let str = s === 0 ? 1 : s === 8 ? 0.9 : s % 4 === 0 ? 0.78 : s % 2 === 0 ? 0.55 : 0.32;
      if (s === 4 || s === 12) str += 0.1;
      if (heavy && [2, 3].includes(s % 4)) str += 0.1;
      grid.push({ t, s: Math.min(1, str), sub, inten, m: root + 12 + TONES[(s >> 2) % 5], sec });
    }
  });
  events.sort((a, b) => a.t - b.t);
  return { events, grid, beat, endT: bars.length * 16 * step + 0.6, lead: 0 };
}
