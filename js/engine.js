import { Chess, winPct, VAL, other, parseBoard, sqIdx, see } from './util.js';
// ---------- Stockfish: judge, coach and endgame opponent ----------
// Fails after n seconds of the app actually running. Time spent in the background doesn't count.
const guard = (n, fn) => { const t = setInterval(() => { if (!document.hidden && --n <= 0) { clearInterval(t); fn(); } }, 1000); return () => clearInterval(t); };
class Stockfish {
  constructor() { this.q = Promise.resolve(); }
  // Throw the worker away. The next job starts a new one.
  dead(m) { const e = new Error(m), j = this.job, f = this.failStart; this.w?.terminate(); this.w = this.ready = this.job = this.failStart = null; f?.(e); j?.rej(e); }
  start() {
    return this.ready ||= new Promise((res, rej) => {
      const w = this.w = new Worker('engine/stockfish-19-lite-single.js'), off = guard(30, () => this.dead('engine took too long to load'));
      this.failStart = e => { off(); rej(e); };
      w.onerror = e => { if (this.w === w) this.dead(e.message || 'engine failed'); };
      w.onmessage = e => { const l = String(e.data); if (l.startsWith('uciok')) { w.postMessage('setoption name Hash value 16'); w.postMessage('isready'); } else if (l.startsWith('readyok')) { off(); this.failStart = null; w.onmessage = ev => this.line(String(ev.data)); res(); } };
      w.postMessage('uci');
    });
  }
  line(l) {
    const j = this.job; if (!j) return;
    if (l.startsWith('info') && l.includes(' pv ')) {
      const g = k => { const m = l.match(new RegExp(` ${k} (-?\\d+)`)); return m && +m[1]; };
      const n = g('multipv') || 1, mate = g('mate'), cp = g('cp');
      if (/(upper|lower)bound/.test(l)) return;
      j.lines[n - 1] = { cp: mate !== null ? (mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10) : cp, mate, depth: g('depth'), pv: l.split(' pv ')[1].trim().split(' ') };
    } else if (l.startsWith('bestmove')) { this.job = null; j.res({ best: l.split(' ')[1], lines: j.lines.filter(Boolean) }); }
  }
  // Scores are from the side to move. Jobs run one at a time. A job that dies is tried once more on a new worker.
  analyse(fen, { depth = 12, multipv = 1, movetime = 1500 } = {}) {
    const once = async () => {
      await this.start();
      return new Promise((res, rej) => { const off = guard(Math.ceil(movetime / 1000) + 8, () => this.dead('engine stopped answering')); this.job = { lines: [], res: v => { off(); res(v); }, rej: e => { off(); rej(e); } }; this.w.postMessage(`setoption name MultiPV value ${multipv}`); this.w.postMessage('position fen ' + fen); this.w.postMessage(`go depth ${depth} movetime ${movetime}`); });
    };
    const run = async () => {
      const c = new Chess(fen, { skipValidation: true });
      if (c.isCheckmate()) return { best: null, lines: [{ cp: -10000, mate: 0, pv: [] }] };
      if (c.isDraw() || c.isStalemate()) return { best: null, lines: [{ cp: 0, mate: null, pv: [] }] };
      return once().catch(once);
    };
    const p = this.q.then(run); this.q = p.catch(() => {}); return p;
  }
}
export const sf = new Stockfish();

// ---------- Maia-3: human-like move probabilities ----------
class Maia {
  constructor() { this.id = 0; this.wait = new Map(); this.fails = 0; }
  dead(m) { const e = new Error(m), f = this.failStart; this.fails++; this.w?.terminate(); this.w = this.ready = this.failStart = null; for (const [, r] of this.wait) r.rej(e); this.wait.clear(); f?.(e); }
  start() {
    return this.ready ||= new Promise((res, rej) => {
      const w = this.w = new Worker('maia/worker.js', { type: 'module' }), off = guard(45, () => this.dead('bot took too long to load')), fail = m => { if (this.w === w) this.dead(m); };
      this.failStart = e => { off(); rej(e); };
      w.onerror = e => fail(e.message || 'bot failed to load');
      w.onmessage = e => { const d = e.data; if (d.ready) { off(); this.failStart = null; res(); } else if (d.fatal) fail(d.fatal); else { const r = this.wait.get(d.id); this.wait.delete(d.id); if (d.error) r?.rej(new Error(d.error)); else { this.fails = 0; r?.res(d.probs); } } };
    });
  }
  // fens: up to 8 recent positions, oldest first, current last. Resolves to [{uci,p}] over legal moves.
  // After three failures in a row it stops trying until the app is reopened, so moves don't keep stalling.
  async probs(fens, elo, oppo) {
    const once = async () => { if (this.fails > 2) throw new Error('bot unavailable'); await this.start(); const id = ++this.id; return new Promise((res, rej) => { const off = guard(20, () => this.dead('bot stopped answering')); this.wait.set(id, { res: v => { off(); res(v); }, rej: e => { off(); rej(e); } }); this.w.postMessage({ id, fens: fens.slice(-8), elo, oppo: oppo || elo }); }); };
    return once().catch(once);
  }
}
export const maia = new Maia();

