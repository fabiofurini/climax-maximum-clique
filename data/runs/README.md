# CliMax runs made for this site

`climax_30s_2026_12_03.csv`: CliMax-u, CliMax-v and CliMax-e with their default options, on 3 December 2026,
one run per graph and problem, 30 s per run (`--time 30 --time-scope run`), one run per core on the
efficiency cores of an Intel Core i7-12700, `--print-clique` for the clique (`witness`). Weights:
`--weights vertex-dimacs` for CliMax-v, `--weights dimacs` for CliMax-e. Build `solver_version` of the
solvers as they print it. The runs went in order of the number of edges and were stopped before the end, so
they cover the smaller graphs only; the others are filled in from the final campaign.

The columns are those of the campaign runner (instance, family, n, m, problem, solver, mode, value, proven,
upper_bound, witness_size, solver_seconds, time_limit, exit_status, started_utc, solver_version,
binary_sha256, command, witness); the site's data script reads every CSV of this folder.

`climax_ve_30s_2026_12_12.csv`: CliMax-VE, the general problem with weights on the vertices and on the edges
(`climax-e --weights vertex-edge-dimacs`: w(i) = (i mod 200) + 1, c(i, j) = ((i + j) mod 20) + 1 on one-based
labels), default options otherwise, on 12 December 2026, build 098a9295 (CliMax 2.3.0 and the rule), one run per
graph, 30 s per run (`--time 30 --time-scope run`), one run per physical core on three performance cores of an
Intel Core i7-12700, `--print-clique` for the clique. Problem `ve`, outside the final campaign and the totals of
the pages; it covers the graphs with up to 1,000,000 edges (391 of 455), the larger ones to come.
