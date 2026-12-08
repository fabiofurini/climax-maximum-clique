// Gallery: one card per benchmark graph, its clique under the selected problem, filters.
(() => {
  const D = window.CLIMAX_DATA, T = window.CLIMAX_THUMBS || {};
  const grid = document.getElementById('cards'), count = document.getElementById('count');
  if (!D) { count.textContent = 'The data file data/site-data.js is missing.'; return; }
  const $ = id => document.getElementById(id), fam = $('family'), den = $('density'), stat = $('status'), q = $('q');
  const qs = new URLSearchParams(location.search);
  let prob = PROBLEMS.includes(qs.get('problem')) ? qs.get('problem') : 'u';

  // families: DIMACS, BHOSLIB, then the random graphs by number of vertices
  const add = (parent, value, label) => { const o = document.createElement('option'); o.value = value; o.textContent = label; parent.appendChild(o); };
  for (const f of ['dimacs', 'bhoslib']) add(fam, f, `${FAMILY[f]} (${D.families[f] || 0})`);
  const og = document.createElement('optgroup'); og.label = 'Random G(n, p)'; fam.appendChild(og);
  add(og, 'random', `All random (${D.families.random || 0})`);
  for (const n of [...new Set(D.cells.map(c => c.n))]) add(og, 'random:' + n, `n = ${fmt(n)} (${D.graphs.filter(g => g.family === 'random' && g.n === n).length})`);
  // every filter is kept in the URL: problem, family, density, status and the search text
  const pick = (el, v) => { if (v && [...el.options].some(o => o.value === v)) el.value = v; };
  pick(fam, qs.get('family')); pick(den, qs.get('density')); pick(stat, qs.get('status'));
  if (qs.get('q')) q.value = qs.get('q');

  const valText = (g, p) => { const s = g[p]; return s && s.value != null ? fmt(s.value) : '—'; };
  // the reference value, shown when the clique of the site is not proved optimal (or is missing)
  const refText = (g, p) => {
    const s = g[p]; if (!s || !s.known || s.status === 'optimal') return '';
    const what = s.known.status === 'optimum' ? 'known optimum' : 'best known value';
    return `<span class="ref" title="Reference value (${what}): ${fmt(s.known.value)}">ref ${fmt(s.known.value)}${s.known.status === 'optimum' ? '' : '*'}</span>`;
  };
  // graphs with a clique on the site first, within each family
  const FO = {dimacs: 0, bhoslib: 1, random: 2}, has = g => PROBLEMS.some(p => g[p] && g[p].clique) ? 0 : 1;
  const order = D.graphs.map((g, i) => [g, i]).sort((a, b) => FO[a[0].family] - FO[b[0].family] || has(a[0]) - has(b[0]) || a[1] - b[1]).map(x => x[0]);
  const cards = order.map(g => {
    const a = document.createElement('a'); a.className = 'card';
    a.dataset.name = g.name.toLowerCase();
    a.innerHTML = `<div class="card-top"><strong></strong><em>${FAMILY[g.family]}</em></div><canvas aria-hidden="true"></canvas>`
      + `<div class="meta">${fmt(g.n)} vertices · ${fmt(g.m)} edges · density ${g.density.toFixed(2)}${g.served ? '' : ' · local copy needed to check'}</div>`
      + `<div class="vals">${PROBLEMS.map(p => `<b data-p="${p}">${PINFO[p].short}</b><span class="v" data-p="${p}">${valText(g, p)} ${refText(g, p)}</span>${g[p] ? statusBadge(g[p].status) : ''}`).join('')}</div>`;
    a.querySelector('strong').textContent = g.name;
    a._g = g; grid.appendChild(a); return a;
  });
  const drawn = new WeakMap();
  const paint = a => { drawThumb(a.querySelector('canvas'), T[a._g.name], prob); drawn.set(a, prob); };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && drawn.get(e.target) !== prob) paint(e.target); }), {rootMargin: '400px'});
  cards.forEach(c => io.observe(c));

  const apply = () => {
    const f = fam.value, d = den.value, s = stat.value, t = q.value.trim().toLowerCase();
    const [d0, d1] = d ? d.split('-').map(Number) : [0, 2];
    let k = 0;
    for (const c of cards) {
      const g = c._g, st = g[prob] ? g[prob].status : 'open';
      const famOk = !f || (f.startsWith('random:') ? g.family === 'random' && g.n === +f.slice(7) : g.family === f);
      const on = famOk && g.density >= d0 && g.density < d1 && (!s || st === s) && (!t || c.dataset.name.includes(t));
      c.hidden = !on; k += on;
      c.href = `viewer.html?instance=${encodeURIComponent(g.name)}&problem=${prob}`;
      const kn = g[prob] && g[prob].known && st !== 'optimal' ? `; reference value ${fmt(g[prob].known.value)}` : '';
      c.setAttribute('aria-label', `${g.name}: ${g.n} vertices; ${PINFO[prob].name} value ${valText(g, prob)}, ${STATUS[st]}${kn}. Open in the viewer`);
      c.querySelectorAll('[data-p]').forEach(el => el.classList.toggle('sel', el.dataset.p === prob));
    }
    count.textContent = `${fmt(k)} of ${fmt(cards.length)} graphs`;
    document.querySelectorAll('#prob button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === prob));
    cards.forEach(c => { if (!c.hidden && drawn.has(c) && drawn.get(c) !== prob) paint(c); });
    const P = D.problems[prob];
    $('gnote').textContent = `${PINFO[prob].name} (${PINFO[prob].solver}): ${fmt(P.cliques)} cliques on the site, ${fmt(P.optimal)} proved optimal, ${fmt(P.best)} best found and not proved, ${fmt(P.open)} graphs not yet on the site. "ref": the reference value, shown when the clique is not proved optimal (* best known value, optimality not proved). The cards draw at most ${48} vertices besides the cliques and a sample of their edges.`;
    try {
      const u = new URLSearchParams();
      if (prob !== 'u') u.set('problem', prob);
      if (f) u.set('family', f);
      if (d) u.set('density', d);
      if (s) u.set('status', s);
      if (t) u.set('q', q.value.trim());
      history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
    } catch (e) {}
  };
  document.querySelectorAll('#prob button').forEach(b => b.onclick = () => { prob = b.dataset.p; apply(); });
  fam.onchange = den.onchange = stat.onchange = apply; q.oninput = apply; apply();
})();
