import { Chess, parseBoard, sqIdx, sqName, see, attackers, colorOf, other, VAL, NAME, winPct, uciMove, sanLine, material } from './util.js';
export const TAGS = {
  hung: 'Left a piece to be taken', badtrade: 'Lost material in a trade', allowedMate: 'Allowed checkmate', missedMate: 'Missed checkmate', missedFree: 'Missed a free piece',
  allowedFork: 'Allowed a fork', missedFork: 'Missed a fork', allowedPin: 'Allowed a pin', tactic: 'Missed a tactic', allowedTactic: 'Allowed a tactic', plan: 'Lost the thread',
};
const NICE = p => NAME[p.toLowerCase()];
// Which enemy pieces does the piece on `sq` hit profitably?
export function forkTargets(b, sq) {
  const s = sqIdx(sq), p = b[s]; if (!p) return []; const us = colorOf(p), out = [];
  b.forEach((q, i) => { if (!q || colorOf(q) === us) return; if (!attackers(b, i, us).includes(s)) return; const v = VAL[q.toLowerCase()]; if (q.toLowerCase() === 'k' || v > VAL[p.toLowerCase()] || (v >= 3 && !attackers(b, i, other(us)).length)) out.push({ sq: sqName(i), p: q }); });
  return out;
}
export function pinOf(b, sq) { // does slider on sq pin something to king or queen?
  const s = sqIdx(sq), p = b[s]; if (!p || !'brq'.includes(p.toLowerCase())) return null; const us = colorOf(p), t = p.toLowerCase();
  const dirs = [...(t !== 'r' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : []), ...(t !== 'b' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [])];
  for (const [dx, dy] of dirs) {
    let x = s % 8 + dx, y = (s >> 3) + dy, first = null;
    while (x >= 0 && y >= 0 && x < 8 && y < 8) { const i = y * 8 + x, q = b[i]; if (q) { if (colorOf(q) === us) break; if (first === null) { if (q.toLowerCase() === 'k') break; first = i; } else { const v = q.toLowerCase(); if ((v === 'k' || v === 'q') && VAL[v] > VAL[b[first].toLowerCase()] && b[first].toLowerCase() !== 'p') return { pinned: sqName(first), to: sqName(i), p: b[first], q }; break; } } x += dx; y += dy; }
  }
  return null;
}
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
// Explain one move. best/reply are engine lines scored for the side to move in their own position.
export function explain(before, uci, best, reply) {
  const c = new Chess(before), us = c.turn(), m = c.move(uciMove(uci)), after = c.fen(), bB = parseBoard(before), bA = parseBoard(after);
  const cpBest = best.cp, cpNow = -reply.cp, drop = Math.max(0, winPct(cpBest) - winPct(cpNow));
  const bestUci = best.pv[0], bestSan = bestUci ? sanLine(before, [bestUci])[0] : null, r = { drop, cpBest, cpNow, san: m.san, bestSan, bestUci, after, reply: reply.pv, best: best.pv, arrows: [], tag: 'plan', text: '' };
  r.grade = uci === bestUci || drop < 2 ? 'best' : drop < 6 ? 'good' : drop < 12 ? 'inaccuracy' : drop < 22 ? 'mistake' : 'blunder';
  const rep = reply.pv[0], repSan = rep ? sanLine(after, [rep])[0] : null;
  if (rep) r.arrows = [[rep.slice(0, 2), rep.slice(2, 4), 'bad']];
  if (reply.mate > 0 && drop > 2) { r.tag = 'allowedMate'; const n = reply.mate; r.text = n === 1 ? `This allows checkmate straight away: ${repSan}.` : `This lets them force checkmate in ${n}, starting with ${repSan}.`; }
  else if (best.mate > 0 && !(reply.mate !== null && reply.mate <= 0) && drop > 2) { r.tag = 'missedMate'; r.text = best.mate === 1 ? `You had checkmate here: ${bestSan}.` : `You had a forced checkmate in ${best.mate}, starting with ${bestSan}.`; r.arrows = [[bestUci.slice(0, 2), bestUci.slice(2, 4), 'good']]; }
  else if (drop >= 6 && rep) {
    const t = sqIdx(rep.slice(2, 4)), victim = bA[t], ca = new Chess(after), rm = ca.move(uciMove(rep)), bR = parseBoard(ca.fen());
    // material after the engine's short line, from our side
    // Counted only after our own replies, and followed until the captures stop, so a pending recapture is never missed.
    const line = new Chess(after), sgn = us === 'w' ? 1 : -1; let end = after, plies = 0, k = 0;
    for (const u of reply.pv) { if (k >= 6 && k % 2 === 0 && line.get(u.slice(2, 4))?.type === undefined) break; if (k >= 12) break; try { line.move(uciMove(u)); } catch { break; } if (++k % 2 === 0) { end = line.fen(); plies = k; } }
    const lost = plies ? sgn * (material(bB) - material(parseBoard(end))) : 0;
    const took = m.captured && m.to === rm.to ? VAL[m.captured] : 0, gain = victim ? see(bA, t, other(us)) - took : 0, ft = forkTargets(bR, rm.to), pin = pinOf(bR, rm.to), wasPin = pinOf(bB, rm.from);
    const bt = bestUci && bB[sqIdx(bestUci.slice(2, 4))], bestGain = bt ? see(bB, sqIdx(bestUci.slice(2, 4)), us) : 0;
    if (victim && gain >= 2) {
      const defended = attackers(bA, t, us).length, moved = m.to === rm.to; r.tag = moved || !defended ? 'hung' : 'badtrade';
      r.text = moved ? `Your ${NICE(victim)} isn’t safe on ${rm.to}. ${repSan} takes it${defended ? ', and you lose more than you get back' : ' and nothing takes back'}.` : `This leaves your ${NICE(victim)} on ${rm.to} to be taken. ${repSan} wins it${defended ? ' even though it’s guarded' : ', because nothing guards it'}.`;
    } else if (ft.length >= 2 && lost >= 1 && !see(bR, sqIdx(rm.to), us)) { r.tag = 'allowedFork'; r.text = `${repSan} is a fork: one ${NICE(rm.piece)} attacks your ${list(ft.map(f => NICE(f.p)))} at once.`; }
    else if (pin && !wasPin && lost >= 1) { r.tag = 'allowedPin'; r.text = `${repSan} pins your ${NICE(pin.p)} to your ${NICE(pin.q)}, so it can’t move safely.`; }
    else if (bestGain >= 2 && lost < 2) { r.tag = 'missedFree'; r.text = `There was a ${NICE(bt)} to win on ${bestUci.slice(2, 4)}: ${bestSan}.`; r.arrows = [[bestUci.slice(0, 2), bestUci.slice(2, 4), 'good']]; }
    else {
      const cb = new Chess(before), bm = cb.move(uciMove(bestUci)), bf = forkTargets(parseBoard(cb.fen()), bm.to);
      if (bf.length >= 2 && lost < 2) { r.tag = 'missedFork'; r.text = `${bestSan} was a fork, hitting the ${list(bf.map(f => NICE(f.p)))} together.`; r.arrows = [[bestUci.slice(0, 2), bestUci.slice(2, 4), 'good']]; }
      else if (lost >= 2) { r.tag = 'allowedTactic'; r.text = `After ${repSan} you lose material a move or two later: ${sanLine(after, reply.pv, plies).join(' ')}.`; }
      else if (cpBest > 150 && drop >= 12) { r.tag = 'tactic'; r.text = `${bestSan} was much stronger: ${sanLine(before, best.pv, 5).join(' ')}.`; r.arrows = [[bestUci.slice(0, 2), bestUci.slice(2, 4), 'good']]; }
      else { r.tag = 'plan'; r.text = `Better was ${bestSan}. ${planHint(before, bestUci).replace(/^It’s /, 'That’s ').replace(/^It /, 'That move ')}`; r.arrows = [[bestUci.slice(0, 2), bestUci.slice(2, 4), 'good']]; }
    }
  }
  return r;
}
// The verdict shown after each of the learner's moves: [symbol, name, colour class].
export const VERDICTS = { mate: ['★', 'Checkmate', 'v-good'], best: ['★', 'Best move', 'v-good'], great: ['✓', 'Excellent', 'v-good'], good: ['✓', 'Good move', 'v-good'], forced: ['✓', 'Only legal move', 'v-dim'], slack: ['?!', 'Slip', 'v-warn'], inaccuracy: ['?!', 'Inaccuracy', 'v-warn'], mistake: ['?', 'Mistake', 'v-poor'], blunder: ['??', 'Blunder', 'v-bad'] };
// e comes from explain(). Winning chances barely move in a won or lost game, so big material slips there are caught separately.
export function verdict(e, uci, before, best, reply) {
  if (new Chess(before).moves().length === 1) return { g: 'forced', text: '' };
  if (uci === e.bestUci) return { g: 'best', text: '' };
  if (reply.mate > 0 && !(best.mate < 0) && e.drop < 6) return { g: 'mistake', text: `You were already losing, but this allows checkmate${reply.mate > 1 ? ` in ${reply.mate}` : ' next move'}. Look at ${e.bestSan}.` };
  if (e.grade !== 'best' && e.grade !== 'good') {
    const strong = e.tag === 'plan' && e.grade !== 'inaccuracy' && e.reply[0] ? `This lets them play ${sanLine(e.after, [e.reply[0]])[0]}, which is strong. ` : '';
    return { g: e.grade, text: strong + e.text };
  }
  const mated = reply.mate !== null && reply.mate <= 0;
  if (best.mate > 0 && best.mate <= 3 && !mated) return { g: 'slack', text: best.mate === 1 ? `You had checkmate: ${e.bestSan}.` : `You’re still winning, but ${e.bestSan} forced checkmate in ${best.mate}.` };
  if (!best.mate && !reply.mate && e.cpBest - e.cpNow >= 250) return { g: 'slack', text: e.cpNow > 0 ? `You’re still winning, but this gives some of it back. ${e.bestSan} was better.` : `You were already losing, and this gives up more. ${e.bestSan} was better.` };
  return { g: e.grade === 'best' ? 'great' : 'good', text: '' };
}
// Pick a wording at random, but never one of the last few shown.
const recent = []; const vary = a => { const f = a.filter(x => !recent.includes(x)), t = (f.length ? f : a)[Math.floor(Math.random() * (f.length || a.length))]; recent.push(t); if (recent.length > 8) recent.shift(); return t; };
// Why a move is good, in one sentence.
export function planHint(fen, uci) {
  const c = new Chess(fen), n = +fen.split(' ')[5], m = c.move(uciMove(uci)), home = m.color === 'w' ? '1' : '8', p = NAME[m.piece];
  if (m.promotion) return vary([`It turns your pawn into a ${NAME[m.promotion]}.`, `Your pawn makes it and becomes a ${NAME[m.promotion]}.`]);
  if (m.san.startsWith('O-O')) return vary(['It gets your king safe and brings a rook out.', 'Your king leaves the middle and a rook joins the game.', 'Two jobs in one: a safer king and a busier rook.']);
  if (m.captured) return vary(['It takes material or recaptures cleanly.', 'The capture works out in your favour.', 'Count it up and the capture is worth it.']);
  if ('nb'.includes(m.piece) && m.from[1] === home) return vary(['It brings a new piece into the game.', `Your ${p} was doing nothing at the back. Now it’s helping.`, 'It gets another piece out, ready for the fight.']);
  if (m.piece === 'p' && 'cdef'.includes(m.to[0]) && n < 15) return vary(['It fights for the centre.', 'It claims space in the middle, where games are decided.', 'It gives you a stronger grip on the centre.']);
  if (m.san.includes('+')) return vary(['The check comes with a gain.', 'It’s check, so they have to answer it on your terms.']);
  if (m.piece === 'r') return vary(['It puts the rook on a more useful line.', 'Rooks need open lines, and this one is better.', 'It gives your rook a real job.']);
  if (m.piece === 'k') return vary(['It puts the king on a better square.', 'Your king is better placed there.']);
  if (m.piece === 'p' && n >= 15 && passed(parseBoard(fen), sqIdx(m.from), m.color)) return vary(['It brings your passed pawn closer to becoming a queen.', 'Nothing can block that pawn easily, so every step counts.']);
  if (m.piece === 'p') return vary(['The pawn move improves your structure or takes away a square.', 'A small pawn move that makes the position easier to play.', 'It takes a useful square away from them or gives your pieces room.']);
  return vary([`It puts your ${p} on a better square.`, `Your ${p} does more from there.`, `It gives your ${p} a better job.`]);
}
// No enemy pawn ahead of it, on its own file or the ones beside it.
function passed(b, i, c) { const x = i % 8, y = i >> 3; return !b.some((p, j) => p === (c === 'w' ? 'p' : 'P') && Math.abs(j % 8 - x) <= 1 && (c === 'w' ? (j >> 3) < y : (j >> 3) > y)); }
// First hint: names the piece and what to think about, without giving the move away.
export function firstHint(fen, uci, mate) {
  const c0 = new Chess(fen), c = new Chess(fen), us = c.turn(), b = parseBoard(fen), n = +fen.split(' ')[5], m = c.move(uciMove(uci)), a = parseBoard(c.fen()), p = NAME[m.piece], home = us === 'w' ? '1' : '8', from = sqIdx(m.from), own = `your ${p} on ${m.from}`;
  const lead = vary([`Look at ${own}.`, `Try ${own}.`, `The piece to move is ${own}.`, `Think about ${own}.`]);
  const think = mate > 0 ? ['There’s a forced checkmate here.', 'Their king can’t get away if you’re exact.', 'You can force checkmate from here.']
    : m.promotion ? ['How close is it to becoming a queen?', 'What happens if it reaches the end?']
    : c0.inCheck() ? (m.piece === 'k' ? ['You’re in check. Where can your king go?', 'You’re in check. Which square is out of reach?'] : ['You’re in check. This piece has the answer.', 'You’re in check. Can it block or capture?'])
    : m.san.startsWith('O-O') ? ['Is it happy staying in the middle?', 'How could it get somewhere safer?', 'Which move helps it and a rook together?']
    : see(b, from, other(us)) > 0 ? ['It’s in danger where it is.', 'They’re threatening to win it.', 'It can’t stay there safely.']
    : m.captured && see(b, sqIdx(m.to), us) >= 1 ? ['Something of theirs is there to be won.', 'What can it take for free, or for a profit?', 'One of their pieces isn’t guarded well enough.']
    : m.captured ? ['Is there a capture worth making?', 'Look at what it could trade itself for.', 'Which capture helps you most?']
    : forkTargets(a, m.to).length >= 2 ? ['Can it attack two things at once?', 'One square hits two targets. Which one?', 'Look for a double attack.']
    : m.san.includes('+') ? ['Does it have a useful check?', 'A check would force them to respond. Is it any good?', 'Look at its checks first.']
    : 'nb'.includes(m.piece) && m.from[1] === home ? ['It’s still on the back row. Where should it go?', 'It isn’t helping yet. Which square changes that?', 'Bring it out. Which square controls the most?', 'What’s its most active safe square?']
    : m.piece === 'p' && n >= 15 && passed(b, from, us) ? ['No enemy pawn can stop it. What should it do?', 'How far can it run?']
    : m.piece === 'p' && 'cdef'.includes(m.to[0]) && n < 15 ? ['Can it claim some of the centre?', 'How could it help you control the middle?', 'What would it open up for your other pieces?', 'Would pushing it make their pieces less comfortable?']
    : m.piece === 'p' ? ['What square could it take away from them?', 'Would moving it give your pieces more room?', 'A small push can matter here. Why?']
    : m.piece === 'r' ? ['Which open line would suit it?', 'Where would it see the most of the board?', 'Which file needs it most?']
    : m.piece === 'k' ? ['Where would it be safest, or most useful?', 'Does it have a better square?', 'Which step helps it most?']
    : ['Where would it do the most good?', 'Which square gives it more to do?', 'What could it attack or protect from a new square?', 'Is there a safer, busier square for it?'];
  return [lead, vary(think)];
}
export const NUDGE = {
  allowedMate: 'Stop. Look at your king. What’s their most forcing move?', hung: 'Stop. After that move, is everything you own still safe?', badtrade: 'Stop. Count the attackers and defenders again.',
  allowedFork: 'Stop. Could one of their pieces hit two of yours?', allowedPin: 'Stop. Check the lines running through to your king and queen.', missedMate: 'Hold on. There’s something much bigger. Look at every check.',
  missedFree: 'Hold on. Something of theirs is there for the taking.', missedFork: 'Hold on. One of your moves attacks two things at once.', allowedTactic: 'Stop. What checks and captures do they have in reply?', tactic: 'Hold on. Look at every check and capture first.', plan: 'Have another look. There’s a stronger move.',
};
