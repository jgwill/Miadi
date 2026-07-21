import assert from "node:assert/strict";
import { test } from "node:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import {
  discoverPlanPerspectives,
  perspectiveReadyEventFromRecord
} from "../src/perspectives";
import { validatePlanReviewEvent } from "../src/plans";

function makeSession(
  root: string,
  sessionId: string,
  options: { perspective?: boolean; plans?: string[] } = {}
): void {
  const plansDir = path.join(root, sessionId, "plans");
  fs.mkdirSync(plansDir, { recursive: true });
  for (const plan of options.plans ?? []) {
    fs.writeFileSync(path.join(plansDir, plan), "# plan\n");
  }
  if (options.perspective) {
    fs.writeFileSync(
      path.join(plansDir, "miette_perspective.md"),
      "🌸 Miette: the words learn to follow the voice\n"
    );
  }
}

test("discoverPlanPerspectives finds sessions holding a perspective", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-perspectives-"));
  try {
    makeSession(root, "aaaa-1111", {
      perspective: true,
      plans: ["session_aaaa-1111_2607041920.md", "session_aaaa-1111_2607031200.md"]
    });
    makeSession(root, "bbbb-2222", { plans: ["session_bbbb-2222_2607010000.md"] });
    makeSession(root, "cccc-3333", { perspective: true });
    fs.writeFileSync(path.join(root, "not-a-session.txt"), "noise");

    const records = discoverPlanPerspectives(root);
    assert.equal(records.length, 2);
    const ids = records.map((r) => r.session_id).sort();
    assert.deepEqual(ids, ["aaaa-1111", "cccc-3333"]);

    const withPlans = records.find((r) => r.session_id === "aaaa-1111");
    assert.ok(withPlans);
    assert.equal(withPlans.plan_paths.length, 2);
    assert.ok(withPlans.latest_plan_path?.endsWith("session_aaaa-1111_2607041920.md"));
    assert.ok(!Number.isNaN(Date.parse(withPlans.modified_at)));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("discoverPlanPerspectives returns empty for a missing root", () => {
  assert.deepEqual(discoverPlanPerspectives("/nonexistent/miadi-root"), []);
});

test("a discovered record lifts into a valid perspective-ready event", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-perspectives-"));
  try {
    makeSession(root, "dddd-4444", {
      perspective: true,
      plans: ["session_dddd-4444_2607050900.md"]
    });

    const [record] = discoverPlanPerspectives(root);
    const event = perspectiveReadyEventFromRecord(record, {
      episode_key: "ep109",
      source: { system: "miadi-agent", agent: "miette", channel: "telegram" }
    });

    assert.equal(event.event_type, "miadi.miette.perspective.ready");
    assert.equal(event.provenance?.source_session_id, "dddd-4444");
    assert.equal(event.provenance?.trace_id, "dddd-4444");
    assert.ok(event.provenance?.plan_path?.endsWith("session_dddd-4444_2607050900.md"));
    assert.deepEqual(validatePlanReviewEvent(event), { valid: true, errors: [] });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
