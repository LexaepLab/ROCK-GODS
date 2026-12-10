// ROCK GODS · Rival controlado por IA.
// Toca EXACTAMENTE el mismo mapa de notas que el jugador, con un perfil de precisión y errores
// por dificultad. No hace trampa: sus puntos salen de las mismas reglas (Scorer).
import { Scorer } from '../rhythm/scorer.js';
import { mulberry32, hashStr } from '../core/util.js';

// [PERFECT, GREAT, GOOD, MISS] por dificultad
const PROFILES = [
  [0.28, 0.32, 0.20, 0.20],
  [0.45, 0.30, 0.13, 0.12],
  [0.60, 0.25, 0.09, 0.06],
];

export class RivalAI {
  constructor(notes, diffIdx, diff, ch, { roundOf, seed = 'rival', onEvent = () => {} } = {}) {
    this.notes = notes.map(n => ({ t: n.t, dur: n.dur, type: n.type, power: n.power, burst: n.burst }));
    this.p = PROFILES[diffIdx]; this.sc = new Scorer(ch, diff); this.ch = ch;
    this.roundOf = roundOf || (() => 0); this.i = 0; this.tilt = 0; this.onEvent = onEvent;
    this.rnd = mulberry32(hashStr(seed + ch.id) + diffIdx);
    this.abilityWindowStart = null;
  }
  roll(n, round) {
    let [pp, pg, pd, pm] = this.p;
    if (n.burst) { pm *= 1.6; pp *= 0.8; }          // las ráfagas también le cuestan
    if (round === 2) { pm *= 1.3; }                 // ronda final más difícil
    if (this.tilt > 0) { pm *= 1.5; this.tilt--; }  // tras fallar, se desconcentra un poco
    const sum = pp + pg + pd + pm, r = this.rnd() * sum;
    return r < pp ? 'PERFECT' : r < pp + pg ? 'GREAT' : r < pp + pg + pd ? 'GOOD' : 'MISS';
  }
  update(t, round, abilityAllowed) {
    // Usa su habilidad en cuanto se abre la ventana (ronda 2) y tiene carga suficiente.
    if (abilityAllowed && !this.sc.abilityActive(t) && this.sc.canActivate()) {
      if (this.abilityWindowStart == null) this.abilityWindowStart = t;
      if (t - this.abilityWindowStart > 1.2 && this.sc.activate(t)) this.onEvent({ kind: 'ability' });
    }
    while (this.i < this.notes.length && this.notes[this.i].t <= t) {
      const n = this.notes[this.i++], r = this.roundOf(n.t), g = this.roll(n, r);
      if (g === 'MISS') this.tilt = 3;
      this.sc.judge(g, n, n.t, r);
      if (g !== 'MISS' && n.type === 'hold') { const ticks = Math.floor(n.dur / 0.1); this.sc.addPoints((ticks * 8 + 50) * this.sc.mult, r); }
    }
  }
}
