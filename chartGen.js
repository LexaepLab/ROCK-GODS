// ROCK GODS · Generador de mapas de notas (beatmaps) para 5 carriles.
// Entrada: rejilla rítmica {t, s(fuerza 0-1), sub(0 negra, 1 corchea, 2 semicorchea), inten(0-1), m(midi opcional)}
// Salida: notas {id, t, lane, type:'tap'|'hold', dur, chord, burst, power, m}
import { mulberry32, hashStr, clamp } from '../core/util.js';

export const LANES = 5;
export const DIFFICULTIES = [
  { id: 'facil',   name: 'FÁCIL',   travel: 2.0,  win: { perfect: 0.050, great: 0.090, good: 0.135 }, minGap: 0.40,  maxSub: 0, thr: 0.62, doubles: 0,    holdP: 0.35, burst: 0,    burstLen: 0, step: 1, energyMiss: 0.05 },
  { id: 'normal',  name: 'NORMAL',  travel: 1.5,  win: { perfect: 0.045, great: 0.080, good: 0.120 }, minGap: 0.20,  maxSub: 1, thr: 0.45, doubles: 0.10, holdP: 0.40, burst: 0.25, burstLen: 4, step: 2, energyMiss: 0.065 },
  { id: 'dificil', name: 'DIFÍCIL', travel: 1.15, win: { perfect: 0.040, great: 0.070, good: 0.105 }, minGap: 0.115, maxSub: 2, thr: 0.36, doubles: 0.18, holdP: 0.45, burst: 0.45, burstLen: 6, step: 2, energyMiss: 0.08 },
];
// Ronda 3 de batalla: la dificultad sube un escalón (en Difícil, un perfil "jefe").
const BOSS = { ...DIFFICULTIES[2], minGap: 0.1, thr: 0.3, doubles: 0.26, burst: 0.6, burstLen: 8 };
const boosted = i => i >= 2 ? BOSS : DIFFICULTIES[i + 1];
const PENTA = [0, 3, 5, 7, 10];

export function generateChart(grid, diffIdx, { seed = 'x', beat = 0.5, round3Boost = false, signature = null } = {}) {
  const rnd = mulberry32(hashStr(seed) + diffIdx * 7919);
  const g = grid.slice().sort((a, b) => a.t - b.t);
  if (!g.length) return [];
  const t0 = g[0].t, t1 = g[g.length - 1].t, r3 = t0 + (t1 - t0) * 2 / 3;
  const notes = [];
  let last = -9, lane = 2, chordId = 0, burstId = 0, lastBurst = -99, dir = 1;
  const push = n => { notes.push(n); return n; };
  const toneFor = (c, l) => c.m != null ? c.m + (l - 2) * 2 : 64 + PENTA[l];

  for (let i = 0; i < g.length; i++) {
    const c = g[i], boost = round3Boost && c.t >= r3, D = boost ? boosted(diffIdx) : DIFFICULTIES[diffIdx];
    if (c.sub > D.maxSub) continue;
    if (c.s * (0.7 + 0.5 * c.inten) < D.thr) continue;
    if (c.t - last < D.minGap) continue;

    // --- Ráfaga: secuencia rápida en zonas intensas (en la ronda 3 de Anubis, más frecuentes)
    const burstChance = D.burst * 0.3 * (boost && signature === 'bursts' ? 2 : 1);
    if (D.burst && c.inten >= 0.75 && c.sub === 0 && c.t - lastBurst > 8 * beat && rnd() < burstChance) {
      const gap = D.maxSub >= 2 && beat / 4 >= 0.1 ? beat / 4 : beat / 2;
      const len = D.burstLen; burstId++;
      let bl = rnd() < 0.5 ? 0 : LANES - 1, bd = bl === 0 ? 1 : -1;
      for (let k = 0; k < len; k++) {
        push({ t: c.t + k * gap, lane: bl, type: 'tap', dur: 0, burst: burstId, m: toneFor(c, bl) + (k % 2) * 12 });
        bl += bd; if (bl < 0 || bl >= LANES) { bd = -bd; bl += 2 * bd; }
      }
      last = c.t + (len - 1) * gap; lastBurst = c.t; lane = clamp(bl - bd, 0, LANES - 1);
      while (i + 1 < g.length && g[i + 1].t < last + D.minGap * 0.9) i++;
      continue;
    }

    // --- Movimiento melódico entre carriles
    const r = rnd(); let mv = 0;
    if (r < 0.35) mv = dir; else if (r < 0.55) mv = -dir; else if (r < 0.7) mv = 0; else if (r < 0.9) mv = dir * D.step; else { dir = -dir; mv = dir; }
    let nl = lane + mv;
    if (nl < 0 || nl >= LANES) { dir = -dir; nl = lane + dir; }
    nl = clamp(nl, 0, LANES - 1);
    if (nl === lane && c.t - last < 0.25) nl = lane === 0 ? 1 : lane - 1;
    lane = nl;
    const n = push({ t: c.t, lane, type: 'tap', dur: 0, m: toneFor(c, lane) });

    // --- Nota sostenida en tiempos fuertes (más en secciones tranquilas)
    if (c.sub === 0 && c.s >= 0.85 && rnd() < D.holdP * (c.inten < 0.7 ? 0.5 : 0.22)) {
      n.type = 'hold'; n.dur = beat * (rnd() < 0.5 ? 1.5 : 3);
      last = c.t + n.dur + 0.12 - D.minGap;
      while (i + 1 < g.length && g[i + 1].t < last + D.minGap) i++;
      continue;
    }

    // --- Nota doble (más común en la ronda 3 de Baco)
    const dChance = D.doubles * (boost && signature === 'doubles' ? 1.8 : 1);
    if (dChance && c.s >= 0.75 && rnd() < dChance) {
      const l2 = lane <= 2 ? lane + 2 : lane - 2; chordId++;
      n.chord = chordId; push({ t: c.t, lane: l2, type: 'tap', dur: 0, chord: chordId, m: toneFor(c, l2) });
    }
    last = c.t;
  }

  notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
  // --- Notas sostenidas: cuando hay un hueco largo después de una nota simple
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i]; if (n.burst || n.chord) continue;
    let j = i + 1; while (j < notes.length && notes[j].t === n.t) j++;
    const gap = j < notes.length ? notes[j].t - n.t : 2.5;
    const D = round3Boost && n.t >= r3 ? boosted(diffIdx) : DIFFICULTIES[diffIdx];
    if (gap >= Math.max(0.85, 2 * beat) && rnd() < D.holdP) {
      const dur = Math.min(gap - Math.max(0.3, D.minGap), 2.4);
      if (dur >= 0.5) { n.type = 'hold'; n.dur = dur; }
    }
  }
  // --- Notas de poder: cargan la habilidad del personaje (~1 cada 16 tiempos)
  let lastP = -99;
  for (const n of notes) {
    if (n.burst || n.chord || n.type === 'hold') continue;
    if (n.t - lastP >= 16 * beat) { n.power = true; lastP = n.t; }
  }
  notes.forEach((n, i) => { n.id = i; n.done = false; n.grade = null; });
  return notes;
}
