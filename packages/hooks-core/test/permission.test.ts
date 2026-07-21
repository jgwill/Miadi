import assert from "node:assert/strict";
import { test } from "node:test";

import {
  derivePlanPermissionState,
  PERMISSION_NEUTRAL_EVENTS
} from "../src/permission";

// Episode 128 timing: perspective ready at 12:23:03, PermissionRequest only at
// 12:26:10. The archived-evidence rule keeps the state honest in between.

test("no events → unknown; a manifest is never born requested", () => {
  const result = derivePlanPermissionState([]);
  assert.equal(result.state, "unknown");
  assert.equal(result.applied.length, 0);
});

test("perspective.ready never advances permission (episode 128 fixture)", () => {
  const result = derivePlanPermissionState([
    {
      event_type: "miadi.miette.perspective.ready",
      occurred_at: "2026-07-13T12:23:03-04:00",
      artifact_path: "plans/miette_perspective.md",
      artifact_sha256:
        "fc1da3472b531ffe8bd5d754c92a5897fcc4bc6412cc435438f7f661e4d6a90d"
    }
  ]);
  assert.equal(result.state, "unknown");
  assert.equal(result.ignored[0]?.reason, "never_advances_permission");
});

test("PermissionRequest with archived evidence → requested", () => {
  const result = derivePlanPermissionState([
    {
      event_type: "miadi.miette.perspective.ready",
      occurred_at: "2026-07-13T12:23:03-04:00",
      artifact_path: "plans/miette_perspective.md"
    },
    {
      event_type: "PermissionRequest",
      occurred_at: "2026-07-13T12:26:10-04:00",
      artifact_path: "_claude_hooks_all.jsonl",
      artifact_sha256: "0".repeat(64)
    }
  ]);
  assert.equal(result.state, "requested");
  assert.equal(result.applied.length, 1);
});

test("a decisive event without archived evidence is ignored", () => {
  const result = derivePlanPermissionState([
    { event_type: "PermissionRequest", occurred_at: "2026-07-13T12:26:10-04:00" }
  ]);
  assert.equal(result.state, "unknown");
  assert.equal(result.ignored[0]?.reason, "missing_archived_evidence");
});

test("execution authorization is a separate axis and stays neutral", () => {
  assert.ok(PERMISSION_NEUTRAL_EVENTS.includes("miadi.plan.execution.authorized"));
  const result = derivePlanPermissionState([
    {
      event_type: "miadi.plan.execution.authorized",
      artifact_path: "events/authorized.json"
    }
  ]);
  assert.equal(result.state, "unknown");
});

test("denial after a completed perspective stays denied", () => {
  const result = derivePlanPermissionState([
    { event_type: "PermissionRequest", artifact_path: "e1.json" },
    { event_type: "approval.denied", artifact_path: "e2.json" },
    {
      event_type: "miadi.miette.perspective.ready",
      artifact_path: "plans/miette_perspective.md"
    }
  ]);
  assert.equal(result.state, "denied");
});

test("canonical approval.request and revision flow advance in archive order", () => {
  const result = derivePlanPermissionState([
    { event_type: "approval.request", artifact_path: "e1.json" },
    {
      event_type: "miadi.plan.revision.requested",
      artifact_sha256: "1".repeat(64)
    },
    { event_type: "approval.request", artifact_path: "e2.json" },
    { event_type: "miadi.plan.approved", artifact_path: "e3.json" }
  ]);
  assert.equal(result.state, "approved");
  assert.equal(result.applied.length, 4);
});

test("unrecognized events are reported, not silently dropped", () => {
  const result = derivePlanPermissionState([
    { event_type: "PostToolUse", artifact_path: "e1.json" }
  ]);
  assert.equal(result.state, "unknown");
  assert.equal(result.ignored[0]?.reason, "unrecognized_event");
});
