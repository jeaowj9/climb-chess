import { dayKey, shuffle, toast } from './util.js';
const KEY = 'climb.v1';
// Whose games to fetch until another name is typed in.
const ME = 'lkgsa';
const fresh = () => ({ v: 1, created: Date.now(), user: ME, lessons: {}, tests: {}, rating: 650, bot: 500, themes: {}, tags: {}, cards: [], openings: {}, games: [], record: {}, days: {}, seen: [], cc: { stats: null, last: 0, games: [] }, notes: [], live: null, set: { coach: 'full', sound: true, clock: 1, installSeen: false } });
// These must be defined before load() runs, or saved progress is silently ignored.
const merge = (a, b) => ({ ...a, ...b, cc: { ...a.cc, ...b.cc }, set: { ...a.set, ...b.set } });
const usable = s => s && s.v === 1 && s.lessons && typeof s.lessons === 'object' && Array.isArray(s.cards);
// Fills in anything missing or of the wrong type, so one bad field can't stop the app opening.
function tidy(s) {
  const f = fresh(), m = merge(f, s), kind = x => (Array.isArray(x) ? 'array' : x === null ? 'null' : typeof x);
  for (const k in f) if (f[k] !== null && kind(m[k]) !== kind(f[k])) m[k] = f[k];
  if (!Array.isArray(m.cc.games)) m.cc.games = []; if (m.live && !Array.isArray(m.live.sans)) m.live = null; m.user ||= ME;
  // Clocked bot games became the default once, on 23 December 2026. Later choices are kept.
  if (!m.set.clock10) { m.set.clock10 = true; m.set.clock = m.set.clock || 1; } return m;
}
let needCopy = false, touched = false, full = false;
export let S = load();
function load() {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
  if (raw) { try { const s = JSON.parse(raw); if (usable(s)) return tidy(s); } catch {} try { localStorage.setItem(KEY + '.bad', raw); } catch {} }
  needCopy = true; return tidy(fresh());
}
// A second copy goes in IndexedDB, plus one from the day before, in case the main one is cleared or damaged.
const idb = () => new Promise((r, j) => { const q = indexedDB.open('climb', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
const idbGet = (d, k) => new Promise(r => { const q = d.transaction('s').objectStore('s').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); });
let tm;
export function save() {
  touched = true; const put = () => localStorage.setItem(KEY, JSON.stringify(S));
  try { put(); full = false; } catch { try { localStorage.removeItem(KEY + '.bad'); localStorage.removeItem(KEY + '.undo'); put(); } catch { S.games = S.games.slice(0, 15); S.cc.games = S.cc.games.slice(0, 10); try { put(); } catch { if (!full) { full = true; toast('This phone is out of space, so new progress may not save.'); } } } }
  clearTimeout(tm); tm = setTimeout(copy, 800);
}
async function copy() {
  try {
    const d = await idb(), k = dayKey(), last = await idbGet(d, KEY + '.day'), old = last !== k && await idbGet(d, KEY), t = d.transaction('s', 'readwrite').objectStore('s');
    if (last !== k) { if (old) t.put(old, KEY + '.prev'); t.put(k, KEY + '.day'); } t.put(JSON.stringify(S), KEY);
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden && touched) copy(); });
// Only used when the main copy is missing or unreadable. Never holds up opening the app for long.
export async function restore() {
  if (!needCopy) { setTimeout(copy, 1000); return; }
  const find = (async () => { try { const d = await idb(); for (const k of [KEY, KEY + '.prev']) { try { const s = JSON.parse(await idbGet(d, k)); if (usable(s)) return s; } catch {} } } catch {} return null; })();
  const use = s => { if (s && !touched) { S = tidy(s); save(); return true; } };
  const s = await Promise.race([find, new Promise(r => setTimeout(() => r('late'), 2500))]);
  if (s === 'late') find.then(x => { if (use(x)) location.reload(); }); else use(s);
}
// The state before a restore or reset is kept, so either can be undone.
const keepUndo = () => { try { localStorage.setItem(KEY + '.undo', JSON.stringify(S)); } catch {} };
export const canUndo = () => { try { return !!localStorage.getItem(KEY + '.undo'); } catch { return false; } };
export function undo() { const s = JSON.parse(localStorage.getItem(KEY + '.undo')); if (!usable(s)) return; S = tidy(s); localStorage.removeItem(KEY + '.undo'); save(); }
export function checkBackup(o) { if (!usable(o)) throw new Error('That isn’t a backup from this app.'); return { lessons: Object.keys(o.lessons).length, games: (o.games || []).length, saved: o.saved || null }; }
export function replaceState(o) { checkBackup(o); keepUndo(); const user = S.user; S = tidy(o); S.user = o.user || user; save(); }
// The chess.com name stays, so it never has to be typed twice.
export function reset() { keepUndo(); const user = S.user; S = { ...tidy(fresh()), user }; save(); }

// ---- days ----
export function day() { const k = dayKey(); return (S.days[k] ||= { review: 0, lesson: 0, game: 0, puzzles: 0 }); }
export function did(kind, n = 1) { day()[kind] += n; save(); }

// ---- spaced review ----
const GAP = [0, 1, 3, 7, 16, 35, 90], DAY = 864e5;
const midnight = (n = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() + n * DAY + (n ? 36e5 * 3 : 0); };
const isPz = c => c.src === 'Puzzle';
// keep = leave a card that's already in the deck where it is.
export function addCard(c, keep = false) {
  const old = S.cards.find(x => x.id === c.id || (c.src === 'Your game' && x.src === c.src && x.fen === c.fen)); if (old) { if (!keep) { old.box = 0; old.due = midnight(1); } return save(); }
  // At most three new puzzle misses a day, so your own mistakes aren't buried.
  if (isPz(c) && S.cards.filter(x => isPz(x) && x.at >= midnight()).length >= 3) return;
  S.cards.push({ box: 0, due: midnight(1), at: Date.now(), ...c }); if (S.cards.length > 400) { S.cards.sort((a, b) => isPz(a) - isPz(b) || (b.at || 0) - (a.at || 0)); S.cards.length = 400; } save();
}
// The biggest mistakes from a game go into the review deck, so they come back until they stick.
export function addMistakes(id, notes, max = 3) { notes.filter(n => n.drop >= 12 && n.best?.[0]).sort((a, b) => b.drop - a.drop).slice(0, max).forEach(n => addCard({ id: 'm' + id + (n.ply ?? 'x' + n.fen), fen: n.fen, moves: [n.best[0]], direct: true, themes: '', tag: n.tag, note: n.text, src: 'Your game' }, true)); }
export function gradeCard(c, ok) { c.box = ok ? Math.min(6, c.box + 1) : 0; c.due = midnight(ok ? GAP[c.box] : 1); if (ok && c.box >= 6) S.cards = S.cards.filter(x => x !== c); save(); }
// Your own games first, then lessons, then the newest missed puzzles. Older puzzle misses past thirty are let go.
export const dueCards = () => { const rank = c => (c.src === 'Your game' ? 0 : c.src === 'Lesson' ? 1 : 2); return S.cards.filter(c => c.due <= Date.now()).sort((a, b) => rank(a) - rank(b) || b.due - a.due); };
export function trimDeck() { const old = dueCards().filter(isPz).slice(30); if (old.length) { const s = new Set(old); S.cards = S.cards.filter(c => !s.has(c)); save(); } }
export const REVIEW = { cards: 10, lines: 3 };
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
export const TAG_THEME = { hung: 'hangingPiece', badtrade: 'hangingPiece', missedFree: 'hangingPiece', allowedMate: 'defend', missedMate: 'mateIn2', allowedFork: 'fork', missedFork: 'fork', allowedPin: 'pin', tactic: 'discoveredAttack', allowedTactic: 'defend' };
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
