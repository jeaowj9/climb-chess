import { Chess, $, $$, esc, toast, ask, dayKey, pick } from './util.js';
import { S, save, restore, replaceState, reset, did, day, dueCards, dueLines, trimDeck, REVIEW, addMistakes, checkBackup, canUndo, undo, gradeCard, dailyPuzzles, pickPuzzles } from './store.js';
import { sf, maia } from './engine.js';
import { BOTS, botById } from './bots.js';
import { TAGS } from './coach.js';
import { Stage, md, runPuzzle, bankPuzzle, THEMES } from './stage.js';
import { runLesson, runTest, runLine, STEPS, parseLine } from './lesson.js';
import { playBot, review, face } from './game.js';
import { sync, fromPgn } from './cc.js';
import { openNotes } from './notes.js';
import { UNITS } from '../data/lessons.js';
import { LINES, GROUPS } from '../data/openings.js';
const app = $('#app'), tabs = $('#tabs');
const I = { today: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', course: '<path d="M4 20h4v-4h4v-4h4V8h4"/>', play: '<path d="M8 20h8M9 20c0-4 1-6 1-8h4c0 2 1 4 1 8M12 12a3.6 3.6 0 100-7.2A3.6 3.6 0 0012 12z"/>', train: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.4"/>', me: '<path d="M5 20V10M12 20V4M19 20v-7"/>' };
const TABS = [['today', 'Today'], ['course', 'Course'], ['play', 'Play'], ['train', 'Train'], ['me', 'Progress']];
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
const page = (tab, html) => { document.body.classList.remove('staged'); app.innerHTML = `<div class="page">${html}</div>`; tabs.innerHTML = TABS.map(([k, n]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>${n}</a>`).join(''); scrollTo(0, 0); };
const on = (sel, f) => $$(sel, app).forEach(e => e.addEventListener('click', () => f(e.dataset, e)));
const stars = n => `<span class="st" aria-label="${n} of 3 stars">${'★'.repeat(n)}<span>${'★'.repeat(3 - n)}</span></span>`;
const passed = u => S.tests[u.id]?.pass, lkey = (u, l) => u.id + '.' + l.id;
// The order Today follows. It dips into tactics and pawn structure early, then goes through each unit. [unit, first n lessons]
const PATH = [['u1'], ['u2'], ['u4', 4], ['u7', 2], ...UNITS.map(u => [u.id])], RETEST = 4 * 864e5;
const wait = u => Date.now() - (S.tests[u.id]?.at || 0) < RETEST;
function nextLesson() {
  let later = null;
  for (const [id, n] of PATH) {
    const u = UNITS.find(x => x.id === id); if (passed(u)) continue; const l = u.lessons.slice(0, n).find(x => !S.lessons[lkey(u, x)]); if (l) return { u, l };
    // A failed test steps aside for a few days instead of blocking everything after it.
    if (!n) { if (!wait(u)) return { u, test: true }; later ||= { u, test: true }; }
  }
  return later;
}
// Never drops an unfinished game without asking.
async function startBot(o, back) {
  if (S.live && S.live.sans.length > (S.live.preset || 0) + 1) { const n = botById(S.live.bot).name; if (!await ask('You have a game going', `Starting a new one drops your game against ${n}.`, 'Carry on', 'Start new')) S.live = null; else return go('live'); }
  S.live = null; playBot(app, { coach: S.set.coach, rate: S.set.rate, ...o }, back);
}
const nextBot = () => BOTS.find(b => !S.record[b.id]?.[3]) || BOTS[BOTS.length - 1];
const realDay = () => new Date().getDate() % 2 === 1;
const rating = () => S.cc.stats?.rapid || 508;

// ---------------- Today ----------------
function today() {
  const d = day(), nx = nextLesson(), due = Math.min(REVIEW.cards, dueCards().length) + Math.min(REVIEW.lines, dueLines().length), nb = nextBot(), real = realDay(), r = rating(), pct = Math.max(3, Math.min(100, (r - 500) / 5));
  const items = [
    { k: 'review', done: d.review > 0 || !due, t: due ? `Review ${due} ${due === 1 ? 'position' : 'positions'}` : 'Reviews all clear', s: due ? 'Your own misses, back for another try' : 'Mistakes you make will turn up here', m: '5 min' },
    { k: 'lesson', done: d.lesson > 0 || !nx, t: nx ? (nx.test ? `Test: ${nx.u.name}` : nx.l.name) : 'Course complete', s: nx ? nx.u.name : 'Keep reviewing and playing', m: '8 min' },
    real ? { k: 'real', done: d.game > 0, t: 'Play one 10-minute game on chess.com', s: 'Then check it on the My games screen', m: '12 min' } : { k: 'bot', done: d.game > 0, t: `Play ${nb.name}`, s: `${nb.blurb} Practises: ${nb.tests.toLowerCase()}.`, m: '12 min' },
    { k: 'puzzles', done: d.puzzles > 0, t: 'Six puzzles picked for you', s: 'Weighted towards what costs you the most', m: '5 min' } ];
  const now = items.findIndex(x => !x.done), wk = []; for (let i = 6; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); const v = S.days[dayKey(x)]; wk.push(`<span class="${v && (v.lesson || v.game || v.puzzles || v.review) ? 'y' : ''} ${i ? '' : 'n'}"><i></i>${'SMTWTFS'[x.getDay()]}</span>`); }
  const ios = /iPhone|iPad/.test(navigator.userAgent), alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  page('today', `<h1>${now < 0 ? 'Done for today' : 'Today'}</h1><p class="lead">${now < 0 ? 'That’s your 30 minutes. Anything extra is a bonus.' : 'Four things, about 30 minutes.'}</p>
  ${ios && !alone ? `<div class="note"><p><b>Install it before you start.</b></p><p>Tap Share, then <b>Add to Home Screen</b>. Open it from there. That’s what makes it work offline, and your progress is saved in the installed app, not in this browser tab.</p></div>` : ''}
  ${S.live ? `<div class="note"><p><b>You have a game going against ${esc(botById(S.live.bot).name)}.</b></p><button class="btn main wide" data-live>Carry on</button></div>` : ''}
  <div class="climb"><small>${S.cc.stats?.rapid ? 'Your chess.com rapid rating' : 'Rapid rating from your screenshots'}</small><div class="num">${r}</div><div class="track"><i style="width:${pct}%"></i></div><div class="ends"><span>500</span><span>${r >= 1000 ? 'You made it' : `${1000 - r} to go`}</span><span>1000</span></div></div>
  <p class="cap" data-off2 hidden></p>
  <ol class="todo">${items.map((x, i) => `<li class="${x.done ? 'done' : i === now ? 'now' : ''}"><button data-k="${x.k}"><span class="tick">${x.done ? '✓' : i + 1}</span><span class="t"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><span class="m">${x.done ? '' : x.m}</span></button></li>`).join('')}</ol>
  ${now >= 0 ? `<button class="btn main wide go" data-k="${items[now].k}">${now ? 'Next up' : 'Start'}</button>` : ''}
  <h2>This week</h2><div class="week">${wk.join('')}</div>`);
  on('[data-k]', ({ k }) => ({ review: () => go('review'), lesson: () => nx ? go(nx.test ? `test/${nx.u.id}` : `lesson/${nx.u.id}/${nx.l.id}`) : go('course'), bot: () => go('bot/' + nb.id), real: () => go('games'), puzzles: () => go('daily') }[k]()));
  on('[data-live]', () => go('live')); showOffline();
}
// ---------------- Course ----------------
function course() {
  const nx = nextLesson();
  page('course', `<h1>Course</h1><p class="lead">In order of what will gain you points soonest. Already know a unit? Take its test and skip ahead.</p>` + UNITS.map((u, i) => {
    const n = u.lessons.filter(l => S.lessons[lkey(u, l)]).length, p = passed(u), cur = nx?.u === u;
    return `<details class="unit ${p ? 'pass' : cur ? 'cur' : ''}" ${cur ? 'open' : ''}><summary><span class="n">${p ? '✓' : i + 1}</span><span><h3>${esc(u.name)}</h3><small>${esc(u.goal)}. ${n} of ${u.lessons.length} done</small></span></summary><p class="why">${esc(u.why)}</p><ul class="les">${u.lessons.map(l => `<li><button data-l="${u.id}/${l.id}">${esc(l.name)}${stars(S.lessons[lkey(u, l)]?.stars || 0)}</button></li>`).join('')}<li><button class="test" data-t="${u.id}">Unit test<span class="st">${S.tests[u.id] ? (p ? 'Passed' : `Best ${S.tests[u.id].best}`) : ''}</span></button></li></ul></details>`; }).join(''));
  on('[data-l]', ({ l }) => go('lesson/' + l)); on('[data-t]', ({ t }) => go('test/' + t));
}
// ---------------- Play ----------------
function play() {
  const nb = nextBot();
  page('play', `<h1>Play</h1><p class="lead">Nine opponents who make human mistakes. Each has a habit to punish. Your in-app rating is <b>${S.bot}</b>.</p>${S.live ? `<button class="btn main wide" data-live style="margin-bottom:14px">Carry on against ${esc(botById(S.live.bot).name)}</button>` : ''}
  <ul class="bots">${BOTS.map(b => { const r = S.record[b.id] || [0, 0, 0]; return `<li class="${b === nb ? 'rec' : ''}"><button data-b="${b.id}">${face(b, 52)}<span><b>${b.name}</b><small>${esc(b.blurb)}</small></span><span class="lv">${b.level}<small>${r[3] ? 'Beaten' : r[0] + r[1] + r[2] ? `${r[0]}W ${r[1]}D ${r[2]}L` : b === nb ? 'Up next' : ''}</small></span></button></li>`; }).join('')}</ul>
  <p class="cap">Levels are estimates. They haven’t been matched against real chess.com players.</p>
  <h2>Practise a position</h2><button class="btn wide" data-w>Win a winning position</button>`);
  on('[data-b]', ({ b }) => go('bot/' + b)); on('[data-live]', () => go('live')); on('[data-w]', () => go('convert'));
}
const setupState = { side: 'r', clock: 0, start: '' };
function botPage(id) {
  const b = botById(id); if (!b) return go('play'); const seg = (name, opts, v) => `<div class="seg" data-seg="${name}">${opts.map(([k, n]) => `<button data-v="${k}" aria-pressed="${String(k) === String(v)}">${n}</button>`).join('')}</div>`, r = S.record[id] || [0, 0, 0];
  page('play', `<div style="display:flex;gap:16px;align-items:center;margin-bottom:12px">${face(b, 76)}<div><h1 style="font-size:32px">${b.name}</h1><span style="color:var(--dim)">About ${b.level}. ${r[0]} won, ${r[1]} drawn, ${r[2]} lost</span></div></div>
  <p>${esc(b.blurb)}</p><div class="note"><p><b>How to beat ${b.name}.</b> ${esc(b.tip)}</p></div>${S.live ? `<button class="btn wide" data-live>Carry on against ${esc(botById(S.live.bot).name)}</button>` : ''}
  <p class="lab">You play</p>${seg('side', [['w', 'White'], ['r', 'Random'], ['b', 'Black']], setupState.side)}
  <p class="lab">Coach</p>${seg('coach', [['full', 'Stops blunders'], ['light', 'Only disasters'], ['off', 'Off']], S.set.coach)}
  <p class="lab">Rate my moves</p>${seg('rate', [['on', 'After every move'], ['off', 'Off']], S.set.rate || 'on')}
  <p class="lab">Clock</p>${seg('clock', [[0, 'None'], [1, '10 min'], [2, '15 + 10']], S.set.clock)}
  <button class="btn main wide" data-go>Play ${b.name}</button><p class="cap">Using Hint, Undo or Threat means the game won’t change your in-app rating. Taking a move back when the coach warns you still counts, at half value.</p>`); on('[data-live]', () => go('live'));
  $$('.seg', app).forEach(s => s.addEventListener('click', e => { const v = e.target.dataset.v; if (v === undefined) return; $$('button', s).forEach(x => x.setAttribute('aria-pressed', x === e.target)); const k = s.dataset.seg; if (k === 'side') setupState.side = v; else { S.set[k] = k === 'clock' ? +v : v; save(); } }));
  on('[data-go]', () => { const side = setupState.side === 'r' ? pick(['w', 'b']) : setupState.side; startBot({ bot: id, side, clock: [null, [600, 0], [900, 10]][S.set.clock] }, () => go('play')); });
}
// ---------------- Train ----------------
function train() {
  const due = dueCards().length + dueLines().length, themes = ['hangingPiece', 'defend', 'mateIn1', 'mateIn2', 'backRankMate', 'knightFork', 'fork', 'pin', 'skewer', 'discoveredAttack', 'guard', 'smotheredMate', 'endgame'];
  page('train', `<h1>Train</h1><p class="lead">Puzzle level: <b>${S.rating}</b>. It moves with your results and sets how hard the next ones are.</p>
  <ul class="todo">${[['review', `Review deck`, due ? `${due} due now` : `Nothing due. ${S.cards.length} saved for later`], ['daily', 'Six picked for you', 'Mixed, weighted to your weak spots'], ['safe', 'Safe or not?', 'Real moves from real games. Which ones lose something?'], ['loose', 'Spot the loose pieces', 'Train your eyes to see what nobody guards'], ['openings', 'Openings', `${LINES.length} short lines built around your games`]].map(([k, a, b]) => `<li><a class="row" href="#${k}"><span class="t"><b>${a}</b><small>${b}</small></span></a></li>`).join('')}</ul>
  <h2>By theme</h2><ul class="todo">${themes.map(t => { const x = S.themes[t]; return `<li><a class="row" style="min-height:56px" href="#theme/${t}"><span class="t"><b>${THEMES[t][0]}</b></span><span class="m">${x ? `${Math.round(x[1] / x[0] * 100)}% of ${x[0]}` : ''}</span></a></li>`; }).join('')}</ul>`);
}
function openings() {
  page('train', `<h1>Openings</h1><p class="lead">First you see the ideas, then you play it from memory. Each line comes back just before you’d forget it.</p>` + GROUPS.map(g => `<section><h2>${g.name}</h2><p style="margin:0 0 10px;color:var(--dim)">${esc(g.why)}</p><ul class="todo">${LINES.filter(l => l.g === g.id).map(l => { const o = S.openings[l.id]; return `<li class="${o?.box >= 3 ? 'done' : ''}"><a class="row" href="#line/${l.id}"><span class="tick">${o?.box >= 3 ? '✓' : o ? o.box : ''}</span><span class="t"><b>${esc(l.name)}</b><small>${esc(parseLine(l.m).slice(0, 6).map((m, i) => (i % 2 ? '' : i / 2 + 1 + '.') + m.san).join(' '))}</small></span></a></li>`; }).join('')}</ul></section>`).join(''));
}
async function linePage(id) { const l = LINES.find(x => x.id === id); if (!l) return go('openings'); const st = new Stage(app, { title: l.name, onBack: () => go('openings') }); const o = S.openings[id]; await runLine(st, l, !o); if (!st.alive) return; did('lesson', 0); const side = GROUPS.find(g => g.id === l.g).side, b = nextBot(); st.text(`<h2>Try it in a game</h2><p>Start a game against ${b.name} from the end of this line.</p>`); st.foot([{ label: 'Not now', go: () => { st.alive = false; go('openings'); } }, { label: `Play ${b.name}`, kind: 'main', go: () => { st.alive = false; startBot({ bot: b.id, side, clock: null, start: parseLine(l.m).map(m => m.san) }, () => go('openings')); } }]); }
// ---------------- Sessions ----------------
async function session(title, items, run, kind, backTo) {
  const st = new Stage(app, { title, onBack: () => go(backTo) }); let ok = 0, n = 0;
  for (const [i, x] of items.entries()) { st.progress(i / items.length); const r = await run(st, x, i); if (!st.alive) return; n++; if (r) ok++; } st.progress(1); if (n) did(kind);
  st.board.movable = null; st.board.arrows(); st.board.setMarks(); st.text(`<h2 class="good">${ok} of ${n} first time</h2><p>${ok === n ? 'Clean sheet.' : 'The ones you missed come back tomorrow, then at longer gaps until they stick.'}</p>`, 'ok'); await st.next('Done'); go(backTo);
}
async function reviewDeck() {
  trimDeck(); const cards = dueCards().slice(0, REVIEW.cards), lines = dueLines().slice(0, REVIEW.lines).map(id => LINES.find(l => l.id === id)).filter(Boolean); if (!cards.length && !lines.length) { toast('Nothing due. Come back tomorrow.'); return go('train'); }
  await session('Review', [...cards, ...lines], async (st, x) => { if (x.m) return runLine(st, x, false); if (x.step) { const ok = await STEPS[x.step.t](st, x.step, {}); if (st.alive) gradeCard(x, ok); return ok; } const r = await runPuzzle(st, { ...x }, { intro: x.src === 'Your game' ? 'From one of your games. Find the better move.' : 'You missed this one before.' }); gradeCard(x, r.ok); return r.ok; }, 'review', 'today');
}
const daily = async () => session('Picked for you', await dailyPuzzles(6), async (st, p) => (await bankPuzzle(st, p)).ok, 'puzzles', 'today');
const theme = async t => THEMES[t] ? session(THEMES[t][0], await pickPuzzles(t, 8, 400, 1300), async (st, p) => (await bankPuzzle(st, p, { reveal: true })).ok, 'puzzles', 'train') : go('train');
async function single(title, t, arg, backTo) { const st = new Stage(app, { title, onBack: () => go(backTo) }); st.progress(0); await STEPS[t](st, arg, { sub: f => st.progress(f) }); if (!st.alive) return; did('puzzles'); go(backTo); }
// ---------------- My games ----------------
function gamesPage() {
  const all = [...S.cc.games, ...S.games].sort((a, b) => b.at - a.at).slice(0, 40), unrev = S.cc.games.filter(g => !g.reviewed), lost = unrev.find(g => g.score === 0);
  page('me', `<h1>My games</h1><p class="lead">Bring in your rapid games from chess.com. The app finds where each one turned and makes you fix it.</p>
  <div class="card">${S.user ? `<div class="set" style="padding:0 0 12px;border:0"><span>chess.com: <b>${esc(S.user)}</b></span><button class="btn" style="flex:none" data-chg>Change</button></div><div class="field" hidden data-un>` : '<label class="lab" for="un">chess.com username</label><div class="field">'}<input id="un" aria-label="chess.com username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(S.user)}"></div><button class="btn main wide" data-sync>Fetch my games</button><p class="cap">${S.cc.last ? 'Last fetched ' + new Date(S.cc.last).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '. ' : ''}Uses chess.com’s public game list. No password needed. This part needs a connection.</p>
  <details><summary>Paste a game instead</summary><textarea id="pgn" aria-label="PGN text" placeholder="On chess.com: Share, then PGN, then copy"></textarea><button class="btn wide" data-pgn style="margin-top:8px">Add game</button></details></div>
  ${lost ? `<button class="btn main wide" data-g="${esc(lost.id)}">Fix your latest loss</button><p class="cap">Finds where it turned and puts your mistakes into your reviews.</p>` : ''}
  ${unrev.length > 1 ? `<button class="btn wide" data-batch>Check all ${unrev.length} new games for patterns</button><p class="cap" data-bp>Takes roughly 10 seconds a game. Keep the app open.</p>` : ''}
  ${all.length ? `<h2>Recent</h2><ul class="todo">${all.map(g => `<li><button data-g="${esc(g.id)}"><span class="res ${g.score === 1 ? 'w' : g.score === 0 ? 'l' : ''}">${g.score === 1 ? 'W' : g.score === 0 ? 'L' : 'D'}</span><span class="t"><b>${esc(g.bot ? botById(g.bot).name : g.opp + (g.oppElo ? ` (${g.oppElo})` : ''))}</b><small>${g.me === 'w' ? 'White' : 'Black'}${g.opening ? ', ' + esc(g.opening) : ''}</small></span><span class="m">${g.acc ? g.acc + '%' : 'Review'}</span></button></li>`).join('')}</ul>` : ''}`);
  // Kept as it's typed, so a failed fetch or closing the app doesn't lose it.
  $('#un').oninput = e => { S.user = e.target.value.trim(); save(); }; on('[data-chg]', (_, e) => { $('[data-un]').hidden = false; e.remove(); $('#un').focus(); });
  on('[data-sync]', async (_, e) => { S.user = $('#un').value.trim(); save(); e.disabled = true; e.textContent = 'Fetching…'; try { const n = await sync(); toast(n ? `${n} new ${n === 1 ? 'game' : 'games'}` : 'No new rapid games'); gamesPage(); } catch (x) { toast(x.message); e.disabled = false; e.textContent = 'Fetch my games'; } });
  on('[data-pgn]', () => { try { const g = fromPgn($('#pgn').value, S.user); S.cc.games.unshift({ id: 'x' + Date.now(), at: Date.now(), ...g, reviewed: false }); save(); gamesPage(); } catch (x) { toast(/No moves|Only games/.test(x.message) ? x.message : 'That doesn’t look like a PGN.'); } });
  on('[data-g]', ({ g }) => review(app, all.find(x => x.id === g), () => go('games')));
  on('[data-batch]', async (_, e) => { e.disabled = true; const { analyseGame } = await import('./game.js'), { tagMistake } = await import('./store.js'); for (const [i, g] of unrev.entries()) { const p = $('[data-bp]'); if (!p) break; p.textContent = `Checking game ${i + 1} of ${unrev.length}…`; try { const A = await analyseGame(g.sans, g.me, null, 10, () => location.hash === '#games'); if (!A) break; A.notes.forEach(n => tagMistake(n.tag)); addMistakes(g.id, A.notes, g.score === 0 ? 2 : 1); g.reviewed = true; g.acc = A.acc; g.notes = A.notes.slice(0, 12); save(); } catch { toast('The engine stopped. Reopen the app.'); break; } } if (location.hash === '#games') { toast('Done. See Progress for the patterns.'); gamesPage(); } });
}
// ---------------- Progress ----------------
const BASE = [['Hung pieces', '51.1', '45.8', 'b'], ['Checkmates allowed', '11.7', '8.6', 'b'], ['Pins allowed', '4.7', '3.4', 'b'], ['Defending accuracy', '48.8%', '52.1%', 'b'], ['Pawn structure', '46.8%', '51.5%', 'b'], ['Free pieces found', '87.8%', '78.4%', 'g'], ['Pins found', '54.1%', '40%', 'g'], ['Endgame accuracy', '61.5%', '56.6%', 'g']];
const FIX = { hung: 'u1', badtrade: 'u1', missedFree: 'u1', allowedMate: 'u2', missedMate: 'u3', allowedFork: 'u4', missedFork: 'u4', allowedPin: 'u4', tactic: 'u4', allowedTactic: 'u8', plan: 'u7' };
async function me() {
  const tg = Object.entries(S.tags).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = tg[0]?.[1] || 1, tot = UNITS.reduce((a, u) => a + u.lessons.length, 0), done = UNITS.reduce((a, u) => a + u.lessons.filter(l => S.lessons[lkey(u, l)] || passed(u)).length, 0), left = S.cc.games.filter(g => g.left !== null && g.left !== undefined), slow = left.length ? Math.round(left.reduce((a, g) => a + g.left, 0) / left.length / 60 * 10) / 10 : null;
  page('me', `<h1>Progress</h1><p class="lead">${done} of ${tot} lessons, ${S.games.length} bot games, ${S.seen.length} puzzles.</p>
  <button class="btn main wide" data-go="games">My games and chess.com</button>
  <h2>What’s costing you points</h2>${tg.length ? `<div class="bars">${tg.map(([t, n]) => `<div><span>${TAGS[t]}<a href="#course">Unit ${UNITS.findIndex(u => u.id === FIX[t]) + 1}</a></span><i><b style="width:${n / mx * 100}%"></b></i></div>`).join('')}</div><p class="cap">Counted from your bot games and reviewed chess.com games.${slow !== null ? ` You finish your chess.com games with about ${slow} minutes left on average.` : ''}</p>` : '<p class="lead">Play or fetch a few games and this fills in.</p>'}
  <h2>Where you started</h2><div class="card"><table><thead><tr><th>chess.com Insights</th><th>You</th><th>Peers</th></tr></thead><tbody>${BASE.map(r => `<tr><td>${r[0]}</td><td class="${r[3]}">${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table><p class="cap">From your December 2026 screenshots. The first three are per 1,000 moves. When you lose, you typically have 7 of your 10 minutes left. Check Insights again in a month and compare.</p></div>
  <h2>Using your Diamond membership</h2><div class="card"><p><b>Game Review</b> after every real game, then fix the same mistakes here.</p><p><b>Insights</b> once a month, to see whether hung pieces and mates allowed are falling.</p><p><b>Puzzles</b> without a daily limit, if you want more than your six. Go for accuracy, not speed.</p></div>
  <h2>Settings</h2><div class="card"><div class="set"><span>Sound</span><button class="btn" style="flex:none" data-snd>${S.set.sound ? 'On' : 'Off'}</button></div><div class="set"><span data-off>Offline: checking…</span></div><div class="set"><span>Feedback<small>Or hold down anywhere off the board.</small></span><button class="btn" style="flex:none" data-note>Write a note</button></div><div class="set"><span>Backup your progress</span><button class="btn" style="flex:none" data-exp>Save file</button></div><div class="set"><span>Restore a backup</span><button class="btn" style="flex:none" data-imp>Choose file</button></div><div class="set"><span>Start again</span><button class="btn" style="flex:none" data-rst>Reset</button></div>${canUndo() ? '<div class="set"><span>Undo the last restore or reset</span><button class="btn" style="flex:none" data-undo>Undo</button></div>' : ''}<input type="file" id="bk" accept=".json,application/json" hidden></div>
  <p class="cap">Deleting the app from your home screen deletes your progress too. Save a backup first.</p>
  <details><summary>Credits and licences</summary><p class="cap">Bots: Maia-3 by the CSSLab, University of Toronto (AGPL-3.0), converted by maia3-js and compressed for this app. Coach: Stockfish 19 and Stockfish.js (GPL-3.0). Runtime: ONNX Runtime Web (MIT). Rules: chess.js (BSD-2). Puzzles: Lichess open database (CC0). Pieces: RhosGFX (CC0). Full details are in <a href="LICENCES.txt">LICENCES.txt</a>. Not connected with chess.com or Lichess.</p></details>`);
  on('[data-go]', ({ go: g }) => go(g)); on('[data-snd]', (_, e) => { S.set.sound = !S.set.sound; e.textContent = S.set.sound ? 'On' : 'Off'; save(); });
  on('[data-note]', () => openNotes());
  on('[data-exp]', async () => { const f = new File([JSON.stringify({ ...S, saved: Date.now() })], `climb-backup-${dayKey()}.json`, { type: 'application/json' }); try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); });
  on('[data-imp]', () => $('#bk').click()); $('#bk').onchange = async e => { try { const o = JSON.parse(await e.target.files[0].text()), i = checkBackup(o); e.target.value = ''; if (!await ask('Replace your progress?', `This backup${i.saved ? ' from ' + new Date(i.saved).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : ''} has ${i.lessons} lessons and ${i.games} bot games. You have ${Object.keys(S.lessons).length} lessons and ${S.games.length} games now. You can undo this.`, 'Replace')) return; replaceState(o); toast('Progress restored'); me(); } catch (x) { toast(x.message.startsWith('That') ? x.message : 'That file couldn’t be read.'); } };
  on('[data-undo]', () => { undo(); toast('Your earlier progress is back'); me(); });
  let armed = false; on('[data-rst]', (_, e) => { if (!armed) { armed = true; e.textContent = 'Tap again to erase'; return; } reset(); toast('Everything reset'); go('today'); });
  await showOffline();
}
// Shows how the offline download is going, on Today and in Settings.
let saving = null;
async function showOffline() {
  const s = saving ? { n: saving.saving, of: saving.of } : await offline(), el = $('[data-off]'), t = $('[data-off2]');
  const busy = !navigator.serviceWorker?.controller || saving, m = s?.offline ? 'Ready offline ✓' : s ? `Saving for offline: ${s.n} of ${s.of}. Keep the app open.` : 'serviceWorker' in navigator ? 'Offline: getting ready…' : 'Offline: not available in this browser';
  if (el) el.textContent = m; if (t) { t.hidden = !(busy && s && !s.offline); t.textContent = m; }
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.saving) { saving = e.data.saving < e.data.of ? e.data : null; showOffline(); } });
navigator.serviceWorker?.startMessages?.();
export function offline() { return new Promise(r => { const c = navigator.serviceWorker?.controller; if (!c) return r(null); const h = e => { if (e.data?.of && !e.data.saving) { navigator.serviceWorker.removeEventListener('message', h); r(e.data); } }; navigator.serviceWorker.addEventListener('message', h); c.postMessage('status'); setTimeout(() => r(null), 3000); }); }
// ---------------- Router ----------------
async function route() {
  Stage.current?.kill();
  const [p, a, b] = (location.hash.slice(1) || 'today').split('/'); const unit = UNITS.find(u => u.id === a);
  const R = { today, course, play, train, me, openings, games: gamesPage, bot: () => botPage(a), review: reviewDeck, daily, theme: () => theme(a), line: () => linePage(a), safe: () => single('Safe or not?', 'safe', { n: 8 }, 'train'), loose: () => single('Loose pieces', 'loose', { n: 6 }, 'train'), convert: () => single('Win it', 'convert', { n: 1 }, 'play'), live: () => S.live ? playBot(app, { live: S.live }, () => go('play')) : go('play'),
    lesson: () => { const l = unit?.lessons.find(x => x.id === b); return l ? runLesson(app, unit, l, () => go('today')) : go('course'); }, test: () => unit ? runTest(app, unit, () => go('course')) : go('course') };
  try { await (R[p] || today)(); } catch (e) { console.error(e); page('today', `<h1>Something went wrong</h1><p class="lead">Your progress is safe. ${esc(e.message)}</p><button class="btn main wide" data-r>Back to today</button>`); on('[data-r]', () => go('today')); }
}
addEventListener('hashchange', route);
await restore(); navigator.storage?.persist?.().catch(() => {}); route();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  const first = !navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {});
  if (first) navigator.serviceWorker.addEventListener('controllerchange', async () => { const s = await offline(); if (s?.offline) toast('Saved. The app now works offline.'); }, { once: true });
}
