import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { correlatePane, decidePane, listTmuxPanes, sessionCwds } from "../src/pane";
import { DEFAULT_SESSIONDATA_ROOT } from "../src/read";
import type { PaneRecord } from "../src/pane";
import type { InterpreterEvent } from "../src/types";

// MINO.md §9: an identifier that cannot distinguish is worse than none. These
// tests exist to prove the refusal fires, because a correlator that never
// refuses is exactly the `pane_pid` mistake with a different field name.
//
// The pane list below is the real shape of this host, measured 2026-08-15:
// 48 live panes, 11 of them sharing /home/mia/workspace and 6 sharing
// /a/src/Miadi-18. Ambiguity here is the COMMON case.

const PANES: PaneRecord[] = [
  { pane_id: "%170", session_name: "mia", path: "/home/mia/workspace" },
  { pane_id: "%198", session_name: "mia-01-elder", path: "/home/mia/workspace" },
  { pane_id: "%211", session_name: "mia-02-elder", path: "/home/mia/workspace" },
  { pane_id: "%276", session_name: "miadi-article", path: "/a/src/Miadi-18" },
  { pane_id: "%221", session_name: "miadi-film-mobile", path: "/a/src/Miadi-18" },
  { pane_id: "%218", session_name: "ilex-songbird", path: "/workspace/repos/miadisabelle/gmtermux" },
  { pane_id: "%214", session_name: "helper-trading", path: "/b/trading" }
];

const cwd = (path: string, records: number) => ({ path, records });

test("AMBIGUITY IS REPORTED AS AMBIGUITY — never resolved to a winner", () => {
  // /a/src/Miadi-18 hosts two panes. The right answer is "I do not know which".
  const decision = decidePane([cwd("/a/src/Miadi-18", 1020)], PANES, null);

  assert.equal(decision.confidence, "ambiguous");
  assert.equal(decision.reason, "ambiguous-2-panes");
  assert.equal(decision.pane_id, null, "an ambiguous correlation must name NO pane");
  assert.equal(decision.candidates.length, 2, "it names ALL of them instead");
  assert.deepEqual(
    decision.candidates.map((p) => p.pane_id).sort(),
    ["%221", "%276"]
  );
  assert.match(decision.caveat, /none is chosen/);
});

test("ambiguity is not narrowed away by preferring the dominant cwd", () => {
  // Three cwds; the dominant one alone would match exactly one pane (%218) and
  // produce a tidy, confident, unearned answer. The full evidence is ambiguous
  // and must stay ambiguous.
  const decision = decidePane(
    [
      cwd("/workspace/repos/miadisabelle/gmtermux", 1253),
      cwd("/home/mia/workspace", 40),
      cwd("/b/trading", 12)
    ],
    PANES,
    null
  );

  assert.equal(decision.confidence, "ambiguous");
  assert.equal(decision.pane_id, null);
  assert.equal(decision.candidates.length, 5, "3 workspace + gmtermux + trading");
});

test("a genuinely unique cwd match names the pane, and still carries its caveat", () => {
  const decision = decidePane([cwd("/workspace/repos/miadisabelle/gmtermux", 1253)], PANES, null);

  assert.equal(decision.confidence, "unique-cwd-match");
  assert.equal(decision.reason, "unique-cwd-match");
  assert.equal(decision.pane_id, "%218");
  assert.match(decision.caveat, /evidence, not identity/);
  assert.match(decision.caveat, /TMUX_PANE/, "the field that would settle it is named");
});

test("no matching pane is `no-match`, and names nothing", () => {
  const decision = decidePane([cwd("/nowhere/at/all", 3)], PANES, null);
  assert.equal(decision.confidence, "no-match");
  assert.equal(decision.reason, "no-match");
  assert.equal(decision.pane_id, null);
  assert.equal(decision.candidates.length, 0);
});

test("no recorded cwd is distinct from no match — nothing was compared", () => {
  const decision = decidePane([], PANES, null);
  assert.equal(decision.confidence, "no-cwd-recorded");
  assert.equal(decision.reason, "no-cwd-recorded");
  assert.equal(decision.pane_id, null);
  assert.match(decision.caveat, /nothing was compared/);
});

test("an unreachable tmux is a named state, never an empty no-match", () => {
  const decision = decidePane([cwd("/a/src/Miadi-18", 5)], [], "tmux: no server running");
  assert.equal(decision.confidence, "tmux-unavailable");
  assert.equal(decision.reason, "tmux-unavailable");
  assert.equal(decision.pane_id, null);
  assert.equal(decision.error, "tmux: no server running");
  assert.match(decision.caveat, /Nothing here is a statement about where the session runs/);
});

test("trailing slashes do not create a false mismatch", () => {
  const decision = decidePane([cwd("/b/trading/", 9)], PANES, null);
  assert.equal(decision.confidence, "unique-cwd-match");
  assert.equal(decision.pane_id, "%214");
});

test("sessionCwds ranks by how many records carried each path", () => {
  const mk = (path: string, seq: number): InterpreterEvent => ({
    session_id: "s",
    canonical_event: "tool.before",
    native_event: "PreToolUse",
    mapping_source: "record_native",
    at: null,
    at_source: "absent",
    at_inferred: true,
    agent: "claude",
    agent_inferred: false,
    source_file: "f",
    line: 1,
    seq,
    payload: { cwd: path }
  });
  const cwds = sessionCwds([mk("/a", 0), mk("/b", 1), mk("/a", 2), mk("/a", 3)]);
  assert.deepEqual(cwds, [
    { path: "/a", records: 3 },
    { path: "/b", records: 1 }
  ]);
});

test("correlatePane against a real session returns a labelled answer, never a bare id", async (t) => {
  const root = process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  if (!existsSync(root)) {
    t.skip(`no sessiondata root at ${root}`);
    return;
  }
  const { panes, error } = listTmuxPanes();
  const dir = join(root, "20260815_183136_0830ca2e");
  if (!existsSync(dir)) {
    t.skip("reference session not present");
    return;
  }

  const correlation = await correlatePane(dir, { panes: error ? [] : panes });

  assert.ok(
    ["unique-cwd-match", "ambiguous", "no-match", "no-cwd-recorded", "tmux-unavailable"].includes(
      correlation.confidence
    ),
    `confidence is one of the named states, got ${correlation.confidence}`
  );
  assert.equal(correlation.join_key_is_authoritative, false, "the join key is never authoritative");
  assert.ok(correlation.caveat.length > 0, "a caveat always travels with the answer");
  if (correlation.pane_id !== null) {
    assert.equal(
      correlation.confidence,
      "unique-cwd-match",
      "a pane is named ONLY on a unique match"
    );
  }
});
