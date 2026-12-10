// ROCK GODS · Controlador de partida: une audio, mapa de notas, motor de ritmo, rival IA, render y HUD.
import { AudioEngine as A } from './audio/audioEngine.js';
import { buildDemo } from './audio/demoSong.js';
import { generateChart, DIFFICULTIES, LANES } from './rhythm/chartGen.js';
import { Scorer } from './rhythm/scorer.js';
import { RhythmSession } from './rhythm/rhythmEngine.js';
import { R } from './rhythm/renderer.js';
import { CHARACTERS, otherChar } from './characters/characters.js';
import { RivalAI } from './battle/rivalAI.js';
import { ROUNDS, makeRoundOf, resolveBattle } from './battle/battle.js';
import { Save, computeRewards, applyRewards } from './core/save.js';
import { $, clamp, vibrate } from './core/util.js';

export const Game = {
  state: 'idle', cfg: null, faces: {}, pointers: {},
  hooks: { onEnd() {}, onFail() {}, onPause() {} },

  init(faceImgs) {
    this.faces = faceImgs;
    const cvs = $('#game');
    cvs.addEventListener('pointerdown', e => { e.preventDefault(); if (this.state !== 'play') return; const lane = this.laneAt(e.clientX); this.pointers[e.pointerId] = lane; R.press[lane] = 1; this.session.press(lane, this.t()); }, { passive: false });
    const up = e => { const lane = this.pointers[e.pointerId]; if (lane == null) return; delete this.pointers[e.pointerId]; if (this.state === 'play') this.session.release(lane, this.t()); };
    cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
    cvs.addEventListener('contextmenu', e => e.preventDefault());
    const keys = { a: 0, s: 1, d: 2, f: 3, g: 4, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4 };
    addEventListener('keydown', e => {
      if (e.repeat) return;
      if (e.key === 'Escape' || e.key === ' ') { if (this.state === 'play') this.pause(); return; }
      if (e.key === 'Enter' || e.key.toLowerCase() === 'q') { if (this.state === 'play') this.usePower(); return; }
      const l = keys[e.key.toLowerCase()]; if (l != null && this.state === 'play') { R.press[l] = 1; this.session.press(l, this.t()); }
    });
    addEventListener('keyup', e => { const l = keys[e.key.toLowerCase()]; if (l != null && this.state === 'play') this.session.release(l, this.t()); });
    $('#powerBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.usePower(); });
    $('#pauseBtn').addEventListener('click', () => this.pause());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
    addEventListener('resize', () => { if (this.cfg) { R.resize(this.cfg.mode); this.placePower(); } });
  },
  laneAt(x) { return clamp(Math.floor((x - R.L.hwX) / R.L.laneW), 0, LANES - 1); },
  t() { return A.now - this.t0; },                               // tiempo de la canción (audio)
  get offset() { return (Save.settings.offsetMs || 0) / 1000; },

  async start(cfg) {
    this.cfg = cfg; await A.resume(); A.setVolumes(Save.settings.music, Save.settings.sfx);
    if (this.run) A.killRun(this.run);
    const { mode, charId, song, diffIdx } = cfg, battle = mode === 'battle';
    this.ch = CHARACTERS[charId]; this.rch = battle ? CHARACTERS[otherChar(charId)] : null;
    this.diff = DIFFICULTIES[diffIdx];
    // --- canción: demo sintetizada o archivo del jugador
    let src;
    if (song.builtin) src = buildDemo();
    else { const a = song.analysis, lead = 2.4; src = { events: [], grid: a.grid.map(g => ({ ...g, t: g.t + lead })), beat: a.beat, endT: song.duration + lead + 0.4, lead }; }
    this.events = src.events; this.evIdx = 0; this.beat = src.beat; this.endT = src.endT;
    this.notes = generateChart(src.grid, diffIdx, { seed: song.id, beat: src.beat, round3Boost: battle, signature: this.rch ? (this.rch.id === 'anubis' ? 'bursts' : 'doubles') : null });
    this.roundOf = battle ? makeRoundOf(this.notes) : () => 0;
    this.player = new Scorer(this.ch, this.diff);
    this.session = new RhythmSession(this.notes, this.diff, this.player, { offset: this.offset, roundOf: this.roundOf, onJudge: ev => this.onJudge(ev) });
    this.rival = battle ? new RivalAI(this.notes, diffIdx, this.diff, this.rch, { roundOf: this.roundOf, seed: song.id, onEvent: ev => this.onRival(ev) }) : null;
    this.round = -1; this.roundResults = [null, null, null]; this.firstT = this.notes.length ? this.notes[0].t : 0;
    this.pointers = {}; R.reset(); R.reduceFx = Save.settings.reduceFx; R.resize(mode);
    this.run = A.makeRun();
    this.t0 = A.now + 0.25;
    if (!song.builtin) { const s = A.ctx.createBufferSource(); s.buffer = song.buffer; s.connect(this.run.bus); s.start(this.t0 + src.lead); this.run.src = s; this.run.bus.gain.value = 1; }
    this.state = 'play'; this.placePower(); this.updatePowerBtn();
    $('#pauseBtn').classList.remove('hidden'); $('#powerBtn').classList.remove('hidden');
    if (!battle) R.banner(song.title.toUpperCase().slice(0, 28), `${this.diff.name} · ${this.ch.name}`, this.ch.color, 2.2);
  },
  placePower() { const b = $('#powerBtn'); b.style.top = (R.SAT + 62) + 'px'; b.style.setProperty('--pc', this.ch ? this.ch.color : '#ffd83b'); },

  // ---------- bucle ----------
  frame(dt) {
    if (this.state === 'idle') { R.frame({ dt, running: true, t: R.clock, beat: 0.43, player: null, charColor: '#ff9d1e' }); return; }
    const running = this.state === 'play', t = this.t(), tv = t - this.offset;
    if (running) this.update(t);
    const P = this.player, Rv = this.rival ? this.rival.sc : null;
    let dominance = 0.5;
    if (Rv) {
      const r = Math.max(0, this.round);
      if (r === 0) { const a = P.roundAcc(0), b = Rv.roundAcc(0); dominance = a + b ? a / (a + b) : 0.5; }
      else { const a = P.rounds[r].pts, b = Rv.rounds[r].pts; dominance = a + b ? a / (a + b) : 0.5; }
    }
    R.frame({
      dt, running, t, tv, beat: this.beat, notes: this.notes, session: this.session, diff: this.diff,
      player: P, rival: Rv, faces: { player: this.faces[this.ch.id], rival: this.rch && this.faces[this.rch.id] },
      charColor: this.ch.color, rivalColor: this.rch ? this.rch.color : '#fff', playerName: this.ch.name, rivalName: this.rch ? this.rch.name : '',
      round: Math.max(0, this.round), roundName: ROUNDS[Math.max(0, this.round)].name, roundResults: this.roundResults, dominance,
      progress: tv / this.endT, firstT: this.firstT, abilityOn: P.abilityActive(tv), abilityKind: this.ch.ability.id,
    });
  },
  update(t) {
    while (this.evIdx < this.events.length && this.events[this.evIdx].t < t + 0.25) {
      const e = this.events[this.evIdx++], at = this.t0 + e.t;
      if (at >= A.now - 0.02) e.f(Math.max(at, A.now), this.run);
    }
    const tv = t - this.offset;
    this.session.update(t);
    if (this.state !== 'play') return;
    if (this.rival) {
      const r = this.roundOf(tv);
      if (r !== this.round && tv > this.firstT - this.diff.travel) this.enterRound(r);
      this.rival.update(tv, this.round, this.round === 1);
    } else if (this.round < 0) this.round = 0;
    this.updatePowerBtn();
    if (this.session.finished(t) && tv > Math.min(this.endT, this.session.lastT + 2)) this.finish();
  },
  enterRound(r) {
    if (this.round >= 0) this.closeRound(this.round);
    this.round = r; const R0 = ROUNDS[r];
    R.banner(`RONDA ${r + 1} · ${R0.name}`, R0.desc, r === 1 ? '#ffd83b' : '#fff', 2.6);
    if (r > 0) A.gong();
  },
  closeRound(r) {
    const P = this.player, Rv = this.rival.sc, m = ROUNDS[r].metric;
    const p = m === 'acc' ? P.roundAcc(r) : P.rounds[r].pts, q = m === 'acc' ? Rv.roundAcc(r) : Rv.rounds[r].pts;
    this.roundResults[r] = p > q ? 'player' : q > p ? 'rival' : 'tie';
  },

  // ---------- eventos ----------
  onJudge(ev) {
    const P = this.player;
    if (ev.kind === 'release') { R.laneText(ev.lane, 'SOLTASTE', '#ff9d9d'); return; }
    if (ev.kind === 'holdDone') { R.laneText(ev.lane, `+${ev.pts}`, '#ffd83b'); return; }
    const n = ev.note;
    if (ev.grade === 'MISS') {
      if (ev.absorbed) { R.laneText(n.lane, 'ESCUDO', '#ffb347'); return; }
      R.laneText(n.lane, 'MISS', '#ff4b4b'); A.miss(); R.shake = Math.max(R.shake, 4);
      if (P.energy <= 0) this.fail();
      return;
    }
    const prevMult = this._mult || 1; this._mult = P.mult;
    R.hitFx(n.lane, ev.grade, P.mult);
    A.lead(A.now, n.m, n.type === 'hold' ? Math.min(1.2, n.dur) : 0.28, this.cfg.song.builtin ? 0.9 : 0.5);
    if (Save.settings.vibrate) vibrate(10);
    if (P.mult > prevMult) { R.multFx = 1; R.shake = Math.max(R.shake, P.mult * 3); R.bigPop(`x${P.mult}${P.mult === 4 ? ' ¡FURIA DIVINA!' : ''}`, ['', '', '#3fb6ff', '#39e07a', '#ff3b3b'][P.mult], 1.3); A.arpeggio(52 + P.mult * 2, [0, 7, 12, 19], 0.05, 0.8); }
    if (n.power) { R.bigPop(P.canActivate() ? '¡PODER LISTO!' : 'PODER +25%', '#ffd83b', 1); }
    if (ev.burstDone) R.bigPop(`¡RÁFAGA! +${ev.burstDone}`, '#ff8a1e', 1);
    if (ev.chordDone) R.laneText(n.lane, `DOBLE +${ev.chordDone}`, '#fff');
    if (P.combo > 0 && P.combo % 50 === 0) R.bigPop(`¡COMBO ${P.combo}!`, '#ffd83b', 1.2);
  },
  onRival(ev) {
    if (ev.kind === 'ability') { R.cutin(this.faces[this.rch.id], this.rch.ability.name, `${this.rch.name}: “${this.rch.lines.ability}”`, this.rch.color, 'right'); A.power(); }
  },
  abilityAllowed() { return !this.rival || this.round === 1; },
  usePower() {
    if (this.state !== 'play') return;
    const tv = this.t() - this.offset;
    if (!this.abilityAllowed()) { R.bigPop('PODER: SOLO EN RONDA 2', '#ccc', 0.8, 0.9); return; }
    if (this.player.activate(tv)) {
      R.cutin(this.faces[this.ch.id], this.ch.ability.name, `“${this.ch.lines.ability}”`, this.ch.color, 'left');
      A.power(); if (Save.settings.vibrate) vibrate(60); R.shake = 10;
    }
    this.updatePowerBtn();
  },
  updatePowerBtn() {
    const b = $('#powerBtn'), P = this.player, tv = this.t() - this.offset, on = P.abilityActive(tv);
    b.style.setProperty('--p', on ? (P.abilityUntil - tv) / 16 : P.power);
    const ready = P.canActivate() && this.abilityAllowed() && !on;
    b.classList.toggle('ready', ready); b.disabled = !ready && !on;
    b.textContent = on ? 'ACTIVO' : 'PODER';
  },

  // ---------- control ----------
  pause() { if (this.state !== 'play') return; this.state = 'paused'; A.ctx.suspend(); this.hooks.onPause(); },
  async resume() { this.state = 'play'; await A.ctx.resume(); },
  restart() { this.start(this.cfg); },
  quit() { if (A.ctx && A.ctx.state !== 'running') A.ctx.resume(); A.killRun(this.run, 0.3); this.run = null; this.state = 'idle'; this.hideButtons(); },
  hideButtons() { $('#pauseBtn').classList.add('hidden'); $('#powerBtn').classList.add('hidden'); },
  fail() {
    if (this.state !== 'play') return;
    this.state = 'over'; A.killRun(this.run, 0.8); A.fail(); R.shake = 18; this.hideButtons();
    const P = this.player, battle = !!this.rival;
    const rewards = computeRewards({ score: P.score, accuracy: P.accuracy, won: false, battle, diffIdx: this.cfg.diffIdx, completed: false });
    applyRewards(rewards);
    if (battle) { Save.data.battles.lost++; Save.write(); }
    setTimeout(() => this.hooks.onFail({ battle, progress: clamp((this.t() - this.offset) / this.endT, 0, 1), score: P.score, maxCombo: P.maxCombo, rewards, ch: this.ch, rch: this.rch }), 650);
  },
  finish() {
    this.state = 'done'; A.killRun(this.run, 1.5); this.hideButtons();
    const P = this.player, battle = !!this.rival, { song, mode, diffIdx, charId } = this.cfg;
    let duel = null;
    if (battle) { this.closeRound(Math.max(0, this.round)); duel = resolveBattle(P, this.rival.sc); }
    const won = duel ? duel.winner === 'player' : true;
    if (battle) { Save.data.battles[won ? 'won' : 'lost']++; }
    const rewards = computeRewards({ score: P.score, accuracy: P.accuracy, won, battle, diffIdx, completed: true });
    const levelUp = applyRewards(rewards);
    const key = Save.bestKey(song.id, mode, diffIdx, charId), prev = Save.data.best[key] || 0, record = P.score > prev;
    if (record) Save.data.best[key] = P.score;
    Save.write();
    A.arpeggio(64, won ? [0, 7, 12, 19, 24, 19, 24, 31] : [12, 7, 3, 0, -5], 0.07, 1);
    this.hooks.onEnd({ battle, duel, won, player: P, rival: this.rival && this.rival.sc, rewards, levelUp, record, ch: this.ch, rch: this.rch, song, diff: this.diff });
  },
};
