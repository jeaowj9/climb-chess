// Hold down anywhere off the board to write a note about the app. Notes stay on this device until they're sent.
// Send opens a filled-in issue on the repository this site is served from. The page holds no key, so GitHub's own Submit button does the posting.
import { $, esc, toast, numbered, Chess } from './util.js';
import { S, save } from './store.js';
const [HOST, PATH] = [location.hostname, location.pathname.split('/')[1]], REPO = HOST.endsWith('.github.io') && PATH ? `https://github.com/${HOST.split('.')[0]}/${PATH}` : null, URLMAX = 7500;
const HOLD = 550, SLIP = 10, errs = []; let draft = '', dlg = null;
addEventListener('error', e => { errs.push(e.message); errs.splice(0, errs.length - 3); });
addEventListener('unhandledrejection', e => { errs.push(String(e.reason?.message || e.reason)); errs.splice(0, errs.length - 3); });
// What was on screen, so a note makes sense later without a screenshot.
function context() {
  const bd = $('.bd')?.board, title = $('#app h1')?.textContent || '', text = $('.panel')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 220), h = location.hash.slice(1) || 'today';
  const sans = bd && S.live && /^(bot|live)/.test(h) ? numbered(new Chess().fen(), S.live.sans) : '';
  return { at: new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }), where: `${title} (${h})`, fen: bd?.fen, side: bd?.side, sans, text, errs: errs.slice() };
}
const format = n => [n.t, '', `Screen: ${n.where}`, n.fen && `Board: ${n.fen} (${n.side === 'w' ? 'White' : 'Black'} at the bottom)`, n.sans && `Moves: ${n.sans}`, n.text && `On screen: ${n.text}`, n.errs?.length && `Errors: ${n.errs.join('; ')}`, `When: ${n.at}`].filter((x, i) => x || i === 1).join('\n');
let ver = 'unknown'; const findVer = async () => { try { ver = (await caches.keys()).find(k => k.startsWith('climb-')) || 'not saved offline'; } catch {} };
const bundle = list => `Climb feedback\n\n${list.map(format).join('\n\n---\n\n')}\n\nApp version: ${ver}, screen ${innerWidth}×${innerHeight}`;
const issueUrl = list => `${REPO}/issues/new?title=${encodeURIComponent('Feedback: ' + list[0].t.replace(/\s+/g, ' ').slice(0, 60))}&body=${encodeURIComponent(bundle(list))}`;
export function openNotes() {
  if (dlg) return; findVer(); const ctx = context(); S.notes ||= []; dlg = document.createElement('dialog'); dlg.className = 'notes'; dlg.setAttribute('aria-labelledby', 'nh');
  dlg.innerHTML = `<h2 id="nh">Feedback</h2><textarea id="nt" maxlength="1500" aria-label="Your note" placeholder="What should change?"></textarea><p class="cap" data-n></p><div class="foot"><button class="btn" data-k="close">Close</button><button class="btn" data-k="save">Save</button>${REPO ? '<button class="btn main" data-k="send">Send</button></div><button class="btn wide" data-k="copy">Copy instead</button>' : '<button class="btn main" data-k="copy">Copy</button></div>'}`;
  document.body.append(dlg); const ta = $('#nt', dlg), info = $('[data-n]', dlg); ta.value = draft;
  const count = () => { const n = S.notes.length; info.innerHTML = `${REPO ? 'Send opens GitHub with this filled in. Tap Create there to post it. It’s public.' : 'Copy, then paste it into your Claude chat.'} The screen you’re on is added for you.${n ? ` <b>${n} saved note${n === 1 ? '' : 's'}</b> will be included.` : ''}`; };
  const all = () => [...S.notes, ...(ta.value.trim() ? [{ ...ctx, t: ta.value.trim() }] : [])], sent = msg => { S.notes = []; draft = ''; ta.value = ''; save(); dlg.close(); toast(msg); };
  ta.oninput = () => { draft = ta.value; }; count();
  dlg.addEventListener('click', async e => {
    const k = e.target.dataset?.k; if (!k) return; if (k === 'close') return dlg.close(); const list = all();
    if (!list.length || k === 'save' && !ta.value.trim()) { info.innerHTML = '<b>Type a note first.</b>'; return ta.focus(); }
    if (k === 'save') { S.notes = list; draft = ''; save(); dlg.close(); return toast('Saved. Hold down again to send it.'); }
    if (k === 'copy') { try { await navigator.clipboard.writeText(bundle(list)); return sent('Copied. Paste it into your Claude chat.'); } catch { info.innerHTML = '<b>Couldn’t copy.</b> Your note is still here.'; } }
    if (k === 'send') {
      // Nothing is cleared until the learner says it was posted, because the app can't see what happens on GitHub.
      S.notes = list; draft = ''; save(); if (!navigator.onLine) { dlg.close(); return toast('Saved. Send it when you’re back online.'); }
      let n = list.length; while (n > 1 && issueUrl(list.slice(0, n)).length > URLMAX) n--;
      const url = issueUrl(list.slice(0, n)); dlg.innerHTML = `<h2>Did it post?</h2><p>On GitHub, tap <b>Create</b>. Sign in first if it asks.</p>${n < list.length ? `<p class="cap">${n} of ${list.length} notes fitted. The rest stay saved.</p>` : ''}<div class="foot"><button class="btn" data-p="no">Not yet</button><button class="btn main" data-p="yes">Yes, posted</button></div><a class="btn wide again" href="${esc(url)}" target="_blank" rel="noopener">Open GitHub again</a>`;
      $('[data-p=no]', dlg).onclick = () => { dlg.close(); toast('Kept. Hold down again to send it.'); };
      $('[data-p=yes]', dlg).onclick = () => { S.notes = S.notes.slice(n); save(); dlg.close(); toast(S.notes.length ? `Thanks. ${S.notes.length} still to send.` : 'Thanks. Claude will pick it up.'); };
      $('.again', dlg).click();
    }
  });
  dlg.addEventListener('close', () => { dlg.remove(); dlg = null; dispatchEvent(new Event('notes')); });
  dlg.showModal(); dispatchEvent(new Event('notes')); ta.focus();
}
export const notesOpen = () => !!dlg;
let tm = null, from = null, fired = false;
const cancel = () => { clearTimeout(tm); tm = null; };
document.addEventListener('pointerdown', e => {
  cancel(); fired = false; if (!e.isPrimary || e.button || dlg || e.target.closest?.('.bd, input, textarea, select, dialog')) return;
  from = [e.clientX, e.clientY]; tm = setTimeout(() => { fired = true; openNotes(); }, HOLD);
}, true);
document.addEventListener('pointermove', e => { if (tm && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > SLIP) cancel(); }, true);
for (const t of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(t, cancel, true);
// iPhones only raise the keyboard when focus follows a touch, so focus again as the finger lifts.
document.addEventListener('touchend', e => { if (fired && dlg) { e.preventDefault(); $('#nt', dlg).focus(); } }, { capture: true, passive: false });
// The button that was held shouldn't also be pressed.
document.addEventListener('click', e => { if (fired) { fired = false; if (e.detail) { e.preventDefault(); e.stopPropagation(); } } }, true);
document.addEventListener('contextmenu', e => { if (tm || fired) e.preventDefault(); }, true);
