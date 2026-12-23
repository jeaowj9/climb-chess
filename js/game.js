import { Chess, esc, sleep, uciMove, other, sound, winPct, sanLine, pick, parseBoard, sqIdx, NAME, dayKey, numbered } from './util.js';
import { S, save, did, addCard, rate, tagMistake } from './store.js';
import { sf, botMove } from './engine.js';
import { explain, NUDGE, TAGS, planHint } from './coach.js';
import { botById, BOTS } from './bots.js';
import { Stage, md, sideName } from './stage.js';
export const face = (b, s = 44) => `<span class="face" style="--c:${b.color};--s:${s}px"><img src="pieces/w${{ pip: 'P', marge: 'Q', tariq: 'R', dot: 'N', bruno: 'B', ines: 'R', callum: 'P', wren: 'B', magda: 'K' }[b.id]}.svg" alt=""></span>`;
const clk = s => { s = Math.max(0, s); return s < 20 ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const POOR = r => ['mistake', 'blunder'].includes(r.grade);

export async function playBot(root, o, onExit) {
  // o: {bot, side, clock:[base,inc]|null, coach, start:[san], live}
  const L = o.live || { bot: o.bot, side: o.side, coach: o.coach, clock: o.clock, sans: o.start || [], notes: {}, assisted: false, t: o.clock ? [o.clock[0], o.clock[0]] : null, at: Date.now(), preset: (o.start || []).length };
  const bot = botById(L.bot), me = L.side, c = new Chess(), fens = [c.fen()]; for (const s of L.sans) { c.move(s); fens.push(c.fen()); }
  const st = new Stage(root, { title: bot.name, onBack: () => { stopClock(); onExit(); } }), b = st.board; b.side = me; b.drawSquares(); b.movable = null; b.set(c.fen(), { anim: false });
  let over = false, pre = null, tick = null, t0 = 0, warned = false; const hot = () => { S.live = over ? null : L; save(); };
  const bar = () => { const w = c.turn() === 'w'; st.top.innerHTML = `<div class="who">${face(bot, 32)}<b>${bot.name}</b><small>about ${bot.level}</small>${L.t ? `<time class="${c.turn() !== me && !over ? 'on' : ''}">${clk(L.t[1])}</time>` : ''}</div>`; st.bot.innerHTML = L.t ? `<div class="who"><b>You</b><time class="${c.turn() === me && !over ? 'on' : ''}">${clk(L.t[0])}</time></div>` : ''; };
  const stopClock = () => { clearInterval(tick); tick = null; if (L.t && t0) { L.t[0] -= (performance.now() - t0) / 1000; t0 = 0; } };
  const startClock = () => { if (!L.t || over) return; t0 = performance.now(); tick = setInterval(() => { if (!st.alive) return clearInterval(tick); const left = L.t[0] - (performance.now() - t0) / 1000, el = st.bot.querySelector('time'); if (el) { el.textContent = clk(left); el.classList.toggle('low', left < 30); } if (left <= 0) { stopClock(); L.t[0] = 0; finish(0, 'You ran out of time'); } }, 100); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && st.alive) hot(); });
  const log = () => L.sans.length ? `<p class="line">${esc(numbered(new Chess().fen(), L.sans).split(' ').slice(-18).join(' '))}</p>` : '';
  const idle = msg => {
    st.text((msg || (L.sans.length < 2 ? `<p class="say">${esc(bot.tip)}</p>` : '')) + log());
    st.foot([{ label: 'Resign', go: resign }, { label: 'Take back', disabled: L.sans.length - L.preset < 2, go: takeback }, { label: 'Threat', go: threat }]);
  };
  const resign = () => { st.text('<h2>Resign?</h2><p>Players at this level often give the game back. There may still be chances.</p>'); st.foot([{ label: 'Resign', go: () => finish(0, 'You resigned') }, { label: 'Keep playing', kind: 'main', go: () => idle() }]); };
  const undo = n => { for (let i = 0; i < n; i++) { c.undo(); L.sans.pop(); fens.pop(); delete L.notes[L.sans.length]; } b.arrows(); b.setMarks(); b.set(c.fen()); };
  const takeback = () => { if (c.turn() !== me) return; L.assisted = true; stopClock(); undo(2); myTurn(); };
  const threat = async () => {
    if (c.turn() !== me) return; if (c.inCheck()) return idle('<p class="hint">You’re in check. Deal with that first.</p>'); L.assisted = true;
    const p = c.fen().split(' '); p[1] = other(me); p[3] = '-'; try { const f = p.join(' '); new Chess(f); const r = await sf.analyse(f, { depth: 10, movetime: 500 }); if (!st.alive || c.turn() !== me) return; const l = r.lines[0], now = -(pre && (await pre)?.lines[0]?.cp || 0), san = sanLine(f, [r.best])[0]; b.arrows([[r.best.slice(0, 2), r.best.slice(2, 4), 'bad']]); idle(l.cp - now > 90 || l.mate > 0 ? `<p class="hint bad">If you did nothing, they’d play <b>${esc(san)}</b>. Make sure your move deals with it.</p>` : `<p class="hint">No real threat. They’d like ${esc(san)}. Use the time to improve a piece.</p>`); } catch { idle('<p class="hint">No threat to show here.</p>'); }
  };
  const ended = () => { if (c.isCheckmate()) { finish(c.turn() === me ? 0 : 1, 'Checkmate'); return true; } if (c.isStalemate()) { finish(.5, 'Stalemate'); return true; } if (c.isInsufficientMaterial()) { finish(.5, 'Not enough pieces left to mate'); return true; } if (c.isThreefoldRepetition()) { finish(.5, 'Same position three times'); return true; } if (c.isDraw()) { finish(.5, 'Fifty moves without progress'); return true; } return false; };
  const myTurn = msg => { hot(); bar(); idle(msg); b.movable = me; pre = L.coach !== 'off' ? sf.analyse(c.fen(), { depth: 13, movetime: 900 }).catch(() => null) : null; startClock(); };
  b.onMove = async mv => {
    stopClock(); b.movable = null; b.arrows(); if (over) return; const before = c.fen(), idx = L.sans.length; c.move(uciMove(mv.uci)); L.sans.push(mv.san); fens.push(c.fen()); sound(mv.captured ? 'capture' : 'move', S.set.sound); if (L.t) L.t[0] += L.clock[1]; bar();
    if (ended()) return;
    if (pre) {
      st.foot([]); const [x, y] = [await pre, await sf.analyse(c.fen(), { depth: 13, movetime: 900 }).catch(() => null)]; if (!st.alive || over) return;
      if (x && y) {
        const e = explain(before, mv.uci, x.lines[0], y.lines[0]); if (POOR(e) || e.grade === 'inaccuracy') L.notes[idx] = { tag: e.tag, text: e.text, drop: e.drop, fen: before, uci: mv.uci, best: e.best.slice(0, 5), reply: e.reply.slice(0, 3) };
        const alarm = L.coach === 'full' ? e.drop >= 13 && e.tag !== 'plan' || e.drop >= 25 : (e.tag === 'hung' || e.tag === 'allowedMate') && e.drop >= 13;
        if (alarm) return interrupt(e, mv);
      }
    }
    theirTurn();
  };
  const interrupt = (e, mv) => {
    sound('bad', S.set.sound); b.setMarks({ [mv.to]: 'bad' }); st.text(`<h2 class="badt">Before that’s final</h2><p>${esc(NUDGE[e.tag] || NUDGE.plan)}</p>`, 'warn');
    const btns = shown => st.foot([!shown && { label: 'Show me', go: () => { b.arrows(e.arrows); st.text(`<h2 class="badt">${esc(TAGS[e.tag])}</h2><p>${esc(e.text)}</p>`, 'warn'); btns(true); } }, { label: 'Play it anyway', go: () => { b.setMarks(); b.arrows(); theirTurn(); } }, { label: 'Take it back', kind: 'main', go: () => { L.assisted = true; const n = L.notes[L.sans.length - 1]; if (n) (L.caught ||= []).push(n); undo(1); myTurn(`<p class="hint">Look again. ${esc({ hung: 'Every piece safe after the move?', allowedMate: 'Your king first.', missedFree: 'What’s loose?' }[e.tag] || 'Checks, captures, threats.')}</p>`); } }]); btns(false);
  };
  const theirTurn = async () => {
    b.setMarks(); b.arrows(); bar(); st.text(`<p class="say think">${esc(bot.name)} is thinking…</p>` + log()); st.foot([]); hot();
    let r; try { r = await botMove(bot, fens, L.sans); } catch { st.text('<h2>The bot couldn’t move</h2><p>Your game is saved. Go back and open it again.</p>'); return; } if (!st.alive || over) return;
    if (r.fallback && !warned) { warned = true; }
    await sleep(r.think); if (!st.alive || over) return;
    const m = c.move(uciMove(r.uci)); L.sans.push(m.san); fens.push(c.fen()); if (L.t) { L.t[1] -= Math.min(L.t[1] * .5, r.think / 1000 * (3 + Math.random() * 5)); L.t[1] += L.clock[1]; }
    b.set(c.fen(), { last: [m.from, m.to] }); sound(m.captured ? 'capture' : 'move', S.set.sound); if (ended()) return; myTurn();
  };
  const finish = async (score, how) => {
    if (over) return; over = true; stopClock(); b.movable = null; b.arrows(); hot(); bar(); const old = S.bot; if (!L.assisted) S.bot = Math.max(300, rate(S.bot, bot.level, score, S.games.length < 10 ? 40 : 24));
    const rec = (S.record[bot.id] ||= [0, 0, 0]); rec[score === 1 ? 0 : score === .5 ? 1 : 2]++; if (score === 1 && !L.assisted) rec[3] = 1;
    const g = { id: 'g' + L.at, bot: bot.id, me, score, how, sans: L.sans, at: Date.now(), notes: Object.values(L.notes).filter(n => n.drop >= 12), assisted: L.assisted, caught: (L.caught || []).length, reviewed: false }; S.games.unshift(g); S.games.length = Math.min(S.games.length, 40); did('game'); g.notes.forEach(n => tagMistake(n.tag)); (L.caught || []).forEach(n => tagMistake(n.tag, .5)); save();
    sound(score === 1 ? 'win' : 'bad', S.set.sound); const d = S.bot - old, head = score === 1 ? 'You won' : score === .5 ? 'Draw' : 'You lost';
    st.text(`<h2 class="${score === 1 ? 'good' : ''}">${head}. ${esc(how)}</h2><p>${L.assisted ? 'You used some help, so your in-app rating stays at ' + S.bot + '.' : `In-app rating: <b>${S.bot}</b> (${d >= 0 ? '+' : '−'}${Math.abs(d)})`}</p>${score === 1 && !L.assisted && BOTS[BOTS.indexOf(bot) + 1] ? `<p>${BOTS[BOTS.indexOf(bot) + 1].name} is next on the ladder.</p>` : ''}<p>Now find the moment it turned. That’s where the points are.</p>`, score === 1 ? 'ok' : '');
    st.foot([{ label: 'Leave', go: () => { st.alive = false; onExit(); } }, { label: 'Review game', kind: 'main', go: () => { st.alive = false; review(root, g, onExit); } }]);
  };
  if (c.turn() === me) myTurn(); else { bar(); theirTurn(); }
}

