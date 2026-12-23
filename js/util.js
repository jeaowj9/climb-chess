import { Chess } from './chess.js';
export { Chess };
export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const other = c => (c === 'w' ? 'b' : 'w');
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const sqName = i => 'abcdefgh'[i % 8] + (8 - (i >> 3));
export const sqIdx = s => (8 - +s[1]) * 8 + 'abcdefgh'.indexOf(s[0]);
export const uciMove = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// 64-entry board, index 0 = a8. Uppercase = white.
export function parseBoard(fen) {
  const b = [];
  for (const c of fen.split(' ')[0]) { if (c === '/') continue; if (c > '0' && c < '9') for (let i = 0; i < +c; i++) b.push(null); else b.push(c); }
  return b;
}
export const colorOf = p => (p === p.toUpperCase() ? 'w' : 'b');
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
// Squares holding pieces of `color` that attack square index s.
export function attackers(b, s, color) {
  const out = [], x = s % 8, y = s >> 3;
  const at = (i, j) => (i < 0 || j < 0 || i > 7 || j > 7 ? undefined : b[j * 8 + i]);
  const is = (p, t) => p && colorOf(p) === color && t.includes(p.toLowerCase());
  const dy = color === 'w' ? 1 : -1;
  for (const dx of [-1, 1]) if (is(at(x + dx, y + dy), 'p')) out.push((y + dy) * 8 + x + dx);
  for (const [i, j] of KN) if (is(at(x + i, y + j), 'n')) out.push((y + j) * 8 + x + i);
  for (const [i, j] of [...DIAG, ...ORTH]) if (is(at(x + i, y + j), 'k')) out.push((y + j) * 8 + x + i);
  for (const [dirs, t] of [[DIAG, 'bq'], [ORTH, 'rq']]) for (const [i, j] of dirs) {
    let a = x + i, c = y + j;
    while (at(a, c) === null) { a += i; c += j; }
    if (is(at(a, c), t)) out.push(c * 8 + a);
  }
  return out;
}
// Static exchange: what `color` nets by starting captures on s (pawns = 1). Ignores pins.
export function see(b, s, color) {
  const target = b[s]; if (!target) return 0;
  const at = attackers(b, s, color); if (!at.length) return 0;
  at.sort((p, q) => VAL[b[p].toLowerCase()] - VAL[b[q].toLowerCase()]);
  const from = at[0];
  if (b[from].toLowerCase() === 'k' && attackers(b, s, other(color)).length) return 0;
  const c = b.slice(); c[s] = c[from]; c[from] = null;
  return Math.max(0, VAL[target.toLowerCase()] - see(c, s, other(color)));
}
export function material(b) { let m = 0; for (const p of b) if (p && p.toLowerCase() !== 'k') m += (colorOf(p) === 'w' ? 1 : -1) * VAL[p.toLowerCase()]; return m; }
// Win chance 0-100 from centipawns (Lichess's published curve).
export const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
export function sanLine(fen, ucis, max = 8) {
  const c = new Chess(fen), out = [];
  for (const u of ucis.slice(0, max)) { try { out.push(c.move(uciMove(u)).san); } catch { break; } }
  return out;
}
export function numbered(fen, sans) {
  const p = fen.split(' '); let n = +p[5] || 1, w = p[1] === 'w', s = '';
  sans.forEach((m, i) => { if (w) s += `${n}. ${m} `; else { s += (i === 0 ? `${n}... ` : '') + m + ' '; n++; } w = !w; });
  return s.trim();
}
export function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2600); }
// A yes/no question. Resolves true only for the main button.
export function ask(title, text, yes, no = 'Cancel') {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'notes'; d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="foot"><button class="btn" data-a="n">${esc(no)}</button><button class="btn main" data-a="y">${esc(yes)}</button></div>`; let v = false;
    d.addEventListener('click', e => { const a = e.target.dataset?.a; if (a) { v = a === 'y'; d.close(); } }); d.addEventListener('close', () => { d.remove(); res(v); }); document.body.append(d); d.showModal();
  });
}
let actx;
export function sound(kind, on = true) {
  if (!on) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== 'running') actx.resume();
    const notes = { move: [[190, 0, .05]], capture: [[140, 0, .07], [220, .02, .05]], good: [[523, 0, .09], [784, .08, .14]], bad: [[196, 0, .13], [155, .1, .16]], win: [[523, 0, .1], [659, .1, .1], [784, .2, .1], [1047, .3, .25]] }[kind] || [];
    for (const [f, t, d] of notes) { const o = actx.createOscillator(), g = actx.createGain(); o.type = kind === 'move' || kind === 'capture' ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.16, actx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + t + d); o.connect(g).connect(actx.destination); o.start(actx.currentTime + t); o.stop(actx.currentTime + t + d); }
  } catch {}
}
