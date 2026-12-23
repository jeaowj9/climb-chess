// chess.com public data: finished games and ratings. Read only, no sign-in.
import { Chess } from './util.js';
import { S, save, did } from './store.js';
const api = p => fetch('https://api.chess.com/pub/player/' + p).then(r => { if (r.status === 404) throw new Error('chess.com has no player with that name.'); if (!r.ok) throw new Error('chess.com is busy. Try again in a minute.'); return r.json(); });
// Seconds used on each of the learner's moves, keyed by position in the move list.
function spentFrom(clocks, me, tc) { const [base, inc] = String(tc || '').split('+').map(Number), out = {}; if (!base) return out; clocks.forEach((t, k) => { out[k * 2 + (me === 'w' ? 0 : 1)] = Math.max(0, Math.round((k ? clocks[k - 1] : base) + (inc || 0) - t)); }); return out; }
export function fromPgn(pgn, user) {
  const c = new Chess(); c.loadPgn(pgn); const h = c.getHeaders(), u = (user || '').toLowerCase(), me = h.Black?.toLowerCase() === u ? 'b' : 'w', w = h.Result === '1-0' ? 1 : h.Result === '0-1' ? 0 : .5, sans = c.history();
  if (!sans.length) throw new Error('No moves found in that text.'); if (h.FEN || h.SetUp) throw new Error('Only games from the normal starting position can be read.');
  const cl = [...pgn.matchAll(/%clk (\d+):(\d+):([\d.]+)/g)].map(m => +m[1] * 3600 + +m[2] * 60 + +m[3]), mine = cl.filter((_, i) => (i % 2 === 0) === (me === 'w'));
  return { me, score: me === 'w' ? w : 1 - w, sans, opp: (me === 'w' ? h.Black : h.White) || 'Opponent', oppElo: (me === 'w' ? h.BlackElo : h.WhiteElo) || '', elo: +(me === 'w' ? h.WhiteElo : h.BlackElo) || 0, how: h.Termination || '', opening: (h.ECOUrl || '').split('/').pop().replace(/-/g, ' ').replace(/\d.*$/, '').trim(), tc: h.TimeControl || '', spent: spentFrom(mine, me, h.TimeControl), left: mine.length ? Math.round(mine[mine.length - 1]) : null, date: h.UTCDate || h.Date || '' };
}
export async function sync(max = 20) {
  const u = encodeURIComponent(S.user.trim().toLowerCase()); if (!u) throw new Error('Add your chess.com username first.'); if (!navigator.onLine) throw new Error('You’re offline. This is the one screen that needs a connection.');
  let st, ar; try { [st, ar] = await Promise.all([api(u + '/stats'), api(u + '/games/archives')]); } catch (e) { if (e instanceof TypeError) throw new Error('Couldn’t reach chess.com. Check your connection.'); throw e; }
  S.cc.stats = { rapid: st.chess_rapid?.last?.rating || null, best: st.chess_rapid?.best?.rating || null, w: st.chess_rapid?.record?.win, l: st.chess_rapid?.record?.loss, d: st.chess_rapid?.record?.draw, tactics: st.tactics?.highest?.rating || null };
  const have = new Set(S.cc.games.map(g => g.id)); let add = 0, got = 0;
  for (const url of (ar.archives || []).slice(-3).reverse()) {
    if (got >= max) break; const m = url.match(/games\/(\d{4}\/\d{2})$/); if (!m) continue; const { games } = await api(`${u}/games/${m[1]}`);
    for (const g of games.reverse()) { if (got >= max) break; if (g.rules !== 'chess' || g.time_class !== 'rapid' || !g.pgn) continue; got++; const id = 'c' + String(g.url).split('/').pop(); if (have.has(id)) continue; try { S.cc.games.push({ id, at: g.end_time * 1000, url: /^https:\/\/www\.chess\.com\//.test(g.url) ? g.url : '', ...fromPgn(g.pgn, S.user), reviewed: false }); add++; } catch {} }
  }
  S.cc.games.sort((a, b) => b.at - a.at); S.cc.games = S.cc.games.slice(0, 40); S.cc.last = Date.now(); if (S.cc.games.some(g => g.at > Date.now() - 864e5) && add) did('game', 1); save(); return add;
}
