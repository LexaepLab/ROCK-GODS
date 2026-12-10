// ROCK GODS · Biblioteca musical del jugador.
// El archivo se elige con el selector del sistema (Android/iOS), se decodifica y analiza EN EL DISPOSITIVO.
// No se sube a ningún servidor. En esta fase la biblioteca vive durante la sesión.
import { AudioEngine } from '../audio/audioEngine.js';
import { analyzeBuffer } from './analyzer.js';
import { hashStr } from '../core/util.js';

const OK_EXT = ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'oga', 'opus', 'webm'];
export const SENSITIVITY = [{ id: 0.8, name: 'Menos notas' }, { id: 1, name: 'Normal' }, { id: 1.25, name: 'Más notas' }];

export const Library = {
  songs: [],

  async importFile(file, onStatus = () => {}) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!OK_EXT.includes(ext) && !/^audio\//.test(file.type)) throw new Error(`El archivo “${file.name}” no es de audio. Usa MP3, WAV, M4A/AAC o FLAC.`);
    onStatus('Leyendo archivo…');
    const ab = await file.arrayBuffer();
    const meta = readID3(ab);
    onStatus('Decodificando audio…');
    AudioEngine.init();
    let buffer;
    try { buffer = await AudioEngine.ctx.decodeAudioData(ab.slice(0)); }
    catch (e) { throw new Error(`No se pudo decodificar “${file.name}”. Puede estar protegido (DRM), dañado o en un formato que este teléfono no reproduce. Prueba con un MP3 o M4A sin protección.`); }
    if (buffer.duration < 20) throw new Error('La canción dura menos de 20 segundos; elige una más larga.');
    const song = {
      id: 'file_' + hashStr(file.name + buffer.duration.toFixed(2)), builtin: false,
      title: meta.title || file.name.replace(/\.[^.]+$/, ''), artist: meta.artist || 'Artista desconocido',
      duration: buffer.duration, buffer, sensitivity: 1, analysis: null,
    };
    await this.analyze(song, onStatus);
    this.songs = this.songs.filter(s => s.id !== song.id); this.songs.push(song);
    return song;
  },

  async analyze(song, onStatus = () => {}) {
    onStatus('Detectando pulsos, BPM e intensidad…');
    await new Promise(r => setTimeout(r, 30));
    const a = analyzeBuffer(song.buffer, song.sensitivity);
    if (a.grid.length < 24) throw new Error('No se detectaron suficientes golpes en esta canción (¿es muy tranquila o casi silencio?). Prueba con “Más notas” o con otra canción.');
    song.analysis = a;
    return a;
  },

  remove(id) { this.songs = this.songs.filter(s => s.id !== id); },
};

// ---- Lectura mínima de etiquetas ID3v2 (título y artista de MP3)
function readID3(ab) {
  try {
    const u = new Uint8Array(ab);
    if (u[0] !== 0x49 || u[1] !== 0x44 || u[2] !== 0x33) return {};
    const ver = u[3], syncsafe = (a, b, c, d) => ((a & 127) << 21) | ((b & 127) << 14) | ((c & 127) << 7) | (d & 127);
    const size = syncsafe(u[6], u[7], u[8], u[9]), end = Math.min(u.length, 10 + size), out = {};
    let p = 10;
    if (u[5] & 0x40) p += ver === 4 ? syncsafe(u[10], u[11], u[12], u[13]) : ((u[10] << 24 | u[11] << 16 | u[12] << 8 | u[13]) >>> 0) + 4;
    while (p + 10 < end) {
      const id = String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]);
      if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const fs = ver === 4 ? syncsafe(u[p + 4], u[p + 5], u[p + 6], u[p + 7]) : ((u[p + 4] << 24 | u[p + 5] << 16 | u[p + 6] << 8 | u[p + 7]) >>> 0);
      const body = u.subarray(p + 10, p + 10 + fs);
      if (id === 'TIT2') out.title = decText(body);
      if (id === 'TPE1') out.artist = decText(body);
      if (out.title && out.artist) break;
      p += 10 + fs;
    }
    return out;
  } catch (e) { return {}; }
}
function decText(b) {
  const enc = b[0], label = enc === 0 ? 'iso-8859-1' : enc === 3 ? 'utf-8' : enc === 1 ? 'utf-16' : 'utf-16be';
  try { return new TextDecoder(label).decode(b.subarray(1)).replace(/\0/g, '').trim().slice(0, 80); } catch (e) { return ''; }
}
