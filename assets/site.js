// Shared by all pages: mobile menu, number formatting, statuses and the card thumbnails.
(() => {
  const b = document.querySelector('.menu-toggle'), nav = document.querySelector('.site-header nav');
  if (b && nav) b.addEventListener('click', () => { const o = nav.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
})();
// integers with thousands separators; BigInt values (the viewer's exact sums) keep every digit
const fmt = x => (typeof x === 'bigint' ? x : Number(x)).toLocaleString('en-US');
const PROBLEMS = ['u', 'v', 'e', 've'];
const PINFO = {
  u: {short: 'U', name: 'MCP', solver: 'CliMax-u', what: 'maximum clique', unit: 'vertices', sym: 'ω'},
  v: {short: 'V', name: 'MWCP', solver: 'CliMax-v', what: 'maximum vertex-weighted clique', unit: 'weight', sym: 'w(K)'},
  e: {short: 'E', name: 'EWMCP', solver: 'CliMax-e', what: 'maximum edge-weighted clique', unit: 'weight', sym: 'c(K)'},
  ve: {short: 'VE', name: 'VE-MWCP', solver: 'CliMax-ve', what: 'maximum clique with vertex and edge weights', unit: 'weight', sym: 'w(K) + c(K)'}
};
const STATUS = {optimal: 'optimal', best: 'best found', open: 'not yet on the site', checked: 'checked', known: 'ref'};
// What each mark means, the same wording on every page.
const STATUS_HELP = {
  checked: 'feasibility and value checked in the browser',
  optimal: 'optimality proved by the solver',
  best: 'best clique found, optimality not proved',
  known: 'reference value from the literature or from an earlier proof',
  open: 'no result on the site yet'
};
const FAMILY = {dimacs: 'DIMACS', bhoslib: 'BHOSLIB', random: 'Random'};
// The weight rules of the benchmark, on one-based labels.
const vw = i => (i % 200) + 1;
const ew = (i, j) => ((i + j) % 200) + 1;
// CliMax-ve, both weights: the vertex rule above and edges ((i + j) mod 20) + 1 (climax-e --weights vertex-edge-dimacs)
const ewVE = (i, j) => ((i + j) % 20) + 1;
function cliqueValue(K, p){
  if (p === 'u') return K.length;
  let s = 0;
  if (p === 'v' || p === 've') for (const i of K) s += vw(i);
  if (p === 'v') return s;
  const c = p === 've' ? ewVE : ew;
  for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) s += c(K[a], K[b]);
  return s;
}
// A clique as a text file to download: comment lines (c ...) say what it is, the line "clique:" lists its vertices,
// numbered from 1 as in the DIMACS file (the format of climax-u --print-clique, read back by the viewer).
const WEIGHT_RULE = {
  u: 'objective: the number of vertices',
  v: 'objective: the sum of the vertex weights w(i) = (i mod 200) + 1',
  e: 'objective: the sum of the edge weights c(i, j) = ((i + j) mod 200) + 1, vertices weighing 0',
  ve: 'objective: the sum of the vertex weights w(i) = (i mod 200) + 1 and of the edge weights c(i, j) = ((i + j) mod 20) + 1'
};
function cliqueText(graph, p, K, lines){
  return [`c CliMax, https://fabiofurini.github.io/climax-maximum-clique/`,
    `c graph: ${graph}`,
    `c problem: ${PINFO[p].name} (${PINFO[p].what}), solver ${PINFO[p].solver}`,
    `c ${WEIGHT_RULE[p]}`,
    ...lines.map(l => 'c ' + l),
    `c vertices of the clique: ${K.length}, numbered from 1`,
    'clique: ' + K.join(' '), ''].join('\n');
}
// The clique of the site for graph g and problem p, as cliqueText writes it; null when the site has none.
function siteCliqueText(g, p){
  const r = g[p]; if (!r || !r.clique || !r.clique.length) return null;
  const lines = [`value: ${r.value}`,
    r.status === 'optimal' ? `status: optimal, optimality proved by ${PINFO[p].solver}`
      : `status: best found by ${PINFO[p].solver}, optimality not proved` + (r.upper_bound ? `; upper bound ${r.upper_bound}` : '')];
  if (r.known) lines.push(`reference value: ${r.known.value} (${r.known.status === 'optimum' ? 'known optimum' : 'best known value'})`);
  return cliqueText(`${g.name} (${FAMILY[g.family]}, ${g.n} vertices, ${g.m} edges)`, p, r.clique, lines);
}
function downloadText(name, text){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type: 'text/plain'})); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
}
function statusBadge(s){ return `<span class="st ${s}">${STATUS[s]}</span>`; }

