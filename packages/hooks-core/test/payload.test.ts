import assert from "node:assert/strict";
import { test } from "node:test";

import { parsePayload } from "../src/payload";

const fixedNow = () => "2026-06-10T08:07:00.000Z";

test("valid JSON is parsed and stamped with captured_at/captured_by last", () => {
  const result = parsePayload('{"session_id":"s1","hook_event_name":"PostToolUse"}', {
    capturedBy: "codex_hooks",
    now: fixedNow
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.wasRawWrapped, false);
  assert.equal(result.stamped.captured_by, "codex_hooks");
  assert.equal(result.stamped.captured_at, "2026-06-10T08:07:00.000Z");
  // Stamp keys must be appended after the original keys (jq `. + {…}` order).
  assert.deepEqual(Object.keys(result.stamped), [
    "session_id",
    "hook_event_name",
    "captured_at",
    "captured_by"
  ]);
});

test("empty stdin is skipped", () => {
  const result = parsePayload("   \n", { capturedBy: "codex_hooks", now: fixedNow });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.reason, "empty");
});

test("invalid JSON is skipped when rawWrap is off", () => {
  const result = parsePayload("not json", { capturedBy: "codex_hooks", now: fixedNow });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.reason, "invalid_json");
});

test("invalid JSON is wrapped as {raw} when rawWrap is on (Hermes)", () => {
  const result = parsePayload("not json", {
    capturedBy: "hermes_hooks",
    rawWrapInvalidJson: true,
    now: fixedNow
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.wasRawWrapped, true);
  assert.equal(result.stamped.raw, "not json");
  assert.equal(result.stamped.captured_by, "hermes_hooks");
});
