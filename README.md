# CliMax: maximum cliques of the benchmark graphs

CliMax is a suite of exact branch-and-bound solvers for maximum clique problems, by Stefano Coniglio, Fabio
Furini, Javier Laserna and Pablo San Segundo: CliMax-u without weights (MCP), CliMax-v with vertex weights
(MWCP) and CliMax-e with edge weights (EWMCP), any non-negative integer weights read from the graph file. In
the tests on this site the weights follow the convention of the literature for these graphs: w(i) = (i mod
200) + 1 for vertices, c(i, j) = ((i + j) mod 200) + 1 for edges.

This site presents the method, the 455 benchmark graphs (80 DIMACS, 25 BHOSLIB, 350 random) and the cliques
CliMax finds on them, and checks every clique in the browser.

- [`index.html`](index.html): home page.
- [`gallery.html`](gallery.html): one card per graph, with the value and the status of its clique under each
  problem (*optimal*: proved by CliMax; *best found*: not proved; *not yet on the site*: to come from the final campaign).
- [`viewer.html`](viewer.html): draws a graph with its clique, lists the vertices of the clique with their
  weights, checks every pair and computes the value under the problem's weights. It also reads your own files
  (DIMACS graph, plain or `.gz`, with its own weights if it has `n i w` and `e i j c` lines; clique as a list
  of vertex numbers). `viewer.html?instance=NAME&problem=u`
  (or `v`, `e`) opens a benchmark graph.
- [`method.html`](method.html), [`instances.html`](instances.html), [`paper.html`](paper.html).
- [`instances/`](instances): the DIMACS and BHOSLIB graphs (`.clq.gz`). The random graphs (664 MB compressed) are not served:
  they will be released with the code and the paper; [`data/random_manifest.csv`](data/random_manifest.csv)
  gives n, p, seed, edges and the SHA-256 of each.
- [`data/solutions.csv`](data/solutions.csv): every graph and problem with the value, status and vertices of
  its clique, the known value and where the clique comes from. [`data/site-data.json`](data/site-data.json):
  the same data as the pages use it (also as `data/site-data.js`, so that the pages work from `file://`).

Paper: under preparation. Code: released with the paper.

Static site, no build step to serve it and no external resources: it works from GitHub Pages and from
`file://` (opened from a file, the viewer cannot fetch the graph files by itself and asks for them with the
Graph button).

## Adding the paper and the code

The links live in one place, [`data/links.js`](data/links.js). Put the URL of the paper in `paper` (and, if
wanted, the text of the link in `paperLabel`) and the public repository in `code`. Every page then shows the
links instead of "under preparation" and "released with the paper", and the boxed link of the header points
to the paper.

## Rebuilding the data

The files under `data/`, the served graphs and the numbers in the pages are generated from the CliMax runs by a
script kept with the CliMax code, not in this repository. It checks every clique against its graph (adjacency,
then its value under the problem's weights) before it is published, and it stops on any disagreement with a
known optimum.

## Licence

The pages, scripts and texts of this site are under the MIT licence ([LICENSE](LICENSE)). The DIMACS and
BHOSLIB graphs in `instances/` keep the terms of their sources (Johnson and Trick 1996; Ke Xu's BHOSLIB).

