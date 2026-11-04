#!/usr/bin/env python3
"""Dry-run composer for Miadi review enrichment (jgwill/Miadi#692).

Local only. It reads fixture versions of a review and a plan, writes the composed
Markdown, a unified diff, the structured data the new version would carry, and a
report of preservation checks. It opens no network connection and writes nothing
to the review service.

Modes, chosen by a person in the plan:
  append   add new level-2 sections at named places; every base byte is kept
  section  replace the body of named level-2 sections (or add them if absent);
           every byte outside those sections is kept
  replace  the plan supplies a whole new review; the report lists what is lost

Exit codes: 0 composed and every check passed, 1 a check failed, 2 refused
(precondition: base version, base hash, anchor, duplicate heading, confirmation).

Usage:
  python3 -I compose.py PLAN.json --out out/NAME [--latest N]
"""
from __future__ import annotations

import argparse
import difflib
import hashlib
import json
import re
import sys
from pathlib import Path

HEADING = re.compile(r"^## (.+?)[ \t]*\r?$", re.M)
TIMESTAMP = re.compile(r"\b\d{1,3}:\d{2}\s*[-–]\s*\d{1,3}:\d{2}\b")
UNVERIFIED_LABEL = "not checked against the video"
FIELD = re.compile(r"^### (.+?)\r?\n\r?\n(.*?)(?=\r?\n### |\Z)", re.S | re.M)


class Refused(Exception):
    pass


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def eol_of(text: str) -> str:
    return "\r\n" if "\r\n" in text else "\n"


def lf(text: str) -> str:
    return text.replace("\r\n", "\n")


def sections(text: str) -> list[dict]:
    """Level-2 sections with their [start, end) offsets. The preamble is not a section."""
    found = [(m.group(1).strip(), m.start()) for m in HEADING.finditer(text)]
    out = []
    for i, (name, start) in enumerate(found):
        end = found[i + 1][1] if i + 1 < len(found) else len(text)
        out.append({"heading": name, "start": start, "end": end})
    return out


def paragraphs(text: str) -> list[str]:
    return [p.strip() for p in re.split(r"\n[ \t]*\n", lf(text)) if p.strip()]


def timestamps(text: str) -> set[str]:
    return {re.sub(r"\s*[-–]\s*", "-", t) for t in TIMESTAMP.findall(text)}


def read_section_file(root: Path, spec: dict, eol: str) -> str:
    body = lf((root / spec["file"]).read_text(encoding="utf-8")).strip("\n")
    first = body.split("\n", 1)[0]
    if first != f"## {spec['heading']}":
        raise Refused(f"{spec['file']} must start with '## {spec['heading']}', found '{first}'")
    return body.replace("\n", eol)


def read_exact(path: Path) -> str:
    """Read text without newline translation, so CRLF in a version stays CRLF."""
    with open(path, encoding="utf-8", newline="") as f:
        return f.read()


def load_version(fixtures: Path, review: str, version: int) -> tuple[str, dict]:
    md = read_exact(fixtures / f"{review}.v{version}.md")
    data = json.loads((fixtures / f"{review}.v{version}.data.json").read_text(encoding="utf-8"))
    return md, data


def compose(plan: dict, root: Path, latest: int) -> dict:
    fixtures = root / plan.get("fixtures", "fixtures")
    review = plan["review_id"].split("-")[0]
    mode = plan["mode"]
    if mode not in ("append", "section", "replace"):
        raise Refused(f"unknown mode {mode!r}")

    base_version = int(plan["base_version"])
    if base_version != latest:
        raise Refused(
            f"base_version {base_version} is not the latest version {latest}; "
            "read the latest version and rebase the change on it"
        )
    base, base_data = load_version(fixtures, review, base_version)
    if plan.get("base_sha256") and plan["base_sha256"] != sha256(base):
        raise Refused("base_sha256 does not match the base version's Markdown")
    eol = eol_of(base)

    edits: list[tuple[int, int, int, str, str]] = []  # (base_start, base_end, order, new_text, label)
    replaced: list[dict] = []

    if mode == "replace":
        if plan.get("confirm_replace") is not True:
            raise Refused("replace mode needs confirm_replace: true, set by the person who chose it")
        new = read_exact(root / plan["file"])
        edits.append((0, len(base), 0, new, "whole review"))
        replaced.append({"heading": "(whole review)", "chars": len(base)})
    else:
        base_secs = {s["heading"]: s for s in sections(base)}
        for order, spec in enumerate(plan["sections"]):
            block = read_section_file(root, spec, eol)
            name = spec["heading"]
            if name in base_secs:
                if mode == "append":
                    raise Refused(f"'## {name}' already exists in v{base_version}; append never duplicates a section")
                s = base_secs[name]
                tail = eol * 2 if s["end"] < len(base) else eol
                edits.append((s["start"], s["end"], order, block + tail, f"replaced ## {name}"))
                replaced.append({"heading": name, "chars": s["end"] - s["start"],
                                 "text": lf(base[s["start"]:s["end"]]).strip()})
                continue
            if spec.get("at") == "end":
                pos = len(base)
            elif "after" in spec or "before" in spec:
                anchor = spec.get("after") or spec.get("before")
                if anchor not in base_secs:
                    raise Refused(f"anchor '## {anchor}' is not in v{base_version}")
                pos = base_secs[anchor]["end"] if "after" in spec else base_secs[anchor]["start"]
            else:
                raise Refused(f"section '{name}' needs a placement: after, before or at: end")
            if pos == len(base):
                lead = "" if base.endswith(eol) else eol
                text = lead + eol + block + eol
            else:
                text = block + eol * 2
            edits.append((pos, pos, order, text, f"added ## {name}"))

    edits.sort(key=lambda e: (e[0], e[2]))
    out, cursor, spans = [], 0, []
    for start, end, _order, text, label in edits:
        out.append(base[cursor:start])
        at = sum(len(x) for x in out)
        out.append(text)
        spans.append({"label": label, "start": at, "end": at + len(text)})
        cursor = end
    out.append(base[cursor:])
    composed = "".join(out)

    # Carry the structured data forward, as storeEditedVersion does; the import endpoint empties it.
    data = base_data if mode != "replace" else {"aspects": [], "results": [], "note": "not carried: replace mode"}
    return {"mode": mode, "base_version": base_version, "base": base, "base_data": base_data,
            "composed": composed, "data": data, "edits": edits, "spans": spans, "replaced": replaced,
            "fixtures": fixtures, "review": review}


