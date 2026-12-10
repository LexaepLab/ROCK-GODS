// ROCK GODS · Puntuación, combos, multiplicador, energía y habilidades.
// Lo usan tanto el jugador como el rival IA, para que compitan con las mismas reglas.
import { statMods } from '../characters/characters.js';

export const GRADES = {
  PERFECT: { pts: 100, acc: 1.0, energy: 0.03,  color: '#ffffff' },
  GREAT:   { pts: 70,  acc: 0.8, energy: 0.022, color: '#7fd4ff' },
  GOOD:    { pts: 40,  acc: 0.5, energy: 0.012, color: '#9cff9c' },
  MISS:    { pts: 0,   acc: 0,   energy: 0,     color: '#ff4b4b' },
};
export const multFor = combo => combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;

export class Scorer {
  constructor(ch, diff) {
    this.ch = ch; this.mods = statMods(ch); this.diff = diff;
    this.score = 0; this.combo = 0; this.maxCombo = 0; this.mult = 1;
    this.counts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    this.energy = this.mods.energyStart; this.power = 0;
    this.abilityUntil = -1; this.shield = 0; this.mosh = 0; this.abilityPts = 0;
    this.rounds = [0, 1, 2].map(() => ({ pts: 0, acc: 0, judged: 0 }));
  }
  get accuracy() { const j = this.judged; return j ? (this.counts.PERFECT + this.counts.GREAT * 0.8 + this.counts.GOOD * 0.5) / j : 0; }
  get judged() { return this.counts.PERFECT + this.counts.GREAT + this.counts.GOOD + this.counts.MISS; }
  abilityActive(t) { return t < this.abilityUntil; }
  canActivate() { return this.power >= 0.5; }

  activate(t) {
    if (!this.canActivate()) return false;
    this.abilityUntil = t + this.power * 16 * this.mods.abilityDurMul;
    this.power = 0;
    if (this.ch.ability.id === 'fiesta') this.shield = 4;
    if (this.ch.ability.id === 'mosh') this.mosh = 0;
    return true;
  }

  // Devuelve {pts, absorbed, bonus}
  judge(grade, note, t, round = 0) {
    const G = GRADES[grade], active = this.abilityActive(t), kind = this.ch.ability.id;
    const R = this.rounds[round];
    this.counts[grade]++; R.judged++; R.acc += G.acc;
    if (grade === 'MISS') {
      if (active && kind === 'fiesta' && this.shield > 0) { this.shield--; return { pts: 0, absorbed: true, bonus: 0 }; }
      this.combo = 0; this.mult = 1; this.mosh = 0;
      this.energy = Math.max(0, this.energy - this.diff.energyMiss * this.mods.missPenMul);
      return { pts: 0, absorbed: false, bonus: 0 };
    }
    this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.mult = multFor(this.combo);
    let bonus = 0;
    if (active && kind === 'fiesta') bonus = Math.round(20 * this.mods.abilityPowMul);
    if (active && kind === 'mosh') { this.mosh++; bonus = Math.round(Math.min(150, 12 * this.mosh) * this.mods.abilityPowMul); }
    const pts = G.pts * this.mult + bonus;
    this.score += pts; R.pts += pts; this.abilityPts += bonus;
    const eMul = active ? (kind === 'mosh' ? 2 : 1.5) : 1;
    this.energy = Math.min(1, this.energy + G.energy * eMul);
    if (note && note.power) this.power = Math.min(1, this.power + 0.25);
    return { pts, absorbed: false, bonus };
  }
  addPoints(p, round = 0) { this.score += p; this.rounds[round].pts += p; }
  roundAcc(r) { const R = this.rounds[r]; return R.judged ? R.acc / R.judged : 0; }
}
