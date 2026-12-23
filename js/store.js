import { dayKey, shuffle } from './util.js';
const KEY = 'climb.v1';
// Whose games to fetch until another name is typed in.
const ME = 'lkgsa';
const fresh = () => ({ v: 1, created: Date.now(), user: ME, lessons: {}, tests: {}, rating: 650, bot: 500, themes: {}, tags: {}, cards: [], openings: {}, games: [], record: {}, days: {}, seen: [], cc: { stats: null, last: 0, games: [] }, notes: [], live: null, set: { coach: 'full', sound: true, clock: 0, installSeen: false } });
// merge must be defined before load() runs, or saved progress is silently ignored.
const merge = (a, b) => ({ ...a, ...b, cc: { ...a.cc, ...b.cc }, set: { ...a.set, ...b.set } });
export let S = load();
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) { const m = merge(fresh(), s); m.user ||= ME; return m; } } catch {} return fresh(); }
// A second copy goes in IndexedDB, in case one store is cleared.
const idb = () => new Promise((r, j) => { const q = indexedDB.open('climb', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
let tm;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { S.games = S.games.slice(0, 15); S.cc.games = S.cc.games.slice(0, 10); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} } clearTimeout(tm); tm = setTimeout(async () => { try { const d = await idb(); d.transaction('s', 'readwrite').objectStore('s').put(JSON.stringify(S), KEY); } catch {} }, 800); }
export async function restore() { if (localStorage.getItem(KEY)) return; try { const d = await idb(); const v = await new Promise(r => { const q = d.transaction('s').objectStore('s').get(KEY); q.onsuccess = () => r(q.result); q.onerror = () => r(null); }); if (v) { S = merge(fresh(), JSON.parse(v)); save(); } } catch {} }
export function replaceState(o) { if (!o || o.v !== 1 || typeof o.lessons !== 'object' || !Array.isArray(o.cards)) throw new Error('That isn’t a backup from this app.'); const user = S.user; S = merge(fresh(), o); S.user = o.user || user; save(); }
// The chess.com name stays, so it never has to be typed twice.
export function reset() { const user = S.user; S = { ...fresh(), user }; save(); }

// ---- days ----
export function day() { const k = dayKey(); return (S.days[k] ||= { review: 0, lesson: 0, game: 0, puzzles: 0 }); }
export function did(kind, n = 1) { day()[kind] += n; save(); }

// ---- spaced review ----
const GAP = [0, 1, 3, 7, 16, 35, 90], DAY = 864e5;
const midnight = (n = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() + n * DAY + (n ? 36e5 * 3 : 0); };
export function addCard(c) { const old = S.cards.find(x => x.id === c.id); if (old) { old.box = 0; old.due = midnight(1); } else { S.cards.push({ box: 0, due: midnight(1), ...c }); if (S.cards.length > 400) { S.cards.sort((a, b) => a.box - b.box); S.cards.length = 400; } } save(); }
export function gradeCard(c, ok) { c.box = ok ? Math.min(6, c.box + 1) : 0; c.due = midnight(ok ? GAP[c.box] : 1); if (ok && c.box >= 6) S.cards = S.cards.filter(x => x !== c); save(); }
export const dueCards = () => S.cards.filter(c => c.due <= Date.now()).sort((a, b) => a.due - b.due);
export const dueLines = () => Object.entries(S.openings).filter(([, o]) => o.due && o.due <= Date.now()).map(([id]) => id);
export function gradeLine(id, ok) { const o = (S.openings[id] ||= { box: 0, n: 0 }); o.n++; o.box = ok ? Math.min(6, o.box + 1) : Math.max(0, o.box - 1); o.due = midnight(GAP[Math.max(1, o.box)]); save(); }

// ---- ratings ----
export function rate(cur, opp, score, k) { return Math.round(cur + k * (score - 1 / (1 + 10 ** ((opp - cur) / 400)))); }
export function puzzleResult(p, ok) {
  S.rating = Math.max(300, rate(S.rating, p[3], ok ? 1 : 0, 20));
  for (const t of p[4].split(' ')) { const x = (S.themes[t] ||= [0, 0]); x[0]++; if (ok) x[1]++; }
  S.seen.push(p[0]); if (S.seen.length > 2200) S.seen = S.seen.slice(-1800); save();
}
export function tagMistake(t, n = 1) { S.tags[t] = (S.tags[t] || 0) + n; }

// ---- data ----
let PZ, DR;
export async function puzzles() { return PZ ||= await (await fetch('data/puzzles.json')).json(); }
export async function drills() { return DR ||= await (await fetch('data/drills.json')).json(); }
const has = (p, t) => t === 'mixed' || p[4].split(' ').includes(t);
// n puzzles on a theme, close to the learner's level, avoiding repeats.
export async function pickPuzzles(theme, n, lo = 400, hi = 1300, taken = new Set()) {
  const all = await puzzles(), seen = new Set(S.seen), aim = Math.max(lo, Math.min(hi, S.rating - 120));
  let c = all.filter(p => has(p, theme) && p[3] >= lo && p[3] <= hi && !taken.has(p[0]));
  if (c.length < n) c = all.filter(p => has(p, theme) && !taken.has(p[0]));
  const f = c.filter(p => !seen.has(p[0])); if (f.length >= n) c = f;
  c.sort((a, b) => Math.abs(a[3] - aim) - Math.abs(b[3] - aim)); c = shuffle(c.slice(0, Math.max(n * 5, 30))).slice(0, n).sort((a, b) => a[3] - b[3]);
  c.forEach(p => taken.add(p[0])); return c;
}
// The daily mix leans on what costs this learner the most points.
const TAG_THEME = { hung: 'hangingPiece', badtrade: 'hangingPiece', missedFree: 'hangingPiece', allowedMate: 'defend', missedMate: 'mateIn2', allowedFork: 'fork', missedFork: 'fork', allowedPin: 'pin', tactic: 'discoveredAttack', allowedTactic: 'defend' };
export function weakThemes() {
  const w = { defend: 3, hangingPiece: 3, pin: 2, fork: 2, mateIn2: 1.5, backRankMate: 1.5, skewer: 1, discoveredAttack: 1, guard: 1, endgame: .7 };
  const tot = Object.values(S.tags).reduce((a, b) => a + b, 0) || 1; for (const [t, n] of Object.entries(S.tags)) if (TAG_THEME[t]) w[TAG_THEME[t]] += 8 * n / tot;
  for (const t in w) { const x = S.themes[t]; if (x && x[0] >= 5) w[t] *= 1.7 - x[1] / x[0]; }
  return w;
}
export async function dailyPuzzles(n) {
  const w = weakThemes(), out = [], taken = new Set();
  for (let i = 0; i < n; i++) { let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0), th = 'mixed'; for (const [t, v] of Object.entries(w)) { r -= v; if (r <= 0) { th = t; break; } } out.push(...await pickPuzzles(th, 1, 400, 1300, taken)); }
  return shuffle(out);
}
