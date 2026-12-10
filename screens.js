// ROCK GODS · Pantallas DOM: menú, preparación, biblioteca, ajustes, calibración, VS, pausa y resultados.
import { $, esc, fmtNum, fmtTime, clamp } from '../core/util.js';
import { Save } from '../core/save.js';
import { CHARACTERS, LOCKED, otherChar } from '../characters/characters.js';
import { DIFFICULTIES } from '../rhythm/chartGen.js';
import { DEMO_SONG } from '../audio/demoSong.js';
import { Library, SENSITIVITY } from '../library/musicLibrary.js';
import { AudioEngine as A } from '../audio/audioEngine.js';
import { Game } from '../game.js';

const SCREENS = ['menu', 'setup', 'library', 'settings', 'calib', 'vs', 'pause', 'over', 'results'];
export const UI = {
  mode: 'battle', charId: 'baco', songId: DEMO_SONG.id, diffIdx: 1, backTo: 'menu', current: 'menu',

  show(name) {
    if (name !== 'library' && name !== 'calib') this.backTo = name === 'setup' ? 'setup' : 'menu';
    for (const s of SCREENS) $('#s-' + s).classList.toggle('hidden', s !== name);
    this.current = name;
    const el = name && $('#s-' + name); if (el) el.scrollTop = 0;
    if (name === 'menu') this.renderMenu();
    if (name === 'setup') this.renderSetup();
    if (name === 'library') this.renderLibrary();
    if (name === 'settings') this.renderSettings();
    if (name === 'calib') this.resetCalib();
  },
  hideAll() { for (const s of SCREENS) $('#s-' + s).classList.add('hidden'); this.current = null; },
  toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.add('hidden'), 3200); },
  allSongs() { return [DEMO_SONG, ...Library.songs]; },
  song() { return this.allSongs().find(s => s.id === this.songId) || DEMO_SONG; },

  init() {
    const d = Save.data; this.charId = d.lastChar in CHARACTERS ? d.lastChar : 'baco'; this.diffIdx = d.lastDiff ?? 1;
    document.addEventListener('click', e => {
      const go = e.target.closest('[data-go]'); if (go) { const g = go.dataset.go; if (g === 'battle' || g === 'arcade') { this.mode = g; this.show('setup'); } else this.show(g); return; }
      if (e.target.closest('[data-back]')) this.show(this.backTo === 'setup' ? 'setup' : 'menu');
    });
    $('#startBtn').onclick = () => this.startFlow();
    $('#fileIn').onchange = e => this.importFile(e);
    $('#resumeBtn').onclick = () => { this.hideAll(); Game.resume(); $('#pauseBtn').classList.remove('hidden'); $('#powerBtn').classList.remove('hidden'); };
    $('#restartBtn').onclick = () => { this.hideAll(); A.ctx.resume(); Game.restart(); };
    $('#quitBtn').onclick = () => { Game.quit(); this.show('menu'); };
    $('#retryBtn').onclick = () => { this.hideAll(); Game.restart(); };
    $('#vsNext').onclick = () => this.vsNext();
    this.bindSettings(); this.bindCalib();
    Game.hooks.onPause = () => { $('#pauseBtn').classList.add('hidden'); $('#powerBtn').classList.add('hidden'); this.show('pause'); };
    Game.hooks.onFail = r => this.showOver(r);
    Game.hooks.onEnd = r => this.showResults(r);
  },

  // ---------- menú ----------
  renderMenu() {
    const d = Save.data, lvl = Save.level(), p = Save.levelProgress();
    $('#profile').innerHTML = `<span class="lvl">Nv ${lvl}</span><div><div class="small" style="font-weight:800">${fmtNum(d.xp)} XP · Rep ${fmtNum(d.rep)} · ${d.battles.won}V/${d.battles.lost}D</div><div class="xpbar"><i style="width:${Math.round(p * 100)}%"></i></div></div><span class="res">Oro <b>${fmtNum(d.coins)}</b></span><span class="res">Fans <b>${fmtNum(d.fans)}</b></span>`;
  },

  // ---------- preparación ----------
  renderSetup() {
    const battle = this.mode === 'battle';
    $('#setupTitle').textContent = battle ? 'BATALLA' : 'ARCADE';
    $('#startBtn').textContent = battle ? '¡AL DUELO!' : '¡AL ESCENARIO!';
    $('#chars').innerHTML = Object.values(CHARACTERS).map(c => `<button class="card${c.id === this.charId ? ' sel' : ''}" style="--c:${c.color}" data-ch="${c.id}"><img src="${c.art.full}" alt="${c.name}"><span class="tag">${c.genre.split(' / ')[0]}</span><span class="nm"><b>${c.name}</b><small>${c.title}</small></span></button>`).join('');
    $('#chars').querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { this.charId = b.dataset.ch; Save.data.lastChar = this.charId; Save.write(); this.renderSetup(); });
    const c = CHARACTERS[this.charId], st = c.stats;
    const stat = (n, v) => `<div class="stat"><span>${n}</span><div class="pips">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= v ? 'on' : ''}"></i>`).join('')}</div></div>`;
    $('#sheet').style.setProperty('--c', c.color);
    $('#sheet').innerHTML = `<div class="small" style="font-weight:800">${esc(c.role)}</div>${stat('Poder', st.poder)}${stat('Defensa', st.defensa)}${stat('Velocidad', st.velocidad)}${stat('Salud', st.salud)}<div class="ability"><b>${c.ability.name}</b><p>${c.ability.desc}</p><p class="small">Se carga con las notas de poder (estrella). Úsala con el botón PODER${battle ? ' en la ronda 2' : ''}.</p></div>`;
    $('#locked').innerHTML = LOCKED.map(l => `<div class="lk" style="--c:${l.color}"><b>${l.name}</b>${l.phase}</div>`).join('');
    const r = CHARACTERS[otherChar(this.charId)];
    $('#rivalBox').innerHTML = battle ? `<div class="rival" style="--c:${r.color}"><img src="${r.art.face}" alt=""><div><div class="small" style="font-weight:800">TU RIVAL</div><b>${r.name}</b><div class="small">${r.title} · usará ${r.ability.name}</div></div></div>` : '';
    $('#songs').innerHTML = this.allSongs().map(s => `<button class="song${s.id === this.songId ? ' sel' : ''}" data-song="${esc(s.id)}"><b>${esc(s.title)}</b><small>${esc(s.artist)}</small><span class="meta">${s.builtin ? `${s.bpm} BPM<br>demo` : `${Math.round(s.analysis.bpm)} BPM<br>${fmtTime(s.duration)}`}</span></button>`).join('');
    $('#songs').querySelectorAll('[data-song]').forEach(b => b.onclick = () => { this.songId = b.dataset.song; this.renderSetup(); });
    $('#diffs').innerHTML = DIFFICULTIES.map((d, i) => `<button class="${i === this.diffIdx ? 'sel' : ''}" data-d="${i}">${d.name}<small>${['tranquilo', 'con dobles y sostenidas', 'ráfagas y velocidad'][i]}</small></button>`).join('');
    $('#diffs').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { this.diffIdx = +b.dataset.d; Save.data.lastDiff = this.diffIdx; Save.write(); this.renderSetup(); });
    const best = Save.data.best[Save.bestKey(this.songId, this.mode, this.diffIdx, this.charId)];
    $('#bestTxt').textContent = best ? `Récord: ${fmtNum(best)}` : '';
  },
  async startFlow() {
    await A.resume();
    try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) {}
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('portrait'); } catch (e) {}
    if (this.mode === 'battle') this.showVS(); else this.launch();
  },
  launch() { this.hideAll(); Game.start({ mode: this.mode, charId: this.charId, song: this.song(), diffIdx: this.diffIdx }); },

  // ---------- VS ----------
  showVS() {
    const p = CHARACTERS[this.charId], r = CHARACTERS[otherChar(this.charId)];
    $('#vsL').style.backgroundImage = `url(${p.art.full})`; $('#vsR').style.backgroundImage = `url(${r.art.full})`;
    $('#vsPn').textContent = p.name; $('#vsPn').style.color = p.color; $('#vsPt').textContent = p.title;
    $('#vsRn').textContent = r.name; $('#vsRn').style.color = r.color; $('#vsRt').textContent = r.title;
    this.vsLines = [[r, r.lines.intro[0]], [p, p.lines.intro[1]], [r, r.lines.intro[1]]]; this.vsI = 0;
    this.show('vs'); this.vsNext(true); A.gong();
  },
  vsNext(first) {
    if (!first) this.vsI++;
    if (this.vsI >= this.vsLines.length) { this.launch(); return; }
    const [c, line] = this.vsLines[this.vsI];
    $('#vsBubble').innerHTML = `<div class="bubble" style="--c:${c.color}"><img src="${c.art.face}" alt=""><div><b>${c.name}</b><p>${esc(line)}</p></div></div>`;
    $('#vsNext').textContent = this.vsI === this.vsLines.length - 1 ? '¡AL ESCENARIO!' : 'SIGUIENTE ›';
  },

  // ---------- biblioteca ----------
  renderLibrary() {
    const list = $('#libList');
    list.innerHTML = `<div class="libi"><b>${DEMO_SONG.title}</b><div class="row"><span>${DEMO_SONG.artist}</span><span>${DEMO_SONG.bpm} BPM</span><span>incluida</span></div></div>` +
      Library.songs.map(s => `<div class="libi"><b>${esc(s.title)}</b><div class="row"><span>${esc(s.artist)}</span><span>${fmtTime(s.duration)}</span><span>${Math.round(s.analysis.bpm)} BPM aprox.</span><span>${s.analysis.grid.length} golpes</span></div>
        <div class="small" style="font-weight:800">Densidad del análisis</div>
        <div class="acts">${SENSITIVITY.map(o => `<button class="mini${o.id === s.sensitivity ? ' sel' : ''}" data-sens="${o.id}" data-id="${esc(s.id)}">${o.name}</button>`).join('')}</div>
        <div class="acts"><button class="mini" data-use="${esc(s.id)}">Jugar esta</button><button class="mini" data-del="${esc(s.id)}">Quitar</button></div></div>`).join('');
    list.querySelectorAll('[data-sens]').forEach(b => b.onclick = () => this.reanalyze(b.dataset.id, +b.dataset.sens));
    list.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { this.songId = b.dataset.use; this.show('setup'); });
    list.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { Library.remove(b.dataset.del); if (this.songId === b.dataset.del) this.songId = DEMO_SONG.id; this.renderLibrary(); });
  },
  libBusy(msg) { $('#libStatus').innerHTML = msg ? `<span class="spinner"></span>${esc(msg)}` : ''; },
  libError(msg) { $('#libErr').innerHTML = msg ? `<div class="err">${esc(msg)}</div>` : ''; },
  async importFile(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    this.libError('');
    try { await A.resume(); const s = await Library.importFile(f, m => this.libBusy(m)); this.songId = s.id; this.libBusy(''); this.renderLibrary(); this.toast(`Lista: ${s.title} · ${Math.round(s.analysis.bpm)} BPM`); }
    catch (err) { this.libBusy(''); this.libError(err.message || 'No se pudo usar ese archivo. Elige otra canción.'); }
  },
  async reanalyze(id, sens) {
    const s = Library.songs.find(x => x.id === id); if (!s) return;
    const prev = s.sensitivity; s.sensitivity = sens; this.libError('');
    try { await Library.analyze(s, m => this.libBusy(m)); }
    catch (err) { s.sensitivity = prev; await Library.analyze(s); this.libError(err.message); }
    this.libBusy(''); this.renderLibrary();
  },

  // ---------- ajustes ----------
  bindSettings() {
    const S = () => Save.settings;
    $('#volM').oninput = e => { S().music = +e.target.value; A.setVolumes(S().music, S().sfx); this.renderSettings(true); Save.write(); };
    $('#volS').oninput = e => { S().sfx = +e.target.value; A.setVolumes(S().music, S().sfx); this.renderSettings(true); Save.write(); };
    $('#offR').oninput = e => { S().offsetMs = +e.target.value; this.renderSettings(true); Save.write(); };
    $('#vib').onchange = e => { S().vibrate = e.target.checked; Save.write(); };
    $('#rfx').onchange = e => { S().reduceFx = e.target.checked; Save.write(); };
    $('#resetBtn').onclick = () => $('#resetConfirm').classList.remove('hidden');
    $('#resetNo').onclick = () => $('#resetConfirm').classList.add('hidden');
    $('#resetYes').onclick = () => { Save.reset(); Save.write(); $('#resetConfirm').classList.add('hidden'); this.renderSettings(); this.toast('Progreso y ajustes borrados.'); };
  },
  renderSettings(labelsOnly) {
    const S = Save.settings;
    if (!labelsOnly) { $('#volM').value = S.music; $('#volS').value = S.sfx; $('#offR').value = S.offsetMs; $('#vib').checked = S.vibrate; $('#rfx').checked = S.reduceFx; }
    $('#volMv').textContent = Math.round(S.music * 100) + '%'; $('#volSv').textContent = Math.round(S.sfx * 100) + '%';
    $('#offV').textContent = (S.offsetMs > 0 ? '+' : '') + S.offsetMs + ' ms';
  },

  // ---------- calibración ----------
  bindCalib() {
    $('#calStart').onclick = () => this.startCalib();
    $('#pad').addEventListener('pointerdown', e => { e.preventDefault(); this.calTap(); });
    $('#calSave').onclick = () => { Save.settings.offsetMs = this.calResult; Save.write(); this.toast(`Latencia guardada: ${this.calResult} ms`); this.show('settings'); };
  },
  resetCalib() { this.cal = null; $('#calRes').textContent = ''; $('#calCount').textContent = 'Pulsa “Empezar”'; $('#calSave').classList.add('hidden'); $('#calStart').classList.remove('hidden'); },
  async startCalib() {
    await A.resume(); A.setVolumes(Save.settings.music, Save.settings.sfx);
    const period = 0.6, n = 16, t0 = A.now + 0.8, clicks = [];
    for (let k = 0; k < n; k++) { clicks.push(t0 + k * period); A.click(t0 + k * period, A.sfx, k % 4 === 0); }
    this.cal = { clicks, taps: [], period };
    $('#calStart').classList.add('hidden'); $('#calSave').classList.add('hidden'); $('#calRes').textContent = '';
    $('#calCount').textContent = 'Toca con cada clic… 0/10';
    const pulse = () => {
      if (!this.cal || this.current !== 'calib') return;
      const now = A.now, near = clicks.some(c => now >= c && now - c < 0.09);
      $('#pad').classList.toggle('beat', near);
      if (now < clicks[n - 1] + 0.5) requestAnimationFrame(pulse); else this.endCalib();
    };
    requestAnimationFrame(pulse);
  },
  calTap() {
    if (!this.cal || this.cal.ended) return;
    const now = A.now, c = this.cal.clicks.reduce((b, x) => Math.abs(x - now) < Math.abs(b - now) ? x : b, Infinity), d = now - c;
    if (Math.abs(d) < this.cal.period * 0.45) this.cal.taps.push(d);
    $('#calCount').textContent = `Toca con cada clic… ${Math.min(10, this.cal.taps.length)}/10`;
    if (this.cal.taps.length >= 10) this.endCalib();
  },
  endCalib() {
    if (!this.cal || this.cal.ended) return; this.cal.ended = true;
    const taps = this.cal.taps.slice(2);
    $('#calStart').classList.remove('hidden'); $('#calStart').textContent = 'REPETIR';
    if (taps.length < 5) { $('#calCount').textContent = 'No hubo suficientes toques. Intenta de nuevo.'; return; }
    taps.sort((a, b) => a - b); const med = taps[Math.floor(taps.length / 2)];
    this.calResult = clamp(Math.round(med * 1000 / 5) * 5, -250, 250);
    $('#calRes').textContent = `${this.calResult > 0 ? '+' : ''}${this.calResult} ms`;
    $('#calCount').textContent = this.calResult > 0 ? 'Tocas un poco después del sonido: el juego lo compensará.' : this.calResult < 0 ? 'Tocas un poco antes del sonido: el juego lo compensará.' : 'Sincronía perfecta.';
    $('#calSave').classList.remove('hidden');
  },

  // ---------- fin de partida ----------
  rewardsHtml(r, levelUp) { return `<div class="rewards"><span>+${fmtNum(r.xp)} XP</span><span>+${fmtNum(r.coins)} oro</span><span>+${fmtNum(r.fans)} fans</span>${r.rep ? `<span>+${r.rep} reputación</span>` : ''}${levelUp ? `<span>¡SUBISTE A NIVEL ${Save.level()}!</span>` : ''}</div>`; },
  showOver(r) {
    $('#overTitle').textContent = r.battle ? '¡SIN ENERGÍA!' : '¡ABUCHEADO!';
    $('#overBody').innerHTML = `<p class="quote">${r.battle ? `${esc(r.rch.name)}: “${esc(r.rch.lines.win)}”` : 'El público se fue a su casa… pero la cochera sigue abierta.'}</p>
      <p class="small" style="font-weight:800">Puntos ${fmtNum(r.score)} · Combo máx ${r.maxCombo} · Llegaste al ${Math.round(r.progress * 100)}%</p>${this.rewardsHtml(r.rewards)}`;
    this.show('over');
  },
  showResults(r) {
    const P = r.player, acc = P.accuracy, c = P.counts;
    const grid = `<div class="grid4"><div style="color:#fff">PERFECT<b>${c.PERFECT}</b></div><div style="color:#7fd4ff">GREAT<b>${c.GREAT}</b></div><div style="color:#9cff9c">GOOD<b>${c.GOOD}</b></div><div style="color:#ff6b6b">MISS<b>${c.MISS}</b></div></div>`;
    let html;
    if (!r.battle) {
      const rank = acc >= 0.97 ? 'S' : acc >= 0.9 ? 'A' : acc >= 0.8 ? 'B' : acc >= 0.65 ? 'C' : 'D';
      html = `<h2 class="fire">¡CANCIÓN COMPLETA!</h2><div class="rank fire">${rank}</div><div class="score">${fmtNum(P.score)}</div>${r.record ? '<div class="best">¡NUEVO RÉCORD!</div>' : ''}
        <p class="small" style="font-weight:800;margin:0">Precisión ${Math.round(acc * 100)}% · Combo máximo ${P.maxCombo} · Bono de habilidad ${fmtNum(P.abilityPts)}</p>${grid}${this.rewardsHtml(r.rewards, r.levelUp)}
        <button class="big" id="againBtn">↻ OTRA VEZ</button><button class="btn" data-go="setup">Cambiar canción</button><button class="btn" data-go="menu">☰ Menú</button>`;
    } else {
      const d = r.duel, won = r.won, w = won ? r.ch : r.rch, l = won ? r.rch : r.ch, Rv = r.rival;
      const fmt = (x, m) => m === 'acc' ? Math.round(x * 100) + '%' : fmtNum(x);
      const rows = d.rounds.map((x, i) => `<tr><td>${i + 1}. ${x.name}</td><td class="${x.winner === 'player' ? 'win-p' : ''}">${fmt(x.p, x.metric)}</td><td class="${x.winner === 'rival' ? 'win-r' : ''}">${fmt(x.r, x.metric)}</td></tr>`).join('');
      html = `<h2 class="${won ? 'fire' : ''}" style="${won ? '' : 'color:var(--bad)'}">${won ? '¡VICTORIA!' : 'DERROTA'}</h2>
        <img class="duel-face" style="--c:${w.color}" src="${w.art.face}" alt="${w.name}">
        <p class="quote">${esc(w.name)}: “${esc(w.lines.win)}”<br><span class="small">${esc(l.name)}: “${esc(l.lines.lose)}”</span></p>
        <div style="font-weight:900">Rondas ${d.pw} – ${d.rw}</div>
        <table class="rt"><thead><tr><th>Ronda</th><th>Tú (${esc(r.ch.name)})</th><th>${esc(r.rch.name)}</th></tr></thead><tbody>${rows}
        <tr><td><b>Total</b></td><td><b>${fmtNum(P.score)}</b></td><td><b>${fmtNum(Rv.score)}</b></td></tr></tbody></table>
        <p class="small" style="font-weight:800;margin:0">Tu precisión ${Math.round(acc * 100)}% · Combo máximo ${P.maxCombo}${r.record ? ' · ¡Nuevo récord!' : ''}</p>${grid}${this.rewardsHtml(r.rewards, r.levelUp)}
        <button class="big" id="againBtn">↻ REVANCHA</button><button class="btn" data-go="setup">Cambiar dios o canción</button><button class="btn" data-go="menu">☰ Menú</button>`;
    }
    $('#resBody').innerHTML = html;
    $('#againBtn').onclick = () => { if (r.battle) this.showVS(); else this.launch(); };
    this.show('results');
  },
};
