// Gallery: one family at a time (tabs), 24 cards per page for the graphs with a clique under the selected objective,
// the other graphs in a compact list; every choice (family, vertices, objective, filters, page) is kept in the URL.
(() => {
  const D = window.CLIMAX_DATA, T = window.CLIMAX_THUMBS || {};
  const $ = id => document.getElementById(id);
  const grid = $('cards'), count = $('count');
  if (!D) { count.textContent = 'The data file data/site-data.js is missing.'; return; }
  const PER = 24, FAMS = ['dimacs', 'bhoslib', 'random'];
  const nsel = $('nsel'), den = $('density'), stat = $('status'), q = $('q');
  const qs = new URLSearchParams(location.search);
  let prob = PROBLEMS.includes(qs.get('problem')) ? qs.get('problem') : 'u';
  let fam = qs.get('family') || 'dimacs', page = Math.max(1, parseInt(qs.get('page')) || 1);
  let nWanted = qs.get('n') || '';
  if (fam.startsWith('random:')) { nWanted = fam.slice(7); fam = 'random'; }   // links of the earlier gallery
  if (!FAMS.includes(fam)) fam = 'dimacs';
  for (const n of [...new Set(D.graphs.filter(g => g.family === 'random').map(g => g.n))].sort((a, b) => a - b)) {
    const o = document.createElement('option'); o.value = String(n);
    o.textContent = `n = ${fmt(n)} (${D.graphs.filter(g => g.family === 'random' && g.n === n).length})`; nsel.appendChild(o);
  }
  const pick = (el, v) => { if (v && [...el.options].some(o => o.value === v)) el.value = v; };
  pick(nsel, nWanted); pick(den, qs.get('density')); pick(stat, qs.get('status'));
  if (qs.get('q')) q.value = qs.get('q');

  const valText = (g, p) => { const s = g[p]; return s && s.value != null ? fmt(s.value) : '—'; };
  const refText = (g, p) => {
    const s = g[p]; if (!s || !s.known || s.status === 'optimal') return '';
    const what = s.known.status === 'optimum' ? 'known optimum' : 'best known value';
    return `<span class="ref" title="Reference value (${what}): ${fmt(s.known.value)}">ref ${fmt(s.known.value)}${s.known.status === 'optimum' ? '' : '*'}</span>`;
  };
  const statusOf = (g, p) => g[p] ? g[p].status : 'open';
  const hasClique = (g, p) => !!(g[p] && g[p].clique && g[p].clique.length);

  const cardOf = new Map();
  const makeCard = g => {
    const a = document.createElement('a'); a.className = 'card';
    a.innerHTML = `<div class="card-top"><strong></strong><span class="cval"></span></div><canvas aria-hidden="true"></canvas>`
      + `<div class="meta">${fmt(g.n)} vertices · ${fmt(g.m)} edges · density ${g.density.toFixed(2)}${g.served ? '' : '<span class="tag-local" title="This random graph is not served by the site: the viewer needs your copy of the file to check the clique">local copy needed</span>'}</div>`
      + `<div class="vals">${PROBLEMS.map(p => `<b data-p="${p}">${PINFO[p].short}</b><span class="v" data-p="${p}">${valText(g, p)} ${refText(g, p)}</span>${statusBadge(statusOf(g, p))}`).join('')}</div>`;
    a.querySelector('strong').textContent = g.name; a._g = g; return a;
  };
  const card = g => { if (!cardOf.has(g.name)) cardOf.set(g.name, makeCard(g)); return cardOf.get(g.name); };

  const matches = (g, withFam) => {
    const d = den.value, s = stat.value, t = q.value.trim().toLowerCase();
    const [d0, d1] = d ? d.split('-').map(Number) : [0, 2];
    if (withFam && g.family !== fam) return false;
    if (withFam && fam === 'random' && nsel.value && g.n !== +nsel.value) return false;
    return g.density >= d0 && g.density < d1 && (!s || statusOf(g, prob) === s) && (!t || g.name.toLowerCase().includes(t));
  };
  const filtersOn = () => !!(den.value || stat.value || q.value.trim() || (fam === 'random' && nsel.value));

  const apply = (keepPage) => {
    if (!keepPage) page = 1;
    document.querySelectorAll('.gtab').forEach(b => b.setAttribute('aria-selected', b.dataset.f === fam));
    document.querySelectorAll('#prob button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === prob));
    $('nBox').hidden = fam !== 'random';
    const t = q.value.trim().toLowerCase();
    // with a search, each tab says how many of its graphs match
    document.querySelectorAll('.gtab').forEach(b => {
      const f = b.dataset.f, all = D.graphs.filter(g => g.family === f).length, hit = D.graphs.filter(g => g.family === f && matches(g, false)).length;
      b.querySelector('span').innerHTML = filtersOn() && (den.value || stat.value || t) ? `<span class="hits">${fmt(hit)}</span> / ${fmt(all)}` : fmt(all);
    });
    const list = D.graphs.filter(g => matches(g, true));
    const withK = list.filter(g => hasClique(g, prob)), without = list.filter(g => !hasClique(g, prob));
    const pages = Math.max(1, Math.ceil(withK.length / PER)); page = Math.min(page, pages);
    const shown = withK.slice((page - 1) * PER, page * PER).map(card);
    grid.replaceChildren(...shown);
    for (const c of shown) {
      const g = c._g, st = statusOf(g, prob);
      c.href = `viewer.html?instance=${encodeURIComponent(g.name)}&problem=${prob}`;
      c.querySelector('.cval').textContent = `${PINFO[prob].sym} = ${valText(g, prob)}`;
      const kn = g[prob] && g[prob].known && st !== 'optimal' ? `; reference value ${fmt(g[prob].known.value)}` : '';
      c.setAttribute('aria-label', `${g.name}: ${g.n} vertices; ${PINFO[prob].name} value ${valText(g, prob)}, ${STATUS[st]}${kn}${g.served ? '' : '; local copy needed to check'}. Open in the viewer`);
      c.querySelectorAll('[data-p]').forEach(el => el.classList.toggle('sel', el.dataset.p === prob));
      if (c._drawn !== prob) { c._drawn = prob; requestAnimationFrame(() => drawThumb(c.querySelector('canvas'), T[g.name], prob, {density: g.density})); }
    }
    const famName = FAMILY[fam] + (fam === 'random' && nsel.value ? `, n = ${fmt(+nsel.value)}` : '');
    count.textContent = list.length ? `${FAMILY[fam]}: ${fmt(list.length)} graph${list.length === 1 ? '' : 's'}` + (without.length ? ` · ${fmt(withK.length)} with a clique on the site, the others listed below` : '') : `No ${famName} graphs match`;
    // empty state
    const empty = list.length === 0;
    $('empty').hidden = !empty;
    if (empty) {
      const other = FAMS.filter(f => f !== fam).map(f => [f, D.graphs.filter(g => g.family === f && matches(g, false)).length]).filter(x => x[1]);
      $('emptyMore').innerHTML = other.length ? 'Matches in other families: ' + other.map(([f, k]) => `<a href="#" data-go="${f}">${FAMILY[f]} (${fmt(k)})</a>`).join(', ') + '.' : 'No graph of any family matches these filters.';
      $('emptyMore').querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); fam = a.dataset.go; nsel.value = ''; apply(); });
    }
    $('bClear').hidden = !filtersOn();
    // pages
    const pager = $('pager'); pager.replaceChildren();
    if (pages > 1) {
      const btn = (label, to, cur, aria) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (aria) b.setAttribute('aria-label', aria);
        if (cur) b.setAttribute('aria-current', 'page'); if (to < 1 || to > pages) b.disabled = true; else b.onclick = () => { page = to; apply(true); grid.scrollIntoView({block: 'start'}); }; pager.appendChild(b); };
      btn('←', page - 1, false, 'Previous page');
      for (let i = 1; i <= pages; i++) btn(String(i), i, i === page, `Page ${i}`);
      btn('→', page + 1, false, 'Next page');
    }
    // the graphs without a clique for this objective
    const nc = $('noclique');
    nc.hidden = without.length === 0;
    $('ncSum').textContent = `${fmt(without.length)} ${famName} graph${without.length === 1 ? '' : 's'} without a clique on the site for the ${PINFO[prob].name}: name, size and reference value`;
    $('ncTable').innerHTML = '<thead><tr><th>Graph</th><th class="num">Vertices</th><th class="num">Edges</th><th class="num">Reference value</th></tr></thead><tbody>'
      + without.map(g => { const k = g[prob] && g[prob].known; return `<tr><td><a href="viewer.html?instance=${encodeURIComponent(g.name)}&problem=${prob}">${g.name}</a>${g.served ? '' : ' <span class="small muted">(local copy needed)</span>'}</td><td class="num">${fmt(g.n)}</td><td class="num">${fmt(g.m)}</td><td class="num">${k ? fmt(k.value) + (k.status === 'optimum' ? '' : '*') : '—'}</td></tr>`; }).join('') + '</tbody>';
    if (t && without.length && !withK.length) nc.open = true;   // a search that only reaches this list opens it
    const P = D.problems[prob];
    const veNote = prob === 've' ? 'Both weights: w(i) = (i mod 200) + 1 on the vertices and c(i, j) = ((i + j) mod 20) + 1 on the edges, 30 s runs of CliMax-ve on the graphs with up to 1,000,000 edges, the larger ones to come. ' : '';
    $('gnote').textContent = veNote + `${PINFO[prob].name} (${PINFO[prob].solver}), all families: ${fmt(P.cliques)} cliques on the site, ${fmt(P.optimal)} proved optimal, ${fmt(P.best)} best found and not proved${P.open ? `, ${fmt(P.open)} graphs not yet on the site` : ''}. "ref": the reference value, shown when the clique is not proved optimal (* best known value, optimality not proved). A card draws at most 48 vertices besides the clique and a sample of their edges.`;
    try {
      const u = new URLSearchParams();
      if (fam !== 'dimacs') u.set('family', fam);
      if (fam === 'random' && nsel.value) u.set('n', nsel.value);
      if (prob !== 'u') u.set('problem', prob);
      if (den.value) u.set('density', den.value);
      if (stat.value) u.set('status', stat.value);
      if (q.value.trim()) u.set('q', q.value.trim());
      if (page > 1) u.set('page', page);
      history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
    } catch (e) {}
  };
  const clear = () => { den.value = ''; stat.value = ''; q.value = ''; nsel.value = ''; apply(); };
  document.querySelectorAll('.gtab').forEach(b => b.onclick = () => { fam = b.dataset.f; apply(); });
  document.querySelectorAll('#prob button').forEach(b => b.onclick = () => { prob = b.dataset.p; apply(true); });
  nsel.onchange = den.onchange = stat.onchange = () => apply(); q.oninput = () => apply();
  $('bClear').onclick = $('bClear2').onclick = clear;
  apply(true);
})();
