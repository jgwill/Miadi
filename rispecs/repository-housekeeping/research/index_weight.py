#!/usr/bin/env python3
"""What Context7 would read from this repository, in bytes, at one git ref.

It applies the exclusions Context7 documents (https://context7.com/docs/library-owners)
to the files of a ref and sums their sizes. It reads git only, changes nothing and asks no network.

    python3 index_weight.py [--ref origin/main] [--repo .] [--without PATH ...] [--only FOLDER ...] [--top]

Two estimates of tokens are printed because Context7 does not say how a page becomes tokens:
  low   every byte counts the same            3,455,860 / 13,993,360 = 0.247 token per byte
  high  HTML pages give no tokens at all      3,455,860 / bytes of the other pages of the same run
Both are calibrated on the run of 2026-12-06 (research/context7-record-261230.json). They are estimates.
"""
import argparse, collections, fnmatch, json, os, subprocess

RUN = {"sha": "1d0c10bed0aee2e573f6434962acb9c755983299", "bytes": 13993360, "tokens": 3455860, "pages": 1172}
DOCS = {".md", ".mdx", ".markdown", ".rst", ".txt", ".adoc", ".html", ".ipynb"}

def git(repo, *a):
    return subprocess.run(["git", "-C", repo, *a], capture_output=True, text=True, errors="replace", check=True).stdout

def tree(repo, ref):
    for entry in git(repo, "ls-tree", "-r", "-l", "-z", ref).split("\0"):
        if entry:
            meta, path = entry.split("\t", 1)
            mode, kind, _, size = meta.split()
            if kind == "blob" and mode != "120000":
                yield path, int(size)

def excluded(path, folders, files):
    parts = path.split("/")
    for i in range(1, len(parts)):
        here = "/".join(parts[:i])
        for pattern in (f.rstrip("/") for f in folders):
            if "/" in pattern:
                if here == pattern or here.endswith("/" + pattern) or fnmatch.fnmatch(here, pattern):
                    return True
            elif fnmatch.fnmatch(parts[i - 1], pattern):
                return True
    return any(fnmatch.fnmatch(parts[-1], f) for f in files)

def pages(repo, ref, config, without=(), only=()):
    for path, size in tree(repo, ref):
        if os.path.splitext(path)[1].lower() not in DOCS or excluded(path, config["excludeFolders"], config["excludeFiles"]):
            continue
        if any(path == w or path.startswith(w.rstrip("/") + "/") for w in without):
            continue
        if only and not (any(path.startswith(o.rstrip("/") + "/") for o in only) or ("/" not in path and path.upper().startswith("README"))):
            continue
        yield path, size

def weigh(rows):
    rows = list(rows)
    return len(rows), sum(s for _, s in rows), sum(s for p, s in rows if not p.endswith(".html"))

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--repo", default="."); ap.add_argument("--ref", default="origin/main")
    ap.add_argument("--without", nargs="*", default=[]); ap.add_argument("--only", nargs="*", default=[])
    ap.add_argument("--top", action="store_true", help="one line per top-level path")
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    config = json.load(open(os.path.join(here, "context7-record-261230.json")))["settings"]
    _, _, text = weigh(pages(a.repo, RUN["sha"], config))
    low, high = RUN["tokens"] / RUN["bytes"], RUN["tokens"] / text
    rows = list(pages(a.repo, a.ref, config, a.without, a.only))
    n, size, plain = weigh(rows)
    print(f"{a.ref} {git(a.repo, 'rev-parse', '--short=8', a.ref).strip()}  pages={n}  bytes={size}  tokens between {size*low:,.0f} and {plain*high:,.0f} (estimate)")
    if a.top:
        by = collections.Counter()
        for p, s in rows:
            by[p.split("/")[0] if "/" in p else "(root files)"] += s
        for name, s in by.most_common():
            print(f"{s:>10} {100*s/size:5.1f}%  {name}")
