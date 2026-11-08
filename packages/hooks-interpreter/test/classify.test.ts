import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { classifyCorrections, normalizeText } from "../src/classify";
import { interpretSession } from "../src/interpret";
import { DEFAULT_SESSIONDATA_ROOT } from "../src/read";
import type { InterpreterEvent } from "../src/types";

// The defect this file exists for, in one sentence:
//
//   On session 20260815_183136_0830ca2e a one-line greeting — "we are two with
//   the same limit then ;)" — was reported as `corrections 1` with
//   `rejected_tool: ?`, while the SAME record was reported as the mission. It
//   carries `is_first_turn: true`. A prompt is not a redirection of itself.

const GREETING = "[J. Guillaume D-Isabelle] we are two with the same limit then ;)";

function event(
  overrides: Partial<InterpreterEvent> & { payload: Record<string, unknown> }
): InterpreterEvent {
  return {
    session_id: "s",
    canonical_event: "feedback.corrective",
    native_event: "pre_llm_call",
    mapping_source: "file_stem",
    at: "2026-08-15T18:31:38-04:00",
    at_source: "captured_at",
    at_inferred: false,
    agent: "hermes",
    agent_inferred: false,
    source_file: "/tmp/_hermes_corrective_feedback.jsonl",
    line: 1,
    seq: 0,
    ...overrides
  };
}

/** The hermes shape, exactly as it is on disk. */
function hermesTurn(message: string, firstTurn: boolean): Record<string, unknown> {
  return {
    hook_event_name: "pre_llm_call",
    tool_name: null,
    tool_input: null,
    session_id: "20260815_183136_0830ca2e",
    cwd: "/home/mia/.hermes",
    extra: {
      task_id: "20260815_183136_0830ca2e",
      user_message: message,
      is_first_turn: firstTurn,
      model: "gpt-5.6-sol",
      platform: "telegram"
    },
    captured_at: "2026-08-15T18:31:38-04:00",
    captured_by: "hermes_hooks"
  };
}

/** The claude shape: a real rejection, with the tool named. */
function claudeRejection(feedback: string, tool: string): Record<string, unknown> {
  return {
    hook_event_name: "CorrectiveFeedback",
    session_id: "c",
    rejected_tool_name: tool,
    rejected_tool_use_id: "toolu_01ABC",
    rejected_tool_input: { file_path: "/a/src/x.ts" },
    rejection_timestamp: "2026-08-15T18:31:38Z",
    user_feedback_message: feedback,
    timestamp: "2026-08-15T18:31:38Z"
  };
}

test("a friendly greeting that is the session's first prompt is NOT a correction", () => {
  const classification = classifyCorrections(
    [event({ payload: hermesTurn(GREETING, true) })],
    [GREETING]
  );

  assert.equal(classification.counted, 0, "the greeting must not be counted as a redirection");
  assert.equal(classification.disputed, 1);

  const verdict = classification.verdicts[0];
  assert.equal(verdict.counted, false);
  assert.equal(verdict.confidence, "ledger-filename-only");
  assert.ok(
    verdict.disputed_by.includes("first-turn-of-session"),
    "is_first_turn=true must be recorded as a contradiction"
  );
  assert.ok(
    verdict.disputed_by.includes("is-the-mission"),
    "being the mission must be recorded as a contradiction"
  );
  assert.match(verdict.reason, /not a redirection of itself|nothing yet to redirect/);
});

test("a record that names the rejected tool is counted, and says so", () => {
  const classification = classifyCorrections(
    [
      event({
        agent: "claude",
        native_event: "CorrectiveFeedback",
        payload: claudeRejection("no, keep the old signature", "Edit")
      })
    ],
    ["do the refactor"]
  );

  assert.equal(classification.counted, 1);
  assert.equal(classification.disputed, 0);
  assert.equal(classification.floor, "rejected-tool-recorded");
  assert.ok(classification.verdicts[0].evidence.includes("rejected_tool_name"));
  assert.match(classification.note, /measurement/);
});

test("a measurement outranks a contradiction — a named rejected tool is never excluded", () => {
  // Same text as the mission AND flagged first-turn, but the record names the
  // tool the human rejected. Evidence must beat inference, never the reverse.
  const payload = {
    ...claudeRejection("do the refactor", "Write"),
    is_first_turn: true
  };
  const classification = classifyCorrections(
    [event({ agent: "claude", payload })],
    ["do the refactor"]
  );

  assert.equal(classification.counted, 1, "a recorded rejection survives every contradiction");
  assert.equal(classification.verdicts[0].confidence, "rejected-tool-recorded");
  assert.ok(classification.verdicts[0].disputed_by.length > 0, "the dispute is still REPORTED");
});

