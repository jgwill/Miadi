import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { CLAUDE_MODELS, JEV_WITHIN_CLAUDE, claudeModelCandidates, claudeModelConfig, isPermittedModel, modelAttributes, modelPlan, routeModel } from "../dist/claude-models.js";

const factory = (file) => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-claude-models-"));
  if (file) writeFileSync(join(dir, "factory.json"), JSON.stringify(file));
  return dir;
};
const providersProbe = { which: (c) => `/usr/bin/${c}`, versionOf: () => "1.0", exists: (p) => p.endsWith(".claude"), home: "/home/test" };
const record = (body = {}, extra = {}) => ({ id: "run_request:943-a", kind: "run_request", created_at: "2026-11-07T00:00:00Z", actor: { person_id: "person:a", name: "A" }, refs: [], evidence_refs: [], body: { task: "the SECRET task", resolved_provider: "claude", model_routing: JEV_WITHIN_CLAUDE, ...body }, ...extra });
const ANSWER = (choice, confidence, keys) => ({ type: "choice", choice, confidence, probabilities: Object.fromEntries(keys.map((k) => [k, k === choice ? 1 : 0])) });
/** A decider that answers what the test says and records what it was sent. */
const decider = (choice, confidence = 0.9) => ({
  sent: [],
  source: "jev",
  model: "jev-latest",
  async decide(request) {
    this.sent.push(request);
    return {
      answers: {
        fit: ANSWER(choice, confidence, Object.keys(request.questions.fit.criteria)),
        review_tier: ANSWER("standard", 0.9, Object.keys(request.questions.review_tier.criteria)),
      },
      latency_ms: 7,
      billing: { credits_charged: "0", run_id: "run-1", credits_remaining: "21", tokens_remaining: "7" },
    };
  },
});
const deps = (adapter, extra = {}) => ({ adapter, providersProbe, modelOf: (p) => (p === "claude" ? "opus" : null), factoryDir: factory(), env: {}, ...extra });
const route = (r, d, opts = { existingSession: false }) => routeModel(r, opts, d);

test("no override: Jev chooses among Claude Code models only, and sees no task text, mission id or repository", async () => {
  const jev = decider("claude:sonnet");
  const r = await route(record({ task_type: "file_relevance" }), deps(jev));
  assert.equal(r.provider, "claude");
  assert.equal(r.model, "sonnet");
  assert.equal(r.source, "jev");
  assert.deepEqual(r.eligible, ["opus", "sonnet", "haiku", "fable"]);
  assert.equal(r.decider.source, "jev");
  assert.equal(r.decider.confidence, 0.9);
  assert.equal(r.decider.calibration, "uncalibrated");
  assert.equal(r.authorizes, false);
  assert.match(r.decider.input_hash, /^[0-9a-f]{64}$/);
  assert.equal(jev.sent.length, 1);
  assert.deepEqual(Object.keys(jev.sent[0].questions.fit.criteria).sort(), ["abstain", "claude:fable", "claude:haiku", "claude:opus", "claude:sonnet"]);
  assert.deepEqual(jev.sent[0].state.task, { type: "file_relevance", criticality: "normal" });
  assert.ok(jev.sent[0].state.candidates.every((c) => c.provider === "claude"));
  assert.doesNotMatch(JSON.stringify(jev.sent[0]), /SECRET|run_request|943/);
  assert.deepEqual(modelAttributes(r, "run_request"), { model: "sonnet", model_source: "jev" });
  assert.deepEqual(r.decider.billing, { credits_charged: "0", run_id: "run-1" }, "what the call cost, not what the account holds");
});

test("a named model wins: Jev is not asked", async () => {
  const jev = decider("claude:sonnet");
  const r = await route(record({ model: "haiku", model_routing: undefined }), deps(jev));
  assert.equal(r.model, "haiku");
  assert.equal(r.source, "request");
  assert.equal(jev.sent.length, 0);
});

test("not routed: another provider, or a request recorded before routing, launches as it was approved", async () => {
  const jev = decider("claude:sonnet");
  assert.equal(await route(record({ resolved_provider: "pi", model_routing: undefined }), deps(jev)), null);
  assert.equal(await route(record({ provider: "claude", model_routing: undefined }), deps(jev)), null, "an already approved Claude Code mission keeps what it was approved with");
  assert.equal(jev.sent.length, 0);
  assert.deepEqual(modelAttributes(null, "run_request"), {});
});

for (const [name, adapter, reason] of [
  ["Jev down", { source: "jev", model: "m", decide: async () => { throw new Error("Jev answered 503"); } }, "jev_unavailable"],
  ["Jev abstains", decider("abstain"), "jev_abstained"],
  ["below the confidence floor", decider("claude:haiku", 0.5), "jev_low_confidence"],
  ["a model nobody offered", decider("codex:gpt-6.1-sol"), "jev_invalid_answer"],
  ["no probabilities", { source: "jev", model: "m", decide: async () => ({ answers: { fit: { type: "choice", choice: "claude:opus", confidence: 0.9 }, review_tier: { type: "choice", choice: "standard", confidence: 0.9 } } }) }, "jev_invalid_answer"],
]) {
  test(`${name}: the configured Claude Code model, with the reason recorded, and no other provider`, async () => {
    const r = await route(record(), deps(adapter));
    assert.equal(r.provider, "claude");
    assert.equal(r.model, "opus");
    assert.equal(r.source, "configured_fallback");
    assert.ok(r.fallback_reasons.includes(reason), JSON.stringify(r.fallback_reasons));
    assert.deepEqual(modelAttributes(r, "run_request"), { model: "opus", model_source: "configured_fallback" });
  });
}

