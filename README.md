# CliMax — Exact Solvers for Maximum Clique Problems

Three branch-and-bound solvers for unweighted, vertex-weighted, and edge-weighted maximum clique problems, by
Stefano Coniglio, Fabio Furini, Javier Laserna and Pablo San Segundo: CliMax-u for the maximum clique problem
(MCP), CliMax-v for the maximum weight clique problem (MWCP) and CliMax-e for the edge-weighted maximum clique
problem (EWMCP), with any non-negative integer weights read from the graph file. In the tests on this site the
weights follow the convention of the literature for these graphs: w(i) = (i mod 200) + 1 for vertices,
c(i, j) = ((i + j) mod 200) + 1 for edges, with vertex weights zero for the EWMCP.

This is the companion site of the paper *CliMax: Three Clique Problems, One Modern Exact Solver* (manuscript,
2026). It presents the method, the 455 benchmark graphs (80 DIMACS, 25 BHOSLIB, 350 random) with the cliques
CliMax finds on them, checks every clique in the browser, and gathers the reproducibility material of the paper.

- [`index.html`](index.html): home page, with a small weighted example whose optimal clique changes with the
  objective, and the links to the paper, the method and the benchmarks.
- [`method.html`](method.html): how CliMax solves maximum clique problems: the common skeleton (partial clique,
  candidates, incumbent, pruned set and branching set), one section per solver (objective, bound construction,
  bound strengthening, example) and the four search schemes they share (upward, downward, bidirectional,
  parallel), with references to the sections of the paper. Its figures are `assets/figures/method_*.svg`.
- [`gallery.html`](gallery.html): one card per graph, with the value of its clique under each problem and its
  status (*optimal*: proved by CliMax; *best found*: not proved; *not yet on the site*: no result yet), and the
  reference value (*ref*: known optimum or best known value) when the clique is not proved optimal. Every filter
  is kept in the URL: `gallery.html?problem=v&family=bhoslib&density=0.6-0.8&status=optimal&q=frb`.
- [`viewer.html`](viewer.html): draws a graph with its clique, lists the vertices of the clique with their
  weights, checks every pair and computes the value under the problem's weights. It keeps apart what is checked
  in the browser (feasibility and value), what the solver proved (optimality), the reference value and the
  absence of a result. It also reads your own files (DIMACS graph, plain or `.gz`, with its own weights if it has
  `n i w` and `e i j c` lines; clique as a list of vertex numbers). Links:
  `viewer.html?instance=NAME&problem=u` (or `v`, `e`) opens a benchmark graph,
  `viewer.html?example=fig01&problem=v` the example of the home page.
- [`instances.html`](instances.html): the format, the DIMACS and BHOSLIB graphs to download, and the random
  graphs with the generator command, its version and the checksums.
- [`paper.html`](paper.html): paper, code, and reproducibility: the reference to cite, then the PDF, the code
  (release 2.1.0, tag `v2.1.0`, the version that runs the experiments of the paper), the instances, the raw
  results, the protocol and the commands that regenerate the tables, and the data already online.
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
Graph button; the example of the home page works in both cases).

## Links of the paper, the code and the material

The links live in one place, [`data/links.js`](data/links.js): `paper` (journal page or DOI, with an optional
`paperLabel`), `pdf`, `code` (public repository), `release` (release 2.1.0), `instances` (all 455 graphs),
`results` (raw results), `protocol` and `tables`. While a value is empty, every element `data-link="key"` of the
pages shows its placeholder, "available with the paper"; once the URL is filled in, it becomes a link.

## Files kept by hand

- [`data/local-files.js`](data/local-files.js): the random graphs of which the site keeps a copy (now
  `er-n150-p90-s01`); the pages then treat them as served graphs. A file added there must be the `.clq.gz` of
  the frozen benchmark, checked against the manifest.
- The figures of the method page and the example of the home page are drawn by small scripts kept outside this
  repository; their numbers were checked by enumerating all the cliques of each graph, and the home example also
  with the three solvers.

## Rebuilding the data

The files under `data/` (except `links.js` and `local-files.js`), the served DIMACS and BHOSLIB graphs and the
numbers marked `data-n` in the pages are generated from the CliMax runs by a script kept with the CliMax code,
not in this repository. It checks every clique against its graph (adjacency, then its value under the problem's
weights) before it is published, and it stops on any disagreement with a known optimum.

## Licence

The pages, scripts and texts of this site are under the MIT licence ([LICENSE](LICENSE)). The DIMACS and
BHOSLIB graphs in `instances/` keep the terms of their sources (Johnson and Trick 1996; Ke Xu's BHOSLIB).
