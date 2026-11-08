#!/usr/bin/env python3
"""Tests for the dry-run review enrichment composer. Run: python3 -I test_compose.py"""
import ast
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import compose  # noqa: E402

PLAN = json.loads((HERE / "plan-append-v3.json").read_text())


def run(plan: dict, latest: int, root: Path = HERE) -> dict:
    r = compose.compose(plan, root, latest)
    r["checks"] = compose.checks(plan, r)
    return r


def failed(r: dict) -> list:
    return [c for c in r["checks"] if not c["ok"]]


class Append(unittest.TestCase):
    def test_append_on_latest_passes_every_check(self):
        r = run(PLAN, latest=3)
        self.assertEqual(failed(r), [])

    def test_removing_the_added_sections_gives_back_the_base_bytes(self):
        r = run(PLAN, latest=3)
        composed = r["composed"]
        for s in sorted(r["spans"], key=lambda s: -s["start"]):
            composed = composed[: s["start"]] + composed[s["end"]:]
        self.assertEqual(composed, r["base"])

    def test_crlf_of_the_base_is_kept_and_used_for_added_text(self):
        r = run(PLAN, latest=3)
        self.assertIn("\r\n", r["base"])
        added = "".join(r["composed"][s["start"]:s["end"]] for s in r["spans"])
        self.assertNotIn("\n", added.replace("\r\n", ""))

    def test_the_human_internal_note_is_kept(self):
        r = run(PLAN, latest=3)
        note = "> type: internal which with shall be understood Semeria enhancement"
        self.assertIn(note, r["base"])
        self.assertIn(note, r["composed"])

    def test_structured_data_is_carried_not_emptied(self):
        r = run(PLAN, latest=3)
        self.assertEqual(len(r["data"]["aspects"]), 5)
        self.assertEqual(len(r["data"]["results"]), 3)


class Refusals(unittest.TestCase):
    def test_stale_base_is_refused(self):
        # v4's request was written from v2 ("built on Review v2") while v3 existed.
        plan = {**PLAN, "base_version": 2, "base_sha256": None}
        with self.assertRaisesRegex(compose.Refused, "not the latest version 3"):
            compose.compose(plan, HERE, 3)

    def test_wrong_base_hash_is_refused(self):
        plan = {**PLAN, "base_sha256": "0" * 64}
        with self.assertRaisesRegex(compose.Refused, "base_sha256"):
            compose.compose(plan, HERE, 3)

    def test_missing_anchor_is_refused(self):
        plan = {**PLAN, "sections": [{**PLAN["sections"][0], "after": "Introduction"}]}
        with self.assertRaisesRegex(compose.Refused, "anchor"):
            compose.compose(plan, HERE, 3)

    def test_replace_without_the_persons_confirmation_is_refused(self):
        plan = {"review_id": PLAN["review_id"], "mode": "replace", "base_version": 3, "file": "fixtures/8031484c.v4.md"}
        with self.assertRaisesRegex(compose.Refused, "confirm_replace"):
            compose.compose(plan, HERE, 3)


class OnTheComposedVersion(unittest.TestCase):
    """Treat the composed text as a v5 and run the next enrichment on it."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        shutil.copytree(HERE / "fixtures", self.tmp / "fixtures")
        shutil.copytree(HERE / "additions", self.tmp / "additions")
        r = run(PLAN, latest=3)
        with open(self.tmp / "fixtures" / "8031484c.v5.md", "w", encoding="utf-8", newline="") as f:
            f.write(r["composed"])
        (self.tmp / "fixtures" / "8031484c.v5.data.json").write_text(json.dumps(r["data"]))
        self.v5 = r["composed"]

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def test_appending_the_same_sections_twice_is_refused(self):
        plan = {**PLAN, "base_version": 5, "base_sha256": None}
        with self.assertRaisesRegex(compose.Refused, "already exists"):
            compose.compose(plan, self.tmp, 5)

    def test_section_mode_changes_only_the_named_section(self):
        revised = (self.tmp / "additions" / "academic-fields.md").read_text().replace(
            "may illustrate", "may illustrate (author to confirm)")
        (self.tmp / "additions" / "academic-fields-r2.md").write_text(revised)
        plan = {"review_id": PLAN["review_id"], "mode": "section", "base_version": 5,
                "sections": [{"heading": "Academic Fields", "after": "Summary", "file": "additions/academic-fields-r2.md"}]}
        r = run(plan, latest=5, root=self.tmp)
        self.assertEqual(failed(r), [])
        self.assertIn("(author to confirm)", r["composed"])
        self.assertEqual(r["composed"].count("## Academic Fields"), 1)
        self.assertEqual(len(r["composed"]) - len(self.v5), len(" (author to confirm)"))


class LocalOnly(unittest.TestCase):
    def test_composer_imports_no_network_module(self):
        tree = ast.parse((HERE / "compose.py").read_text())
        names = {a.name.split(".")[0] for n in ast.walk(tree) if isinstance(n, (ast.Import, ast.ImportFrom))
                 for a in (n.names if isinstance(n, ast.Import) else [ast.alias(n.module or "")])}
        self.assertFalse(names & {"urllib", "http", "socket", "requests", "ssl", "subprocess"}, names)


if __name__ == "__main__":
    unittest.main(verbosity=2)
