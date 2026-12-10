// ROCK GODS · Motor de audio (Web Audio API)
// Buses separados: música / efectos, instrumentos sintetizados para la pista demo y efectos de juego.
export const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export const AudioEngine = {
  ctx: null, master: null, music: null, sfx: null, leadIn: null, noise: null,

  init() {
    if (this.ctx) return this.ctx;
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = new C({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
    this.master = ctx.createGain(); this.master.connect(comp); comp.connect(ctx.destination);
    this.music = ctx.createGain(); this.music.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    // cadena de guitarra solista (los aciertos del jugador suenan como arpegios)
    this.leadIn = ctx.createGain();
    const sh = ctx.createWaveShaper(); sh.curve = distCurve(40); sh.oversample = '2x';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
    const out = ctx.createGain(); out.gain.value = 0.5;
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.19;
    const fb = ctx.createGain(); fb.gain.value = 0.25; const wet = ctx.createGain(); wet.gain.value = 0.28;
    this.leadIn.connect(sh); sh.connect(lp); lp.connect(out); out.connect(this.sfx);
    lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.sfx);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  },
  setVolumes(music, sfx) { if (!this.ctx) return; this.music.gain.value = music; this.sfx.gain.value = sfx; },
  async resume() { this.init(); if (this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch (e) {} } },
  get now() { return this.ctx ? this.ctx.currentTime : 0; },

  // Bus por partida: se puede silenciar de golpe al reiniciar o salir.
  makeRun() {
    const ctx = this.ctx, bus = ctx.createGain(); bus.gain.value = 0.85; bus.connect(this.music);
    const gIn = ctx.createGain(), sh = ctx.createWaveShaper(); sh.curve = distCurve(70); sh.oversample = '2x';
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300;
    const g = ctx.createGain(); g.gain.value = 0.45;
    gIn.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(g); g.connect(bus);
    return { bus, gIn, src: null };
  },
  killRun(run, fade = 0.05) {
    if (!run) return;
    const t = this.ctx.currentTime;
    run.bus.gain.cancelScheduledValues(t); run.bus.gain.setValueAtTime(run.bus.gain.value, t); run.bus.gain.linearRampToValueAtTime(0, t + fade);
    if (run.src) { try { run.src.stop(t + fade + 0.02); } catch (e) {} }
    setTimeout(() => { try { run.bus.disconnect(); } catch (e) {} }, (fade + 0.4) * 1000);
  },

  // ---------- instrumentos ----------
  env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur); },
  osc(type, f, t, end, dest) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(end); return o; },
  noiseHit(t, dur, type, freq, peak, bus) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain(); this.env(g, t, 0.002, peak, dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  },
  kick(t, bus, v = 1) { const g = this.ctx.createGain(); this.env(g, t, 0.003, 0.95 * v, 0.26); g.connect(bus); const o = this.osc('sine', 150, t, t + 0.32, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); },
  snare(t, bus) { this.noiseHit(t, 0.17, 'highpass', 1300, 0.5, bus); const g = this.ctx.createGain(); this.env(g, t, 0.002, 0.28, 0.09); g.connect(bus); const o = this.osc('triangle', 210, t, t + 0.15, g); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); },
  hat(t, bus, open) { this.noiseHit(t, open ? 0.22 : 0.04, 'highpass', 7800, open ? 0.15 : 0.1, bus); },
  crash(t, bus) { this.noiseHit(t, 1.5, 'highpass', 4500, 0.2, bus); },
  click(t, bus, acc) { this.noiseHit(t, 0.03, 'bandpass', acc ? 3200 : 2300, 0.4, bus || this.sfx); },
  bass(t, bus, m, d) { const c = this.ctx, f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650; const g = c.createGain(); this.env(g, t, 0.004, 0.32, d); f.connect(g); g.connect(bus); this.osc('sawtooth', mtof(m), t, t + d + 0.05, f); },
  chug(t, gIn, m, d, v) { const g = this.ctx.createGain(); this.env(g, t, 0.002, 0.16 * v, d); g.connect(gIn); [['sawtooth', m], ['sawtooth', m + 7], ['square', m + 12]].forEach(([ty, n]) => this.osc(ty, mtof(n), t, t + d + 0.05, g)); },

  // ---------- efectos de juego ----------
  lead(t, m, d = 0.3, v = 1) {
    const c = this.ctx, g = c.createGain(); this.env(g, t, 0.004, 0.2 * v, d); g.connect(this.leadIn);
    const o1 = this.osc('sawtooth', mtof(m), t, t + d + 0.05, g), o2 = this.osc('square', mtof(m) * 1.006, t, t + d + 0.05, g);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 6.5; lg.gain.value = mtof(m) * 0.008;
    lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency); lfo.start(t + 0.08); lfo.stop(t + d + 0.05);
  },
  arpeggio(base, steps, gap = 0.055, v = 0.9) { const t = this.now + 0.01; steps.forEach((s, i) => this.lead(t + i * gap, base + s, 0.22, v)); },
  miss() { const t = this.now; this.noiseHit(t, 0.12, 'lowpass', 500, 0.3, this.sfx); const g = this.ctx.createGain(); this.env(g, t, 0.003, 0.1, 0.12); g.connect(this.leadIn); const o = this.osc('sawtooth', mtof(41), t, t + 0.18, g); o.frequency.exponentialRampToValueAtTime(mtof(34), t + 0.15); },
  fail() { const t = this.now, g = this.ctx.createGain(); this.env(g, t, 0.01, 0.26, 1.3); g.connect(this.leadIn); const o = this.osc('sawtooth', 330, t, t + 1.4, g); o.frequency.exponentialRampToValueAtTime(55, t + 1.3); this.noiseHit(t, 1.2, 'lowpass', 900, 0.2, this.sfx); },
  power() { const t = this.now; this.noiseHit(t, 0.9, 'highpass', 3000, 0.25, this.sfx); this.arpeggio(52, [0, 7, 12, 19, 24, 31], 0.045, 1); },
  gong() { const t = this.now, g = this.ctx.createGain(); this.env(g, t, 0.01, 0.3, 2.2); g.connect(this.sfx); [55, 82.4, 110.7, 147].forEach(f => this.osc('sine', f, t, t + 2.3, g)); this.noiseHit(t, 1.6, 'bandpass', 600, 0.15, this.sfx); },
};

function distCurve(k) { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }
