import { Chess, esc, sleep, uciMove, other, sound, parseBoard, sqIdx, sqName, attackers, colorOf, NAME, sanLine, shuffle, pick, material, winPct, see, VAL } from './util.js';
import { S, save, did, pickPuzzles, puzzles, drills, addCard, gradeLine } from './store.js';
import { sf, maia, sample } from './engine.js';
import { explain } from './coach.js';
import { Stage, md, bankPuzzle, sideName } from './stage.js';
import { UNITS } from '../data/lessons.js';
import { LINES, GROUPS } from '../data/openings.js';
export const parseLine = m => (m.match(/\S+?\{[^}]*\}|\S+/g) || []).map(t => { const x = t.match(/^([^{]+)(?:\{(.*)\})?$/); return { san: x[1], note: x[2] || '' }; });
const setup = (st, s) => { const b = st.board; b.movable = null; b.onTap = null; b.onMove = null; b.side = s.side || (s.fen ? s.fen.split(' ')[1] : 'w'); b.drawSquares(); b.set(s.fen, { anim: false }); b.setMarks(s.m || {}); b.arrows(s.a || []); };
const bad = (st, html) => { sound('bad', S.set.sound); st.text(html); };
export const STEPS = {
  async say(st, s) { setup(st, { side: 'w', ...s }); st.text(md(s.text)); await st.next(); return true; },
  async quiz(st, s) {
    setup(st, { ...s, a: null, side: s.side || 'w' }); st.text(md(s.text) + '<div class="opts">' + s.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('') + '</div>'); st.foot([]);
    let first = true;
    await new Promise(r => st.panel.querySelectorAll('.opt').forEach(b => b.onclick = () => { if (+b.dataset.i === s.ans) { b.classList.add('yes'); r(); } else { first = false; b.classList.add('no'); b.disabled = true; sound('bad', S.set.sound); } }));
    sound('good', S.set.sound); st.board.arrows(s.a || []); st.panel.querySelectorAll('.opt').forEach(b => { b.disabled = true; if (!b.classList.contains('yes')) b.remove(); }); st.panel.insertAdjacentHTML('beforeend', `<div class="why">${md(s.why)}</div>`); st.panel.querySelector('.yes').scrollIntoView({ block: 'start' }); await st.next(); return first;
  },
  async tap(st, s) {
    setup(st, { ...s, side: s.side || 'w' }); const hit = new Set(), need = s.any ? 1 : s.sq.length; let first = true; const marks = {}; st.text(md(s.text) + `<p class="hint" data-c>0 of ${need} found</p>`); st.foot([]);
    await new Promise(r => { const show = () => { first = false; s.sq.forEach(q => marks[q] = 'good'); st.board.setMarks(marks); r(); }; st.foot([{ label: 'Show me', go: show }]); st.board.onTap = q => { if (s.sq.includes(q)) { hit.add(q); marks[q] = 'good'; sound('move', S.set.sound); } else { first = false; marks[q] = 'bad'; sound('bad', S.set.sound); setTimeout(() => { if (marks[q] === 'bad') { delete marks[q]; st.board.setMarks(marks); } }, 600); } st.board.setMarks(marks); const c = st.panel.querySelector('[data-c]'); if (c) c.textContent = `${hit.size} of ${need} found`; if (hit.size >= need) r(); }; });
    st.board.onTap = null; sound('good', S.set.sound); st.text(`<h2 class="good">${first ? 'Spotted' : 'There they are'}</h2>` + md(s.why), 'ok'); await st.next(); return first;
  },
  async demo(st, s) {
    setup(st, { side: 'w', ...s }); st.text(md(s.text)); await st.next('Play it'); const c = new Chess(s.fen), ms = parseLine(s.m);
    for (const [i, m] of ms.entries()) { const v = c.move(m.san); st.board.set(c.fen(), { last: [v.from, v.to] }); sound(v.captured ? 'capture' : 'move', S.set.sound); if (m.note || i === ms.length - 1) { st.text(`<h2>${esc(v.san)}</h2>` + md(m.note)); await st.next(i === ms.length - 1 ? 'Continue' : 'Next move'); } else { st.foot([]); await sleep(700); } }
    return true;
  },
  find: (st, s) => solve(st, s, [s.best || s.sol[0]], s.sol),
  line: (st, s) => solve(st, s, s.seq, [s.seq[0]]),
  async drill(st, s, ctx) { let ok = 0; const ps = await pickPuzzles(s.theme, s.n, s.lo, s.hi); for (const [i, p] of ps.entries()) { ctx.sub?.(i / ps.length); const r = await bankPuzzle(st, p, { reveal: s.theme !== 'mixed', intro: `Puzzle ${i + 1} of ${ps.length}, from a real game.` }); if (r.ok) ok++; } return ok >= ps.length * .6; },
  async safe(st, s, ctx) {
    const { safe } = await drills(); const set = shuffle(safe.filter(x => x[4] <= S.rating + 350)).slice(0, s.n); let ok = 0;
    for (const [i, x] of set.entries()) { ctx.sub?.(i / set.length); if (await STEPS.safe1(st, { x })) ok++; else addCard({ id: 's' + x[0], step: { t: 'safe1', x }, src: 'Lesson' }); }
    return ok >= set.length * .7;
  },
  async safe1(st, { x }) {
      const isBad = Math.random() < .5, u = isBad ? x[1] : x[3], c = new Chess(x[0]), side = c.turn(), san = sanLine(x[0], [u])[0];
      setup(st, { fen: x[0], side, a: [[u.slice(0, 2), u.slice(2, 4), 'key']] });
      st.text(`<h2>Safe or not?</h2><p>You’re ${sideName(side)} and want to play <b>${esc(san)}</b>. Look for their best check or capture first.</p>`);
      const ans = await new Promise(r => st.foot([{ label: 'Not safe', go: () => r(true) }, { label: 'Safe', go: () => r(false) }])), right = ans === isBad;
      c.move(uciMove(u)); st.board.arrows(); st.board.set(c.fen(), { last: [u.slice(0, 2), u.slice(2, 4)] }); sound(right ? 'good' : 'bad', S.set.sound); let why = 'Nothing goes wrong after it. Not every move is a trap, and it’s just as useful to know when you’re fine.';
      if (isBad) { await sleep(450); const r = x[2], rs = sanLine(c.fen(), [r])[0]; st.board.arrows([[r.slice(0, 2), r.slice(2, 4), 'bad']]); why = `${rs} punishes it.`; try { const [b, q] = [await sf.analyse(x[0], { depth: 10, movetime: 400 }), await sf.analyse(c.fen(), { depth: 10, movetime: 400 })]; const e = explain(x[0], u, b.lines[0], q.lines[0]); if (e.text && e.tag !== 'plan') why = e.text; } catch {} }
      st.text(`<h2 class="${right ? 'good' : 'badt'}">${right ? 'Correct' : 'Not this time'}: ${isBad ? 'it loses something' : 'it’s safe'}</h2><p>${esc(why)}</p>`, right ? 'ok' : ''); await st.next('Next'); return right;
  },
  async loose(st, s, ctx) {
    const all = shuffle((await puzzles()).filter(p => p[3] < 1100)); let done = 0, ok = 0;
    for (const p of all) {
      if (done >= s.n) break; const b = parseBoard(p[1]), sq = []; b.forEach((q, i) => { if (q && !'pk'.includes(q.toLowerCase()) && !attackers(b, i, colorOf(q)).length) sq.push(sqName(i)); }); if (sq.length < 1 || sq.length > 4) continue;
      ctx.sub?.(done / s.n); done++; if (await STEPS.tap(st, { fen: p[1], side: 'w', text: `Tap every piece that **nothing guards**, on both sides. Ignore pawns and kings.`, sq, why: `Loose: ${sq.map(q => NAME[b[sqIdx(q)].toLowerCase()] + ' on ' + q).join(', ')}.` })) ok++;
    }
    return ok >= s.n * .5;
  },
  async op(st, s) { return runLine(st, LINES.find(l => l.id === s.id), true); },
  async play(st, s) { for (;;) { const r = await playOut(st, s); if (r === 'skip') return false; if (r) return true; } },
  async convert(st, s) { const { convert } = await drills(); for (let i = 0; i < s.n; i++) { const [fen, m] = pick(convert); const r = await STEPS.play(st, { fen, goal: 'win', text: `From a real game. You’re ${sideName(fen.split(' ')[1])}, about ${m} points of material ahead. Bring it home.`, elo: Math.min(1100, S.bot + 200) }); if (!r) return false; } return true; },
};
async function solve(st, s, seq, sols) {
  const b = st.board; setup(st, { ...s, a: null, m: s.m, side: s.side || s.fen.split(' ')[1] }); const c = new Chess(s.fen), me = c.turn(); let i = 0, first = true, hints = 0; const ask = md(s.text), accept = sols.map(x => new Chess(s.fen).move(x).lan), mate = seq[seq.length - 1].includes('#');
  st.text(ask);
  await new Promise(res => {
    const wantU = () => new Chess(c.fen()).move(seq[i]).lan;
    const foot = () => st.foot([{ label: hints ? 'Show move' : 'Hint', go: () => { if (hints++) { first = false; const u = wantU(); b.arrows([[u.slice(0, 2), u.slice(2, 4), 'good']]); } else st.text(ask + `<p class="hint">${esc(s.hint)}</p>`); foot(); } }]);
    b.onMove = async mv => {
      b.arrows(); const d = new Chess(mv.fen); let good = mv.uci === wantU() || (i === 0 && accept.includes(mv.uci)) || (mate && i === seq.length - 1 && d.isCheckmate()), note = ''; b.movable = null;
      if (!good) { st.text(ask + '<p class="hint">Checking that…</p>'); try { const x = await sf.analyse(c.fen(), { depth: 12, movetime: 700 }), y = await sf.analyse(mv.fen, { depth: 12, movetime: 700 }), e = explain(c.fen(), mv.uci, x.lines[0], y.lines[0]); if (!mate && seq.length === 1 && x.lines[0].cp + y.lines[0].cp < 35) { good = true; note = `${mv.san} is good too. The lesson move was ${seq[0]}. `; } else if (e.text && e.drop >= 6) note = e.text; else note = mate ? `${mv.san} keeps you winning, but there’s a quicker finish.` : `${mv.san} is playable, but it isn’t the idea here.`; } catch { note = 'Not that one.'; } if (!st.alive) return; }
      if (!good) { first = false; b.setMarks({ [mv.to]: 'bad' }); bad(st, ask + `<p class="hint bad">${esc(note)}</p>`); await sleep(900); if (!st.alive) return; b.set(c.fen()); b.setMarks(); b.movable = me; return foot(); }
      c.move(uciMove(mv.uci)); i++; sound(mv.captured ? 'capture' : 'move', S.set.sound); b.setMarks({ [mv.to]: 'good' });
      if (i >= seq.length || d.isGameOver()) { sound('good', S.set.sound); st.text(`<h2 class="good">${first ? 'Yes' : 'That’s it'}: ${esc(mv.san)}</h2>` + md(note + s.why), 'ok'); return res(); }
      await sleep(450); const m = c.move(seq[i++]); b.set(c.fen(), { last: [m.from, m.to] }); b.setMarks(); b.movable = me; st.text(ask + '<p class="hint">Good. And now?</p>'); foot();
    };
    b.movable = me; foot();
  });
  await st.next(); b.setMarks(); return first;
}
// Walk through (teach) or test an opening line.
export async function runLine(st, l, teach, onScore) {
  const side = GROUPS.find(g => g.id === l.g).side, ms = parseLine(l.m), b = st.board; let clean = true;
  for (const mode of teach ? ['learn', 'test'] : ['test']) {
    const c = new Chess(); b.movable = null; b.onTap = null; b.side = side; b.drawSquares(); b.set(c.fen(), { anim: false }); b.arrows(); b.setMarks(); clean = true;
    st.text(`<h2>${esc(l.name)}</h2><p>${mode === 'learn' ? 'Follow the arrows and read why.' : 'Now from memory. Play your side.'}</p>`); await st.next('Start');
    for (const [i, m] of ms.entries()) {
      const mine = c.turn() === side, v = new Chess(c.fen()).move(m.san), prev = i ? ms[i - 1].san : '';
      if (!mine) { st.foot([]); await sleep(i ? 480 : 250); if (!st.alive) return new Promise(() => {}); c.move(m.san); b.set(c.fen(), { last: [v.from, v.to] }); b.setMarks(); sound(v.captured ? 'capture' : 'move', S.set.sound); continue; }
      if (mode === 'learn') { b.arrows([[v.from, v.to, 'good']]); st.text(`<h2>${prev ? `They play ${esc(prev)}. ` : ''}Play ${esc(v.san)}</h2><p>${esc(m.note)}</p>`); st.foot([]); } else st.text(`<h2>${esc(l.name)}</h2><p>${prev ? `They played ${esc(prev)}. ` : ''}Your move.</p>`);
      await new Promise(res => {
        let miss = 0; const help = () => st.foot([{ label: 'Show move', go: () => { clean = false; b.arrows([[v.from, v.to, 'good']]); } }]); if (mode === 'test') help();
        b.onMove = async mv => { if (mv.uci === v.lan) { b.movable = null; b.arrows(); c.move(m.san); b.setMarks(mode === 'test' ? { [v.to]: 'good' } : {}); sound(v.captured ? 'capture' : 'move', S.set.sound); return res(); } clean = false; miss++; b.movable = null; sound('bad', S.set.sound); b.setMarks({ [mv.to]: 'bad' }); await sleep(500); if (!st.alive) return; b.set(c.fen()); b.setMarks(); if (miss > 1) b.arrows([[v.from, v.to, 'good']]); st.text(`<h2>${miss > 1 ? `It’s ${esc(v.san)}` : 'Not in this line'}</h2><p>${esc(miss > 1 ? m.note : 'Think about the plan. What does your position need?')}</p>`); b.movable = side; };
        b.movable = side;
      });
    }
    b.arrows(); await sleep(300); st.text(`<h2 class="good">${mode === 'learn' ? 'That’s the line' : clean ? 'Perfect recall' : 'Done, with a slip or two'}</h2><p><b>The plan from here.</b> ${esc(l.plan)}</p>`, 'ok');
    if (mode === 'test') { gradeLine(l.id, clean); onScore?.(clean); } await st.next(mode === 'learn' ? 'Now test me' : 'Continue');
  }
  return clean;
}
// Play a position out against the engine or a human-like opponent.
async function playOut(st, s) {
  const b = st.board, c = new Chess(s.fen), me = c.turn(), hist = [c.fen()], sgn = me === 'w' ? 1 : -1, startLead = sgn * material(parseBoard(s.fen)); let n = 0;
  setup(st, s); const goal = { mate: 'Goal: checkmate.', win: 'Goal: win the game.', promote: 'Goal: make a queen safely.' }[s.goal];
  st.text(md(s.text) + `<p class="hint">${goal}</p>`);
  return new Promise(res => {
    const end = async (ok, head, body) => { b.movable = null; sound(ok ? 'win' : 'bad', S.set.sound); st.text(`<h2 class="${ok ? 'good' : 'badt'}">${head}</h2><p>${esc(body)}</p>`, ok ? 'ok' : ''); if (ok) { await st.next(); res(true); } else st.foot([{ label: 'Skip for now', go: () => res('skip') }, { label: 'Try again', kind: 'main', go: () => res(false) }]); };
    const foot = () => st.foot([{ label: 'Hint', go: async e => { e.disabled = true; const r = await sf.analyse(c.fen(), { depth: 14, movetime: 900 }); if (st.alive && r.best && c.turn() === me) b.arrows([[r.best.slice(0, 2), r.best.slice(2, 4), 'good']]); e.disabled = false; } }, { label: 'Restart', go: () => res(false) }]);
    const over = () => {
      if (c.isCheckmate()) { c.turn() !== me ? end(true, 'Checkmate', `Done in ${n} moves.`) : end(false, 'They mated you', 'Check their threats before each move, even when you’re far ahead.'); return true; }
      if (c.isStalemate()) { end(false, 'Stalemate', 'They had no legal move and weren’t in check. Leave the king a square until you’re ready to mate.'); return true; }
      if (c.isDraw() || hist.filter(f => f.split(' ').slice(0, 4).join() === c.fen().split(' ').slice(0, 4).join()).length >= 3) { end(false, 'Drawn', 'The win slipped away. Have another go.'); return true; } return false;
    };
    b.onMove = async mv => {
      b.arrows(); c.move(uciMove(mv.uci)); hist.push(c.fen()); n++; sound(mv.captured ? 'capture' : 'move', S.set.sound); b.movable = null; if (over()) return;
      let r; try { r = await sf.analyse(c.fen(), { depth: 12, movetime: 600 }); } catch { return end(false, 'The engine stopped', 'Go back and open this again.'); } if (!st.alive) return; const mine = -r.lines[0].cp, lead = sgn * material(parseBoard(c.fen()));
      if (s.goal === 'promote' && mv.promotion) return mine > 300 ? end(true, 'A new queen', 'King in front, pawn behind. That’s the whole method.') : end(false, 'They can take it', 'Make sure the promotion square is guarded.');
      if (s.goal === 'win' && lead >= startLead + 6 && mine > 900) return end(true, 'That’s won', `You’re ${lead} points up with no risk. You’d finish this from here.`);
      if (mine < -150 || (s.goal !== 'win' && mine < 50)) return end(false, 'The win is gone', explainSlip(hist[hist.length - 2], mv.uci, r));
      let u = r.best; if (!s.sf && s.goal === 'win') { try { u = sample(await maia.probs(hist, s.elo || 800), .9); } catch {} } await sleep(280); if (!st.alive) return;
      const v = c.move(uciMove(u)); hist.push(c.fen()); b.set(c.fen(), { last: [v.from, v.to] }); sound(v.captured ? 'capture' : 'move', S.set.sound); if (over()) return; b.movable = me;
    };
    b.movable = me; foot();
  });
}
function explainSlip(fen, u, r) { const rs = r.best ? sanLine(new Chess(fen).move(uciMove(u)).after, [r.best])[0] : ''; return rs ? `${rs} was the problem. Look for their best reply before you move.` : 'Look for their best reply before you move.'; }

// A missed question goes into the review deck. Its wording is stored with it, so later edits to a lesson can't break it.
const missed = (id, step) => { if (['quiz', 'tap', 'find', 'line'].includes(step.t)) addCard({ id: 'l' + id, step, src: 'Lesson' }); };
export async function runLesson(root, unit, les, onExit) {
  const st = new Stage(root, { title: les.name, onBack: onExit }), N = les.steps.length; let good = 0;
  for (const [i, s] of les.steps.entries()) { st.progress(i / N); const r = await STEPS[s.t](st, s, { sub: f => st.progress((i + f) / N) }); if (!st.alive) return; if (r) good++; else missed(unit.id + '.' + les.id + '.' + i, s); }
  st.progress(1); const stars = good >= N ? 3 : good >= N * .7 ? 2 : 1, key = unit.id + '.' + les.id, old = S.lessons[key]?.stars || 0; S.lessons[key] = { stars: Math.max(old, stars), at: Date.now() }; did('lesson'); sound('win', S.set.sound);
  st.board.movable = null; st.board.arrows(); st.board.setMarks();
  st.text(`<h2 class="good">Lesson done</h2><p class="stars" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></p><p>${stars === 3 ? 'Clean all the way through.' : 'Anything you missed will come back in your reviews.'}</p>`, 'ok'); await st.next('Finish'); onExit();
}
// Ten questions, eight to pass.
export async function runTest(root, unit, onExit) {
  const st = new Stage(root, { title: unit.name + ': test', onBack: onExit }), kinds = unit.test; let ok = 0; const N = kinds.includes('convert') ? 4 : 10, need = kinds.includes('convert') ? 3 : 8, taken = new Set();
  setup(st, { fen: new Chess().fen(), side: 'w' }); st.text(`<h2>${need} out of ${N} to pass</h2><p>No hints on the theme. Take your time, because there’s no clock.</p><p>If you know this already, passing here marks the whole unit as done.</p>`); await st.next('Begin');
  const quizzes = shuffle(unit.lessons.flatMap(l => l.steps).filter(s => ['quiz', 'tap', 'find'].includes(s.t)));
  for (let i = 0; i < N; i++) {
    st.progress(i / N); const k = kinds[i % kinds.length]; let r;
    if (k === 'safe') r = await STEPS.safe(st, { n: 1 }, {}); else if (k === 'strategy' || (k === 'convert' && i < N - 1)) { const q = quizzes[i % quizzes.length]; r = await STEPS[q.t](st, q); if (st.alive && !r) missed(unit.id + '.t.' + (q.text || '').slice(0, 40), q); }
    else if (k === 'convert') r = await STEPS.convert(st, { n: 1 }); else if (k === 'openings') r = await openingQuestion(st);
    else r = (await bankPuzzle(st, (await pickPuzzles(k, 1, 600, 1150, taken))[0], { intro: `Question ${i + 1} of ${N}.` })).ok;
    if (!st.alive) return; if (r) ok++;
  }
  st.progress(1); const pass = ok >= need; const t = (S.tests[unit.id] ||= { best: 0 }); t.best = Math.max(t.best, ok); if (pass) t.pass = Date.now(); else t.at = Date.now(); did('lesson'); sound(pass ? 'win' : 'bad', S.set.sound);
  st.text(`<h2 class="${pass ? 'good' : 'badt'}">${ok} out of ${N}${pass ? ', passed' : ''}</h2><p>${pass ? 'On to the next unit.' : `You need ${need}. Carry on with the next unit. This test comes back in a few days, once you’ve seen your misses again.`}</p>`, pass ? 'ok' : ''); await st.next('Finish'); onExit();
}
async function openingQuestion(st) {
  const l = pick(LINES), side = GROUPS.find(g => g.id === l.g).side, ms = parseLine(l.m), idx = ms.map((_, i) => i).filter(i => (i % 2 === 0) === (side === 'w') && i > 2), at = pick(idx), c = new Chess(); for (let i = 0; i < at; i++) c.move(ms[i].san);
  return STEPS.find(st, { fen: c.fen(), side, text: `**${l.name}.** They just played ${ms[at - 1].san}. What’s your move?`, sol: [ms[at].san], hint: 'Centre, develop, castle. Which one is next?', why: ms[at].note });
}
