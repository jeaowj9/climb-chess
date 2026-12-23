// Everything the app needs is saved on first open. FILES and VERSION are filled in by the build.
const VERSION = '1dfa861382', CACHE = 'climb-' + VERSION, FILES = [["./", "09ba63f05b5b"], ["LICENCES.txt", "cde353580646"], ["README.md", "096cad221a26"], ["app.css", "1398ef2a9ad6"], ["data/drills.json", "9d9434c3704a"], ["data/lessons.js", "fa7196fd0977"], ["data/openings.js", "6d7b0beb8c23"], ["data/puzzles.json", "a66c85048088"], ["engine/stockfish-19-lite-single.js", "2ecba87750dc"], ["engine/stockfish-19-lite-single.wasm", "ee4f115bdb2d"], ["icons/180.png", "f09ed4549982"], ["icons/192.png", "9b5f59b25ad4"], ["icons/512.png", "fb63f6dc930b"], ["index.html", "09ba63f05b5b"], ["js/app.js", "e525a8c87ba9"], ["js/board.js", "0d188d0368e2"], ["js/bots.js", "0c512c55f132"], ["js/cc.js", "9d3576d1b1eb"], ["js/chess.js", "0fd3d85b712f"], ["js/coach.js", "89314e99a078"], ["js/engine.js", "170d01f4d94e"], ["js/game.js", "dc5e031b1d35"], ["js/lesson.js", "db094e74a346"], ["js/notes.js", "6065ec97589c"], ["js/stage.js", "29212c7ec3b6"], ["js/store.js", "dabd661b8fec"], ["js/util.js", "f33d51d23eab"], ["maia/maia3-q8.onnx", "361d6ed7982f"], ["maia/ort-wasm-simd-threaded.wasm", "4b884c203b0f"], ["maia/ort.mjs", "559822fa5b39"], ["maia/worker.js", "bba169a439dd"], ["manifest.webmanifest", "e7b8de445ddd"], ["pieces/bB.svg", "67370d6187fe"], ["pieces/bK.svg", "f793700444c8"], ["pieces/bN.svg", "36448201d9f1"], ["pieces/bP.svg", "a604ea6015f5"], ["pieces/bQ.svg", "32a32c3f6666"], ["pieces/bR.svg", "3364c8b6b98c"], ["pieces/wB.svg", "a421f3893411"], ["pieces/wK.svg", "7c669f5fe1d5"], ["pieces/wN.svg", "3167d995a48f"], ["pieces/wP.svg", "6966a81c1551"], ["pieces/wQ.svg", "57ecea4fa534"], ["pieces/wR.svg", "55fe7f6cb0aa"]];
const hashOf = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
const tell = async n => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ saving: n, of: FILES.length }); };
// Every file is checked against its hash, so a half-published update is refused and the old version keeps working.
async function get(f, h) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(f + '?v=' + h + (i ? '.' + i : ''), { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); const b = await r.arrayBuffer(); if (await hashOf(b) !== h) throw new Error(f + ' is out of date'); const hd = new Headers(r.headers); hd.set('x-hash', h); hd.delete('content-encoding'); hd.delete('content-length'); return new Response(b, { status: 200, headers: hd }); } catch (e) { if (i >= 2) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  }
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE), names = [CACHE, ...(await caches.keys()).filter(n => n !== CACHE && n.startsWith('climb-'))]; let n = 0;
  // Unchanged files are copied from the previous version, or from an interrupted download, instead of fetched again.
  for (const [f, h] of FILES) {
    const key = new Request(f); let hit = null;
    for (const k of names) { const r = await (await caches.open(k)).match(key); if (r && r.headers.get('x-hash') === h && await hashOf(await r.clone().arrayBuffer()) === h) { hit = k === CACHE ? 'have' : r; break; } }
    if (hit !== 'have') await c.put(key, hit || await get(f, h)); await tell(++n);
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('climb-') && n !== CACHE) await caches.delete(n); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(CACHE); const r = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); return r || fetch(e.request); })());
});
self.addEventListener('message', async e => { if (e.data !== 'status') return; const c = await caches.open(CACHE); let n = 0; for (const [f] of FILES) if (await c.match(f)) n++; e.source.postMessage({ offline: n === FILES.length, n, of: FILES.length, version: VERSION }); });
