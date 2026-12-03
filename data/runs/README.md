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
