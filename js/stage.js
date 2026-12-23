import { Board } from './board.js';
import { Chess, $, esc, winPct, sleep, uciMove, other, sound, parseBoard, sqIdx, NAME, sanLine, numbered } from './util.js';
import { S, puzzleResult, addCard, TAG_THEME } from './store.js';
import { sf } from './engine.js';
import { explain } from './coach.js';
export function md(t) {
  const out = []; let ol = null;
  for (const l of esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n')) { const m = l.match(/^\d+\. (.*)/); if (m) { (ol ||= []).push(`<li>${m[1]}</li>`); continue; } if (ol) { out.push(`<ol>${ol.join('')}</ol>`); ol = null; } if (l.trim()) out.push(`<p>${l}</p>`); }
  if (ol) out.push(`<ol>${ol.join('')}</ol>`); return out.join('');
}
export const back = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
// A full-screen board with a text panel and a row of buttons.
export class Stage {
  constructor(root, { title, onBack }) {
    Stage.current?.kill(); Stage.current = this; this.alive = true; this.bye = [];
    root.innerHTML = `<section class="stage"><header class="sthead"><button class="ico" data-back aria-label="Back">${back}</button><div class="stt"><h1></h1><div class="bar"><i></i></div></div></header><div class="stbody"><div class="bwrap"><div class="top"></div><div class="bd"></div><div class="bot"></div></div><div class="side"><div class="panel" aria-live="polite"></div><div class="foot"></div></div></div></section>`;
    this.root = root.firstElementChild; this.h1 = $('h1', this.root); this.h1.textContent = title; this.barEl = $('.bar i', this.root); this.panel = $('.panel', this.root); this.footEl = $('.foot', this.root); this.top = $('.top', this.root); this.bot = $('.bot', this.root);
    this.board = new Board($('.bd', this.root)); $('[data-back]', this.root).onclick = () => { this.alive = false; onBack(); };
    this.progress(null); document.body.classList.add('staged');
  }
  // Stops everything on this screen. Called when another screen opens, including by swiping back.
  kill() { this.alive = false; const f = this.bye; this.bye = []; f.forEach(x => x()); if (Stage.current === this) Stage.current = null; }
  progress(f) { this.barEl.parentElement.hidden = f === null; this.barEl.style.width = (f || 0) * 100 + '%'; }
  text(html, cls = '') { this.panel.className = 'panel ' + cls; this.panel.innerHTML = html; this.panel.scrollTop = 0; }
  foot(btns) { this.footEl.innerHTML = ''; for (const b of btns.filter(Boolean)) { const e = document.createElement('button'); e.className = 'btn ' + (b.kind || ''); e.textContent = b.label; if (b.disabled) e.disabled = true; if (b.aria) e.setAttribute('aria-label', b.aria); e.onclick = () => b.go(e); this.footEl.append(e); } }
  // Resolves when the learner presses the main button.
  next(label = 'Continue', extra = []) { return new Promise(r => this.foot([...extra, { label, kind: 'main', go: () => r() }])); }
}
export const THEMES = {
  hangingPiece: ['Free piece', 'Something isn’t guarded properly. Which piece?', 'It wasn’t guarded well enough. Check for loose pieces before anything else.'],
  knightFork: ['Knight fork', 'Look at where each knight can jump. Can one jump hit two things?', 'One knight, two targets. They can only save one.'],
  fork: ['Fork', 'Can one move attack two things at once?', 'Two targets, one move. They can only save one.'],
  pin: ['Pin', 'Which piece can’t move because of what’s behind it?', 'A pinned piece can’t run, and it can’t guard either.'],
  skewer: ['Skewer', 'Line up two pieces. The front one has to move.', 'The front piece moves and you take the one behind.'],
  discoveredAttack: ['Discovered attack', 'Which of your pieces is standing in front of another?', 'Moving one piece let another one do the damage.'],
  guard: ['Remove the guard', 'What’s protecting the thing you want? Deal with that first.', 'Once the guard was gone or dragged away, the rest fell.'],
  defend: ['Defend', 'Something bad is coming. Find the move that stops it, or hits back.', 'Good defence is a skill. You found the move that held it together.'],
  trappedPiece: ['Trapped piece', 'Which of their pieces has no safe square?', 'It had nowhere to go.'],
  smotheredMate: ['Smothered mate', 'Their king is boxed in by its own pieces.', 'The king had no air at all.'],
  backRankMate: ['Back rank', 'Is their king stuck behind its own pawns?', 'No escape square, so one check on the last rank ends it.'],
  mateIn1: ['Mate in one', 'Look at every check.', 'Checkmate. Always look at the checks first.'],
  mateIn2: ['Mate in two', 'Start with the check that leaves them the fewest answers.', 'A forcing first move, then the finish.'],
  mateIn3: ['Mate in three', 'Keep giving checks that limit the king.', 'Every move was forcing.'],
  mate: ['Checkmate', 'Look at every check.', 'Forcing moves win.'],
  advancedPawn: ['Passed pawn', 'How close is that pawn to becoming a queen?', 'A pawn near the end is worth a lot.'],
  endgame: ['Endgame', 'Checks and captures first, then your most active move.', 'Simple and accurate.'],
};
const OWN = ['Your game', 'Checks and captures first. If there are none, which piece is doing the least?', 'A better move than the one you played.'];
const ORDER = Object.keys(THEMES);
export const themeOf = s => { const t = s.split(' '); return ORDER.find(k => t.includes(k)) || 'endgame'; };
export const sideName = c => (c === 'w' ? 'White' : 'Black');

// Run one puzzle. job: {fen, moves[], direct, rating, themes, note}. direct = learner moves first.
// Resolves {ok, first}. ok is true only when solved first time with no strong hint.
export async function runPuzzle(st, job, { reveal = false, intro = '' } = {}) {
  const b = st.board, c = new Chess(job.fen); let i = 0, clean = true, hints = 0, tries = 0;
  const me = job.direct ? c.turn() : other(c.turn()), th = themeOf(job.themes || 'endgame'), own = job.src === 'Your game', info = own ? THEMES[TAG_THEME[job.tag]] || OWN : THEMES[th];
  b.movable = null; b.side = me; b.drawSquares(); b.arrows(); b.setMarks(); b.set(c.fen(), { anim: false });
  const ask = `<h2>${sideName(me)} to move</h2><p>${reveal ? `<span class="tag">${info[0]}</span> ` : ''}${intro || 'Find the best move.'}</p>`;
  st.text(ask); st.foot([]);
  if (!job.direct) { await sleep(550); if (!st.alive) return new Promise(() => {}); const m = c.move(uciMove(job.moves[i++])); b.set(c.fen(), { last: [m.from, m.to] }); sound('move', S.set.sound); }
  return new Promise(res => {
    const finish = async (also = '') => {
      b.movable = null; const ok = clean; sound('good', S.set.sound);
      st.text(`<h2 class="good">${ok ? 'Right first time' : 'Got there'}</h2><p>${esc(also || job.note || info[2])}</p><p class="line">${esc(numbered(job.fen, sanLine(job.fen, job.moves, 9)))}</p>`, 'ok');
      await st.next('Next'); res({ ok });
    };
    const foot = () => st.foot([{ label: hints === 0 ? 'Hint' : hints === 1 ? 'Which piece?' : 'Show move', go: hint }]);
    const hint = () => {
      hints++; const u = job.moves[i];
      if (hints === 1) st.text(ask + `<p class="hint">${esc(info[1])}</p>`);
      else if (hints === 2) { clean = false; b.setMarks({ [u.slice(0, 2)]: 'key' }); st.text(ask + `<p class="hint">Move your ${NAME[parseBoard(c.fen())[sqIdx(u.slice(0, 2))].toLowerCase()]} on ${u.slice(0, 2)}.</p>`); }
      else { b.arrows([[u.slice(0, 2), u.slice(2, 4), 'good']]); }
      foot();
    };
    b.onMove = async mv => {
      const want = job.moves[i], d = new Chess(mv.fen); let right = mv.uci === want || d.isCheckmate(), also = ''; b.setMarks(); b.arrows();
      // In your own games, and when stopping a threat, several moves can be good, so anything about as strong as the engine's choice counts.
      if (!right && (own || job.open) && job.moves.length === 1) { b.movable = null; st.text(ask + '<p class="hint">Checking that…</p>'); try { const x = await sf.analyse(c.fen(), { depth: 12, movetime: 600 }), y = await sf.analyse(mv.fen, { depth: 12, movetime: 600 }); right = winPct(x.lines[0].cp) - winPct(-y.lines[0].cp) < (own ? 5 : 8); } catch {} if (!st.alive) return; if (right) also = `${mv.san} works too. The engine’s first choice was ${sanLine(job.fen, [want])[0]}. `; }
      if (right) {
        c.move(uciMove(mv.uci)); i++; sound(mv.captured ? 'capture' : 'move', S.set.sound); b.setMarks({ [mv.to]: 'good' }); hints = Math.min(hints, 0);
        if (i >= job.moves.length || d.isCheckmate()) return finish(also);
        b.movable = null; await sleep(420); if (!st.alive) return; const m = c.move(uciMove(job.moves[i++])); b.set(c.fen(), { last: [m.from, m.to] }); b.setMarks(); sound(m.captured ? 'capture' : 'move', S.set.sound); b.movable = me; st.text(ask + '<p class="hint">Good. Keep going.</p>'); foot();
      } else {
        clean = false; tries++; const fen = c.fen(); b.movable = null; b.setMarks({ [mv.to]: 'bad' }); sound('bad', S.set.sound); st.text(ask + `<p class="hint bad">${esc(mv.san)} isn’t it. Checking why…</p>`);
        let why = ''; try { const [bst, rep] = [await sf.analyse(fen, { depth: 10, movetime: 500 }), await sf.analyse(mv.fen, { depth: 10, movetime: 500 })]; const e = explain(fen, mv.uci, bst.lines[0], rep.lines[0]); if (['allowedMate', 'hung', 'badtrade', 'allowedFork', 'allowedPin', 'allowedTactic'].includes(e.tag) && e.text) { why = e.text; if (rep.best) b.arrows([[rep.best.slice(0, 2), rep.best.slice(2, 4), 'bad']]); } } catch {}
        if (!st.alive) return; if (why) await sleep(500); st.text(ask + `<p class="hint bad">${esc(why || `${mv.san} doesn’t win enough. There’s something stronger.`)}</p>`);
        await sleep(why ? 1100 : 350); if (!st.alive) return; b.set(fen); b.setMarks(); b.movable = me; foot();
      }
    };
    b.movable = me; foot();
  });
}
export const fromPz = p => ({ id: p[0], fen: p[1], moves: p[2].split(' '), rating: p[3], themes: p[4], direct: p[0].startsWith('D!'), open: p[0].startsWith('D!') }); // D! = stop the threat: you move first, and any move that holds counts
// Puzzle from the bank: rated, and missed ones go into the review deck.
export async function bankPuzzle(st, p, o) {
  const r = await runPuzzle(st, fromPz(p), o); puzzleResult(p, r.ok); if (!r.ok) addCard({ id: 'p' + p[0], fen: p[1], moves: p[2].split(' '), themes: p[4], direct: p[0].startsWith('D!'), open: p[0].startsWith('D!'), src: 'Puzzle' }); return r;
}
