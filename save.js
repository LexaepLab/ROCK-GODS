// ROCK GODS · Guardado local del perfil (localStorage en el dispositivo; nada sale del teléfono).
const KEY = 'rockgods_profile_v1';

const DEFAULT = () => ({
  v: 1, coins: 0, fans: 0, xp: 0, rep: 0,
  best: {},                      // récord por canción·modo·dificultad·personaje
  battles: { won: 0, lost: 0 },
  lastChar: 'baco', lastDiff: 1,
  settings: { music: 0.85, sfx: 0.9, offsetMs: 0, vibrate: true, reduceFx: false },
});

export const Save = {
  data: DEFAULT(),
  load() {
    try { const raw = localStorage.getItem(KEY); if (raw) { const d = JSON.parse(raw); this.data = { ...DEFAULT(), ...d, settings: { ...DEFAULT().settings, ...(d.settings || {}) }, battles: { ...DEFAULT().battles, ...(d.battles || {}) } }; } } catch (e) {}
    return this.data;
  },
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {} },
  reset() { try { localStorage.removeItem(KEY); } catch (e) {} this.data = DEFAULT(); },
  get settings() { return this.data.settings; },
  level(xp = this.data.xp) { return Math.floor(Math.sqrt(xp / 120)) + 1; },
  levelProgress(xp = this.data.xp) { const l = this.level(xp), a = 120 * (l - 1) ** 2, b = 120 * l ** 2; return (xp - a) / (b - a); },
  bestKey(songId, mode, diff, charId) { return `${songId}|${mode}|${diff}|${charId}`; },
};

// Recompensas: dependen sobre todo del desempeño (no se compran).
export function computeRewards({ score, accuracy, won, battle, diffIdx, completed }) {
  const dm = [1, 1.4, 1.9][diffIdx] || 1;
  const xp = Math.round((score / 400) * dm * (completed ? 1 : 0.4)) + (battle && won ? 60 : 0);
  const coins = Math.round((score / 1500) * dm) + (battle && won ? 50 : 0) + (completed && accuracy >= 0.95 ? 25 : 0);
  const fans = Math.round(accuracy * 120 * dm * (completed ? 1 : 0.3)) + (battle && won ? 80 : 0);
  const rep = battle ? (won ? 10 : 2) : 0;
  return { xp, coins, fans, rep };
}
export function applyRewards(r) {
  const d = Save.data, before = Save.level();
  d.xp += r.xp; d.coins += r.coins; d.fans += r.fans; d.rep += r.rep;
  Save.write();
  return Save.level() > before;
}