test("a genuine mid-session redirection is kept, weak but counted", () => {
  // The hermes ledger carries real corrections too. It is not first-turn and it
  // is not the mission, so nothing contradicts it — it stays, flagged weak.
  const classification = classifyCorrections(
    [event({ payload: hermesTurn("too short, that excludes the title", false) })],
    ["write the episode synopsis"]
  );

  assert.equal(classification.counted, 1);
  assert.equal(classification.floor, "ledger-filename-only");
  assert.match(classification.note, /CEILING/);
});

test("the count never exceeds the records, and disputed items are kept not dropped", () => {
  const classification = classifyCorrections(
    [
      event({ seq: 0, payload: hermesTurn(GREETING, true) }),
      event({ seq: 1, payload: hermesTurn("no, the other file", false) }),
      event({ seq: 2, agent: "claude", payload: claudeRejection("stop", "Bash") })
    ],
    [GREETING, "no, the other file"]
  );

  assert.equal(classification.verdicts.length, 3, "every record produced a verdict");
  assert.equal(classification.counted + classification.disputed, 3, "nothing vanished");
  assert.equal(classification.counted, 2);
  assert.equal(classification.floor, "ledger-filename-only", "the floor is the WEAKEST counted item");
});

test("normalizeText collapses the two ledgers' copies of one turn onto each other", () => {
  assert.equal(normalizeText("  We Are  Two\n"), normalizeText("we are two"));
});

test("the projection exposes classification provenance for every derived field", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hooks-interp-classify-"));
  try {
    writeFileSync(
      join(dir, "_hermes_user_prompt_submit.jsonl"),
      `${JSON.stringify(hermesTurn(GREETING, true))}\n`
    );
    writeFileSync(
      join(dir, "_hermes_corrective_feedback.jsonl"),
      `${JSON.stringify(hermesTurn(GREETING, true))}\n`
    );

    const { projection } = await interpretSession(dir);

    assert.equal(projection.corrections.length, 0, "the greeting is not a correction");
    assert.equal(projection.corrections_disputed.length, 1, "and it is not dropped either");
    assert.ok(projection.mission, "the same record still produced the mission");
    assert.match(projection.corrections_note, /excluded as contradictions/);

    const fields = projection.classification.derived.map((d) => d.field);
    for (const field of ["corrections", "plans_proposed", "creations", "state", "mission"]) {
      assert.ok(fields.includes(field), `${field} carries a stated derivation`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("REGRESSION, real session 20260815_183136_0830ca2e: greeting is not a redirection", async (t) => {
  const root = process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  const dir = join(root, "20260815_183136_0830ca2e");
  if (!existsSync(dir)) {
    t.skip(`session not present under ${root}`);
    return;
  }

  const { projection } = await interpretSession(dir);

  // 0.1.0 reported: corrections 1, rejected_tool "?", mission = the same text.
  // The session was resumed on 2026-10-30 and its later turns land in the same
  // corrective ledger, so the test holds that the greeting is not counted, not
  // that nothing is.
  assert.ok(
    projection.corrections.every((c) => !/same limit/.test(c.text ?? "")),
    "0.1.0 counted this greeting as a human redirection; 0.2.0 must not"
  );
  // The live session wrote the greeting a second time after this test was written
  // (its ledger was last touched 2026-08-15 21:49, the test at 19:41). Both copies
  // are the greeting, and both must be excluded, so the test holds that rather
  // than a count the live data has since outgrown.
  assert.ok(projection.corrections_disputed.length >= 1, "it is reported, with its reason");
  assert.ok(
    projection.corrections_disputed.every((d) => /same limit/.test(d.text ?? "")),
    "every excluded record is the greeting"
  );
  assert.ok(projection.mission, "the record is still the mission");
  assert.match(projection.mission?.text ?? "", /same limit/);
  // Nothing in a hermes record says correction, so whatever is counted is worth no more than its filename.
  assert.equal(
    projection.classification.corrections.floor,
    projection.corrections.length ? "ledger-filename-only" : null,
    "the floor is the weakest counted item, and none when nothing is counted"
  );

  const disputed = projection.corrections_disputed[0];
  assert.equal(disputed.confidence, "ledger-filename-only");
  assert.equal(disputed.rejected_tool, null);
  assert.ok(disputed.disputed_by.includes("first-turn-of-session"));
});
