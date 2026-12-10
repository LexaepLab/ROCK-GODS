// ROCK GODS · Arranque: carga el perfil, prepara arte y render, y conecta pantallas con el juego.
import { Save } from './core/save.js';
import { R } from './rhythm/renderer.js';
import { CHARACTERS } from './characters/characters.js';
import { Game } from './game.js';
import { UI } from './ui/screens.js';
import { $ } from './core/util.js';

Save.load();
R.init($('#game')); R.resize('arcade');
const faces = {};
for (const c of Object.values(CHARACTERS)) { const im = new Image(); im.src = c.art.face; faces[c.id] = im; }
Game.init(faces);
UI.init();
UI.show('menu');
addEventListener('resize', () => { if (Game.state === 'idle') R.resize('arcade'); });

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  Game.frame(dt);
}
requestAnimationFrame(loop);
window.ROCKGODS = { Game, UI, Save };   // acceso para pruebas automatizadas
