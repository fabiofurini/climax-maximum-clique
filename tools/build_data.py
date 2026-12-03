#!/usr/bin/env python3
"""Build the data of the CliMax site from the CLIMAX repository.

    python3 tools/build_data.py [--climax PATH] [--runs CSV ...] [--report-only]

Reads, from the CLIMAX repository (default: ../CLIMAX next to this site):
  instances/final_benchmark.csv, random_manifest.csv      the 455 graphs (family, n, m, seed, p);
  experiments/final_3600_2026_12/runner/known_*.csv      the known optima and where each comes from;
  experiments/final_3600_2026_12/results/*/results.csv   CliMax runs of the final campaign (smoke tests now,
                                                          the definitive campaign later: same columns);
  experiments/final_3600_2026_12/runner/check_clique.py  the checker every clique goes through;
and, from this site, data/runs/*.csv (CliMax runs made for the site, same columns) and every --runs CSV.

Only rows of a CliMax solver (solver climax-u, climax-v, climax-e) with a clique in the `witness` column are used.
Every clique is checked with check_clique.py on the graph (adjacency, then its value under the problem's rule)
and must have the value its run reports. Per graph and problem the site keeps a proved clique if there is one,
otherwise the clique of largest value. A clique is "optimal" only when its run proved it.

The script stops (exit 1) on a disagreement: two proofs with different values, a proof that contradicts a
known optimum or falls below a known clique, or a clique above a known optimum.

Writes data/site-data.json and data/site-data.js (the same object, readable from file://), data/thumbs.js,
data/solutions.csv, copies the DIMACS and BHOSLIB graphs of the benchmark to instances/, the figures to
assets/figures/, and writes the computed numbers into the pages (elements with data-n="key").
"""
import argparse
import csv
import glob
import gzip
import hashlib
import itertools
import json
import os
import random
import re
import shutil
import sys
import time

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROBLEMS = ("u", "v", "e")
PNAME = {"u": "MCP", "v": "MWCP", "e": "EWMCP"}
SOLVER = {"u": "CliMax-u", "v": "CliMax-v", "e": "CliMax-e"}
FIGURES = ["figu01_example.svg", "figu02_node.svg", "figu04_propagation.svg", "fig02_theta.svg"]
LOGOS = ["climax-icon.svg", "climax-u-icon.svg", "climax-v-icon.svg", "climax-e-icon.svg"]
THUMB_OTHERS = 48      # vertices drawn on a card besides the cliques
THUMB_CLIQUE = 32      # at most this many vertices of a clique are drawn on a card
THUMB_EDGES = 200      # at most this many sampled edges are stored per card


