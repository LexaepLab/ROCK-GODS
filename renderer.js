// ROCK GODS · Render en Canvas 2D: escenario de la cochera, carriles, notas, efectos y HUD adaptable.
import { clamp, fmtNum } from '../core/util.js';
import { GRADES, multFor } from './scorer.js';
import { LANES } from './chartGen.js';

export const LANE_COLORS = ['#2ee86b', '#ff3b3b', '#ffd83b', '#3b8bff', '#ff8a1e'];
const MULT_COLORS = { 1: [143, 108, 255], 2: [63, 182, 255], 3: [57, 224, 122], 4: [255, 59, 59] };
const FONT = 'Impact, "Arial Black", sans-serif';

export const R = {
  cvs: null, cx: null, W: 0, H: 0, DPR: 1, U: 1, SAT: 0, SAB: 0, L: {}, bg: null, clock: 0,
  parts: [], pops: [], banners: [], cutins: [], flash: new Array(LANES).fill(0), press: new Array(LANES).fill(0),
  shake: 0, bolt: null, boltT: 0, multFx: 0, reduceFx: false,

  init(cvs) { this.cvs = cvs; this.cx = cvs.getContext('2d'); },
  resize(mode = 'arcade') {
    const W = this.W = innerWidth, H = this.H = innerHeight; this.DPR = Math.min(devicePixelRatio || 1, 2);
    this.cvs.width = Math.round(W * this.DPR); this.cvs.height = Math.round(H * this.DPR);
    this.cvs.style.width = W + 'px'; this.cvs.style.height = H + 'px';
    this.cx.setTransform(this.DPR, 0, 0, this.DPR, 0, 0);
    const ps = getComputedStyle(document.getElementById('probe')); this.SAT = parseFloat(ps.paddingTop) || 0; this.SAB = parseFloat(ps.paddingBottom) || 0;
    const U = this.U = clamp(Math.min(W, H * 0.6) / 400, 0.72, 1.7);
    const hwW = Math.min(W, H * 0.72, 640), hud = (mode === 'battle' ? 142 : 104) * U;
    const topY = this.SAT + hud, hitY = H - this.SAB - Math.max(120 * U, H * 0.17);
    this.L = { hwW, hwX: (W - hwW) / 2, topY, hitY, laneW: hwW / LANES, hud, mode };
    this.bg = this.buildGarage();
  },
  reset() { this.parts = []; this.pops = []; this.banners = []; this.cutins = []; this.flash.fill(0); this.press.fill(0); this.shake = 0; this.multFx = 0; this.bolt = null; },

  // ---------- Fondo: la cochera (pre-renderizado) ----------
  buildGarage() {
    const c = document.createElement('canvas'), W = this.W, H = this.H, U = this.U;
    c.width = Math.round(W * this.DPR); c.height = Math.round(H * this.DPR);
    const x = c.getContext('2d'); x.setTransform(this.DPR, 0, 0, this.DPR, 0, 0);
    // muro de ladrillo
    x.fillStyle = '#140d10'; x.fillRect(0, 0, W, H);
    const bh = 16 * U, bw = 42 * U;
    for (let r = 0, y = 0; y < H * 0.78; r++, y += bh) {
      for (let cxp = (r % 2 ? -bw / 2 : 0); cxp < W; cxp += bw) {
        const k = 22 + ((cxp * 7 + y * 13) % 11);
        x.fillStyle = `rgb(${k + 14},${k - 4},${k - 2})`; x.fillRect(cxp + 1, y + 1, bw - 2, bh - 2);
      }
    }
    // portón enrollable (entreabierto) al fondo
    const dw = Math.min(W * 0.9, 560 * U), dx = (W - dw) / 2, dh = H * 0.36;
    x.fillStyle = '#0b0a0e'; x.fillRect(dx - 8 * U, 0, dw + 16 * U, dh + 10 * U);
    for (let y = 0; y < dh; y += 12 * U) { const gg = x.createLinearGradient(0, y, 0, y + 12 * U); gg.addColorStop(0, '#3a3f4c'); gg.addColorStop(0.5, '#262a33'); gg.addColorStop(1, '#16181e'); x.fillStyle = gg; x.fillRect(dx, y, dw, 11 * U); }
    // pósters abstractos
    [[0.06, 0.42, '#7a1030'], [0.8, 0.4, '#20306e'], [0.12, 0.58, '#5b3a08']].forEach(([px, py, col]) => {
      x.save(); x.translate(W * px, H * py); x.rotate((px - 0.5) * 0.1);
      x.fillStyle = col; x.fillRect(0, 0, 60 * U, 80 * U); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(8 * U, 10 * U, 44 * U, 30 * U); x.fillRect(8 * U, 48 * U, 30 * U, 6 * U); x.restore();
    });
    // piso de concreto
    const fy = H * 0.74, fg = x.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, '#2a2628'); fg.addColorStop(1, '#0c0a0b');
    x.fillStyle = fg; x.fillRect(0, fy, W, H - fy);
    // amplificadores a los lados
    const amp = (ax, ay, aw, ah) => {
      x.fillStyle = '#0e0e10'; x.fillRect(ax, ay, aw, ah); x.strokeStyle = '#555'; x.lineWidth = 2 * U; x.strokeRect(ax, ay, aw, ah);
      x.fillStyle = '#1d1b20'; x.fillRect(ax + 6 * U, ay + 6 * U, aw - 12 * U, ah - 12 * U);
      x.strokeStyle = 'rgba(255,255,255,0.06)'; x.lineWidth = 1;
      for (let gy = ay + 8 * U; gy < ay + ah - 8 * U; gy += 4 * U) { x.beginPath(); x.moveTo(ax + 8 * U, gy); x.lineTo(ax + aw - 8 * U, gy); x.stroke(); }
    };
    const aw = 74 * U, ah = 64 * U;
    amp(4 * U, fy - ah * 2 + 10 * U, aw, ah); amp(4 * U, fy - ah + 10 * U, aw, ah);
    amp(W - aw - 4 * U, fy - ah * 2 + 10 * U, aw, ah); amp(W - aw - 4 * U, fy - ah + 10 * U, aw, ah);
    // viñeta
    const vg = x.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.2, W / 2, H * 0.45, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.75)'); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    return c;
  },

  drawBackground(S) {
    const { cx, W, H, U } = this, mc = MULT_COLORS[S.player ? S.player.mult : 1];
    cx.drawImage(this.bg, 0, 0, W, H);
    const pulse = S.beat ? (1 - ((Math.max(0, S.t) % S.beat) / S.beat)) ** 3 : 0;
    // foquitos de la cochera al ritmo
    cx.save(); cx.globalCompositeOperation = 'lighter';
    const n = Math.max(8, Math.round(W / (38 * U))), sag = 26 * U, y0 = this.SAT + 8 * U;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, bx = u * W, by = y0 + Math.sin(u * Math.PI) * sag;
      const col = i % 3 === 0 ? S.charColor || '#ffb347' : i % 3 === 1 ? '#ffd27a' : '#ff6a4d';
      const on = 0.45 + 0.55 * (i % 2 ? pulse : 1 - pulse * 0.6);
      const g = cx.createRadialGradient(bx, by, 0, bx, by, 16 * U); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.globalAlpha = on * 0.8; cx.fillStyle = g; cx.beginPath(); cx.arc(bx, by, 16 * U, 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
    // reflectores con el color del multiplicador
    for (let i = 0; i < 2; i++) {
      const ox = i ? W * 1.05 : -W * 0.05, ang = Math.PI / 2 + (i ? 1 : -1) * (0.35 + 0.2 * Math.sin(this.clock * 0.7 + i * 2)), len = H * 1.2, sp = 0.16, a = 0.05 + 0.07 * pulse;
      const gg = cx.createRadialGradient(ox, -20, 0, ox, -20, len); gg.addColorStop(0, `rgba(${mc},${a * 2})`); gg.addColorStop(1, `rgba(${mc},0)`);
      cx.fillStyle = gg; cx.beginPath(); cx.moveTo(ox, -20); cx.lineTo(ox + Math.cos(ang - sp) * len, -20 + Math.sin(ang - sp) * len); cx.lineTo(ox + Math.cos(ang + sp) * len, -20 + Math.sin(ang + sp) * len); cx.closePath(); cx.fill();
    }
    cx.restore();
    // rayos en x4
    if (!this.reduceFx && S.player && S.player.mult === 4 && S.running) {
      this.boltT -= S.dt; if (this.boltT <= 0) { this.boltT = 0.9 + Math.random() * 1.4; const pts = []; let x = Math.random() * W, y = 0; while (y < H * 0.7) { pts.push([x, y]); x += (Math.random() - 0.5) * 70 * U; y += (20 + Math.random() * 40) * U; } this.bolt = { pts, life: 0.25 }; }
    }
    if (this.bolt && this.bolt.life > 0) {
      const a = this.bolt.life / 0.25; cx.save(); cx.globalCompositeOperation = 'lighter';
      cx.fillStyle = `rgba(255,80,60,${0.1 * a})`; cx.fillRect(0, 0, W, H);
      for (const [lw, col] of [[7 * U, `rgba(255,60,40,${0.5 * a})`], [2.5 * U, `rgba(255,255,255,${a})`]]) { cx.strokeStyle = col; cx.lineWidth = lw; cx.beginPath(); this.bolt.pts.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.stroke(); }
      cx.restore(); this.bolt.life -= S.dt;
    }
    // aura de habilidad activa
    if (S.player && S.abilityOn) {
      const col = S.abilityKind === 'fiesta' ? '255,120,30' : '170,70,255';
      const vg = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      vg.addColorStop(0, `rgba(${col},0)`); vg.addColorStop(1, `rgba(${col},${0.35 + 0.15 * pulse})`); cx.fillStyle = vg; cx.fillRect(0, 0, W, H);
    }
  },

  // ---------- Pista y notas ----------
  drawHighway(S) {
    const { cx, U, H } = this, { hwX, hwW, topY, hitY, laneW } = this.L, D = S.diff, tv = S.tv;
    const g = cx.createLinearGradient(0, topY, 0, H); g.addColorStop(0, 'rgba(14,8,18,0.25)'); g.addColorStop(0.3, 'rgba(14,8,18,0.82)'); g.addColorStop(1, 'rgba(8,4,10,0.95)');
    cx.fillStyle = g; cx.fillRect(hwX, topY - 20 * U, hwW, H - topY + 20 * U);
    // líneas de tiempo
    if (S.beat) {
      const span = D.travel, first = Math.ceil(tv / S.beat) * S.beat;
      for (let bt = first; bt < tv + span; bt += S.beat) {
        const y = hitY - (bt - tv) / span * (hitY - topY), major = Math.round(bt / S.beat) % 4 === 0;
        cx.fillStyle = major ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)'; cx.fillRect(hwX, y - (major ? 1.5 : 0.75), hwW, major ? 3 : 1.5);
      }
    }
    // carriles y destellos
    for (let i = 0; i < LANES; i++) {
      const x = hwX + i * laneW;
      if (i > 0) { cx.fillStyle = 'rgba(255,255,255,0.09)'; cx.fillRect(x - 1, topY - 20 * U, 2, H); }
      const fl = Math.max(this.flash[i], this.press[i] * 0.4);
      if (fl > 0.01) { const lg = cx.createLinearGradient(0, hitY, 0, topY); lg.addColorStop(0, LANE_COLORS[i] + 'aa'); lg.addColorStop(1, LANE_COLORS[i] + '00'); cx.globalAlpha = fl; cx.fillStyle = lg; cx.fillRect(x + 2, topY, laneW - 4, hitY - topY); cx.globalAlpha = 1; }
    }
    const mc = MULT_COLORS[S.player.mult];
    for (const x of [hwX, hwX + hwW]) { cx.fillStyle = `rgba(${mc},${0.55 + 0.35 * this.multFx})`; cx.fillRect(x - 3 * U, topY - 20 * U, 6 * U, H); cx.fillStyle = 'rgba(230,232,240,0.85)'; cx.fillRect(x - U, topY - 20 * U, 2 * U, H); }
    cx.fillStyle = 'rgba(255,255,255,0.85)'; cx.fillRect(hwX, hitY - 2 * U, hwW, 4 * U);
    const Rr = Math.min(laneW * 0.37, 40 * U);
    for (let i = 0; i < LANES; i++) {
      const x = hwX + (i + 0.5) * laneW, c = LANE_COLORS[i], p = this.press[i];
      cx.beginPath(); cx.arc(x, hitY, Rr * 1.08, 0, 7); cx.fillStyle = '#120a14'; cx.fill(); cx.lineWidth = 5 * U; cx.strokeStyle = c; cx.stroke();
      cx.beginPath(); cx.arc(x, hitY, Rr * 0.62, 0, 7); cx.fillStyle = p > 0.05 ? c : '#2a2030'; cx.globalAlpha = p > 0.05 ? 0.5 + p * 0.5 : 1; cx.fill(); cx.globalAlpha = 1;
    }
    // notas (de atrás hacia adelante)
    const yOf = t => hitY - (t - tv) / D.travel * (hitY - topY);
    const notes = S.notes, head = S.session.head, holds = S.session.holds, vis = [];
    for (let i = Math.max(0, head - 40); i < notes.length; i++) {
      const n = notes[i]; if (n.t > tv + D.travel + 0.1) break;
      const active = holds[n.lane] && holds[n.lane].note === n;
      if (n.done && !active) continue;
      if (n.type !== 'hold' && n.done) continue;
      vis.push([n, active]);
    }
    // conectores de notas dobles
    const chordSeen = {};
    for (const [n] of vis) if (n.chord && !n.done) { (chordSeen[n.chord] = chordSeen[n.chord] || []).push(n); }
    for (const k in chordSeen) { const a = chordSeen[k]; if (a.length < 2) continue; const y = yOf(a[0].t); const x1 = hwX + (Math.min(a[0].lane, a[1].lane) + 0.5) * laneW, x2 = hwX + (Math.max(a[0].lane, a[1].lane) + 0.5) * laneW; cx.fillStyle = 'rgba(255,255,255,0.35)'; cx.fillRect(x1, y - 2 * U, x2 - x1, 4 * U); }
    // colas de notas sostenidas
    for (const [n, active] of vis) {
      if (n.type !== 'hold') continue;
      const x = hwX + (n.lane + 0.5) * laneW, yEnd = Math.max(topY - 20 * U, yOf(n.t + n.dur)), yStart = active ? hitY : yOf(n.t);
      if (yStart <= yEnd) continue;
      const w = Rr * 0.5 * (active ? 1 + 0.15 * Math.sin(this.clock * 30) : 1);
      cx.fillStyle = LANE_COLORS[n.lane] + (active ? 'dd' : '88'); cx.fillRect(x - w / 2, yEnd, w, yStart - yEnd);
      cx.fillStyle = active ? '#fff' : 'rgba(255,255,255,0.5)'; cx.fillRect(x - w * 0.12, yEnd, w * 0.24, yStart - yEnd);
      if (active && Math.random() < 0.6) this.spark(x, hitY, LANE_COLORS[n.lane], 2);
    }
    for (const [n] of vis) {
      if (n.done) continue;
      const y = yOf(n.t); if (y > H + Rr) continue;
      const x = hwX + (n.lane + 0.5) * laneW, c = LANE_COLORS[n.lane];
      const sc = (0.75 + 0.25 * clamp((y - topY) / (hitY - topY), 0, 1)) * (n.burst ? 0.8 : 1), rw = Rr * sc, rh = Rr * 0.62 * sc;
      if (n.power) { cx.save(); cx.globalCompositeOperation = 'lighter'; const pr = rw * (1.5 + 0.15 * Math.sin(this.clock * 10)); const pg = cx.createRadialGradient(x, y, 0, x, y, pr); pg.addColorStop(0, 'rgba(255,240,180,0.9)'); pg.addColorStop(1, 'rgba(255,200,60,0)'); cx.fillStyle = pg; cx.beginPath(); cx.arc(x, y, pr, 0, 7); cx.fill(); cx.restore(); }
      cx.beginPath(); cx.ellipse(x, y + 3 * U, rw, rh, 0, 0, 7); cx.fillStyle = '#000a'; cx.fill();
      const ng = cx.createLinearGradient(0, y - rh, 0, y + rh); ng.addColorStop(0, '#fff'); ng.addColorStop(0.25, n.power ? '#ffe9a6' : c); ng.addColorStop(1, n.power ? '#a87400' : '#000');
      cx.beginPath(); cx.ellipse(x, y, rw, rh, 0, 0, 7); cx.fillStyle = ng; cx.fill(); cx.lineWidth = 2.5 * U; cx.strokeStyle = n.power ? '#fff4c2' : '#eef'; cx.stroke();
      if (n.power) this.star(x, y, rh * 0.75, '#fff');
      else if (n.burst) { cx.strokeStyle = '#fff'; cx.lineWidth = 2.5 * U; cx.beginPath(); cx.moveTo(x - rw * 0.35, y + rh * 0.2); cx.lineTo(x, y - rh * 0.35); cx.lineTo(x + rw * 0.35, y + rh * 0.2); cx.stroke(); }
      else { cx.beginPath(); cx.ellipse(x, y - rh * 0.15, rw * 0.45, rh * 0.35, 0, 0, 7); cx.fillStyle = 'rgba(255,255,255,0.85)'; cx.fill(); }
    }
    // indicador de precisión (temprano / tarde)
    const iw = Math.min(hwW * 0.6, 220 * U), ix = this.W / 2 - iw / 2, iy = hitY + Rr * 1.45, w = D.win;
    cx.fillStyle = 'rgba(0,0,0,0.55)'; cx.fillRect(ix, iy, iw, 8 * U);
    const xs = d => this.W / 2 + clamp(d / w.good, -1, 1) * iw / 2;
    cx.fillStyle = 'rgba(156,255,156,0.25)'; cx.fillRect(xs(-w.great), iy, xs(w.great) - xs(-w.great), 8 * U);
    cx.fillStyle = 'rgba(255,255,255,0.3)'; cx.fillRect(xs(-w.perfect), iy, xs(w.perfect) - xs(-w.perfect), 8 * U);
    S.session.deltas.forEach((d, i, a) => { cx.globalAlpha = 0.25 + 0.75 * (i + 1) / a.length; cx.fillStyle = Math.abs(d) <= w.perfect ? '#fff' : Math.abs(d) <= w.great ? '#7fd4ff' : '#9cff9c'; cx.fillRect(xs(d) - 1.2 * U, iy - 3 * U, 2.4 * U, 14 * U); });
    cx.globalAlpha = 1; cx.fillStyle = '#ffd83b'; cx.fillRect(this.W / 2 - U, iy - 4 * U, 2 * U, 16 * U);
    cx.font = `700 ${9.5 * U}px system-ui, sans-serif`; cx.fillStyle = 'rgba(255,255,255,0.55)'; cx.textBaseline = 'top';
    cx.textAlign = 'left'; cx.fillText('TEMPRANO', ix, iy + 11 * U); cx.textAlign = 'right'; cx.fillText('TARDE', ix + iw, iy + 11 * U);
  },
  star(x, y, r, col) { const cx = this.cx; cx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } cx.closePath(); cx.fillStyle = col; cx.fill(); },

  // ---------- Efectos ----------
  spark(x, y, c, n = 9, power = 1) {
    if (this.reduceFx) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(), sp = (150 + Math.random() * 380) * this.U * power; this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4, max: 0.9, c: Math.random() < 0.4 ? '#fff' : c, r: (2 + Math.random() * 3) * this.U, g: 900 }); }
  },
  hitFx(lane, grade, mult) {
    const x = this.L.hwX + (lane + 0.5) * this.L.laneW; this.flash[lane] = 1;
    this.spark(x, this.L.hitY, LANE_COLORS[lane], mult >= 4 ? 20 : mult >= 2 ? 13 : 8);
    this.pops.push({ text: grade, x, y: this.L.hitY - 42 * this.U, life: 0.5, max: 0.5, c: GRADES[grade].color, s: grade === 'PERFECT' ? 0.9 : 0.78 });
  },
  laneText(lane, text, c) { const x = this.L.hwX + (lane + 0.5) * this.L.laneW; this.pops.push({ text, x, y: this.L.hitY - 70 * this.U, life: 0.7, max: 0.7, c, s: 0.75 }); },
  bigPop(text, c, s = 1.1, life = 1.1) { this.pops.push({ text, x: this.W / 2, y: this.L.topY + (this.L.hitY - this.L.topY) * 0.42, life, max: life, c, s, big: true }); },
  banner(title, sub, c, life = 2.4) { this.banners.push({ title, sub, c, life, max: life }); },
  cutin(img, name, line, color, side = 'left') { this.cutins.push({ img, name, line, color, side, life: 1.7, max: 1.7 }); },

  drawFX(S) {
    const { cx, U, W, H } = this, dt = S.running ? S.dt : 0;
    if (S.running && !this.reduceFx && S.player) {
      if (S.player.mult === 4 && Math.random() < 0.9) { for (let k = 0; k < 2; k++) this.parts.push({ x: this.L.hwX + Math.random() * this.L.hwW, y: this.L.hitY, vx: (Math.random() - 0.5) * 40 * U, vy: -(120 + Math.random() * 200) * U, life: 0.6, max: 0.6, c: Math.random() < 0.5 ? '#ff6a00' : '#ffcf3b', r: (4 + Math.random() * 6) * U, g: -80, fire: true }); }
      if (S.abilityOn) {
        const fiesta = S.abilityKind === 'fiesta';
        if (Math.random() < 0.6) this.parts.push(fiesta
          ? { x: Math.random() * W, y: -10, vx: (Math.random() - 0.5) * 60 * U, vy: (80 + Math.random() * 120) * U, life: 2.2, max: 2.2, c: ['#ff8a1e', '#a24bff', '#ffd83b', '#ff3b8b'][Math.floor(Math.random() * 4)], r: (3 + Math.random() * 3) * U, g: 40, confetti: true, rot: Math.random() * 6 }
          : { x: Math.random() * W, y: H + 10, vx: (Math.random() - 0.5) * 50 * U, vy: -(90 + Math.random() * 140) * U, life: 2, max: 2, c: Math.random() < 0.6 ? '#ffc21e' : '#b04bff', r: (2 + Math.random() * 3) * U, g: -10 });
      }
    }
    cx.save(); cx.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      const a = clamp(p.life / p.max, 0, 1); cx.globalAlpha = a; cx.fillStyle = p.c;
      if (p.confetti) { p.rot += dt * 6; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); cx.restore(); }
      else { cx.beginPath(); cx.arc(p.x, p.y, p.fire ? p.r * (0.4 + a) : p.r, 0, 7); cx.fill(); }
    }
    cx.restore(); cx.globalAlpha = 1;
    this.parts = this.parts.filter(p => p.life > 0); if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    for (const p of this.pops) {
      p.life -= dt;
      const a = clamp(p.life / p.max, 0, 1), grow = p.big ? 1 + 0.25 * (1 - a) ** 0.3 : 1; let size = (p.big ? 34 : 20) * U * p.s * grow;
      cx.font = `italic 900 ${size}px ${FONT}`;
      if (p.big) { const w = cx.measureText(p.text).width, mw = this.L.hwW * 0.92; if (w > mw) { size *= mw / w; cx.font = `italic 900 ${size}px ${FONT}`; } }
      cx.globalAlpha = Math.min(1, a * 1.8); const y = p.big ? p.y : p.y - (1 - a) * 30 * U;
      const hw = cx.measureText(p.text).width / 2 + 4 * U, px = clamp(p.x, hw, W - hw);
      cx.lineWidth = 5 * U; cx.strokeStyle = '#000'; cx.strokeText(p.text, px, y); cx.fillStyle = p.c; cx.fillText(p.text, px, y);
    }
    cx.globalAlpha = 1; this.pops = this.pops.filter(p => p.life > 0);
    // banners de ronda
    for (const b of this.banners) {
      b.life -= S.running ? S.dt : 0; const a = clamp(b.life / b.max, 0, 1), inA = clamp((b.max - b.life) / 0.25, 0, 1), al = Math.min(inA, a * 3);
      const y = this.L.topY + (this.L.hitY - this.L.topY) * 0.3;
      cx.globalAlpha = al; cx.fillStyle = 'rgba(0,0,0,0.72)'; cx.fillRect(0, y - 46 * U, W, 92 * U);
      cx.fillStyle = b.c; cx.fillRect(0, y - 46 * U, W, 3 * U); cx.fillRect(0, y + 43 * U, W, 3 * U);
      let fs = 40 * U; cx.font = `italic 900 ${fs}px ${FONT}`; const tw = cx.measureText(b.title).width; if (tw > W * 0.9) { fs *= W * 0.9 / tw; cx.font = `italic 900 ${fs}px ${FONT}`; }
      cx.lineWidth = 5 * U; cx.strokeStyle = '#000'; cx.strokeText(b.title, W / 2, y - 10 * U); cx.fillStyle = b.c; cx.fillText(b.title, W / 2, y - 10 * U);
      cx.font = `700 ${13 * U}px system-ui, sans-serif`; cx.fillStyle = '#eee'; cx.fillText(b.sub, W / 2, y + 26 * U);
      cx.globalAlpha = 1;
    }
    this.banners = this.banners.filter(b => b.life > 0);
    // cut-in de habilidad
    for (const c of this.cutins) {
      c.life -= S.running ? S.dt : 0;
      const a = clamp(c.life / c.max, 0, 1), t = 1 - a, slide = t < 0.15 ? t / 0.15 : a < 0.15 ? a / 0.15 : 1, dir = c.side === 'left' ? 1 : -1;
      const y = this.L.topY + (this.L.hitY - this.L.topY) * 0.55, h = 96 * U, off = (1 - slide) * W * dir * -1;
      cx.save(); cx.translate(off, 0);
      cx.fillStyle = 'rgba(0,0,0,0.82)'; cx.beginPath(); cx.moveTo(0, y - h / 2 + 14 * U); cx.lineTo(W, y - h / 2 - 14 * U); cx.lineTo(W, y + h / 2 - 14 * U); cx.lineTo(0, y + h / 2 + 14 * U); cx.closePath(); cx.fill();
      cx.strokeStyle = c.color; cx.lineWidth = 3 * U; cx.stroke();
      const fx = c.side === 'left' ? 14 * U : W - 14 * U - h * 0.9;
      if (c.img && c.img.complete) { cx.save(); cx.beginPath(); cx.rect(fx, y - h * 0.45, h * 0.9, h * 0.9); cx.clip(); cx.drawImage(c.img, fx, y - h * 0.45, h * 0.9, h * 0.9); cx.restore(); cx.strokeStyle = c.color; cx.strokeRect(fx, y - h * 0.45, h * 0.9, h * 0.9); }
      const tx = c.side === 'left' ? fx + h + 8 * U : 14 * U, maxW = W - h - 44 * U;
      cx.textAlign = 'left'; cx.textBaseline = 'middle';
      let fs = 30 * U; cx.font = `italic 900 ${fs}px ${FONT}`; const w1 = cx.measureText(c.name).width; if (w1 > maxW) { fs *= maxW / w1; cx.font = `italic 900 ${fs}px ${FONT}`; }
      cx.lineWidth = 5 * U; cx.strokeStyle = '#000'; cx.strokeText(c.name, tx, y - 10 * U); cx.fillStyle = c.color; cx.fillText(c.name, tx, y - 10 * U);
      let fs2 = 13 * U; cx.font = `italic 700 ${fs2}px system-ui, sans-serif`; const w2 = cx.measureText(c.line).width; if (w2 > maxW) { fs2 *= maxW / w2; cx.font = `italic 700 ${fs2}px system-ui, sans-serif`; }
      cx.fillStyle = '#fff'; cx.fillText(c.line, tx, y + 22 * U);
      cx.restore();
    }
    this.cutins = this.cutins.filter(c => c.life > 0);
  },

  // ---------- HUD ----------
  face(img, x, y, r, color) {
    const cx = this.cx; cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.clip();
    if (img && img.complete && img.naturalWidth) cx.drawImage(img, x - r, y - r, 2 * r, 2 * r); else { cx.fillStyle = '#333'; cx.fill(); }
    cx.restore(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.lineWidth = 3 * this.U; cx.strokeStyle = color; cx.stroke();
  },
  text(t, x, y, size, color, align = 'left', font = FONT, italic = true) {
    const cx = this.cx; cx.textAlign = align; cx.font = `${italic ? 'italic ' : ''}900 ${size}px ${font}`;
    cx.lineWidth = Math.max(3, size / 7); cx.strokeStyle = '#000'; cx.strokeText(t, x, y); cx.fillStyle = color; cx.fillText(t, x, y);
  },
  bar(x, y, w, h, v, grad, blink) {
    const cx = this.cx; const rr = (X, Y, W, H) => { cx.beginPath(); cx.roundRect ? cx.roundRect(X, Y, W, H, H / 2) : cx.rect(X, Y, W, H); };
    rr(x, y, w, h); cx.fillStyle = '#1a1020'; cx.fill();
    cx.globalAlpha = blink ? 0.55 + 0.45 * Math.sin(this.clock * 14) : 1; rr(x, y, Math.max(h, w * clamp(v, 0, 1)), h); cx.fillStyle = grad; cx.fill(); cx.globalAlpha = 1;
    rr(x, y, w, h); cx.lineWidth = 1.5 * this.U; cx.strokeStyle = 'rgba(255,255,255,0.55)'; cx.stroke();
  },
  multBadge(x, y, sc, r) {
    const cx = this.cx, U = this.U, mc = MULT_COLORS[sc.mult], rr = r * (1 + 0.2 * this.multFx);
    cx.beginPath(); cx.arc(x, y, rr, 0, 7); cx.fillStyle = `rgba(${mc},${sc.mult > 1 ? 0.92 : 0.45})`; cx.fill(); cx.lineWidth = 3 * U; cx.strokeStyle = '#fff'; cx.stroke();
    if (sc.mult < 4) { const base = (sc.mult - 1) * 10; cx.beginPath(); cx.arc(x, y, rr + 4 * U, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp((sc.combo - base) / 10, 0, 1)); cx.strokeStyle = '#ffd83b'; cx.lineWidth = 3.5 * U; cx.stroke(); }
    cx.textBaseline = 'middle'; this.text('x' + sc.mult, x, y + 1, rr * 0.9, '#fff', 'center');
  },
  energyGrad(x, w) { const g = this.cx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#ff2020'); g.addColorStop(0.5, '#ffd020'); g.addColorStop(1, '#20ff60'); return g; },

  drawHUD(S) {
    const { cx, U, W } = this, top = this.SAT + 8 * U, pad = 12 * U, P = S.player;
    cx.fillStyle = 'rgba(255,255,255,0.12)'; cx.fillRect(0, this.SAT, W, 3 * U);
    cx.fillStyle = S.charColor; cx.fillRect(0, this.SAT, W * clamp(S.progress, 0, 1), 3 * U);
    cx.textBaseline = 'top';
    if (this.L.mode !== 'battle') {
      const fr = 22 * U; this.face(S.faces.player, pad + fr, top + fr + 2 * U, fr, S.charColor);
      this.text(fmtNum(P.score), pad + 2 * fr + 10 * U, top, 28 * U, '#fff');
      cx.font = `900 ${12.5 * U}px system-ui, sans-serif`; cx.fillStyle = P.combo >= 10 ? '#ffd83b' : '#c9b8d2'; cx.textAlign = 'left';
      cx.fillText(`COMBO ${P.combo}`, pad + 2 * fr + 10 * U, top + 33 * U);
      this.multBadge(W / 2 + 46 * U, top + 24 * U, P, 21 * U);
      const bw = Math.min(W * 0.62, 340 * U), bx = (W - bw) / 2, by = top + 60 * U;
      this.bar(bx, by, bw, 10 * U, P.energy, this.energyGrad(bx, bw), P.energy < 0.25 && S.running);
      cx.font = `900 ${9.5 * U}px system-ui, sans-serif`; cx.fillStyle = '#c9b8d2'; cx.textAlign = 'right'; cx.textBaseline = 'middle'; cx.fillText('ENERGÍA', bx - 6 * U, by + 5 * U);
      return;
    }
    // --- HUD de batalla
    const Rv = S.rival, fr = 21 * U, right = W - 62 * U;
    this.face(S.faces.player, pad + fr, top + fr, fr, S.charColor);
    this.face(S.faces.rival, right - fr, top + fr, fr, S.rivalColor);
    this.text(fmtNum(P.score), pad + 2 * fr + 8 * U, top, 22 * U, '#fff');
    this.text(fmtNum(Rv.score), right - 2 * fr - 8 * U, top, 22 * U, '#fff', 'right');
    cx.font = `900 ${11 * U}px system-ui, sans-serif`; cx.textBaseline = 'top';
    cx.textAlign = 'left'; cx.fillStyle = S.charColor; cx.fillText(`${S.playerName} · x${P.mult} · COMBO ${P.combo}`, pad + 2 * fr + 8 * U, top + 26 * U);
    cx.textAlign = 'right'; cx.fillStyle = S.rivalColor; cx.fillText(`${S.rivalName} · x${Rv.mult}`, right - 2 * fr - 8 * U, top + 26 * U);
    // ronda
    const ry = top + 54 * U, r = S.round;
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    this.text(`RONDA ${r + 1} · ${S.roundName}`, W / 2, ry, 15 * U, '#fff', 'center');
    for (let i = 0; i < 3; i++) {
      const px = W / 2 + (i - 1) * 22 * U, py = ry + 18 * U, res = S.roundResults[i];
      cx.beginPath(); cx.arc(px, py, 6 * U, 0, 7); cx.fillStyle = res === 'player' ? S.charColor : res === 'rival' ? S.rivalColor : res === 'tie' ? '#ccc' : i === r ? '#ffffff55' : '#ffffff22'; cx.fill();
      cx.lineWidth = 1.5 * U; cx.strokeStyle = '#fff'; cx.stroke();
    }
    // barra de dominio de la ronda actual
    const bw = Math.min(W - 152, 460 * U), bx = (W - bw) / 2, by = ry + 32 * U, bh = 12 * U;
    const share = clamp(S.dominance, 0.03, 0.97);
    cx.fillStyle = S.rivalColor; cx.fillRect(bx, by, bw, bh); cx.fillStyle = S.charColor; cx.fillRect(bx, by, bw * share, bh);
    cx.fillStyle = '#fff'; cx.fillRect(bx + bw * share - 1.5 * U, by - 3 * U, 3 * U, bh + 6 * U);
    cx.lineWidth = 1.5 * U; cx.strokeStyle = 'rgba(255,255,255,0.6)'; cx.strokeRect(bx, by, bw, bh);
    // energía del jugador
    const ew = bw * 0.5, ey = by + bh + 8 * U;
    this.bar(bx, ey, ew, 7 * U, P.energy, this.energyGrad(bx, ew), P.energy < 0.25 && S.running);
    cx.font = `900 ${9 * U}px system-ui, sans-serif`; cx.textAlign = 'left'; cx.fillStyle = '#c9b8d2'; cx.fillText('ENERGÍA', bx + ew + 6 * U, ey + 4 * U);
  },

  frame(S) {
    this.clock += S.dt;
    if (S.running) { for (let i = 0; i < LANES; i++) { this.flash[i] = Math.max(0, this.flash[i] - S.dt * 5); this.press[i] = Math.max(0, this.press[i] - S.dt * 6); } this.multFx = Math.max(0, this.multFx - S.dt * 2); this.shake = Math.max(0, this.shake - S.dt * 40); }
    const cx = this.cx; cx.save();
    if (this.shake > 0 && !this.reduceFx) cx.translate((Math.random() - 0.5) * this.shake * this.U, (Math.random() - 0.5) * this.shake * this.U);
    this.drawBackground(S);
    if (S.notes) { this.drawHighway(S); }
    this.drawFX(S);
    cx.restore();
    if (S.notes) this.drawHUD(S);
    // aviso de inicio
    if (S.notes && S.running && S.firstT != null && S.tv < S.firstT - S.diff.travel + 0.3) {
      cx.textBaseline = 'middle'; this.text(S.tv < 0.5 ? '¡PREPÁRATE!' : '¡A ROCKEAR!', this.W / 2, (this.L.topY + this.L.hitY) / 2, 38 * this.U, '#ffcf3b', 'center');
    }
  },
};
export { multFor };