// ---------- Choosing a bot's move ----------
export function restyle(fen, probs, st = {}) {
  const c = new Chess(fen), us = c.turn(), b = parseBoard(fen), ek = b.indexOf(us === 'w' ? 'k' : 'K');
  const near = s => { const i = sqIdx(s); return Math.max(Math.abs(i % 8 - ek % 8), Math.abs((i >> 3) - (ek >> 3))) <= 2; };
  const L = new Map(c.moves({ verbose: true }).map(m => [m.lan, m]));
  return probs.map(({ uci, p }) => {
    const m = L.get(uci); let k = 0; if (!m) return { uci, p: 0 };
    if (m.captured) k += st.capture || 0;
    if (m.captured && VAL[m.captured] === VAL[m.piece]) k += st.trade || 0;
    if (m.captured === 'p') k += st.grab || 0;
    if (/[+#]/.test(m.san)) k += st.check || 0;
    if (m.piece !== 'k' && near(m.to)) k += st.attack || 0;
    if (m.piece === 'q') k += st.queen || 0;
    if (m.piece === 'p') k += st.pawns || 0;
    if (m.piece === 'n') k += st.knights || 0;
    return { uci, p: p * Math.exp(k) };
  });
}
export function sample(list, temp = 1) {
  const w = list.map(x => Math.pow(Math.max(x.p, 1e-9), 1 / temp)), max = Math.max(...w); let t = 0;
  const v = w.map(x => (x < max * .01 ? 0 : x)); for (const x of v) t += x;
  let r = Math.random() * t; for (let i = 0; i < v.length; i++) { r -= v[i]; if (r <= 0) return list[i].uci; } return list[0].uci;
}
// Used only if the human-like model can't load: shallow engine lines, with misses that scale by level.
async function fallbackMove(fen, elo) {
  const { lines } = await sf.analyse(fen, { depth: 6, multipv: 8, movetime: 400 });
  const spread = 40 + Math.max(0, 1500 - elo) * .28, top = lines[0].cp;
  return sample(lines.map(l => ({ uci: l.pv[0], p: Math.exp((Math.max(l.cp, -1200) - Math.min(top, 1200)) / spread) })), 1);
}
export async function botMove(bot, fens, sans) {
  const fen = fens[fens.length - 1];
  const book = bookMove(bot, fen, sans); if (book) return { uci: book, think: 500 };
  try {
    const p = restyle(fen, await maia.probs(fens, bot.maia), bot.style), uci = sample(p, bot.temp), top = Math.max(...p.map(x => x.p)) / p.reduce((a, x) => a + x.p, 0);
    return { uci, think: 450 + (1 - top) * 1300 };
  } catch (e) { return { uci: await fallbackMove(fen, bot.maia), think: 600, fallback: true }; }
}
function bookMove(bot, fen, sans) {
  if (!bot.book || sans.length > 10) return null;
  const line = sans.join(' '), opts = bot.book.filter(b => { const a = b.split(' '); if (!sans.length && bot.first && !bot.first.includes(a[0])) return false; return a.length > sans.length && a.slice(0, sans.length).join(' ') === line; });
  if (!opts.length || Math.random() > .92) return null;
  const c = new Chess(fen), san = opts[Math.floor(Math.random() * opts.length)].split(' ')[sans.length];
  // Never follow the book into a move that simply drops a piece. Pawn gambits are fine.
  try { const m = c.move(san); if (see(parseBoard(c.fen()), sqIdx(m.to), other(m.color)) >= (m.captured ? VAL[m.captured] : 0) + 2) return null; return m.lan; } catch { return null; }
}
export { winPct };
