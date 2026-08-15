import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { parseDuration, renderFleet, scanFleet, scanRoot } from "../src/fleet";
import { DEFAULT_SESSIONDATA_ROOT } from "../src/read";

// The rule under test: a silent truncation reads as "covered everything". The
// scan must be COMPLETE and the projection bound must be NAMED.

function fakeRoot(sessions: { id: string; ageSeconds: number; prompt?: string }[]): string {
  const root = mkdtempSync(join(tmpdir(), "hooks-interp-fleet-"));
  for (const session of sessions) {
    const dir = join(root, session.id);
    mkdirSync(dir);
    const file = join(dir, "_claude_user_inputs.jsonl");
    writeFileSync(
      file,
      `${JSON.stringify({
        hook_event_name: "UserPromptSubmit",
        prompt: session.prompt ?? `mission for ${session.id}`,
        session_id: session.id
      })}\n`
    );
    const when = Date.now() / 1000 - session.ageSeconds;
    utimesSync(file, when, when);
  }
  return root;
}

test("parseDuration reads the forms a human types, and refuses the rest", () => {
  assert.equal(parseDuration("90s"), 90_000);
  assert.equal(parseDuration("45m"), 2_700_000);
  assert.equal(parseDuration("2h"), 7_200_000);
  assert.equal(parseDuration("3d"), 259_200_000);
  assert.throws(() => parseDuration("soon"), /cannot read/);
  assert.throws(() => parseDuration("5"), /cannot read/);
});

test("the scan is COMPLETE — every directory is stat'd, files included", () => {
  const root = fakeRoot([
    { id: "a", ageSeconds: 10 },
    { id: "b", ageSeconds: 5000 },
    { id: "c", ageSeconds: 100000 }
  ]);
  try {
    const scanned = scanRoot(root);
    assert.equal(scanned.length, 3, "no directory was sampled away");
    for (const entry of scanned) {
      assert.ok(entry.newestMs > 0, "each carries a real newest-file mtime");
      assert.ok(entry.bytes > 0);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("--limit bounds the PROJECTION and the bound is NAMED, never silent", async () => {
  const root = fakeRoot([
    { id: "s1", ageSeconds: 10 },
    { id: "s2", ageSeconds: 20 },
    { id: "s3", ageSeconds: 30 },
    { id: "s4", ageSeconds: 40 },
    { id: "s5", ageSeconds: 50 }
  ]);
  try {
    const scan = await scanFleet({ root, limit: 2 });

    assert.equal(scan.rows.length, 2, "only the bound number was projected");
    assert.equal(scan.bounds.directories_seen, 5, "but ALL of them were seen");
    assert.equal(scan.bounds.directories_matched, 5);
    assert.equal(scan.bounds.projected, 2);
    assert.equal(scan.bounds.not_projected, 3, "the remainder is counted, not dropped");
    assert.match(scan.bounds.note, /3 matched and were NOT projected/);
    assert.match(scan.bounds.note, /Scan is COMPLETE/);

    const rendered = renderFleet(scan).join("\n");
    assert.match(rendered, /NOT projected/, "the human sees the bound without asking for JSON");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("rows come back newest-first, by real file activity", async () => {
  const root = fakeRoot([
    { id: "old", ageSeconds: 9000 },
    { id: "newest", ageSeconds: 5 },
    { id: "middle", ageSeconds: 600 }
  ]);
  try {
    const scan = await scanFleet({ root });
    assert.deepEqual(
      scan.rows.map((r) => r.session_id),
      ["newest", "middle", "old"]
    );
    assert.ok(scan.rows[0].age_seconds < scan.rows[2].age_seconds);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("--since filters on activity and reports how many matched", async () => {
  const root = fakeRoot([
    { id: "live", ageSeconds: 30 },
    { id: "stale", ageSeconds: 86_400 }
  ]);
  try {
    const scan = await scanFleet({ root, since: "10m" });
    assert.equal(scan.rows.length, 1);
    assert.equal(scan.rows[0].session_id, "live");
    assert.equal(scan.bounds.directories_seen, 2, "both were still SEEN");
    assert.equal(scan.bounds.directories_matched, 1);
    assert.equal(scan.bounds.not_projected, 0);
    assert.match(scan.bounds.note, /within --since 10m/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("last_activity is labelled a bound when the producer wrote no timestamps", async () => {
  const root = fakeRoot([{ id: "unstamped", ageSeconds: 60 }]);
  try {
    const scan = await scanFleet({ root });
    assert.equal(
      scan.rows[0].last_activity_source,
      "file-mtime-bound",
      "a claude stream has no clock; the mtime is never promoted to an event time"
    );
    assert.ok(scan.rows[0].mission, "the mission still comes through");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a missing root scans to nothing rather than throwing", async () => {
  const scan = await scanFleet({ root: "/nonexistent/root/xyz" });
  assert.equal(scan.rows.length, 0);
  assert.equal(scan.bounds.directories_seen, 0);
});

test("fleet answers across the REAL capture root on this host", async (t) => {
  const root = process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  if (!existsSync(root)) {
    t.skip(`no sessiondata root at ${root}`);
    return;
  }
  const scan = await scanFleet({ root, limit: 5 });

  assert.ok(scan.bounds.directories_seen > 100, "the real root holds thousands of sessions");
  assert.ok(scan.rows.length <= 5);
  assert.equal(scan.bounds.projected, scan.rows.length);
  assert.equal(
    scan.bounds.directories_matched,
    scan.bounds.projected + scan.bounds.not_projected,
    "the arithmetic of the bound closes"
  );
  for (const row of scan.rows) {
    assert.ok(row.session_id.length > 0);
    assert.ok(row.age_seconds >= 0);
    assert.ok(
      ["file-mtime-bound", "producer-timestamp"].includes(row.last_activity_source),
      "every row says where its clock came from"
    );
    assert.ok(
      row.corrections_confidence === null ||
        ["rejected-tool-recorded", "distinct-feedback-field", "ledger-filename-only"].includes(
          row.corrections_confidence
        ),
      "a correction count never travels without its confidence"
    );
  }
});
