// ROCK GODS · Motor de ritmo del jugador: entrada táctil, ventanas de precisión,
// notas sostenidas, ráfagas, dobles, fallos y calibración de latencia.
import { GRADES } from './scorer.js';

export class RhythmSession {
  /** @param notes beatmap  @param diff dificultad  @param scorer Scorer del jugador
   *  @param opts {offset (s, calibración), roundOf(t), onJudge(ev), abilityAllowed(round)} */
  constructor(notes, diff, scorer, opts = {}) {
    this.notes = notes; this.diff = diff; this.sc = scorer;
    this.offset = opts.offset || 0; this.roundOf = opts.roundOf || (() => 0); this.onJudge = opts.onJudge || (() => {});
    this.head = 0; this.holds = {}; this.deltas = [];
    this.bursts = {}; this.chords = {};
    for (const n of notes) {
      if (n.burst) { const b = this.bursts[n.burst] || (this.bursts[n.burst] = { total: 0, hit: 0, miss: false }); b.total++; }
      if (n.chord) { const c = this.chords[n.chord] || (this.chords[n.chord] = { total: 0, hit: 0 }); c.total++; }
    }
    this.lastT = notes.length ? notes[notes.length - 1].t + (notes[notes.length - 1].dur || 0) : 0;
  }
  gradeFor(d) { const w = this.diff.win, a = Math.abs(d); return a <= w.perfect ? 'PERFECT' : a <= w.great ? 'GREAT' : a <= w.good ? 'GOOD' : null; }

  press(lane, tRaw) {
    const t = tRaw - this.offset, w = this.diff.win.good;
    let best = null, bd = 1e9;
    for (let i = this.head; i < this.notes.length; i++) {
      const n = this.notes[i]; if (n.t > t + w) break;
      if (!n.done && n.lane === lane) { const d = Math.abs(n.t - t); if (d < bd) { bd = d; best = n; } }
    }
    if (!best || bd > w) return null;           // toque al aire: sin castigo (pensado para jugar con una mano)
    const delta = t - best.t, grade = this.gradeFor(delta);
    this._resolve(best, grade, t, delta);
    if (best.type === 'hold') this.holds[lane] = { note: best, nextTick: best.t + 0.1, end: best.t + best.dur };
    return grade;
  }
  release(lane, tRaw) {
    const h = this.holds[lane]; if (!h) return;
    const t = tRaw - this.offset;
    delete this.holds[lane];
    if (t < h.end - 0.12) {                       // soltó antes de tiempo: pierde el resto del tramo
      this.sc.energy = Math.max(0, this.sc.energy - 0.02);
      this.onJudge({ kind: 'release', note: h.note, lane });
    }
  }
  update(tRaw) {
    const t = tRaw - this.offset, w = this.diff.win.good;
    while (this.head < this.notes.length && this.notes[this.head].done) this.head++;
    for (let i = this.head; i < this.notes.length; i++) {
      const n = this.notes[i]; if (n.t > t - w) break;
      if (!n.done) this._resolve(n, 'MISS', t, null);
    }
    for (const lane in this.holds) {                 // puntos por mantener presionado
      const h = this.holds[lane];
      while (h.nextTick <= Math.min(t, h.end)) { this.sc.addPoints(8 * this.sc.mult, this.roundOf(h.nextTick)); h.nextTick += 0.1; }
      if (t >= h.end) { delete this.holds[lane]; const p = 50 * this.sc.mult; this.sc.addPoints(p, this.roundOf(t)); this.onJudge({ kind: 'holdDone', note: h.note, lane: +lane, pts: p }); }
    }
  }
  finished(tRaw) { return this.head >= this.notes.length && (tRaw - this.offset) > this.lastT + 0.3 && !Object.keys(this.holds).length; }

  _resolve(n, grade, t, delta) {
    n.done = true; n.grade = grade;
    const round = this.roundOf(n.t);
    const res = this.sc.judge(grade, n, t, round);
    if (delta != null) { this.deltas.push(delta); if (this.deltas.length > 24) this.deltas.shift(); }
    const ev = { kind: 'judge', note: n, grade, delta, round, ...res };
    if (n.burst) {
      const b = this.bursts[n.burst];
      if (grade === 'MISS') b.miss = true; else b.hit++;
      if (!b.miss && b.hit === b.total) { const p = 200 * this.sc.mult; this.sc.addPoints(p, round); ev.burstDone = p; }
    }
    if (n.chord && grade !== 'MISS') {
      const c = this.chords[n.chord]; c.hit++;
      if (c.hit === c.total) { const p = 50 * this.sc.mult; this.sc.addPoints(p, round); ev.chordDone = p; }
    }
    this.onJudge(ev);
  }
}
export { GRADES };
