import assert from "node:assert/strict";
import { test } from "node:test";

import { validateSupervisedLaunch, type SupervisedLaunch } from "../src/launch";

const SOUND_LAUNCH: SupervisedLaunch = {
  producer_session_id: "c438041f-5846-475d-8182-5b9de28b1101",
  session_id_generated_before_launch: true,
  launcher: "herdr pane w4:pD",
  process_ref: "pid 1513374",
  descriptors_detached: true,
  stdout_log: "runs/epm-0ff9/run.log",
  stderr_log: "runs/epm-0ff9/run.err",
  launched_at: "2026-07-13T12:18:33-04:00",
  attempt: 1
};

test("a fully supervised launch validates without errors", () => {
  const result = validateSupervisedLaunch(SOUND_LAUNCH);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

// The exact episode 128 supervision evidence: descriptors not detached, no
// stdio logs — the record maps verbatim and fails for the reasons the audit
// numbered.
test("the episode 128 legacy supervision block fails validation honestly", () => {
  const result = validateSupervisedLaunch({
    producer_session_id: "c438041f-5846-475d-8182-5b9de28b1101",
    session_id_generated_before_launch: false,
    launcher: "legacy PreToolUse background shell; later rehydrated in Herdr w4:pD",
    process_ref: "rehydrated PID 1513374 observed",
    descriptors_detached: false,
    stdout_log: null,
    stderr_log: null,
    launched_at: "2026-07-13T12:18:33-04:00",
    attempt: 1
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("before launch")));
  assert.ok(result.errors.some((e) => e.includes("descriptors_detached")));
  assert.ok(result.warnings.some((w) => w.includes("stdout_log")));
});

test("descriptors_detached unknown is not proof", () => {
  const result = validateSupervisedLaunch({
    ...SOUND_LAUNCH,
    descriptors_detached: "unknown"
  });
  assert.equal(result.valid, false);
});

test("attempt must be a positive integer", () => {
  assert.equal(validateSupervisedLaunch({ ...SOUND_LAUNCH, attempt: 0 }).valid, false);
  assert.equal(validateSupervisedLaunch({ ...SOUND_LAUNCH, attempt: 1.5 }).valid, false);
});

test("non-object input fails closed", () => {
  assert.equal(validateSupervisedLaunch(null).valid, false);
  assert.equal(validateSupervisedLaunch("launched").valid, false);
});