def read_csv(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def source_label(src):
    """A short label of where a known value comes from (no file paths, no other solvers' names)."""
    parts = []
    if "BHOSLIB hidden clique" in src:
        parts.append("hidden clique of the BHOSLIB generator (ω = N for frbN-d-k)")
    if "CliSAT appendix" in src:
        parts.append("literature (CliSAT appendix and earlier papers)")
    if "DAM Table 2" in src:
        parts.append("published (DAM, Table 2)")
    if "published value" in src:
        parts.append("published value")
    if re.search(r"proven within \d+ s", src):
        parts.append("proved by CliMax in an earlier run" if "climax" in src.lower()
                     else "proved in an earlier run of the project")
    return "; ".join(parts) or "recorded in the known-optima file"


def load_known(root):
    run = os.path.join(root, "experiments/final_3600_2026_12/runner")
    out = {}
    for p, fn, col in (("u", "known_omega_mcp.csv", "omega"), ("v", "known_opt_v.csv", "opt"),
                       ("e", "known_opt_e.csv", "opt")):
        for r in read_csv(os.path.join(run, fn)):
            out[(r["name"], p)] = {"value": int(r[col]), "status": r[col + "_status"],
                                   "source": source_label(r["source"])}
    return out


def run_sources(root, extra):
    files = sorted(glob.glob(os.path.join(root, "experiments/final_3600_2026_12/results/*/results.csv")))
    files += sorted(glob.glob(os.path.join(SITE, "data/runs/*.csv")))
    files += extra
    return files


def provenance(path, row):
    """What a clique comes from, for solutions.csv: a site run, a smoke test of the campaign runner, or the final
    campaign. The pages say only "found by CliMax", "proved optimal by CliMax" or "best found, not proved"."""
    path = os.path.abspath(path)
    t = row.get("time_limit") or "?"
    t = f"{int(float(t)):,}" if t.replace(".", "").isdigit() else t
    day = (row.get("started_utc") or "")[:10]
    try:
        day = time.strftime("%-d %B %Y", time.strptime(day, "%Y-%m-%d"))
    except ValueError:
        pass
    if path.startswith(os.path.join(SITE, "data/runs")):
        return f"CliMax, {t} s run of {day}"
    if "smoke" in os.path.basename(os.path.dirname(path)):
        return f"CliMax, smoke test of {day} ({t} s)"
    return f"CliMax, final campaign ({t} s)"


def load_runs(root, extra, names):
    recs = []
    for path in run_sources(root, extra):
        for r in read_csv(path):
            solver = r.get("solver", "")
            p = r.get("problem", "")
            if not solver.startswith("climax") or p not in PROBLEMS or r.get("instance") not in names:
                continue
            wit = [int(x) for x in (r.get("witness") or "").replace(",", " ").split()]
            if not wit:
                continue
            val = r.get("value") or r.get("optimum") or r.get("omega") or ""
            recs.append({"instance": r["instance"], "problem": p, "value": int(val) if val else None,
                         "proven": r.get("proven") == "1", "witness": sorted(wit),
                         "seconds": float(r["solver_seconds"]) if r.get("solver_seconds") else None,
                         "time_limit": r.get("time_limit") or "", "version": r.get("solver_version") or "",
                         "upper_bound": r.get("upper_bound") or "", "solver": solver,
                         "mode": r.get("mode", ""), "provenance": provenance(path, r)})
    return recs


def graph_path(root, g):
    if g["family"] == "random":
        return os.path.join(root, "instances/random", g["name"] + ".clq.gz")
    return os.path.join(root, "instances", g["family"], g["name"] + ".clq.gz")


def load_checker(root):
    sys.path.insert(0, os.path.join(root, "experiments/final_3600_2026_12/runner"))
    import check_clique  # noqa: E402
    return check_clique


def stream_sample(path, sample):
    """Edges among a vertex sample, read without building the graph (for graphs with no clique to check)."""
    s = set(sample)
    edges = []
    with gzip.open(path, "rt") as f:
        for line in f:
            if line[:1] != "e":
                continue
            _, a, b = line.split()
            a, b = int(a), int(b)
            if a in s and b in s and a != b:
                edges.append((min(a, b), max(a, b)))
    return sorted(set(edges))


def thumb_for(g, cliques, adj=None, path=None):
    """Card data: a vertex sample (the cliques, capped, then other vertices) and a sample of its edges."""
    rng = random.Random("thumb:" + g["name"])
    n = int(g["n"])
    sample, drawn = [], {}
    for p in PROBLEMS:
        c = cliques.get(p)
        if not c:
            continue
        d = c[:THUMB_CLIQUE] if len(c) > THUMB_CLIQUE else c
        drawn[p] = d
        for v in d:
            if v not in sample:
                sample.append(v)
    rest = [v for v in rng.sample(range(1, n + 1), min(n, THUMB_OTHERS + len(sample))) if v not in sample]
    sample += rest[:THUMB_OTHERS]
    if adj is not None:
        sset = set(sample)
        edges = sorted({(min(a, b), max(a, b)) for a in sample for b in adj[a] if b in sset})
    else:
        edges = stream_sample(path, sample)
    idx = {v: i for i, v in enumerate(sample)}
    inside = [set(d) for d in drawn.values()]
    loose = [e for e in edges if not any(e[0] in s and e[1] in s for s in inside)]
    kept = loose if len(loose) <= THUMB_EDGES else sorted(rng.sample(loose, THUMB_EDGES))
    t = {"s": sample, "ed": [x for a, b in kept for x in (idx[a], idx[b])], "et": len(loose)}
    for p, d in drawn.items():
        t[p] = [idx[v] for v in d]
    return t


def hero(check):
    """The figure of the home page: the K5 of the logo inside a ring of 7 vertices, checked by enumeration."""
    k5 = [(76, 12), (127.36, 49.3), (107.75, 109.7), (44.25, 109.7), (24.64, 49.3)]
    pts = [(250 + (x - 76) * 2.05, 245 + (y - 66.0) * 2.05) for x, y in k5]
    import math
    ring = [(250 + 218 * math.cos(-math.pi / 2 + math.pi / 7 + 2 * math.pi * i / 7),
             245 + 218 * math.sin(-math.pi / 2 + math.pi / 7 + 2 * math.pi * i / 7)) for i in range(7)]
    # labels: ring 1..7, clique 8..12 (so the K5 is also the heaviest clique under both weight rules)
    pos = {i + 1: ring[i] for i in range(7)}
    pos.update({8 + i: pts[i] for i in range(5)})
    K = [8, 9, 10, 11, 12]
    E = {(a, b) for a, b in itertools.combinations(K, 2)}
    near = {1: [8, 9], 2: [9, 10], 3: [10, 11, 9], 4: [11], 5: [11, 12], 6: [12, 8], 7: [8]}
    for o, ks in near.items():
        E |= {(o, k) for k in ks}
    E |= {(1, 2), (3, 4), (5, 6), (6, 7), (2, 3)}
    adj = {v: set() for v in pos}
    for a, b in E:
        adj[a].add(b)
        adj[b].add(a)
    assert all(len(adj[o] & set(K)) <= 3 for o in range(1, 8))   # the caption: each grey vertex misses two or more
    cliques = [c for r in range(1, 13) for c in itertools.combinations(sorted(pos), r)
               if all(b in adj[a] for a, b in itertools.combinations(c, 2))]
    vals = {}
    for p in PROBLEMS:
        top = max(check.clique_value(list(c), p) for c in cliques)
        winners = [c for c in cliques if check.clique_value(list(c), p) == top]
        assert winners == [tuple(K)], (p, winners)   # the K5 is the unique optimum of all three problems
        vals[p] = top
    out = ['<svg viewBox="0 0 500 540" role="img" aria-labelledby="figt"><title id="figt">A graph on 12 vertices '
           f'and {len(E)} edges whose maximum clique is the K5 of vertices 8 to 12</title>']
    for a, b in sorted(E):
        cls = "kedge" if a in K and b in K else "edge"
        (x1, y1), (x2, y2) = pos[a], pos[b]
        out.append(f'<line class="{cls}" x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}"/>')
    for i, v in enumerate(sorted(pos)):
        x, y = pos[v]
        cls = "vtx kv" if v in K else "vtx ov"
        r = 17 if v in K else 13
        out.append(f'<g class="{cls}" style="animation-delay:{i * 0.05:.2f}s"><circle cx="{x:.1f}" cy="{y:.1f}" r="{r}">'
                   f'<title>vertex {v}{", in the clique" if v in K else ""}</title></circle>'
                   f'<text x="{x:.1f}" y="{y + 4.5:.1f}">{v}</text></g>')
    out.append("</svg>")
    return "".join(out), vals, sorted(E)


def fmt(x):
    return f"{x:,}"


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--climax", default=os.path.join(os.path.dirname(SITE), "CLIMAX"))
    ap.add_argument("--runs", nargs="*", default=[], help="further CSVs with the runner's columns")
    ap.add_argument("--report-only", action="store_true", help="report disagreements without stopping")
    ap.add_argument("--only", help="regular expression: build only the matching graphs (for testing the pages)")
    a = ap.parse_args()
    root = os.path.abspath(a.climax)
    check = load_checker(root)

    graphs = read_csv(os.path.join(root, "instances/final_benchmark.csv"))
    if a.only:
        graphs = [g for g in graphs if re.search(a.only, g["name"])]
    manifest = {r["name"]: r for r in read_csv(os.path.join(root, "instances/random_manifest.csv"))}
    names = {g["name"] for g in graphs}
    known = load_known(root)
    recs = load_runs(root, a.runs, names)
    print(f"{len(graphs)} graphs, {len(recs)} CliMax rows with a clique from {len(run_sources(root, a.runs))} files")

    # copy the served graphs, the figures and the icon
    for g in graphs:
        if g["family"] in ("dimacs", "bhoslib"):
            src, dst = graph_path(root, g), os.path.join(SITE, "instances", g["family"], g["name"] + ".clq.gz")
            if not os.path.exists(dst) or os.path.getsize(dst) != os.path.getsize(src) or sha256(dst) != sha256(src):
                shutil.copyfile(src, dst)
    for f in FIGURES:
        shutil.copyfile(os.path.join(root, "docs/figures", f), os.path.join(SITE, "assets/figures", f))
    for f in LOGOS:
        shutil.copyfile(os.path.join(root, "docs/figures/logo", f), os.path.join(SITE, "assets", f))
    shutil.copyfile(os.path.join(root, "docs/figures/logo/climax-icon.svg"), os.path.join(SITE, "assets/favicon.svg"))
    shutil.copyfile(os.path.join(root, "instances/random_manifest.csv"), os.path.join(SITE, "data/random_manifest.csv"))

    # verify every clique (cache: graph file, problem, clique -> result)
    cache_path = os.path.join(SITE, "data/verify_cache.json")
    cache = json.load(open(cache_path)) if os.path.exists(cache_path) else {}
    thumbs_path = os.path.join(SITE, "data/thumbs.js")
    old_thumbs = {}
    if os.path.exists(thumbs_path):
        txt = open(thumbs_path).read()
        old_thumbs = json.loads(txt[txt.index("=") + 1:].rstrip().rstrip(";"))
    by_graph = {}
    for r in recs:
        by_graph.setdefault(r["instance"], []).append(r)
    gsha = {}
    thumbs = {}
    t0 = time.time()
    for k, g in enumerate(graphs):
        name, path = g["name"], graph_path(root, g)
        gsha[name] = manifest[name]["sha256"] if name in manifest else ""
        todo = [r for r in by_graph.get(name, [])
                if f"{name}|{r['problem']}|{' '.join(map(str, r['witness']))}" not in cache]
        G = None
        if todo:
            G = check.Graph(path)
            for r in todo:
                ok, msg = check.check(G, r["witness"])
                cache[f"{name}|{r['problem']}|{' '.join(map(str, r['witness']))}"] = {
                    "ok": ok, "msg": msg, "value": check.clique_value(r["witness"], r["problem"]) if ok else None}
        for r in by_graph.get(name, []):
            c = cache[f"{name}|{r['problem']}|{' '.join(map(str, r['witness']))}"]
            r["ok"] = c["ok"] and c["value"] == r["value"]
            r["checked_value"] = c["value"]
            if not r["ok"]:
                print(f"REJECTED {name} {r['problem']} ({r['provenance']}): {c['msg']}, checked value "
                      f"{c['value']} against the run's {r['value']}")
        g["_recs"] = [r for r in by_graph.get(name, []) if r["ok"]]
        # pick per problem
        g["_best"] = {}
        for p in PROBLEMS:
            rs = [r for r in g["_recs"] if r["problem"] == p]
            if rs:
                g["_best"][p] = max(rs, key=lambda r: (r["proven"], r["value"], -(r["seconds"] or 0)))
        sig = {p: g["_best"][p]["witness"][:THUMB_CLIQUE] for p in g["_best"]}
        old = old_thumbs.get(name)
        if old and old.get("sig") == sig:
            thumbs[name] = old
        else:
            if G is None and sig:
                G = check.Graph(path)
            th = thumb_for(g, {p: g["_best"][p]["witness"] for p in g["_best"]},
                           adj=G.adj if G is not None else None, path=path)
            th["sig"] = sig
            thumbs[name] = th
        if (k + 1) % 50 == 0:
            print(f"  {k + 1} graphs read ({time.time() - t0:.0f} s)", flush=True)
        G = None
    json.dump(cache, open(cache_path, "w"), indent=0, sort_keys=True)

    # disagreements
    bad = []
    for g in graphs:
        for p in PROBLEMS:
            rs = [r for r in g["_recs"] if r["problem"] == p]
            proofs = {r["value"] for r in rs if r["proven"]}
            kn = known.get((g["name"], p))
            if len(proofs) > 1:
                bad.append(f"{g['name']} {p}: proofs disagree {sorted(proofs)}")
            for v in proofs:
                if kn and kn["status"] == "optimum" and v != kn["value"]:
                    bad.append(f"{g['name']} {p}: proved {v}, known optimum {kn['value']} ({kn['source']})")
                if kn and kn["status"] != "optimum" and v < kn["value"]:
                    bad.append(f"{g['name']} {p}: proved {v}, below the known clique {kn['value']}")
            for r in rs:
                if kn and kn["status"] == "optimum" and r["value"] > kn["value"]:
                    bad.append(f"{g['name']} {p}: clique of value {r['value']} above the known optimum {kn['value']}")
    for b in bad:
        print("DISAGREEMENT", b)
    if bad and not a.report_only:
        print(f"{len(bad)} disagreements: nothing written. Check them, or rerun with --report-only.")
        return 1

    # the data object
    out_graphs, sol_rows = [], []
    counts = {"graphs": len(graphs), "instances": 0, "cliques": 0, "optimal": 0, "best": 0, "open": 0,
              "known": 0, "served": 0}
    fam_counts = {}
    per = {p: {"cliques": 0, "optimal": 0, "best": 0, "open": 0, "match_known": 0} for p in PROBLEMS}
    for g in graphs:
        n, m = int(g["n"]), int(g["m"])
        fam_counts[g["family"]] = fam_counts.get(g["family"], 0) + 1
        o = {"name": g["name"], "family": g["family"], "n": n, "m": m,
             "density": round(2 * m / (n * (n - 1)), 4) if n > 1 else 0,
             "served": g["family"] in ("dimacs", "bhoslib")}
        if o["served"]:
            counts["served"] += 1
            o["file"] = f"instances/{g['family']}/{g['name']}.clq.gz"
        if g["name"] in manifest:
            mf = manifest[g["name"]]
            o["p"], o["seed"], o["sha256"] = float(mf["p"]), int(mf["seed"]), mf["sha256"]
        for p in PROBLEMS:
            if g.get(p, "1") != "1":
                continue
            counts["instances"] += 1
            kn = known.get((g["name"], p))
            s = {}
            if kn:
                s["known"] = kn
                counts["known"] += 1
            r = g["_best"].get(p)
            if r:
                s.update({"value": r["value"], "clique": r["witness"], "status": "optimal" if r["proven"] else "best"})
                s["_from"] = r["provenance"]
                if r["upper_bound"] and not r["proven"]:
                    s["upper_bound"] = int(r["upper_bound"])
                counts["cliques"] += 1
                per[p]["cliques"] += 1
                counts[s["status"]] += 1
                per[p][s["status"]] += 1
                if kn and kn["value"] == r["value"]:
                    per[p]["match_known"] += 1
            else:
                s["status"] = "open"
                counts["open"] += 1
                per[p]["open"] += 1
            o[p] = s
            sol_rows.append([g["name"], g["family"], p, s.get("value", ""), s["status"],
                             len(s.get("clique", [])) or "", " ".join(map(str, s.get("clique", []))),
                             kn["value"] if kn else "", kn["status"] if kn else "", s.pop("_from", "")])
        out_graphs.append(o)
    cells = read_csv(os.path.join(root, "instances/random_cells.csv"))
    data = {
        "generated": time.strftime("%Y-%m-%d"),
        "counts": counts, "families": fam_counts, "problems": per,
        "cells": [{"n": int(c["n"]), "p": float(c["p"])} for c in cells],
        "graphs": out_graphs,
    }
    data["random_mb"] = round(sum(os.path.getsize(graph_path(root, g)) for g in graphs if g["family"] == "random") / 1e6)
    hero_svg, hero_vals, hero_edges = hero(check)
    hero_m = len(hero_edges)
    data["hero"] = {"values": hero_vals, "n": 12, "m": hero_m, "edges": hero_edges, "clique": [8, 9, 10, 11, 12]}
    js = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    open(os.path.join(SITE, "data/site-data.json"), "w").write(js)
    open(os.path.join(SITE, "data/site-data.js"), "w").write("window.CLIMAX_DATA=" + js + ";\n")
    open(thumbs_path, "w").write("window.CLIMAX_THUMBS=" + json.dumps(thumbs, separators=(",", ":"), sort_keys=True)
                                 + ";\n")
    with open(os.path.join(SITE, "data/solutions.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["instance", "family", "problem", "value", "status", "clique_size", "clique", "known_value",
                    "known_status", "from"])
        w.writerows(sol_rows)

    # numbers in the pages
    nums = {
        "graphs": fmt(counts["graphs"]), "instances": fmt(counts["instances"]),
        "dimacs": fmt(fam_counts.get("dimacs", 0)), "bhoslib": fmt(fam_counts.get("bhoslib", 0)),
        "random": fmt(fam_counts.get("random", 0)), "cells": fmt(len(cells)),
        "cliques": fmt(counts["cliques"]), "optimal": fmt(counts["optimal"]), "best": fmt(counts["best"]),
        "open": fmt(counts["open"]), "served": fmt(counts["served"]), "known": fmt(counts["known"]),
        "hero-u": str(hero_vals["u"]), "hero-v": str(hero_vals["v"]), "hero-e": str(hero_vals["e"]),
        "hero-m": str(hero_m), "hero-n": "12", "generated": data["generated"], "random-mb": str(data["random_mb"]),
        "served-mb": f"{sum(os.path.getsize(os.path.join(SITE, o['file'])) for o in out_graphs if o['served']) / 1e6:.0f}",
    }
    for p in PROBLEMS:
        for k in ("cliques", "optimal", "best", "open"):
            nums[f"{p}-{k}"] = fmt(per[p][k])
    for page in glob.glob(os.path.join(SITE, "*.html")):
        txt = open(page).read()
        new = re.sub(r'(<(\w+)[^>]*\bdata-n="([\w-]+)"[^>]*>)(.*?)(</\2>)',
                     lambda mm: mm.group(1) + nums.get(mm.group(3), mm.group(4)) + mm.group(5), txt)
        new = re.sub(r"(<!--hero-->).*?(<!--/hero-->)", lambda mm: mm.group(1) + hero_svg + mm.group(2), new,
                     flags=re.S)
        if new != txt:
            open(page, "w").write(new)
    print(f"cliques: {counts['cliques']} ({counts['optimal']} optimal, {counts['best']} best found), "
          f"open: {counts['open']}")
    for p in PROBLEMS:
        print(f"  {p}: {per[p]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