// Score every position in a game. Returns per-ply eval (White's view) and the learner's notable moves.
export async function analyseGame(sans, me, onp, depth = 11, alive = () => true, startFen) {
  const c = new Chess(startFen), fens = [c.fen()], ucis = []; for (const s of sans) { ucis.push(c.move(s).lan); fens.push(c.fen()); }
  const R = []; for (const [i, f] of fens.entries()) { if (!alive()) return null; R.push((await sf.analyse(f, { depth, movetime: 450 })).lines[0]); onp?.((i + 1) / fens.length); }
  const evals = fens.map((f, i) => (f.split(' ')[1] === 'w' ? 1 : -1) * R[i].cp), notes = [], mine = [];
  for (let i = 0; i < ucis.length; i++) { if (fens[i].split(' ')[1] !== me || !R[i].pv[0]) continue; const e = explain(fens[i], ucis[i], R[i], R[i + 1]); mine.push(e.drop); if (e.drop >= 12) notes.push({ ply: i, tag: e.tag, text: e.text, drop: e.drop, fen: fens[i], uci: ucis[i], best: e.best.slice(0, 5), reply: e.reply.slice(0, 3) }); }
  const avg = mine.reduce((a, b) => a + b, 0) / (mine.length || 1); return { evals, notes, acc: Math.round(Math.max(0, Math.min(100, 103.17 * Math.exp(-0.04354 * avg) - 3.17))), fens, ucis };
}
const graph = (ev, notes) => { const n = Math.max(1, ev.length - 1), y = v => 60 - winPct(v) * .6; return `<svg class="graph" viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label="Who was winning, move by move"><rect width="300" height="60" class="g-b"/><path class="g-w" d="M0 60${ev.map((v, i) => `L${(i / n * 300).toFixed(1)} ${y(v).toFixed(1)}`).join('')}L300 60Z"/><path class="g-m" d="M0 30H300"/>${notes.map(k => `<path class="g-x" d="M${(k.ply + 1) / n * 300} 0V60"/>`).join('')}</svg>`; };
export async function review(root, g, onExit) {
  const st = new Stage(root, { title: 'Review', onBack: onExit }), b = st.board; b.side = g.me; b.drawSquares(); b.set(new Chess().fen(), { anim: false });
  st.text('<h2>Looking through your game</h2><p data-p>0%</p>'); st.foot([]); let A; try { A = await analyseGame(g.sans, g.me, p => { st.progress(p); const e = st.panel.querySelector('[data-p]'); if (e) e.textContent = Math.round(p * 100) + '%'; }, 11, () => st.alive); } catch { st.text('<h2>The engine stopped</h2><p>Close the app and open it again.</p>'); return; } if (!A || !st.alive) return;
  if (!g.reviewed) { if (!g.bot) A.notes.forEach(n => tagMistake(n.tag)); g.reviewed = true; g.acc = A.acc; g.notes = A.notes.slice(0, 12); save(); }
  st.progress(null); const key = A.notes.slice().sort((a, b) => b.drop - a.drop).slice(0, 3).sort((a, b) => a.ply - b.ply);
  st.text(`<h2>${A.acc}% accuracy</h2>${graph(A.evals, key)}<p>${key.length ? `${A.notes.length === 1 ? 'One move' : A.notes.length + ' moves'} cost you real ground. ${key.length > 1 ? `Let’s fix the biggest ${key.length}.` : 'Let’s fix it.'}` : 'No serious mistakes. That’s the kind of game that gains points.'}</p><p class="cap">White’s share is the light part. Lines mark your key mistakes.</p>`);
  if (!key.length) { await st.next('Done'); return onExit(); } await st.next('Show the first one');
  for (const [i, k] of key.entries()) {
    st.progress(i / key.length); const played = sanLine(k.fen, [k.uci])[0], num = k.fen.split(' ')[5]; b.movable = null; b.arrows(); b.setMarks(); b.set(k.fen); await sleep(350); b.arrows([[k.uci.slice(0, 2), k.uci.slice(2, 4), 'bad']]);
    const ask = `<h2>Move ${num}: you played ${esc(played)}</h2><p><span class="tag">${esc(TAGS[k.tag])}</span></p><p>What should you have played?</p>`; st.text(ask);
    await new Promise(res => {
      let miss = 0; const reveal = found => { b.movable = null; const u = k.best[0]; b.set(k.fen); b.arrows([[u.slice(0, 2), u.slice(2, 4), 'good']]); sound('good', S.set.sound); st.text(`<h2 class="good">${found ? 'Yes: ' : 'Best was '}${esc(sanLine(k.fen, [u])[0])}</h2><p>${esc(k.text)}</p><p class="line">${esc(numbered(k.fen, sanLine(k.fen, k.best, 5)))}</p><p class="hint">Saved to your reviews. You’ll see it again tomorrow.</p>`, 'ok'); addCard({ id: 'm' + g.id + k.ply, fen: k.fen, moves: [k.best[0]], direct: true, themes: 'endgame', note: k.text, src: 'Your game' }); res(); };
      const foot = () => st.foot([{ label: 'Show me', go: () => reveal(false) }]); b.onMove = async mv => { b.arrows(); b.movable = null; let ok = mv.uci === k.best[0]; if (!ok) { try { const x = await sf.analyse(k.fen, { depth: 12, movetime: 600 }), y = await sf.analyse(mv.fen, { depth: 12, movetime: 600 }); ok = winPct(x.lines[0].cp) - winPct(-y.lines[0].cp) < 5; } catch {} } if (!st.alive) return; if (ok) return reveal(true); miss++; sound('bad', S.set.sound); b.setMarks({ [mv.to]: 'bad' }); await sleep(600); b.setMarks(); b.set(k.fen); st.text(ask + `<p class="hint bad">Not ${esc(mv.san)}. ${miss > 1 ? esc(planHint(k.fen, k.best[0])) : 'Checks, captures, threats.'}</p>`); if (miss > 1) b.setMarks({ [k.best[0].slice(0, 2)]: 'key' }); b.movable = 'turn'; }; b.movable = 'turn'; foot();
    });
    await st.next(i === key.length - 1 ? 'Finish' : 'Next one'); if (!st.alive) return;
  }
  onExit();
}
