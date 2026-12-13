// Clique viewer: reads a DIMACS graph (plain or gzip), checks that a clique is one, computes its value under the
// problem's weights, and draws the graph with the clique highlighted.
{
const D = window.CLIMAX_DATA || {graphs: []}, T = window.CLIMAX_THUMBS || {};
const $ = id => document.getElementById(id);
const cv = $('cv'), fig = $('fig'), tip = $('tip');
const RED = '#992d43', INK = '#222923', EDGE = '#9d9a8c', MUTE = '#686d65';
let firstView = null;
// the URL of an open benchmark graph: instance, problem, view and background edges, so that a link shows what the page shows
function instanceURL(){ if (!st.inst) return; try { history.replaceState(null, '', `?instance=${encodeURIComponent(st.inst.name)}&problem=${st.prob}&view=${st.view}&edges=${st.edges ? 1 : 0}`); } catch (e) {} }   // the view of the page opened without a graph, applied once the default graph is read
const st = {n: 0, eu: null, ev: null, deg: null, name: '', inst: null, K: [], Ktext: '', Kname: '', prob: 'u', view: 'circle',
  edges: true, hi: -1, x: null, y: null, sample: null, missing: [], bad: 0, cnt: null, info: '', fromThumb: false, example: false};
// The example "one graph, four objectives" (drawn above the explorer when it is open): explicit weights, a different optimal clique for each of
// the first three objectives; under both weights (ve) the clique of E, value 39.
// Checked by enumerating its 31 cliques, and by climax-u, climax-v --weights wclq and climax-e --weights explicit.
const EXAMPLE = {
  n: 7,
  edges: [[1, 2, 1], [1, 3, 3], [1, 4, 2], [1, 5, 9], [1, 6, 9], [2, 3, 3], [2, 4, 5], [2, 5, 5], [2, 7, 6], [3, 4, 5], [3, 7, 4], [4, 6, 8], [5, 6, 7], [5, 7, 1]],
  w: [2, 6, 1, 7, 8, 4, 7],
  cliques: {u: [1, 2, 3, 4], v: [2, 5, 7], e: [1, 5, 6], ve: [1, 5, 6]},
  values: {u: 4, v: 21, e: 25, ve: 39},
  count: 31
};
// the file of the example for problem p, as the solver reads it: no weights for U, "n i w" lines for V, "e i j c" for E, both for VE
function exampleText(p){
  const E = EXAMPLE, head = `c the example of the CliMax viewer: one graph, four objectives\np edge ${E.n} ${E.edges.length}\n`;
  if (p === 'v') return head + E.w.map((w, i) => `n ${i + 1} ${w}`).join('\n') + '\n' + E.edges.map(([a, b]) => `e ${a} ${b}`).join('\n') + '\n';
  if (p === 'e') return head + E.edges.map(([a, b, c]) => `e ${a} ${b} ${c}`).join('\n') + '\n';
  if (p === 've') return head + E.w.map((w, i) => `n ${i + 1} ${w}`).join('\n') + '\n' + E.edges.map(([a, b, c]) => `e ${a} ${b} ${c}`).join('\n') + '\n';
  return head + E.edges.map(([a, b]) => `e ${a} ${b}`).join('\n') + '\n';
}

// ---------- reading ----------
// Weights are read and summed as BigInt, so that any non-negative integer of the file is exact (a sum above
// 2^53 would be rounded with ordinary numbers). A malformed file is rejected with the line at fault.
class GraphError extends Error {}
function parseGraph(text){
  let n = 0, pSeen = false; const us = [], vs = [], ws = [], nv = [];
  const L = text.length; let i = 0, lineStart = 0;
  const lineNo = () => { let c = 1; for (let k = 0; k < lineStart; k++) if (text.charCodeAt(k) === 10) c++; return c; };
  const lineText = () => { const e = text.indexOf('\n', lineStart); return text.slice(lineStart, e < 0 ? L : e).trim().slice(0, 60); };
  const bad = why => { throw new GraphError(`line ${lineNo()}, "${lineText()}": ${why}`); };
  const sep = c => c === 32 || c === 9;
  const end = c => c === 10 || c === 13 || Number.isNaN(c);
  const skip = () => { while (i < L && sep(text.charCodeAt(i))) i++; };
  // a vertex number: digits followed by a separator or the end of the line
  const num = () => { skip(); let v = 0, d = 0; while (i < L) { const c = text.charCodeAt(i); if (c < 48 || c > 57) break; v = v * 10 + c - 48; i++; d++; } const c = text.charCodeAt(i); return d && (sep(c) || end(c)) ? v : NaN; };
  // a weight: null when the line ends here, a BigInt otherwise
  const weight = () => {
    skip(); const c0 = text.charCodeAt(i); if (end(c0) || i >= L) return null;
    const s = i; while (i < L) { const c = text.charCodeAt(i); if (c < 48 || c > 57) break; i++; }
    const c = text.charCodeAt(i);
    if (i === s || !(sep(c) || end(c))) bad('a weight must be a non-negative integer');
    return i - s <= 15 ? BigInt(+text.slice(s, i)) : BigInt(text.slice(s, i));
  };
  const rest = () => { skip(); if (!(end(text.charCodeAt(i)) || i >= L)) bad('unexpected text after the numbers'); };
  while (i < L) {
    lineStart = i;
    skip();
    const c = text[i], c1 = text.charCodeAt(i + 1);
    if (c === 'e' && (sep(c1) || end(c1))) {
      if (!pSeen) bad('an edge before the "p edge n m" line');
      i++; const a = num(), b = num();
      if (!(a > 0) || !(b > 0)) bad('an edge needs two vertex numbers, from 1');
      if (a > n || b > n) bad(`vertex ${Math.max(a, b)} above n = ${n}`);
      const w = weight(); rest();
      if (a !== b) { us.push(Math.min(a, b) - 1); vs.push(Math.max(a, b) - 1); ws.push(w); }
    } else if (c === 'n' && (sep(c1) || end(c1))) {
      if (!pSeen) bad('a vertex weight before the "p edge n m" line');
      i++; const v = num();
      if (!(v > 0)) bad('a vertex weight line is "n i w", with i from 1');
      if (v > n) bad(`vertex ${v} above n = ${n}`);
      const w = weight(); if (w === null) bad('missing weight'); rest();
      nv.push([v, w]);
    } else if (c === 'p' && (sep(c1) || end(c1))) {
      if (pSeen) bad('a second "p" line');
      const e = text.indexOf('\n', i); const t = text.slice(i, e < 0 ? L : e).trim().split(/\s+/);
      if (t.length < 4 || !/^(edge|col|clq)$/.test(t[1]) || !/^\d+$/.test(t[2]) || !/^\d+$/.test(t[3]) || !(+t[2] > 0)) bad('expected "p edge n m" with n ≥ 1');
      n = +t[2]; pSeen = true; i = e < 0 ? L : e;
    } else if (c === 'c' || c === '%' || c === '#' || c === undefined || end(text.charCodeAt(i))) {
      // comment or empty line
    } else bad('not a DIMACS line (expected c, p, e or n)');
    const nl = text.indexOf('\n', i); i = nl < 0 ? L : nl + 1;
  }
  if (!pSeen) throw new GraphError('no "p edge n m" line: is this a graph in DIMACS format?');
  const keys = new Float64Array(us.length);
  for (let k = 0; k < us.length; k++) keys[k] = us[k] * n + vs[k];
  keys.sort();
  let m = 0; for (let k = 0; k < keys.length; k++) if (k === 0 || keys[k] !== keys[k - 1]) keys[m++] = keys[k];
  const eu = new Int32Array(m), ev = new Int32Array(m);
  for (let k = 0; k < m; k++) { eu[k] = Math.floor(keys[k] / n); ev[k] = keys[k] - eu[k] * n; }
  const deg = new Int32Array(n); for (let k = 0; k < m; k++) { deg[eu[k]]++; deg[ev[k]]++; }
  // weights carried by the file, as CliMax reads them: "n i w" vertex lines, "e i j c" edge lines (BigInt)
  let fileVW = null, fileEW = null;
  if (nv.length) { fileVW = new Array(n).fill(0n); for (const [v, w] of nv) fileVW[v - 1] = w; }
  if (ws.some(w => w !== null)) { fileEW = new Map(); for (let k = 0; k < us.length; k++) if (ws[k] !== null) fileEW.set(us[k] * n + vs[k], ws[k]); }
  return {n, eu, ev, deg, fileVW, fileEW, wsrc: fileVW || fileEW ? 'file' : 'rule'};
}
function parseClique(text){
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    let l = line.trim(); if (!l) continue;
    if (/^clique:/i.test(l)) l = l.slice(7);
    else if (/^[a-zA-Z#%]/.test(l)) continue;
    for (const t of l.split(/[\s,;]+/)) if (/^\d+$/.test(t)) out.push(parseInt(t));
  }
  return out;
}
async function bytesToText(buf){
  const b = new Uint8Array(buf);
  if (b[0] === 0x1f && b[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') throw new Error('this browser cannot decompress gzip; load the unpacked .clq');
    const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(s).text();
  }
  return new TextDecoder().decode(b);
}
async function fetchBytes(url, label){
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), parts = []; let got = 0;
  for (;;) {
    const {done, value} = await reader.read(); if (done) break;
    parts.push(value); got += value.length;
    say('wait', `Loading ${label}: ${(got / 1048576).toFixed(1)}${total ? ' of ' + (total / 1048576).toFixed(1) : ''} MB`);
  }
  return await new Blob(parts).arrayBuffer();
}

// ---------- weights ----------
const fileW = () => st.wsrc === 'file' && (st.fileVW || st.fileEW);
// every weight and value is a BigInt; Number() of one is taken only for drawing (sizes of vertices and edges)
const VW = i => fileW() ? (st.fileVW ? st.fileVW[i - 1] || 0n : 0n) : BigInt(vw(i));
const EW = (a, b) => { if (!fileW()) return BigInt(st.prob === 've' ? ewVE(a, b) : ew(a, b)); if (!st.fileEW) return 0n; const u = Math.min(a, b) - 1, v = Math.max(a, b) - 1; return st.fileEW.get(u * st.n + v) || 0n; };
const sameValue = (a, b) => a != null && b != null && BigInt(a) === BigInt(b);
function value(K, p){
  if (p === 'u') return BigInt(K.length);
  let s = 0n;
  if (p === 'v' || p === 've' || fileW()) for (const i of K) s += VW(i);
  if (p === 'e' || p === 've') for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) s += EW(K[a], K[b]);
  return s;
}

// ---------- analysis ----------
function analyse(){
  const {n, eu, ev, K} = st;
  st.missing = []; st.bad = 0; st.cnt = null;
  if (!n) return;
  const pos = new Int32Array(n).fill(-1), seen = new Set(), Kin = [];
  for (const v of K) { if (v < 1 || v > n || seen.has(v)) { st.bad++; continue; } seen.add(v); pos[v - 1] = Kin.length; Kin.push(v); }
  st.Kok = Kin;                                        // distinct labels in range, one-based
  const k = Kin.length, have = new Uint8Array(k * k), cnt = new Int32Array(n);
  for (let e = 0; e < eu.length; e++) {
    const a = pos[eu[e]], b = pos[ev[e]];
    if (a >= 0 && b >= 0) { have[a * k + b] = have[b * k + a] = 1; }
    else if (a >= 0) cnt[ev[e]]++;
    else if (b >= 0) cnt[eu[e]]++;
  }
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) if (!have[a * k + b]) st.missing.push([Kin[a], Kin[b]]);
  for (const v of Kin) cnt[v - 1] = -1;               // -1 marks the clique
  st.cnt = cnt; st.inK = pos;
}