def checks(plan: dict, r: dict) -> list[dict]:
    base, composed, mode = r["base"], r["composed"], r["mode"]
    results: list[dict] = []

    def check(name: str, ok: bool, detail) -> None:
        results.append({"check": name, "ok": bool(ok), "detail": detail})

    # 1. Every byte outside the declared edits is unchanged.
    if mode != "replace":
        kept_base = "".join(base[a:b] for a, b in _complement([(e[0], e[1]) for e in r["edits"]], len(base)))
        kept_new = "".join(composed[a:b] for a, b in _complement([(s["start"], s["end"]) for s in r["spans"]], len(composed)))
        check("unrelated_bytes_identical", kept_base == kept_new,
              f"{len(kept_base)} base chars outside the edits, identical in the composed text: {kept_base == kept_new}")

    # 2. Paragraph, timestamp and data preservation (reported for every mode).
    replaced_text = "\n\n".join(x.get("text", "") for x in r["replaced"])
    targeted = set(paragraphs(replaced_text)) if mode == "section" else set()
    base_paras = [p for p in paragraphs(base) if p not in targeted]
    comp = lf(composed)
    lost_paras = [p for p in base_paras if p not in comp]
    check("base_paragraphs_kept", not lost_paras,
          {"kept": len(base_paras) - len(lost_paras), "of": len(base_paras),
           "lost_first_lines": [p.split("\n", 1)[0][:90] for p in lost_paras]})
    lost_ts = sorted(timestamps(base) - timestamps(composed))
    check("base_timestamps_kept", not lost_ts, {"lost": lost_ts})
    titles = [a["title"] for a in r["base_data"].get("aspects", [])] + \
             [x["title"] for x in r["base_data"].get("results", [])] + \
             [r["base_data"].get("coreAspect", {}).get("title", "")]
    missing_titles = [t for t in titles if t and t not in composed]
    check("data_titles_in_markdown", not missing_titles, {"missing": missing_titles})
    check("structured_data_carried", r["data"].get("aspects") == r["base_data"].get("aspects")
          and r["data"].get("results") == r["base_data"].get("results"),
          {"aspects": len(r["data"].get("aspects", [])), "results": len(r["data"].get("results", []))})

    # 3. No duplicate level-2 headings.
    names = [s["heading"] for s in sections(composed)]
    dupes = sorted({n for n in names if names.count(n) > 1})
    check("no_duplicate_sections", not dupes, {"duplicates": dupes})

    if mode == "replace":
        return results

    added = "".join(composed[s["start"]:s["end"]] for s in r["spans"])

    # 4. Added text invents no time range and labels the ones it reuses.
    invented = sorted(timestamps(added) - timestamps(base))
    check("added_timestamps_come_from_base", not invented, {"invented": invented})
    for s in r["spans"]:
        text = composed[s["start"]:s["end"]]
        if timestamps(text):
            check(f"unverified_label:{s['label']}", UNVERIFIED_LABEL in text,
                  f"section reuses {len(timestamps(text))} time ranges; label present: {UNVERIFIED_LABEL in text}")

    # 5. Academic Fields rules from miadi-review-academic-fields.
    secs = {s["heading"]: s for s in sections(composed)}
    order = [s["heading"] for s in sections(composed)]
    if "Academic Fields" in secs:
        af = composed[secs["Academic Fields"]["start"]:secs["Academic Fields"]["end"]]
        bodies = [(m.group(1).strip(), m.group(2)) for m in FIELD.finditer(af)]
        fields = [(t, len(b.split())) for t, b in bodies]
        over = [f for f in fields if f[1] > 55]
        check("academic_fields_max_55_words", bool(fields) and not over,
              {"fields": [{"title": t, "words": n} for t, n in fields], "over": over})
        i = order.index("Academic Fields")
        check("academic_fields_after_summary", i > 0 and order[i - 1] == "Summary"
              and (i + 1 == len(order) or order[i + 1] == "Aspects"),
              {"order": order})
        if "Sources" in secs:
            src = composed[secs["Sources"]["start"]:secs["Sources"]["end"]]
            # A field is backed when its body names the first author of a Sources entry
            # (or the PROV recommendation, cited by its name).
            surnames = set(re.findall(r"^- ([A-Z][A-Za-z'’-]+),", src, re.M)) | ({"PROV"} if "PROV" in src else set())
            unbacked = [t for t, b in bodies if not any(n in b for n in surnames)]
            check("every_field_backed_by_a_source", not unbacked, {"unbacked": unbacked, "sources": sorted(surnames)})
            check("sources_last", order[-1] == "Sources", {"last": order[-1]})

    # 6. Candidate beats stay candidates and never become tickets.
    if "Candidate Narrative Beats" in secs:
        nb = composed[secs["Candidate Narrative Beats"]["start"]:secs["Candidate Narrative Beats"]["end"]]
        ticket_shapes = re.findall(r"^\s*- \[[ xX]\]|^#{3,} (?:Action|Acceptance)|\bgh issue\b|\bpropose_work\b", nb, re.M)
        check("beats_are_not_tickets", "Not a ticket" in nb and not ticket_shapes,
              {"not_a_ticket_line": "Not a ticket" in nb, "ticket_shapes": ticket_shapes})

    # 7. Paragraphs the plan says must survive from another version.
    for keep in plan.get("must_carry", []):
        other, _ = load_version(r["fixtures"], r["review"], int(keep["version"]))
        rx = re.compile(keep["paragraph_regex"])
        wanted = [p for p in paragraphs(other) if rx.search(p)]
        missing = [p[:60] for p in wanted if p not in comp]
        check(f"carried_from_v{keep['version']}", wanted and not missing,
              {"paragraphs": len(wanted), "missing": missing})
    return results