// Card thumbnail: the clique of problem p on an inner circle with all its chords (the K5 of the logo, at the size of
// the clique), a sample of the other vertices on an outer circle, and a sample of the edges among the drawn vertices.
function thumbOrder(t, p){
  const N = t.s.length, K = (t[p] || []), inK = new Set(K), rest = [...Array(N).keys()].filter(v => !inK.has(v));
  const pos = new Int32Array(N); K.forEach((v, i) => pos[v] = i); rest.forEach((v, i) => pos[v] = i);
  return {pos, K, inK, rest};
}
function thumbXY(t, p, S, c){
  const {pos, K, inK, rest} = thumbOrder(t, p), N = t.s.length, X = new Float64Array(N), Y = new Float64Array(N);
  const R = S * 0.44, r = K.length ? S * (K.length <= 6 ? 0.2 : K.length <= 16 ? 0.25 : 0.28) : 0;
  for (let i = 0; i < N; i++) {
    const k = inK.has(i), a = k ? -Math.PI / 2 + 2 * Math.PI * pos[i] / K.length : -Math.PI / 2 + 2 * Math.PI * (pos[i] + 0.5) / Math.max(1, rest.length);
    X[i] = c + (k ? r : R) * Math.cos(a); Y[i] = c + (k ? r : R) * Math.sin(a);
  }
  return {X, Y, K, inK};
}
// opts.density: on dense graphs the grey edges are drawn lighter, so that the red clique stands out
function drawThumb(canvas, t, p, opts){
  const dpr = window.devicePixelRatio || 1, S = canvas.clientWidth || 220;
  canvas.width = S * dpr; canvas.height = S * dpr;
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S, S);
  if (!t) return;
  const c = S / 2, {X, Y, K, inK} = thumbXY(t, p, S, c), N = t.s.length, m = t.ed.length / 2;
  const light = opts && opts.density >= 0.6 ? Math.max(0.3, 1 - (opts.density - 0.5) * 1.4) : 1;
  g.strokeStyle = light < 1 ? '#8d8a7d' : '#222923'; g.lineWidth = 0.6; g.globalAlpha = Math.min(0.4, Math.max(0.05, 5 / Math.sqrt(m + 1))) * light;
  g.beginPath();
  for (let i = 0; i < t.ed.length; i += 2) {
    const a = t.ed[i], b = t.ed[i + 1];
    g.moveTo(X[a], Y[a]);
    if (inK.has(a) || inK.has(b)) g.lineTo(X[b], Y[b]); else g.quadraticCurveTo(c, c, X[b], Y[b]);
  }
  g.stroke(); g.globalAlpha = 1;
  if (K.length > 1) {
    g.strokeStyle = '#992d43'; g.lineWidth = K.length > 16 ? 0.5 : K.length > 8 ? 0.9 : 1.4; g.globalAlpha = Math.min(0.95, Math.max(0.35, 9 / K.length));
    g.beginPath();
    for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) { g.moveTo(X[K[a]], Y[K[a]]); g.lineTo(X[K[b]], Y[K[b]]); }
    g.stroke(); g.globalAlpha = 1;
  }
  for (let i = 0; i < N; i++) {
    const k = inK.has(i);
    g.fillStyle = k ? '#992d43' : '#9d9a8c';
    g.beginPath(); g.arc(X[i], Y[i], k ? (K.length > 24 ? 2 : 3) : 1.8, 0, 7); g.fill();
  }
}
// Numbers marked data-n are written by tools/build_data.py; fill them again from the data in case the page is older.
function fillNumbers(D){
  if (!D) return;
  const c = D.counts, f = D.families;
  const n = {graphs: c.graphs, instances: c.instances, dimacs: f.dimacs, bhoslib: f.bhoslib, random: f.random, cells: D.cells.length,
    cliques: c.cliques, optimal: c.optimal, best: c.best, open: c.open, served: c.served, known: c.known, generated: D.generated};
  for (const p of PROBLEMS) for (const k of ['cliques', 'optimal', 'best', 'open']) n[`${p}-${k}`] = D.problems[p][k];
  document.querySelectorAll('[data-n]').forEach(el => { const k = el.dataset.n; if (k in n) el.textContent = typeof n[k] === 'number' ? fmt(n[k]) : n[k]; });
}
// Random graphs of which the site keeps a local copy (data/local-files.js, kept by hand): the viewer then loads
// them like the DIMACS and BHOSLIB graphs. The other random graphs need a copy of the file on the reader's side.
(() => {
  const D = window.CLIMAX_DATA, F = window.CLIMAX_LOCAL_FILES || {};
  if (!D) return;
  for (const g of D.graphs) if (!g.served && F[g.name]) { g.served = true; g.file = F[g.name]; g.localCopy = true; }
  D.counts.servedAll = D.graphs.filter(g => g.served).length;
})();
fillNumbers(window.CLIMAX_DATA);
// Links of the paper, the code and the reproducibility material (data/links.js): an element with data-link="key"
// becomes a link when the key has a URL. While the key is empty the element keeps its text and is marked as
// pending, or, with data-link-pending="hide", is hidden together with its closest [data-link-row]. An element with
// data-pending-note="key1 key2 ..." (the one note "available after publication" of a page) is hidden once all
// of its keys have a URL.
(() => {
  const L = window.CLIMAX_LINKS || {};
  document.querySelectorAll('[data-link]').forEach(el => {
    const k = el.dataset.link, url = L[k];
    if (!url) {
      if (el.dataset.linkPending === 'hide') (el.closest('[data-link-row]') || el).hidden = true;
      else if (el.dataset.linkPending !== 'text') el.classList.add('pending-link');
      return;
    }
    const a = document.createElement('a'); a.href = url; a.className = 'live-link';
    a.textContent = L[k + 'Label'] || el.dataset.linkText || url;
    if (/^https?:/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
    el.replaceChildren(a); el.classList.add('is-live');
    const row = el.closest('[data-link-row]'); if (row) row.hidden = false;
  });
  document.querySelectorAll('[data-pending-note]').forEach(el => {
    if (el.dataset.pendingNote.split(/\s+/).filter(Boolean).every(k => L[k])) el.hidden = true;
  });
})();
