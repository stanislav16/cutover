// Trains the small model behind "what is this sentence about" from src/wording.txt and src/requests.txt. No libraries, always the same result.
// The rules were written for the examples in requests.txt, so their opinion is only shown to the model for the other sentences.
// Softmax regression over words and word pairs. X is the app's own code, so both sides read a sentence the same way.
const expand = (t, max = 12) => t.split('\n').filter(l => l.trim() && !l.startsWith('//')).map(l => { const i = l.indexOf('|'); let o = ['']; for (const p of l.slice(i + 1).split(/(\{[^}]*\})/)) { const a = p[0] === '{' ? p.slice(1, -1).split('|') : [p]; o = o.flatMap(x => a.map(y => x + y)); } return { id: l.slice(0, i), rules: true, all: o, o: o.filter((_, j) => j % Math.ceil(o.length / max) === 0) }; });
const examples = t => t.split('\n').filter(l => l.trim() && !l.startsWith('//')).map(l => ({ id: l.slice(0, l.indexOf('|')).replace('~', ''), o: [l.slice(l.indexOf('|') + 1)] }));
function train(X, groups, { rounds = 30, rate = .5, l2 = 1e-4, drop = .3 } = {}) {
  const ids = [...X.INTENTS.map(i => i.id), 'none'], C = ids.length, G = groups.map(g => ({ y: ids.indexOf(g.id), x: g.o.map(t => X.modelFeat(t, g.rules ? X.sayRules(t) : null)) })), df = new Map();
  G.forEach(g => new Set(g.x.flat()).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
  const words = [...df].filter(([, n]) => n > 1).map(([w]) => w), V = new Map(words.map((w, i) => [w, i])), N = words.length, W = new Float64Array((N + 1) * C), H = new Float64Array((N + 1) * C).fill(1e-6);
  const S = G.flatMap(g => g.x.map(x => ({ y: g.y, f: x.map(w => V.get(w)).filter(v => v !== undefined), w: 1 / Math.sqrt(g.x.length) }))); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let e = 0; e < rounds; e++) {
    for (let k = S.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [S[k], S[j]] = [S[j], S[k]]; }
    for (const s of S) { const f = s.f.filter(() => R() > drop), n = 1 / Math.sqrt(f.length + 1), z = new Float64Array(C); let m = -1e9, sum = 0;
      for (let c = 0; c < C; c++) { z[c] = W[N * C + c]; for (const v of f) z[c] += W[v * C + c] * n; if (z[c] > m) m = z[c]; }
      for (let c = 0; c < C; c++) sum += z[c] = Math.exp(z[c] - m);
      for (let c = 0; c < C; c++) { const d = (z[c] / sum - (c === s.y ? 1 : 0)) * s.w; for (const v of [...f, N]) { const q = v * C + c, g = d * (v === N ? 1 : n) + l2 * W[q]; H[q] += g * g; W[q] -= rate * g / Math.sqrt(H[q]); } } }
  }
  let top = 0; W.forEach(x => { top = Math.max(top, Math.abs(x)); }); const k = top / 127; // one byte for each number keeps the page small
  return { ids, words, k, w: Buffer.from(Int8Array.from(W, x => Math.round(x / k)).buffer).toString('base64') };
}
module.exports = { expand, examples, train };
