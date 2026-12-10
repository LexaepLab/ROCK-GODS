// ROCK GODS · Análisis de audio local (se ejecuta en el dispositivo).
// Detecta pulsos (onsets), estima el BPM por autocorrelación, encuentra la fase del compás,
// cuantiza los golpes a la rejilla y mide cambios de intensidad.
import { clamp } from '../core/util.js';

export function analyzeBuffer(buf, sensitivity = 1) {
  const sr = buf.sampleRate, A = buf.getChannelData(0), B = buf.numberOfChannels > 1 ? buf.getChannelData(1) : A;
  const hop = 512, fps = sr / hop, nF = Math.floor(A.length / hop);
  const flux = new Float32Array(nF), rms = new Float32Array(nF);
  let pE = 0, pR = 0, ps = 0;
  for (let f = 0; f < nF; f++) {
    let e = 0, r = 0; const o = f * hop;
    for (let i = 0; i < hop; i++) { const s = (A[o + i] + B[o + i]) * 0.5, d = s - ps; e += d * d; r += s * s; ps = s; }
    e = Math.sqrt(e / hop); r = Math.sqrt(r / hop); rms[f] = r;
    flux[f] = Math.max(0, e - pE) * 2 + Math.max(0, r - pR); pE = e; pR = r;   // transitorios agudos + golpes graves
  }

  // ---- BPM por autocorrelación de la envolvente de golpes
  const N = Math.min(nF, Math.round(fps * 120));
  let mean = 0; for (let f = 0; f < N; f++) mean += flux[f]; mean /= Math.max(1, N);
  const x = new Float32Array(N); for (let f = 0; f < N; f++) x[f] = flux[f] - mean;
  const lagMin = Math.round(fps * 60 / 200), lagMax = Math.round(fps * 60 / 65);
  const ac = new Float32Array(lagMax * 2 + 2);
  for (let L = lagMin; L <= Math.min(lagMax * 2, N - 1); L++) { let s = 0; for (let f = 0; f + L < N; f++) s += x[f] * x[f + L]; ac[L] = s / (N - L); }
  let bestL = Math.round(fps * 0.5), bestV = -Infinity;
  for (let L = lagMin; L <= lagMax; L++) {
    const bpm = 60 * fps / L, prior = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.6) ** 2);   // preferencia suave por 80–180 BPM
    const v = (ac[L] + 0.5 * (ac[2 * L] || 0)) * (0.6 + 0.4 * prior);
    if (v > bestV) { bestV = v; bestL = L; }
  }
  const y0 = ac[bestL - 1] || 0, y1 = ac[bestL], y2 = ac[bestL + 1] || 0, den = y0 - 2 * y1 + y2;
  const lag = bestL + (den ? clamp(0.5 * (y0 - y2) / den, -0.5, 0.5) : 0);
  const bpm = 60 * fps / lag, beat = 60 / bpm;

  // ---- Fase: desplazamiento que alinea mejor los tiempos con los golpes
  let bestPh = 0, bestS = -1; const lagI = Math.round(lag);
  for (let ph = 0; ph < lagI; ph++) { let s = 0; for (let f = ph; f < nF; f += lag) s += flux[Math.round(f)] || 0; if (s > bestS) { bestS = s; bestPh = ph; } }
  const t0 = bestPh / fps;

  // ---- Intensidad (energía suavizada ~3 s, normalizada por percentiles)
  const W = Math.round(fps * 1.5), pre = new Float64Array(nF + 1);
  for (let f = 0; f < nF; f++) pre[f + 1] = pre[f] + rms[f];
  const sm = new Float32Array(nF); for (let f = 0; f < nF; f++) { const lo = Math.max(0, f - W), hi = Math.min(nF, f + W); sm[f] = (pre[hi] - pre[lo]) / (hi - lo); }
  const sorted = Array.from(sm).sort((a, b) => a - b), p10 = sorted[Math.floor(nF * 0.1)] || 0, p90 = sorted[Math.floor(nF * 0.9)] || 1;
  const intenAt = f => clamp((sm[f] - p10) / Math.max(1e-6, p90 - p10), 0, 1);

  // ---- Golpes: picos sobre un umbral adaptativo, cuantizados a la rejilla de semicorcheas
  const pf = new Float64Array(nF + 1); for (let f = 0; f < nF; f++) pf[f + 1] = pf[f] + flux[f];
  const Wo = Math.round(0.45 * fps), k = 1.55 / sensitivity, slots = new Map();
  let count = 0;
  for (let f = 1; f < nF - 1; f++) {
    const lo = Math.max(0, f - Wo), hi = Math.min(nF, f + Wo + 1), m = (pf[hi] - pf[lo]) / (hi - lo);
    if (!(flux[f] > m * k + 1e-4 && flux[f] >= flux[f - 1] && flux[f] > flux[f + 1])) continue;
    count++;
    const t = f / fps, pos = (t - t0) / beat, q = Math.round(pos * 4), qt = t0 + q * beat / 4;
    const snapped = Math.abs(qt - t) < 0.06;
    const key = snapped ? q : 'r' + f;
    const s = clamp((flux[f] / (m + 1e-6) - 1) / 4, 0.1, 1);
    const sub = snapped ? (q % 4 === 0 ? 0 : q % 2 === 0 ? 1 : 2) : 2;
    const prev = slots.get(key);
    if (!prev || prev.s < s) slots.set(key, { t: snapped ? qt : t, s: Math.min(1, s + (sub === 0 ? 0.15 : 0)), sub, inten: intenAt(f), m: null });
  }
  const grid = [...slots.values()].filter(g => g.t > 0.3).sort((a, b) => a.t - b.t);
  return { grid, bpm, beat, t0, duration: buf.duration, onsets: count };
}
