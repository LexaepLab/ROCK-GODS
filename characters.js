// ROCK GODS · Personajes. Fase 1: Baco y Anubis jugables (arte del documento de diseño).
// Los demás dioses aparecen bloqueados hasta su fase.
export const CHARACTERS = {
  baco: {
    id: 'baco', name: 'BACO', title: 'Dios de la Fiesta y el Rock', genre: 'Hard rock / party rock',
    color: '#ff8a1e', accent: '#a24bff', glow: 'rgba(255,138,30,',
    art: { full: 'img/baco_full.jpg', face: 'img/baco_face.jpg' },
    role: 'Energía, recuperación y bonificaciones de público',
    personality: 'Extrovertido, generoso y competitivo. Cree que la música debe unir.',
    stats: { poder: 4, defensa: 3, velocidad: 3, salud: 5 },
    ability: { id: 'fiesta', name: 'FIESTA ETERNA', desc: 'El público te cubre: un escudo absorbe hasta 4 fallos sin romper el combo, y cada acierto suma puntos de estilo.' },
    lines: {
      intro: ['¡Que suene esa cochera! Hoy el público decide quién manda.', 'Si tocas bien, brindamos juntos. Si no… el escenario es mío.'],
      win: '¡Salud por la victoria! Esto apenas empieza.',
      lose: 'Buena tocada… la próxima ronda la invito yo.',
      ability: '¡QUE NO PARE LA FIESTA!',
    },
  },
  anubis: {
    id: 'anubis', name: 'ANUBIS', title: 'Dios del Punk', genre: 'Punk rock / hardcore',
    color: '#ffc21e', accent: '#b04bff', glow: 'rgba(176,75,255,',
    art: { full: 'img/anubis_full.jpg', face: 'img/anubis_face.jpg' },
    role: 'Velocidad, ráfagas y recuperación tras errores',
    personality: 'Irónico, rebelde e impredecible. Desconfía de las reglas del Olimpo.',
    stats: { poder: 4, defensa: 3, velocidad: 5, salud: 3 },
    ability: { id: 'mosh', name: 'MOSH PIT INFERNAL', desc: 'Cada acierto seguido suma un bono creciente (hasta +150 por nota) y la energía se recupera al doble.' },
    lines: {
      intro: ['¿Reglas? En el más allá no hay reglas, solo volumen.', 'Tres acordes y la verdad. Veamos si aguantas el ritmo.'],
      win: 'El más allá también se vive a todo volumen.',
      lose: 'Ja… tocas más rápido de lo que pensaba.',
      ability: '¡AL MOSH PIT!',
    },
  },
};

export const LOCKED = [
  { name: 'THOR', title: 'Dios del Metal', phase: 'Fase 6', color: '#3b9bff' },
  { name: 'PERSEFONE', title: 'Diosa del Dark Metal', phase: 'Fase 6', color: '#ff2d95' },
  { name: 'DUENDE MALDITO', title: 'Dios de los Éxitos', phase: 'Fase 6', color: '#ffd23b' },
  { name: 'XOCHIQUÉTZAL', title: 'Diosa de las Flores y el Rock', phase: 'Fase 6', color: '#ff6fb5' },
];

// Efectos pequeños de las estadísticas: la habilidad musical sigue decidiendo el resultado.
export function statMods(ch) {
  const s = ch.stats;
  return {
    energyStart: 0.5 + 0.02 * s.salud,          // 0.56 – 0.60
    missPenMul: 1 - 0.04 * (s.defensa - 3),     // ±8 %
    abilityDurMul: 1 + 0.05 * (s.velocidad - 3),// hasta +10 %
    abilityPowMul: 1 + 0.1 * (s.poder - 3),     // hasta +20 %
  };
}
export const otherChar = id => id === 'baco' ? 'anubis' : 'baco';