// ---------- layouts ----------
function rng(seed){ let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function normalise(x, y, idx){
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const i of idx) { x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); y0 = Math.min(y0, y[i]); y1 = Math.max(y1, y[i]); }
  const s = Math.max(x1 - x0, y1 - y0) || 1;
  for (const i of idx) { x[i] = 0.5 + (x[i] - (x0 + x1) / 2) / s; y[i] = 0.5 + (y[i] - (y0 + y1) / 2) / s; }
}
function layoutForce(){
  const {n, eu, ev} = st, x = new Float64Array(n), y = new Float64Array(n), r = rng(20261203);
  for (let i = 0; i < n; i++) { x[i] = r(); y[i] = r(); }
  const k = Math.sqrt(1 / n), dx = new Float64Array(n), dy = new Float64Array(n); let t = 0.1;
  const iters = n <= 200 ? 400 : n <= 500 ? 250 : 150;
  for (let it = 0; it < iters; it++) {
    dx.fill(0); dy.fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const ax = x[i] - x[j], ay = y[i] - y[j], d2 = Math.max(ax * ax + ay * ay, 1e-6), f = k * k / d2;
      dx[i] += ax * f; dy[i] += ay * f; dx[j] -= ax * f; dy[j] -= ay * f;
    }
    for (let e = 0; e < eu.length; e++) {
      const u = eu[e], v = ev[e], ax = x[u] - x[v], ay = y[u] - y[v], f = Math.sqrt(ax * ax + ay * ay) / k;
      dx[u] -= ax * f; dy[u] -= ay * f; dx[v] += ax * f; dy[v] += ay * f;
    }
    for (let i = 0; i < n; i++) {
      dx[i] += (0.5 - x[i]) * k * 2; dy[i] += (0.5 - y[i]) * k * 2;
      const l = Math.hypot(dx[i], dy[i]) || 1, mv = Math.min(l, t) / l;
      x[i] += dx[i] * mv; y[i] += dy[i] * mv;
    }
    t *= 0.985;
  }
  normalise(x, y, [...Array(n).keys()]);
  return {x, y, drawn: null};
}
// every vertex on a circle, the clique spread evenly as a regular polygon
function layoutCircle(){
  const {n} = st, K = (st.Kok || []).map(v => v - 1), slot = new Int32Array(n).fill(-1), x = new Float64Array(n), y = new Float64Array(n);
  const inK = new Uint8Array(n); K.forEach(v => inK[v] = 1);
  K.forEach((v, i) => { slot[Math.round(i * n / K.length) % n] = v; });
  let r = 0; for (let i = 0; i < n; i++) if (slot[i] < 0) { while (inK[r]) r++; slot[i] = r++; }
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + 2 * Math.PI * i / n; x[slot[i]] = 0.5 + 0.5 * Math.cos(a); y[slot[i]] = 0.5 + 0.5 * Math.sin(a); }
  return {x, y, drawn: null};
}
// the clique on an inner circle, and the vertices with most neighbours in it on rings around it
function layoutNbr(){
  const {n, cnt} = st, K = (st.Kok || []).map(v => v - 1), k = K.length;
  const want = Math.max(0, Math.min(n - k, 140 - Math.min(k, 60)));
  const r = rng(7 + n);
  const others = [];
  for (let v = 0; v < n; v++) if (!cnt || cnt[v] >= 0) others.push(v);
  const key = new Float64Array(n); for (const v of others) key[v] = (cnt ? cnt[v] : 0) + r() * 0.5;
  others.sort((a, b) => key[b] - key[a]);
  const nb = others.slice(0, want);
  const x = new Float64Array(n), y = new Float64Array(n);
  K.forEach((v, i) => { const a = -Math.PI / 2 + 2 * Math.PI * i / Math.max(1, k); x[v] = 0.5 + 0.26 * Math.cos(a); y[v] = 0.5 + 0.26 * Math.sin(a); });
  nb.forEach((v, i) => {
    const frac = k ? Math.max(0, cnt[v]) / k : 0, a = -Math.PI / 2 + 2 * Math.PI * (i + 0.5) / Math.max(1, nb.length) + 0.13;
    const rad = 0.5 - 0.14 * frac;
    x[v] = 0.5 + rad * Math.cos(a); y[v] = 0.5 + rad * Math.sin(a);
  });
  const drawn = new Uint8Array(n); K.forEach(v => drawn[v] = 1); nb.forEach(v => drawn[v] = 1);
  return {x, y, drawn, nb: nb.length};
}
function layout(){
  if (!st.n) return;
  if (st.view === 'graph' && st.n > 1000) st.view = 'circle';
  const L = st.view === 'graph' ? layoutForce() : st.view === 'nbr' ? layoutNbr() : layoutCircle();
  st.x = L.x; st.y = L.y; st.drawn = L.drawn; st.nbN = L.nb || 0;
}

