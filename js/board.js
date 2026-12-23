import { Chess, parseBoard, sqIdx, sqName, colorOf, NAME } from './util.js';
const SVGNS = 'http://www.w3.org/2000/svg';
export class Board {
  // opts: fen, side ('w'|'b' at the bottom), movable ('w'|'b'|'turn'|null), onMove({from,to,promotion,san,fen}), onTap(square)
  constructor(el, opts = {}) {
    this.el = el; el.board = this; this.side = opts.side || 'w'; this.movable = opts.movable ?? null; this.onMove = opts.onMove; this.onTap = opts.onTap;
    this.fen = opts.fen || new Chess().fen(); this.marks = {}; this.arrowsList = []; this.last = null; this.sel = null; this.pieces = new Map();
    el.classList.add('board'); el.innerHTML = '<div class="sqs"></div><div class="pcs"></div><svg class="arr" viewBox="0 0 8 8" aria-hidden="true"></svg>';
    this.sqs = el.children[0]; this.pcs = el.children[1]; this.svg = el.children[2];
    el.setAttribute('role', 'img');
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e)); el.addEventListener('pointercancel', () => this.cancelDrag());
    this.drawSquares(); this.sync(false);
  }
  xy(i) { const x = i % 8, y = i >> 3; return this.side === 'w' ? [x, y] : [7 - x, 7 - y]; }
  at(e) { const r = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); if (x < 0 || y < 0 || x > 7 || y > 7) return null; return sqName(this.side === 'w' ? y * 8 + x : (7 - y) * 8 + 7 - x); }
  drawSquares() {
    let h = '';
    for (let v = 0; v < 64; v++) { const i = this.side === 'w' ? v : 63 - v, s = sqName(i), dark = ((i % 8) + (i >> 3)) % 2; h += `<i data-s="${s}" class="${dark ? 'd' : 'l'}">${v % 8 === 0 ? `<b class="rk">${s[1]}</b>` : ''}${v > 55 ? `<b class="fl">${s[0]}</b>` : ''}</i>`; }
    this.sqs.innerHTML = h; this.cell = {}; for (const c of this.sqs.children) this.cell[c.dataset.s] = c;
  }
  place(d, i) { const [x, y] = this.xy(i); d.style.transform = `translate(${x * 100}%,${y * 100}%)`; }
  sync(anim = true) {
    const b = parseBoard(this.fen), next = new Map(), free = new Map(this.pieces), need = [];
    b.forEach((p, i) => { if (!p) return; const o = free.get(i); if (o && o.p === p) { next.set(i, o); free.delete(i); } else need.push([i, p]); });
    for (const [i, p] of need) {
      let k = null; for (const [j, o] of free) if (o.p === p) { k = j; break; }
      let o; if (k !== null) { o = free.get(k); free.delete(k); } else { o = { p, d: document.createElement('div') }; o.d.className = 'pc'; o.d.style.backgroundImage = `url(pieces/${colorOf(p)}${p.toUpperCase()}.svg)`; o.d.style.transition = 'none'; this.place(o.d, i); this.pcs.append(o.d); }
      next.set(i, o);
    }
    for (const o of free.values()) o.d.remove();
    for (const [i, o] of next) { if (!anim) o.d.style.transition = 'none'; else requestAnimationFrame(() => { o.d.style.transition = ''; }); this.place(o.d, i); }
    this.pieces = next; this.paint();
    const t = this.fen.split(' ')[1] === 'w' ? 'White' : 'Black'; const L = { w: [], b: [] };
    b.forEach((p, i) => p && L[colorOf(p)].push(`${NAME[p.toLowerCase()]} ${sqName(i)}`));
    this.el.setAttribute('aria-label', `Chess board. ${t} to move. White: ${L.w.join(', ')}. Black: ${L.b.join(', ')}.`);
  }
  set(fen, { last = null, anim = true } = {}) { this.fen = fen; this.last = last; this.sel = null; this.cancelDrag(); this.badge(); this.sync(anim); }
  // A small round mark on the corner of a square. No arguments clears it.
  badge(s, text, cls = '') { this.bdg?.remove(); this.bdg = null; if (!s) return; const [x, y] = this.xy(sqIdx(s)), d = this.bdg = document.createElement('div'); d.className = 'bdg ' + cls; d.textContent = text; d.setAttribute('aria-hidden', 'true'); d.style.left = Math.min(x + .66, 7.52) * 12.5 + '%'; d.style.top = Math.max(y - .14, 0) * 12.5 + '%'; this.el.append(d); }
  flip(side) { this.side = side; this.drawSquares(); this.sync(false); this.arrows(this.arrowsList); }
  setMarks(m = {}) { this.marks = m; this.paint(); }
  paint() {
    for (const s in this.cell) { const c = this.cell[s].classList; c.toggle('last', !!this.last && this.last.includes(s)); c.toggle('sel', this.sel === s); c.remove('dot', 'cap', 'm-good', 'm-bad', 'm-key', 'chk'); if (this.marks[s]) c.add('m-' + this.marks[s]); }
    if (this.sel) for (const m of this.dests(this.sel)) this.cell[m.to].classList.add(m.captured ? 'cap' : 'dot');
    try { const c = new Chess(this.fen, { skipValidation: true }); if (c.inCheck()) { const k = parseBoard(this.fen).indexOf(c.turn() === 'w' ? 'K' : 'k'); if (k >= 0) this.cell[sqName(k)].classList.add('chk'); } } catch {}
  }
  arrows(list = []) {
    this.arrowsList = list; this.svg.innerHTML = '';
    for (const a of list) {
      const [f, t, col = 'key'] = a; const [x1, y1] = this.xy(sqIdx(f)), [x2, y2] = this.xy(sqIdx(t)); const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const sx = x1 + .5 + ux * .3, sy = y1 + .5 + uy * .3, ex = x2 + .5 - ux * .12, ey = y2 + .5 - uy * .12, bx = ex - ux * .34, by = ey - uy * .34;
      const g = document.createElementNS(SVGNS, 'path'); g.setAttribute('d', `M${sx - uy * .075} ${sy + ux * .075}L${bx - uy * .075} ${by + ux * .075}L${bx - uy * .2} ${by + ux * .2}L${ex} ${ey}L${bx + uy * .2} ${by - ux * .2}L${bx + uy * .075} ${by - ux * .075}L${sx + uy * .075} ${sy - ux * .075}Z`); g.setAttribute('class', 'a-' + col); this.svg.append(g);
    }
  }
  canMove() { if (!this.movable) return false; const t = this.fen.split(' ')[1]; return this.movable === 'turn' || this.movable === t; }
  dests(s) { try { return new Chess(this.fen, { skipValidation: true }).moves({ square: s, verbose: true }); } catch { return []; } }
  own(s) { const p = parseBoard(this.fen)[sqIdx(s)]; return p && colorOf(p) === this.fen.split(' ')[1]; }
  down(e) {
    if (e.button) return; const s = this.at(e); if (!s) return;
    if (this.onTap && !this.movable) { e.preventDefault(); this.onTap(s); return; }
    if (!this.canMove() || this.promo) return; e.preventDefault();
    if (this.sel && this.sel !== s && !this.own(s)) { const ok = this.dests(this.sel).some(m => m.to === s); if (ok) return this.try(this.sel, s, true); this.sel = null; return this.paint(); }
    if (this.own(s)) { this.wasSel = this.sel === s; this.sel = s; this.paint(); const o = this.pieces.get(sqIdx(s)); this.drag = { o, s, id: e.pointerId, x: e.clientX, y: e.clientY, on: false }; try { this.el.setPointerCapture(e.pointerId); } catch {} }
  }
  move(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
    d.on = true; const r = this.el.getBoundingClientRect(), c = r.width / 8; d.o.d.classList.add('drag');
    d.o.d.style.transform = `translate(${e.clientX - r.left - c / 2}px,${e.clientY - r.top - c / 2 - (e.pointerType === 'touch' ? c * .55 : 0)}px) scale(${e.pointerType === 'touch' ? 1.5 : 1.1})`;
    const h = this.at(e); if (h !== d.h) { if (d.h) this.cell[d.h].classList.remove('hov'); if (h) this.cell[h].classList.add('hov'); d.h = h; }
  }
  up(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return; const s = this.at(e), on = d.on; this.cancelDrag();
    if (on) { if (s && s !== d.s && this.dests(d.s).some(m => m.to === s)) this.try(d.s, s, false); }
    else if (this.wasSel) { this.sel = null; this.paint(); }
  }
  cancelDrag() { const d = this.drag; if (!d) return; this.drag = null; if (d.h) this.cell[d.h].classList.remove('hov'); d.o.d.classList.remove('drag'); for (const [i, o] of this.pieces) if (o === d.o) this.place(o.d, i); }
  async try(from, to, anim) {
    const ms = this.dests(from).filter(m => m.to === to); let promotion;
    if (ms[0].promotion) { promotion = await this.askPromo(to, ms[0].color); if (!promotion) { this.sel = null; return this.paint(); } }
    const c = new Chess(this.fen, { skipValidation: true }), before = this.fen, m = c.move({ from, to, promotion });
    this.set(c.fen(), { last: [from, to], anim }); this.onMove?.({ from, to, promotion, san: m.san, uci: m.lan, captured: m.captured, before, fen: c.fen() });
  }
  askPromo(to, color) {
    return new Promise(res => {
      const p = this.promo = document.createElement('div'); p.className = 'promo'; p.innerHTML = '<div>' + ['q', 'n', 'r', 'b'].map(x => `<button data-p="${x}" aria-label="Promote to ${NAME[x]}" style="background-image:url(pieces/${color}${x.toUpperCase()}.svg)"></button>`).join('') + '</div>';
      const done = v => { p.remove(); this.promo = null; res(v); };
      p.addEventListener('pointerdown', e => e.stopPropagation()); p.addEventListener('click', e => done(e.target.dataset.p)); this.el.append(p);
    });
  }
}
