# CliMax — Exact Solvers for Maximum Clique Problems

Branch-and-bound solvers for unweighted, vertex-weighted, edge-weighted, and vertex-and-edge-weighted maximum
clique problems, by Stefano Coniglio, Fabio Furini, Javier Laserna and Pablo San Segundo: CliMax-u for the maximum
clique problem (MCP), CliMax-v for the maximum weight clique problem (MWCP), CliMax-e for the edge-weighted maximum
clique problem (EWMCP) and CliMax-ve for the general problem with weights on both, with any non-negative integer
weights read from the graph file. In the tests on this site the weights follow the convention of the literature
for these graphs: w(i) = (i mod 200) + 1 for vertices, c(i, j) = ((i + j) mod 200) + 1 for edges, with vertex
weights zero for the EWMCP; CliMax-ve takes w(i) = (i mod 200) + 1 and c(i, j) = ((i + j) mod 20) + 1, so that
vertices and edges weigh about the same in an optimal clique.

This is the companion site of the paper *CliMax: Three Clique Problems, One Modern Exact Solver* (manuscript,
2026). It presents the method, the 455 benchmark graphs (80 DIMACS, 25 BHOSLIB, 350 random) with the cliques
CliMax finds on them, checks every clique in the browser, and gathers the reproducibility material of the paper.

- [`index.html`](index.html): home page: the K5 of the logo, what CliMax solves and what it takes from CliSAT,
  a short "From CliSAT to CliMax", the method in three steps, a few benchmark cards, and the paper.
- [`method.html`](method.html): how CliMax solves maximum clique problems: the common skeleton (partial clique,
  candidates, incumbent, pruned set and branching set), one section per solver (objective, bound construction,
  bound strengthening, example) and the four search schemes they share (upward, downward, bidirectional,
  parallel). Its figures are `assets/figures/method_*.svg`.
- [`gallery.html`](gallery.html): one family at a time (tabs DIMACS, BHOSLIB, Random, with a vertex-count menu for
  the random graphs), four objectives (unweighted, vertex weights, edge weights, and both: CliMax-ve, from 30 s runs
  on the graphs with up to 1,000,000 edges so far), 24 cards per page for the graphs with a clique under the selected objective, with its status
  (*optimal*: proved by CliMax; *best found*: not proved) and the reference value (*ref*) when the clique is not
  proved optimal; the graphs without a clique are in a collapsible list. Everything is kept in the URL:
  `gallery.html?family=random&n=200&problem=v&density=0.8-1.01&status=optimal&q=er&page=2` (`problem=u`, `v`, `e` or `ve`).
- [`viewer.html`](viewer.html): draws a graph with its clique, lists the vertices of the clique with their
  weights, checks every pair and computes the value under the problem's weights. It keeps apart what is checked
  in the browser (feasibility and value), what the solver proved (optimality), the reference value and the
  absence of a result. It also reads your own files (DIMACS graph, plain or `.gz`, with its own weights if it has
  `n i w` and `e i j c` lines; clique as a list of vertex numbers). The button "Download this clique" writes the
  clique shown as a text file (comment lines `c` with the graph, the problem, the weights, the value and the
  status, then `clique: v1 v2 ...`, the format of `climax-u --print-clique`, which the viewer reads back). Links:
  `viewer.html?instance=NAME&problem=u` (or `v`, `e`, `ve`) opens a benchmark graph,
  `viewer.html?example=fig01&problem=v` the example "one graph, four objectives", drawn above the viewer with
  only the weights of the selected objective. Weights are read and summed exactly (BigInt); a malformed graph is
  rejected with the line at fault, next to the input, and the previous result is cleared.
- [`instances.html`](instances.html): the downloads first (graphs, `instances/SHA256SUMS.txt`, the random
  manifest, `solutions.csv`) with the two weight formulas, then the format, the DIMACS and BHOSLIB graphs, and the
  random graphs with the generator command, its version and the checksums. The tables of the DIMACS and BHOSLIB
  graphs have a column "Clique" with one link per problem (U, V, E, VE) that downloads the clique of the site in the
  viewer's text format, written in the browser from `data/site-data.js` (`siteCliqueText` in `assets/site.js`).
- [`paper.html`](paper.html): paper, code, and reproducibility: the files online now (a snapshot of the
  catalogue), the reference to cite, the material (PDF, release 2.4.0, instances, raw results, protocol, tables),
  the comparison with the baseline of each problem (a slot filled after the final campaign), the protocol and
  the commands.
- [`instances/`](instances): the DIMACS and BHOSLIB graphs (`.clq.gz`) and one random graph,
  `instances/random/er-n150-p90-s01.clq.gz`. The other random graphs (664 MB compressed) are not served: the
  viewer asks for a local copy, regenerated with the generator `generate_random.cpp` released with the code
  (benchmark frozen at the tag `random-benchmark-2026-12-03`); [`data/random_manifest.csv`](data/random_manifest.csv)
  gives n, p, seed, edges and the SHA-256 of each.
- [`data/solutions.csv`](data/solutions.csv): every graph and problem with the value, status and vertices of
  its clique, the reference value and where the clique comes from. [`data/site-data.json`](data/site-data.json):
  the same data as the pages use it (also as `data/site-data.js`, so that the pages work from `file://`).

Static site, no build step to serve it and no external resources: it works from GitHub Pages and from
`file://` (opened from a file, the viewer cannot fetch the graph files by itself and asks for them with the
Graph button; the example of the viewer works in both cases).

## Links of the paper, the code and the material

The links live in one place, [`data/links.js`](data/links.js): `paper` (journal page or DOI, with an optional
`paperLabel`), `pdf`, `code` (public repository), `release` (release 2.4.0), `instances` (all 455 graphs),
`generator` (the random generator at its tag), `results` (raw results), `protocol` and `tables`. While a value is
empty, an element `data-link="key"` is hidden (`data-link-pending="hide"`) or keeps its placeholder, and each
page shows one note (`data-pending-note`) saying that the material is linked when public; once the URL is
filled in, the element becomes a link and the note disappears.

## Files kept by hand

- [`data/local-files.js`](data/local-files.js): the random graphs of which the site keeps a copy (now
  `er-n150-p90-s01`); the pages then treat them as served graphs. A file added there must be the `.clq.gz` of
  the frozen benchmark, checked against the manifest.
- The figures of the method page and the example of the viewer are drawn by small scripts kept outside this
  repository; their numbers were checked by enumerating all the cliques of each graph, and the example also with
  the three solvers.
- [`instances/SHA256SUMS.txt`](instances/SHA256SUMS.txt): the SHA-256 of every served `.clq.gz`.

## Rebuilding the data

The files under `data/` (except `links.js` and `local-files.js`), the served DIMACS and BHOSLIB graphs and the
numbers marked `data-n` in the pages are generated from the CliMax runs by a script kept with the CliMax code,
not in this repository. It checks every clique against its graph (adjacency, then its value under the problem's
weights) before it is published, and it stops on any disagreement with a known optimum.

## Licence

The pages, scripts and texts of this site are under the MIT licence ([LICENSE](LICENSE)). The DIMACS and
BHOSLIB graphs in `instances/` keep the terms of their sources (Johnson and Trick 1996; Ke Xu's BHOSLIB).