def _complement(spans: list[tuple[int, int]], length: int) -> list[tuple[int, int]]:
    out, cursor = [], 0
    for a, b in sorted(spans):
        if a > cursor:
            out.append((cursor, a))
        cursor = max(cursor, b)
    if cursor < length:
        out.append((cursor, length))
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("plan")
    ap.add_argument("--out", required=True, help="output folder")
    ap.add_argument("--latest", type=int, help="the review's latest version (default: fixtures/manifest.json)")
    a = ap.parse_args(argv)

    plan_path = Path(a.plan)
    root = plan_path.parent
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    latest = a.latest or json.loads((root / plan.get("fixtures", "fixtures") / "manifest.json").read_text())["latest_version"]
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    try:
        r = compose(plan, root, latest)
    except Refused as e:
        report = {"plan": plan_path.name, "latest_version": latest, "refused": str(e), "network_request_sent": False}
        (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
        print(json.dumps(report, indent=2))
        return 2

    results = checks(plan, r)
    (out / "composed.md").write_text(r["composed"], encoding="utf-8", newline="")
    (out / "composed.data.json").write_text(json.dumps(r["data"], indent=2, ensure_ascii=False) + "\n")
    diff = difflib.unified_diff(lf(r["base"]).splitlines(keepends=True), lf(r["composed"]).splitlines(keepends=True),
                                fromfile=f"v{r['base_version']}", tofile="composed (not published)")
    (out / "composed.diff").write_text("".join(diff), encoding="utf-8")
    report = {
        "plan": plan_path.name,
        "mode": r["mode"],
        "base_version": r["base_version"],
        "latest_version": latest,
        "base_sha256": sha256(r["base"]),
        "composed_sha256": sha256(r["composed"]),
        "base_chars": len(r["base"]),
        "composed_chars": len(r["composed"]),
        "edits": [s["label"] for s in r["spans"]],
        "replaced": [{k: v for k, v in x.items() if k != "text"} for x in r["replaced"]],
        "checks": results,
        "all_passed": all(c["ok"] for c in results),
        "network_request_sent": False,
    }
    (out / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({k: report[k] for k in ("plan", "mode", "base_version", "latest_version", "edits", "all_passed")}, indent=2))
    for c in results:
        print(("PASS " if c["ok"] else "FAIL ") + c["check"])
    return 0 if report["all_passed"] else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
