// ROCK GODS · Estructura del duelo musical en 3 rondas sobre la misma canción.
export const ROUNDS = [
  { name: 'PRECISIÓN', desc: 'Gana quien tenga mejor precisión.', metric: 'acc' },
  { name: 'HABILIDADES', desc: 'Se abre la ventana de poderes. Gana quien sume más puntos.', metric: 'pts' },
  { name: 'DESAFÍO FINAL', desc: 'Sección más difícil con el patrón del rival. Gana quien sume más puntos.', metric: 'pts' },
];

export function makeRoundOf(notes) {
  if (!notes.length) return () => 0;
  const t0 = notes[0].t, t1 = notes[notes.length - 1].t, a = t0 + (t1 - t0) / 3, b = t0 + (t1 - t0) * 2 / 3;
  const f = t => t < a ? 0 : t < b ? 1 : 2;
  f.bounds = [a, b];
  return f;
}

export function resolveBattle(player, rival) {
  const rounds = ROUNDS.map((R, i) => {
    const p = R.metric === 'acc' ? player.roundAcc(i) : player.rounds[i].pts;
    const r = R.metric === 'acc' ? rival.roundAcc(i) : rival.rounds[i].pts;
    return { ...R, p, r, winner: p > r ? 'player' : r > p ? 'rival' : 'tie' };
  });
  const pw = rounds.filter(x => x.winner === 'player').length, rw = rounds.filter(x => x.winner === 'rival').length;
  const winner = pw > rw ? 'player' : rw > pw ? 'rival' : (player.score >= rival.score ? 'player' : 'rival');
  return { rounds, pw, rw, winner };
}