// ---------- drawing ----------
function draw(){
  const W = fig.clientWidth, H = fig.clientHeight, dpr = window.devicePixelRatio || 1;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  ['vGraph', 'vCircle', 'vNbr', 'vMat'].forEach(id => $(id).setAttribute('aria-pressed', {vGraph: 'graph', vCircle: 'circle', vNbr: 'nbr', vMat: 'matrix'}[id] === st.view));
  $('vGraph').disabled = st.n > 1000;
  if (st.fromThumb) return drawThumbView(g, W, H);
  if (!st.n) return;
  if (st.view === 'matrix') drawMatrix(g, W, H); else drawGraph(g, W, H);
}
function kStyle(){
  // the logo's convention: CliMax-v shows weight by the size of a vertex, CliMax-e by the width of an edge, CliMax-ve both
  const K = st.Kok || [], k = K.length, p = st.prob;
  st.wmaxV = Math.max(1e-9, ...K.slice(0, 100).map(v => Number(VW(v)))); st.wmaxE = 1e-9;
  if ((p === 'e' || p === 've') && k <= 40) for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) st.wmaxE = Math.max(st.wmaxE, Number(EW(K[a], K[b])));
  const base = k <= 12 ? 9 : k <= 30 ? 6 : k <= 100 ? 4 : 2.5;
  return {
    r: v => (p === 'v' || p === 've') && k <= 100 ? base * (0.55 + 0.9 * Number(VW(v)) / st.wmaxV) : base,
    w: (a, b) => (p === 'e' || p === 've') && k <= 40 ? 0.6 + 4.2 * Number(EW(a, b)) / st.wmaxE : k <= 12 ? 2.6 : k <= 40 ? 1.6 : k <= 150 ? 0.7 : 0.35,
    alpha: k <= 150 ? 0.95 : 0.5
  };
}
function drawGraph(g, W, H){
  const {n, eu, ev, x, y, drawn, hi} = st, M = 26, m = eu.length;
  const px = i => M + x[i] * (W - 2 * M), py = i => M + y[i] * (H - 2 * M);
  const inK = st.inK || new Int32Array(n).fill(-1);
  let hint = '';
  if (st.edges && m) {
    const cap = drawn ? 400000 : 300000, step = drawn ? 1 : Math.max(1, Math.ceil(m / cap));
    g.strokeStyle = EDGE; g.lineWidth = 1;
    let shown = 0;
    const list = [];
    for (let e = 0; e < m; e += step) {
      const a = eu[e], b = ev[e];
      if (drawn && !(drawn[a] && drawn[b])) continue;
      if (inK[a] >= 0 && inK[b] >= 0) continue;
      list.push(e); shown++;
    }
    g.globalAlpha = hi >= 0 ? 0.04 : Math.min(0.45, Math.max(0.012, 5 / Math.sqrt(shown + 1)));
    g.beginPath();
    for (const e of list) { g.moveTo(px(eu[e]), py(eu[e])); g.lineTo(px(ev[e]), py(ev[e])); }
    g.stroke();
    if (hi >= 0) {
      g.globalAlpha = 0.5; g.beginPath();
      for (const e of list) if (eu[e] === hi || ev[e] === hi) { g.moveTo(px(eu[e]), py(eu[e])); g.lineTo(px(ev[e]), py(ev[e])); }
      g.stroke();
    }
    if (step > 1) hint = `Showing 1 edge in ${step}`;
  }
  // the clique
  const K = st.Kok || [], ks = kStyle();
  g.globalAlpha = ks.alpha; g.strokeStyle = RED; g.lineCap = 'round';
  const miss = new Set(st.missing.map(([x, y]) => Math.min(x, y) * 1e7 + Math.max(x, y)));
  for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) {
    if (miss.size && miss.has(Math.min(K[a], K[b]) * 1e7 + Math.max(K[a], K[b]))) continue;
    const u = K[a] - 1, v = K[b] - 1;
    g.globalAlpha = hi >= 0 && u !== hi && v !== hi ? 0.18 : ks.alpha;
    g.lineWidth = ks.w(K[a], K[b]); g.beginPath(); g.moveTo(px(u), py(u)); g.lineTo(px(v), py(v)); g.stroke();
  }
  // missing pairs: dashed
  g.globalAlpha = 1; g.setLineDash([5, 4]); g.strokeStyle = RED; g.lineWidth = 2;
  g.beginPath(); for (const [a, b] of st.missing.slice(0, 5000)) { g.moveTo(px(a - 1), py(a - 1)); g.lineTo(px(b - 1), py(b - 1)); } g.stroke();
  g.setLineDash([]);
  // vertices
  const r = n <= 60 ? 7 : n <= 250 ? 4.5 : n <= 1500 ? 3 : 1.8;
  for (let v = 0; v < n; v++) {
    if (drawn && !drawn[v]) continue;
    if (inK[v] >= 0) continue;
    g.globalAlpha = hi >= 0 && v !== hi ? 0.3 : 1;
    g.beginPath(); g.arc(px(v), py(v), drawn ? 3.6 : r, 0, 7);
    g.fillStyle = drawn && st.cnt ? shade(st.cnt[v] / Math.max(1, K.length)) : '#c9c5b6'; g.fill();
    if ((drawn ? 3.6 : r) > 3) { g.lineWidth = 0.8; g.strokeStyle = MUTE; g.stroke(); }
  }
  for (const v1 of K) {
    const v = v1 - 1;
    g.globalAlpha = hi >= 0 && v !== hi ? 0.35 : 1;
    const rr = Math.max(r, ks.r(v1));
    g.beginPath(); g.arc(px(v), py(v), rr, 0, 7); g.fillStyle = RED; g.fill();
    if (rr > 3) { g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); }
    if (rr >= 8 && K.length <= 20) { g.fillStyle = '#fff'; g.font = '600 10px Inter, Helvetica Neue, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(v1), px(v), py(v) + 0.5); }
  }
  g.globalAlpha = 1;
  $('hint').textContent = hint;
}
function shade(f){ const a = [214, 210, 198], b = [120, 112, 100]; f = Math.max(0, Math.min(1, f)); return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * f)).join(',')})`; }
function drawMatrix(g, W, H){
  const {n, eu, ev} = st, K = st.Kok || [], inK = st.inK, cnt = st.cnt;
  const order = [...Array(n).keys()].sort((a, b) => {
    const ka = inK && inK[a] >= 0 ? 1e9 - inK[a] : (cnt ? cnt[a] : 0), kb = inK && inK[b] >= 0 ? 1e9 - inK[b] : (cnt ? cnt[b] : 0);
    return kb - ka || a - b;
  });
  const rank = new Int32Array(n); order.forEach((v, p) => rank[v] = p); st.rank = rank; st.order = order;
  const S = Math.floor(Math.min(W, H) - 28), ox = Math.floor((W - S) / 2), oy = Math.floor((H - S) / 2);
  const P = Math.max(1, Math.min(Math.floor(S * (window.devicePixelRatio || 1)), 2400));
  const off = document.createElement('canvas'); off.width = P; off.height = P;
  const og = off.getContext('2d'), img = og.createImageData(P, P), d = img.data;
  const put = (a, b, rgb, al) => {
    const x0 = Math.floor(a * P / n), x1 = Math.max(x0 + 1, Math.floor((a + 1) * P / n)), y0 = Math.floor(b * P / n), y1 = Math.max(y0 + 1, Math.floor((b + 1) * P / n));
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const o = (yy * P + xx) * 4; if (d[o + 3] === 255 && d[o] === 153) continue; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = al; }
  };
  const ink = [34, 41, 35], red = [153, 45, 67];
  for (let e = 0; e < eu.length; e++) {
    const a = rank[eu[e]], b = rank[ev[e]], both = inK && inK[eu[e]] >= 0 && inK[ev[e]] >= 0;
    put(a, b, both ? red : ink, both ? 255 : 200); put(b, a, both ? red : ink, both ? 255 : 200);
  }
  og.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.drawImage(off, ox, oy, S, S);
  g.strokeStyle = '#dfdfd4'; g.lineWidth = 1; g.strokeRect(ox - 0.5, oy - 0.5, S + 1, S + 1);
  if (K.length) { const b = K.length * S / n; g.strokeStyle = RED; g.lineWidth = 1.5; g.strokeRect(ox - 0.5, oy - 0.5, Math.max(2, b) + 1, Math.max(2, b) + 1); }
  st.mat = {ox, oy, S};
  $('hint').textContent = 'Clique first: its rows and columns form the full red square in the corner. Then the other vertices, by number of neighbours in the clique.';
}
function drawThumbView(g, W, H){
  const t = st.thumb, p = st.prob;
  if (!t) return;
  const S = Math.min(W, H), ox = (W - S) / 2, oy = (H - S) / 2, {X, Y, K, inK} = thumbXY(t, p, S, S / 2);
  const px = i => ox + X[i], py = i => oy + Y[i];
  g.strokeStyle = EDGE; g.lineWidth = 1; g.globalAlpha = 0.35; g.beginPath();
  for (let i = 0; i < t.ed.length; i += 2) { g.moveTo(px(t.ed[i]), py(t.ed[i])); g.lineTo(px(t.ed[i + 1]), py(t.ed[i + 1])); }
  g.stroke(); g.globalAlpha = 0.9; g.strokeStyle = RED; g.lineWidth = K.length > 20 ? 0.7 : 1.8; g.beginPath();
  for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) { g.moveTo(px(K[a]), py(K[a])); g.lineTo(px(K[b]), py(K[b])); }
  g.stroke(); g.globalAlpha = 1;
  for (let i = 0; i < t.s.length; i++) { g.beginPath(); g.arc(px(i), py(i), inK.has(i) ? 6 : 3.5, 0, 7); g.fillStyle = inK.has(i) ? RED : '#c9c5b6'; g.fill(); }
  $('hint').textContent = 'The sample of the gallery card: the graph itself is not loaded.';
}
// ---------- text ----------
function say(cls, text){ const vd = $('verdict'); vd.className = 'status' + (cls ? ' ' + cls : ''); vd.textContent = text; }
const curK = () => st.n ? (st.Kok || []) : st.K;
function contrib(v){
  const p = st.prob, K = curK();
  if (p === 'u') return 1n;
  if (p === 'v') return VW(v);
  let s = p === 've' ? VW(v) : 0n; for (const u of K) if (u !== v) s += EW(u, v); return s;
}
function setText(){
  const p = st.prob, K = curK(), k = K.length, pairs = k * (k - 1) / 2;
  const val = value(K, p);
  document.querySelectorAll('#prob button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === p));
  const hasFile = !!(st.n && (st.fileVW || st.fileEW));
  $('wbox').hidden = !hasFile;
  document.querySelectorAll('#wsrc button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === st.wsrc));
  const conv = ' Weights of the benchmark: the convention of the literature for these graphs; CliMax accepts any weights, read from the file.';
  $('pinfo').textContent = p === 'u' ? 'Value: the number of vertices.'
    : fileW() ? (p === 'v' ? 'Value: the sum of the vertex weights of the file.' : 'Value: the sum of the edge weights of the file, plus its vertex weights.')
    : p === 'v' ? 'Value: the sum of the vertex weights, here w(i) = (i mod 200) + 1.' + conv
    : p === 've' ? 'Value: the sum of the vertex weights w(i) = (i mod 200) + 1 and of the edge weights c(i, j) = ((i + j) mod 20) + 1, the rule of CliMax-ve (climax-e --weights vertex-edge-dimacs); CliMax accepts any weights, read from the file.'
    : 'Value: the sum of the edge weights, here c(i, j) = ((i + j) mod 200) + 1, vertices weighing 0.' + conv;
  const f = [['Vertices', st.n ? fmt(st.n) : (st.inst ? fmt(st.inst.n) : '0')], ['Edges', st.n ? fmt(st.eu.length) : (st.inst ? fmt(st.inst.m) : '0')]];
  if (st.K.length) f.push(['Clique vertices', fmt(k)], [p === 'u' ? 'Value (size)' : 'Value (weight)', fmt(val)]);
  if (st.K.length && st.n) f.push(['Pairs checked', fmt(pairs)], ['Missing edges', fmt(st.missing.length + st.bad)]);
  $('dlRow').hidden = !st.K.length;
  $('figs').innerHTML = f.map(([l, v], i) => `<div class="${i === 5 && v !== '0' ? 'bad' : ''}"><b>${v}</b><span>${l}</span></div>`).join('');
  const rec = st.inst && st.inst[p], recK = rec && rec.clique ? rec.clique.join(' ') : '';
  const isRec = st.inst && recK && !fileW() && recK === [...st.K].sort((a, b) => a - b).join(' ');
  if (st.fromThumb) {
    say('wait', st.thumbMsg || 'The graph file is not loaded.');
  } else if (!st.n) say('wait', 'No graph loaded');
  else if (!st.K.length) say('wait', st.inst && rec && rec.status === 'open' ? 'No clique on the site for this graph and problem yet: the graph is drawn in grey.' : 'No clique loaded: the graph is drawn in grey.');
  else if (!st.missing.length && !st.bad) {
    say('', `A clique: all ${fmt(pairs)} pairs of its ${fmt(k)} vertices are edges of the graph, checked in your browser. Value under ${PINFO[p].name}: ${fmt(val)}.` + (isRec ? (sameValue(val, rec.value) ? ' It is the value recorded on this site.' : ` The value recorded on this site is ${fmt(rec.value)}.`) : ''));
    if (isRec && !sameValue(val, rec.value)) $('verdict').className = 'status bad';
  } else {
    const parts = [];
    if (st.missing.length) parts.push(`${fmt(st.missing.length)} of ${fmt(pairs)} pairs are not edges (for example ${st.missing[0][0]} and ${st.missing[0][1]}, dashed in red)`);
    if (st.bad) parts.push(`${st.bad} repeated or out-of-range vert${st.bad > 1 ? 'ices' : 'ex'}`);
    say('bad', 'Not a clique: ' + parts.join('; '));
  }
  $('names').textContent = st.info || [st.name, st.Kname].filter(Boolean).join(' with ');
  // what is known about this graph and problem
  // What is known about this graph and problem, in four separate parts: the check made here, the proof made by the
  // solver, the reference value, and nothing when there is no result.
  const kn = $('known');
  const okHere = st.n && !st.fromThumb && st.K.length && !st.missing.length && !st.bad;
  const checkLine = () => !st.K.length ? '<span class="muted">no clique to check</span>'
    : st.fromThumb || !st.n ? '<span class="muted">not checked yet: the graph file is not loaded</span>'
    : okHere ? `${statusBadge('checked')} a clique, value ${fmt(val)} under ${PINFO[p].name}, checked in your browser` + (fileW() ? ' with the weights of the file' : '')
    : `<span style="color:var(--red)">not a clique of this graph</span>`;
  if (st.inst && rec) {
    const dl = [];
    if (rec.status !== 'open') {
      dl.push(['Clique on this site', `value ${fmt(rec.value)}, ${fmt(rec.clique.length)} vertices`]);
      dl.push(['Feasibility and value', checkLine()]);
      dl.push(['Optimality', rec.status === 'optimal'
        ? `${statusBadge('optimal')} proved by ${PINFO[p].solver}: no clique of ${PINFO[p].name} value above ${fmt(rec.value)} exists in this graph`
        : `${statusBadge('best')} not proved: the best clique ${PINFO[p].solver} found before its run stopped` + (rec.upper_bound ? `; the run proved the upper bound ${fmt(rec.upper_bound)}` : '')]);
    } else {
      dl.push(['Result', `${statusBadge('open')} no clique for this graph and problem on the site yet: it will come from ${p === 've' ? 'longer runs of CliMax-ve' : 'the final campaign'}`]);
    }
    if (rec.known) {
      const gap = rec.status === 'best' && rec.value != null && rec.known.value > rec.value ? ` · the clique on this site is ${fmt(rec.known.value - rec.value)} below it` : '';
      dl.push(['Reference value', `${statusBadge('known')} <strong>${fmt(rec.known.value)}</strong>, ${rec.known.status === 'optimum' ? 'known optimum' : 'best known value, optimality not proved'}${gap}<br><span class="muted">Source: ${rec.known.source}.</span>`]);
    } else dl.push(['Reference value', '<span class="muted">none known</span>']);
    kn.innerHTML = '<dl>' + dl.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('') + '</dl>'; kn.hidden = false;
  } else if (st.example && st.n) {
    kn.innerHTML = '<dl>' + [['Feasibility and value', checkLine()],
      ['Optimality', `${statusBadge('optimal')} proved by ${PINFO[p].solver}: no clique of ${PINFO[p].name} value above ${fmt(EXAMPLE.values[p])} exists in this graph`]]
      .map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('') + '</dl>';
    kn.hidden = false;
  } else kn.hidden = true;
  // the parts of the solution: the vertices of the clique
  const box = $('classes'); box.innerHTML = '';
  const show = K.slice(0, 400), big = Math.max(1, ...show.map(v => Number(contrib(v))));
  for (const v of show) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cls' + (st.hi === v - 1 ? ' on' : '');
    const c = contrib(v);
    b.innerHTML = `<span class="sw" style="background:${RED};border-radius:50%"></span><span><span class="t"></span><span class="meter"><i></i></span></span><span class="n w"></span>`;
    b.querySelector('.t').textContent = `vertex ${v}` + (st.n ? ` · degree ${fmt(st.deg[v - 1])}` : '');
    b.querySelector('i').style.width = (100 * Number(c) / big) + '%';
    b.querySelector('.n').textContent = p === 'u' ? '1' : p === 'v' ? `w = ${fmt(c)}` : p === 've' ? `w + Σc = ${fmt(c)}` : `Σc = ${fmt(c)}` + (fileW() && st.fileVW ? ` · w = ${fmt(VW(v))}` : '');
    b.onclick = () => { st.hi = st.hi === v - 1 ? -1 : v - 1; setText(); draw(); };
    box.appendChild(b);
  }
  $('clsInfo').textContent = !k ? 'Load a clique to list its vertices.' :
    (p === 'u' ? `${fmt(k)} vertices, each counting 1.` : p === 'v' ? `${fmt(k)} vertices with their weights w(i); the value is their sum.` : p === 've' ? `${fmt(k)} vertices, each with its weight w(i) plus the sum of the weights of its ${fmt(k - 1)} edges inside the clique. Every edge is counted at both ends, so the edge part of the value is half the sum of the Σc.` : `${fmt(k)} vertices, each with the sum of the weights of its ${fmt(k - 1)} edges inside the clique. Every edge is counted at both ends, so the edge part of the value is half the total.`)
    + (K.length > show.length ? ` The first ${show.length} are listed.` : '') + ' Select a vertex to highlight it.';
  const mode = $('mode');
  if (st.fromThumb) mode.textContent = `Sample of ${st.thumb ? st.thumb.s.length : 0} vertices`;
  else if (st.view === 'nbr' && st.n) mode.textContent = k ? `The clique and the ${fmt(st.nbN)} vertices with most neighbours in it, of ${fmt(st.n)}` : `A sample of ${fmt(st.nbN)} of the ${fmt(st.n)} vertices`;
  else if (st.view === 'graph') mode.textContent = 'Whole graph, force-directed layout';
  else if (st.view === 'circle') mode.textContent = 'Whole graph, vertices on a circle';
  else mode.textContent = '';
}

// ---------- loading ----------
function setGraph(text, name){
  const g = parseGraph(text); clearInputErrors(); showExample(null);
  Object.assign(st, g); st.name = name || 'graph'; st.fromThumb = false; st.hi = -1;
}
function setClique(list, name){ st.K = list; st.Kname = name || ''; st.hi = -1; }
function defaultView(){
  const n = st.n, dens = n > 1 ? 2 * st.eu.length / (n * (n - 1)) : 0;
  st.view = n <= 250 && dens < 0.45 ? 'graph' : n <= 700 && st.eu.length <= 20000 ? 'circle' : 'nbr';
}
function refresh(relayout = true){ analyse(); if (relayout) layout(); setText(); draw(); }
function fail(msg){ say('bad', msg); }
// a graph that cannot be read: the error goes next to the input it came from, and the previous graph and clique are
// cleared, so that no result of the previous graph stays on the page
function inputError(where, msg){
  for (const id of ['gErr', 'pErr']) { const el = $(id); el.hidden = id !== where; el.textContent = id === where ? msg : ''; }
  Object.assign(st, {n: 0, eu: null, ev: null, deg: null, K: [], Kok: [], Kname: '', name: '', inst: null, example: false, fromThumb: false,
    loaded: null, info: '', missing: [], bad: 0, cnt: null, fileVW: null, fileEW: null, wsrc: 'rule', hi: -1});
  $('gal').value = ''; showExample(null);
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  setText(); draw();
  say('bad', 'Graph not read: ' + msg + ' The previous graph and its result have been cleared.');
}
const clearInputErrors = () => { for (const id of ['gErr', 'pErr']) { $(id).hidden = true; $(id).textContent = ''; } };

async function openInstance(name, p){
  const g = D.graphs.find(x => x.name === name); if (!g) return;
  showExample(null);
  st.inst = g; st.prob = p; st.example = false; $('gal').value = name;
  const rec = g[p];
  setClique(rec && rec.clique ? rec.clique.slice() : [], rec && rec.clique ? `the ${PINFO[p].name} clique of the site` : '');
  st.info = `${name} · ${FAMILY[g.family]} · ${fmt(g.n)} vertices · ${fmt(g.m)} edges · density ${g.density.toFixed(3)}`;
  try { history.replaceState(null, '', `?instance=${encodeURIComponent(name)}&problem=${p}`); } catch (e) {}
  if (st.n && st.loaded === name) { refresh(); return; }
  st.n = 0; st.eu = null; st.loaded = null; st.thumb = T[name]; st.fromThumb = true;
  if (!g.served) {
    const local = D.graphs.filter(x => x.family === 'random' && x.served).map(x => x.name);
    st.thumbMsg = `Local copy needed: this random graph is not served by the site (the ${fmt(D.families.random || 0)} random graphs take ${D.random_mb || '?'} MB compressed${local.length ? '; the site serves only ' + local.join(', ') : ''}). Load your copy of ${name}.clq or ${name}.clq.gz with the Graph button and the viewer checks the clique of the site on it; Instances gives the generator command and the SHA-256 of the file. Until then the clique is not checked, and the drawing is the sample of its gallery card.`;
    setText(); draw(); return;
  }
  setText(); draw();
  try {
    const buf = await fetchBytes(g.file, name + '.clq.gz');
    say('wait', `Decompressing ${name}.clq.gz in the browser`);
    const text = await bytesToText(buf);
    if (st.inst !== g) return;
    say('wait', `Reading ${fmt(g.m)} edges`);
    await new Promise(r => setTimeout(r, 20));
    setGraph(text, name + '.clq'); st.loaded = name; defaultView();
    if (firstView) { if (firstView.view) st.view = firstView.view; st.edges = firstView.edges; $('vEdges').setAttribute('aria-pressed', st.edges); firstView = null; }
    refresh(); instanceURL();
  } catch (e) {
    st.thumbMsg = location.protocol === 'file:'
      ? `Opened from a file, this page cannot read ${g.file} by itself: load that file with the Graph button. Meanwhile the drawing is the sample of the gallery card.`
      : `Cannot load ${g.file}: ${e.message}. Meanwhile the drawing is the sample of the gallery card.`;
    st.fromThumb = true; setText(); draw();
  }
}
async function loadGraphFile(file){
  try {
    say('wait', `Reading ${file.name}`);
    const text = await bytesToText(await file.arrayBuffer());
    setGraph(text, file.name); st.example = false;
    const base = file.name.replace(/\.(clq|col|txt)(\.gz)?$/i, '').replace(/\.gz$/i, '');
    if (st.inst && base === st.inst.name) { st.loaded = st.inst.name; }
    else if (st.inst) { st.inst = null; st.info = ''; $('gal').value = ''; setClique([], ''); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
    defaultView(); refresh();
  } catch (e) { inputError('gErr', `${file.name}: ${e.message}.`); }
}
$('fGraph').onchange = e => { if (e.target.files[0]) loadGraphFile(e.target.files[0]); };
$('fSol').onchange = async e => { const f = e.target.files[0]; if (!f) return; setClique(parseClique(await f.text()), f.name); refresh(); };
$('bPaste').onclick = () => {
  try {
    if ($('tGraph').value.trim()) { setGraph($('tGraph').value, 'pasted graph'); st.inst = null; st.example = false; st.info = ''; $('gal').value = ''; defaultView(); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
    setClique(parseClique($('tSol').value), $('tSol').value.trim() ? 'pasted clique' : ''); refresh();
  } catch (e) { inputError('pErr', `Pasted graph, ${e.message}.`); }
};
// the example of the home page, under problem p; the URL says so, so that the page can be reloaded or shared
function loadExample(p){
  st.prob = p; st.inst = null; st.example = true; $('gal').value = '';
  st.info = 'The example: 7 vertices, 14 edges, explicit weights';
  setGraph(exampleText(p), `example-${p}.clq`); st.loaded = null;
  setClique(EXAMPLE.cliques[p].slice(), `its optimal ${PINFO[p].name} clique`); st.view = 'graph';
  try { history.replaceState(null, '', `?example=fig01&problem=${p}`); } catch (e) {}
  showExample(p);
  refresh();
}
// the drawing of the example, above the explorer: fixed positions, only the weights of the selected objective,
// the optimal clique and its value underneath
const EXOPT = {u: 'Optimal clique {1, 2, 3, 4}: value 4 (four vertices)', v: 'Optimal clique {2, 5, 7}: value 6 + 8 + 7 = 21', e: 'Optimal clique {1, 5, 6}: value 9 + 9 + 7 = 25', ve: 'Optimal clique {1, 5, 6}: value (2 + 8 + 4) + (9 + 9 + 7) = 39'};
function showExample(p){
  const box = $('exBlock'); if (!box) return;
  box.hidden = !p;
  if (!p) return;
  box.querySelector('.hx').dataset.p = p;
  $('hxOpt').textContent = EXOPT[p];
  document.querySelectorAll('#hxProb button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === p));
}
document.querySelectorAll('#hxProb button').forEach(b => b.onclick = () => loadExample(b.dataset.p));
$('bEx').onclick = () => loadExample(st.prob);
$('bDl').onclick = () => {
  if (!st.K.length) return;
  const p = st.prob, rec = st.inst && st.inst[p];
  const isRec = st.inst && rec && rec.clique && !fileW() && rec.clique.join(' ') === [...st.K].sort((a, b) => a - b).join(' ');
  const base = (st.inst ? st.inst.name : (st.name || 'graph').replace(/\.(clq|gz|col|txt|dimacs)$/gi, '')) + `_${p}_clique.txt`;
  if (isRec) return downloadText(base, siteCliqueText(st.inst, p));
  const ok = st.n && !st.fromThumb && !st.missing.length && !st.bad;
  const lines = ok ? [`value: ${fmt(value(st.K, p)).replace(/,/g, '')}`, 'status: a clique, checked in the browser' + (fileW() ? ', weights read from the file' : '')]
    : ['status: not checked (graph not loaded, or not a clique)'];
  downloadText(base, cliqueText(st.name || 'not loaded', p, st.K, lines));
};
$('bCopy').onclick = async () => {
  if (!st.K.length) return;
  try { await navigator.clipboard.writeText(st.K.join(' ')); $('bCopy').textContent = 'Copied'; } catch { $('bCopy').textContent = 'Copy refused'; }
  setTimeout(() => $('bCopy').textContent = 'Copy clique', 1500);
};
document.querySelectorAll('#prob button').forEach(b => b.onclick = () => {
  const p = b.dataset.p;
  if (st.inst) openInstance(st.inst.name, p);
  else if (st.example) loadExample(p);
  else { st.prob = p; refresh(false); }
});
const setView = v => { if (st.fromThumb) return; st.view = v; layout(); setText(); draw(); instanceURL(); };
$('vGraph').onclick = () => setView('graph');
$('vCircle').onclick = () => setView('circle');
$('vNbr').onclick = () => setView('nbr');
$('vMat').onclick = () => setView('matrix');
$('vEdges').onclick = () => { st.edges = !st.edges; $('vEdges').setAttribute('aria-pressed', st.edges); draw(); instanceURL(); };
document.querySelectorAll('#wsrc button').forEach(b => b.onclick = () => { st.wsrc = b.dataset.w; setText(); draw(); });
$('gal').onchange = e => { if (e.target.value) openInstance(e.target.value, st.prob); };

fig.addEventListener('dragover', e => { e.preventDefault(); fig.classList.add('over'); });
fig.addEventListener('dragleave', () => fig.classList.remove('over'));
fig.addEventListener('drop', async e => {
  e.preventDefault(); fig.classList.remove('over');
  const files = [...e.dataTransfer.files].slice(0, 2);
  for (const f of files) {
    const head = new Uint8Array(await f.slice(0, 4096).arrayBuffer());
    const gz = head[0] === 0x1f && head[1] === 0x8b, txt = new TextDecoder().decode(head);
    if (gz || /^\s*p\s+(edge|col)\s/m.test(txt)) await loadGraphFile(f);
    else { setClique(parseClique(await f.text()), f.name); refresh(); }
  }
});
cv.addEventListener('pointermove', e => {
  if (!st.n || st.fromThumb) return;
  const b = cv.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
  let txt = '';
  const desc = v => `vertex ${v + 1}, degree ${fmt(st.deg[v])}` + (st.inK && st.inK[v] >= 0 ? ', in the clique' : st.cnt && st.Kok && st.Kok.length ? `, ${st.cnt[v]} of ${st.Kok.length} clique vertices adjacent` : '') + (st.prob === 'v' || st.prob === 've' ? `, w = ${fmt(VW(v + 1))}` : '');
  if (st.view === 'matrix' && st.mat) {
    const {ox, oy, S} = st.mat, a = Math.floor((mx - ox) / S * st.n), c = Math.floor((my - oy) / S * st.n);
    if (a >= 0 && c >= 0 && a < st.n && c < st.n) txt = `row: vertex ${st.order[c] + 1} · column: vertex ${st.order[a] + 1}`;
  } else if (st.x) {
    const W = fig.clientWidth, H = fig.clientHeight, M = 26;
    let best = -1, bd = 144;
    for (let v = 0; v < st.n; v++) { if (st.drawn && !st.drawn[v]) continue; const dx = M + st.x[v] * (W - 2 * M) - mx, dy = M + st.y[v] * (H - 2 * M) - my, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = v; } }
    if (best >= 0) txt = desc(best);
  }
  tip.style.display = txt ? 'block' : 'none'; tip.textContent = txt;
  tip.style.left = Math.max(4, Math.min(mx + 14, fig.clientWidth - tip.offsetWidth - 4)) + 'px'; tip.style.top = (my + 14) + 'px';
});
cv.addEventListener('pointerleave', () => tip.style.display = 'none');
new ResizeObserver(() => draw()).observe(fig);

// ---------- start ----------
(() => {
  const sel = $('gal');
  const groups = [['dimacs', 'DIMACS'], ['bhoslib', 'BHOSLIB']];
  for (const n of [...new Set(D.graphs.filter(g => g.family === 'random').map(g => g.n))]) groups.push(['random:' + n, `Random, n = ${fmt(n)}`]);
  for (const [key, label] of groups) {
    const og = document.createElement('optgroup'); og.label = label;
    for (const g of D.graphs.filter(x => key.startsWith('random:') ? x.family === 'random' && x.n === +key.slice(7) : x.family === key)) {
      const o = document.createElement('option'); o.value = g.name; o.textContent = `${g.name} (${fmt(g.n)} vertices)` + (g.served ? '' : ' · local copy needed'); og.appendChild(o);
    }
    sel.appendChild(og);
  }
  const q = new URLSearchParams(location.search), inst = q.get('instance'), p = PROBLEMS.includes(q.get('problem')) ? q.get('problem') : 'u';
  st.prob = p;
  const gurl = q.get('graph'), cl = q.get('clique');
  if (gurl) {
    // viewer.html?graph=URL&clique=v1,v2,...&problem=e : a graph served by the same site, and a clique to check
    (async () => {
      try { const nm = gurl.startsWith('data:') ? 'the graph of the link' : gurl.split('/').pop(); setGraph(await bytesToText(await fetchBytes(gurl, nm)), nm); setClique(cl ? parseClique(cl) : [], cl ? 'the clique of the link' : ''); defaultView(); refresh(); }
      catch (e) { fail('Cannot load ' + gurl + ': ' + e.message); }
    })();
    return;
  }
  if (q.get('example')) loadExample(p);
  else if (inst && D.graphs.some(g => g.name === inst)) {
    const v = q.get('view'), e = q.get('edges');
    if (['graph', 'circle', 'nbr', 'matrix'].includes(v) || e === '0' || e === '1') firstView = {view: ['graph', 'circle', 'nbr', 'matrix'].includes(v) ? v : null, edges: e === '0' ? false : true};
    openInstance(inst, p);
  }
  // the page opened without a graph: MANN_a9 (45 vertices, a clique of 16), neighbourhood view with every edge
  else if (D.graphs.some(g => g.name === 'MANN_a9')) { firstView = {view: 'nbr', edges: true}; openInstance('MANN_a9', p); }
  else { setText(); }
})();
}
