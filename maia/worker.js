import * as ort from './ort.mjs';
import { Chess } from '../js/chess.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = { wasm: new URL('./ort-wasm-simd-threaded.wasm', import.meta.url).href };
const CH = { P: 0, N: 1, B: 2, R: 3, Q: 4, K: 5 }, F = 'abcdefgh', PR = 'qrbn';
// The net always sees the position from the mover's side: Black positions are flipped and recoloured.
function fill(out, fen, slot) {
  const [b, t] = fen.split(' '), black = t === 'b'; let r = 7, f = 0;
  for (const c of b) { if (c === '/') { r--; f = 0; } else if (c > '0' && c < '9') f += +c; else { const white = c === c.toUpperCase(), mine = white !== black, rank = black ? 7 - r : r; out[(rank * 8 + f) * 96 + slot * 12 + CH[c.toUpperCase()] + (mine ? 0 : 6)] = 1; f++; } }
}
const sq = s => (+s[1] - 1) * 8 + F.indexOf(s[0]), mir = u => u.replace(/[1-8]/g, c => 9 - c);
const index = u => u.length === 5 ? 4096 + 32 * F.indexOf(u[0]) + 4 * F.indexOf(u[2]) + PR.indexOf(u[4]) : sq(u) * 64 + sq(u.slice(2));
let sess;
const boot = (async () => { const buf = await (await fetch(new URL('./maia3-q8.onnx', import.meta.url))).arrayBuffer(); sess = await ort.InferenceSession.create(new Uint8Array(buf), { executionProviders: ['wasm'], enableCpuMemArena: false }); })();
boot.then(() => postMessage({ ready: 1 }), e => postMessage({ fatal: String(e && e.message || e) }));
let chain = boot;
onmessage = e => { chain = chain.then(() => run(e.data)).catch(err => postMessage({ id: e.data.id, error: String(err) })); };
async function run({ id, fens, elo, oppo }) {
  const t = new Float32Array(6144); for (let s = 0; s < 8; s++) fill(t, fens[Math.max(0, s - (8 - fens.length))], s);
  const E = v => new ort.Tensor('int64', BigInt64Array.of(BigInt(Math.round(v))), [1]);
  const o = await sess.run({ tokens: new ort.Tensor('float32', t, [1, 64, 96]), self_elo: E(elo), oppo_elo: E(oppo) }), L = o.logits_move.data;
  const c = new Chess(fens[fens.length - 1]), bl = c.turn() === 'b', ms = c.moves({ verbose: true }).map(m => ({ uci: m.lan, p: L[index(bl ? mir(m.lan) : m.lan)] }));
  const mx = Math.max(...ms.map(m => m.p)); let z = 0; for (const m of ms) z += m.p = Math.exp(m.p - mx); for (const m of ms) m.p /= z;
  postMessage({ id, probs: ms });
}