test("no Jev key: the configured model, with router_unconfigured as the reason", async () => {
  const r = await route(record(), deps(undefined));
  assert.equal(r.source, "configured_fallback");
  assert.deepEqual(r.fallback_reasons, ["router_unconfigured"]);
  assert.equal(r.decider.router, "router_unconfigured");
});

test("no configured model either: no flag, Claude Code's own default, and the receipt says so", async () => {
  const r = await route(record(), deps(undefined, { modelOf: () => null }));
  assert.equal(r.model, null);
  assert.equal(r.source, "cli_default");
  assert.deepEqual(modelAttributes(r, "run_request"), { model_source: "cli_default" });
});

test("asked once for a version: a rerun keeps the answer, a new version asks again", async () => {
  const jev = decider("claude:sonnet");
  const first = await route(record(), deps(jev));
  const again = await route(record({}, { completion_receipt: { outcome: "failed", model_routing: first } }), deps(jev));
  assert.deepEqual(again, first);
  assert.equal(jev.sent.length, 1);
  await route(record({}, { version: 2, completion_receipt: { model_routing: first } }), deps(jev));
  assert.equal(jev.sent.length, 2);
});

test("a session already running keeps its model and Jev is not asked", async () => {
  const jev = decider("claude:sonnet");
  const r = await route(record(), deps(jev), { existingSession: true });
  assert.equal(r.source, "existing_session");
  assert.equal(r.model, null);
  assert.equal(jev.sent.length, 0);
  assert.deepEqual(modelAttributes(r, "run_request"), {});
});

test("a request records its model only on Claude Code and only from the permitted names", () => {
  const permitted = CLAUDE_MODELS.map((m) => m.id);
  assert.deepEqual(modelPlan("claude", undefined, permitted), { fields: { model_routing: JEV_WITHIN_CLAUDE } });
  assert.deepEqual(modelPlan("claude", "sonnet", permitted), { fields: { model: "sonnet" } });
  assert.deepEqual(modelPlan("claude", "claude-sonnet-5-5", permitted), { fields: { model: "claude-sonnet-5-5" } });
  assert.deepEqual(modelPlan("pi", undefined, permitted), { fields: {} }, "Jev does not touch a named provider");
  for (const provider of ["pi", "copilot", "codex"]) assert.equal(modelPlan(provider, "opus", permitted).refusal.code, "model_provider_mismatch", provider);
  assert.equal(modelPlan("claude", "claude-invented-9", permitted).refusal.code, "model_not_permitted");
  assert.equal(modelPlan("claude", "claude-sonnet-5-5", ["opus"]).refusal.code, "model_not_permitted", "a narrowed list also refuses the full name of what it left out");
  assert.equal(isPermittedModel("claude-opus-5-5", ["opus"]), true);
});

test("the host's factory.json names the permitted models and the fallback; a name that is not one plain word is left to Claude Code", () => {
  const narrowed = claudeModelConfig(factory({ claudeModels: ["opus", "sonnet", "not a word"], claudeDefaultModel: "sonnet" }), () => "opus");
  assert.deepEqual(narrowed, { permitted: ["opus", "sonnet"], configured: "sonnet" });
  assert.deepEqual(claudeModelConfig(factory(), () => "opus[1m]").configured, null);
  assert.deepEqual(claudeModelConfig(factory(), () => "opus").permitted, ["opus", "sonnet", "haiku", "fable"]);
});

test("candidates: the configured model first, a config directory is only that, and an uninstalled Claude Code is ineligible", () => {
  const found = [{ id: "claude", name: "Claude Code", cli: "claude", installed: true, version: "1.0", auth_evidence: "found", selectable_by_default: true }];
  const c = claudeModelCandidates(found, { permitted: ["opus", "sonnet"], configured: "sonnet" });
  assert.deepEqual(c.map((x) => x.model_id), ["sonnet", "opus"]);
  assert.equal(c[0].model_id_source, "configured_default");
  assert.equal(c[1].model_id_source, "permitted");
  assert.equal(c[0].auth, "config_dir_only");
  assert.equal(c[0].quota, "unknown");
  const none = claudeModelCandidates([{ ...found[0], installed: false }], { permitted: ["opus"], configured: null });
  assert.equal(none[0].eligible, false);
  const full = claudeModelCandidates(found, { permitted: ["opus", "sonnet"], configured: "claude-opus-5-5" });
  assert.deepEqual(full.map((x) => x.model_id), ["claude-opus-5-5", "sonnet"], "one model is not offered twice under two names");
  assert.match(full[0].capability_note, /file_relevance/);
});

test("a work proposal, which names no provider, names Claude Code with its model", async () => {
  const r = await route(record({ resolved_provider: undefined }, { kind: "work_proposal" }), deps(decider("claude:fable")));
  assert.deepEqual(modelAttributes(r, "work_proposal"), { provider: "claude", model: "fable", model_source: "jev" });
});
