import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, symlink, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspect, readJson } from "../inspect.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixture = path.join(root, "fixture");
const manifest = await readJson(path.join(fixture, "manifest.json"));
const clean = await readJson(path.join(fixture, "current-clean.json"));
const drift = await readJson(path.join(fixture, "current-drift.json"));

test("intact synthetic evidence permits only a human-reviewed resume candidate", async () => {
  const report = await inspect(manifest, clean, path.join(fixture, "baseline"));
  assert.equal(report.disposition, "candidate_for_human_review");
  assert.equal(report.requires_human_decision, true);
  assert.equal(report.checks.runtime, "not_running");
  assert.deepEqual(report.checks.evidence.map(x => x.status),
    ["verified", "verified", "verified"]);
  assert.equal(report.choices.find(x => x.action === "resume").available_for_review, true);
});

test("moved, missing, and altered evidence plus environment drift block direct resume", async () => {
  const report = await inspect(manifest, drift, path.join(fixture, "drift"));
  assert.equal(report.disposition, "direct_resume_blocked");
  assert.equal(report.checks.checkout, "changed");
  assert.equal(report.checks.provider, "unavailable");
  assert.equal(report.checks.runtime, "unknown");
  assert.deepEqual(report.checks.evidence.map(x => x.status),
    ["relocated_verified", "missing", "changed"]);
  assert.equal(report.choices.find(x => x.action === "resume").available_for_review, false);
  assert.deepEqual(report.choices.filter(x => x.available_for_review).map(x => x.action),
    ["branch", "defer", "close"]);
});

test("a running session cannot be proposed for direct resume", async () => {
  const running = structuredClone(clean);
  running.session_runtime_status = "running";
  const report = await inspect(manifest, running, path.join(fixture, "baseline"));
  assert.equal(report.disposition, "direct_resume_blocked");
  assert.equal(report.checks.runtime, "running");
});

test("a manifest path cannot escape the evidence root", async () => {
  const malicious = structuredClone(manifest);
  malicious.evidence[0].path = "../outside.txt";
  const report = await inspect(malicious, clean, path.join(fixture, "baseline"));
  assert.equal(report.checks.evidence[0].status, "invalid_path");
  assert.equal(report.disposition, "direct_resume_blocked");
});

test("a symlink cannot escape the evidence root", async () => {
  const temporary = await mkdtemp(path.join(os.tmpdir(), "miadi-inspect-"));
  try {
    const evidence = path.join(temporary, "evidence");
    await mkdir(evidence);
    await symlink(path.join(fixture, "baseline/evidence/conversation.txt"),
      path.join(evidence, "conversation.txt"));
    const one = structuredClone(manifest);
    one.evidence = [one.evidence[0]];
    const report = await inspect(one, clean, temporary);
    assert.equal(report.checks.evidence[0].status, "invalid_path");
    assert.equal(report.disposition, "direct_resume_blocked");
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
