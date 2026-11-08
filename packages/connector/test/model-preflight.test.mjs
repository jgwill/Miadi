// Mission model-choice preflight (jgwill/Miadi#913 C): deterministic policy, an
// advisory Jev decider that can abstain, and a contract that says where each
// choice came from. Every Jev answer here is a synthetic fixture unless a test
// says otherwise; no test reaches the network.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildJevRequest,
  candidatesFor,
  checkChoice,
  decisionState,
  hashState,
  jevAdapter,
  modelPreflight,
  reviewFloor,
  JEV_CONFIDENCE_FLOOR,
  PREFLIGHT_CONTRACT,
} from "../dist/model-preflight.js";
import { discoverProviders, jevConfigOf } from "../dist/providers.js";

const probe = (installed, auth = installed) => ({
  which: (cli) => (installed.includes(cli) ? `/usr/bin/${cli}` : null),
  versionOf: (cli) => `${cli} 1.0`,
  exists: (path) => auth.some((p) => path.endsWith(`.${p}`)),
  home: "/home/test",
});
const MODELS = { codex: "gpt-6.1-sol", claude: "opus" };
const modelOf = (p) => MODELS[p] ?? null;
const MISSION = { id: "run_request:c0139932-1fbd-4f91-858a-bb9ccf77ecb0", resolution: "exact", authorizes_actions: true, primary_issue: "jgwill/Miadi#913" };
// These tests are about the preflight's mechanics; a Codex mission here is one its requester chose Codex for (jgwill/Miadi#926).
// provider-policy.test.mjs covers a Codex mission nobody chose.
const CHOSEN = (provider) => ({ authorized: true, provider, requester: { person_id: "person:guillaume", name: "Guillaume" } });
const cands = (installed, approved, auth) => candidatesFor(discoverProviders(probe(installed, auth)), approved, modelOf, "approved", approved ? CHOSEN(approved) : undefined);

/** A synthetic decider: answers what the test says, records what it was sent. */
function fixture(fit, tier = { choice: "standard", confidence: 0.9 }) {
  const sent = [];
  return {
    sent,
    adapter: {
      source: "synthetic_fixture",
      model: "fixture",
      async decide(request) {
        sent.push(request);
        const answer = (q, a) => {
          const keys = Object.keys(request.questions[q].criteria);
          const probabilities = a.probabilities ?? Object.fromEntries(keys.map((k) => [k, k === a.choice ? a.confidence : (1 - a.confidence) / (keys.length - 1)]));
          return { type: "choice", choice: a.choice, confidence: a.confidence, probabilities };
        };
        return { answers: { fit: answer("fit", fit), review_tier: answer("review_tier", tier) }, latency_ms: 12, billing: { credits_charged: "1" } };
      },
    },
  };
}

test("candidates: the approved provider is the only eligible one; only claude runs unnamed; config-dir sign-in only, quota unknown", () => {
  const c = cands(["codex", "claude", "copilot"], "codex");
  const by = Object.fromEntries(c.map((x) => [x.provider, x]));
  assert.equal(by.codex.eligible, true);
  assert.equal(by.codex.option, "codex:gpt-6.1-sol");
  assert.equal(by.codex.model_id_source, "configured_default");
  assert.equal(by.codex.auth, "config_dir_only");
  assert.equal(by.codex.quota, "unknown");
  assert.equal(by.claude.eligible, false);
  assert.match(by.claude.policy_reason, /Not the approved provider/);
  assert.equal(by.pi.eligible, false);
  assert.match(by.pi.policy_reason, /Not installed/);
  const unnamed = cands(["claude", "pi"], null);
  assert.equal(unnamed.find((x) => x.provider === "claude").eligible, true, "unnamed, a mission runs on Claude Code (jgwill/Miadi#943)");
  assert.equal(unnamed.find((x) => x.provider === "pi").eligible, false);
  assert.match(unnamed.find((x) => x.provider === "pi").policy_reason, /only when a request names it/);
  const noAuth = cands(["codex"], "codex", []);
  assert.equal(noAuth.find((x) => x.provider === "codex").eligible, false);
});

test("without Jev: static fallback, no confidence, the activation plan, and nothing authorized", async () => {
  const p = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands(["codex"], "codex"), routerWhenAbsent: "router_unconfigured" });
  assert.equal(p.contract, PREFLIGHT_CONTRACT);
  assert.equal(p.version, 1);
  assert.equal(p.state, "recommended");
  assert.equal(p.decider.source, "static_fallback");
  assert.equal(p.decider.router, "router_unconfigured");
  assert.equal(p.recommendation.provider, "codex");
  assert.equal(p.recommendation.model_id, "gpt-6.1-sol");
  assert.equal(p.recommendation.confidence, null);
  assert.match(p.recommendation.explanation, /No task-aware choice/);
  assert.ok(p.activation_plan.some((l) => /EnvironmentFile/.test(l)));
  assert.equal(p.policy.authorizes, false);
  assert.equal(p.launch.actual, "unverified");
});

test("requested codex, actually claude: provider_mismatch, and the decider is never asked", async () => {
  const f = fixture({ choice: "codex:gpt-6.1-sol", confidence: 0.99 });
  const p = await modelPreflight({
    mission: MISSION,
    approved_provider: "codex",
    task: "implementation",
    criticality: "normal",
    candidates: cands(["codex", "claude"], "codex"),
    launch: { provider: "claude", model: "claude-opus-5-5", evidence: "claude --plugin-dir … (CLAUDECODE=1)" },
    adapter: f.adapter,
  });
  assert.equal(p.state, "provider_mismatch");
  assert.deepEqual(p.recommendation.abstain_reasons, ["provider_mismatch"]);
  assert.equal(p.recommendation.provider, undefined);
  assert.equal(p.launch.mismatch, true);
  assert.equal(p.launch.actual.source, "reported");
  assert.equal(f.sent.length, 0, "nothing is sent or charged on a mismatch");
  const unapproved = await modelPreflight({
    mission: MISSION,
    approved_provider: "codex",
    provider_basis: "requested",
    task: "implementation",
    criticality: "normal",
    candidates: cands(["codex", "claude"], "codex"),
    launch: { provider: "claude", evidence: "x" },
  });
  assert.equal(unapproved.provider_basis, "requested");
  assert.match(unapproved.recommendation.explanation, /^Requested \(not approved\) codex/);
});

test("the approved provider not installed: abstain, no switch to another provider, Jev not asked", async () => {
  const f = fixture({ choice: "abstain", confidence: 0.9 });
  const p = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands(["claude", "copilot"], "codex"), adapter: f.adapter });
  assert.equal(p.state, "abstained");
  assert.ok(p.recommendation.abstain_reasons.includes("approved_provider_ineligible"));
  assert.equal(f.sent.length, 0);
});

test("a confident synthetic answer is recommended, labelled as a fixture and uncalibrated", async () => {
  const f = fixture({ choice: "codex:gpt-6.1-sol", confidence: 0.91 });
  const p = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands(["codex"], "codex"), adapter: f.adapter });
  assert.equal(p.state, "recommended");
  assert.equal(p.decider.source, "synthetic_fixture");
  assert.equal(p.decider.calibration, "uncalibrated");
  assert.equal(p.recommendation.confidence, 0.91);
  assert.equal(p.evidence.latency_ms, 12);
  assert.deepEqual(p.evidence.jev_billing, { credits_charged: "1" });
  assert.equal(p.policy.authorizes, false, "a probability is not an authorization");
});

test("below the confidence floor the preflight abstains", async () => {
  const f = fixture({ choice: "codex:gpt-6.1-sol", confidence: JEV_CONFIDENCE_FLOOR - 0.01 });
  const p = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands(["codex"], "codex"), adapter: f.adapter });
  assert.equal(p.state, "abstained");
  assert.deepEqual(p.recommendation.abstain_reasons, ["jev_low_confidence"]);
  assert.equal(p.recommendation.provider, undefined);
});

test("an answer outside the contract (undeclared option, probabilities not summing to one) is invalid, never read as a number", async () => {
  const undeclared = fixture({ choice: "claude:opus", confidence: 0.95, probabilities: { "codex:gpt-6.1-sol": 0.05, abstain: 0, "claude:opus": 0.95 } });
  const p1 = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands(["codex", "claude"], "codex"), adapter: undeclared.adapter });
  assert.equal(p1.state, "abstained");
  assert.equal(p1.decider.router, "invalid_answer");
  assert.deepEqual(p1.recommendation.abstain_reasons, ["jev_invalid_answer"]);
  assert.match(p1.decider.detail, /not a declared option/);
  const uncalibrated = fixture({ choice: "codex:gpt-6.1-sol", confidence: 0.95, probabilities: { "codex:gpt-6.1-sol": 0.95, abstain: 0.4 } });
  const p2 = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands(["codex"], "codex"), adapter: uncalibrated.adapter });
  assert.equal(p2.decider.router, "invalid_answer");
  assert.match(p2.decider.detail, /sum to/);
});

test("Jev unreachable: abstain with the reason, and the static choice stays visible", async () => {
  const p = await modelPreflight({
    mission: MISSION,
    approved_provider: "codex",
    task: "implementation",
    criticality: "normal",
    candidates: cands(["codex"], "codex"),
    adapter: { source: "jev", model: "jev-latest", decide: async () => { throw new Error("Jev answered 503"); } },
  });
  assert.equal(p.state, "abstained");
  assert.equal(p.decider.router, "router_unavailable");
  assert.match(p.recommendation.explanation, /static policy would keep codex:gpt-6.1-sol/);
});

test("the review floor: security-critical and architecture get a stronger reviewer; Jev may raise it, never lower it", async () => {
  assert.equal(reviewFloor("file_relevance", "security_critical"), "stronger_reviewer");
  assert.equal(reviewFloor("architecture_refactor", "normal"), "stronger_reviewer");
  assert.equal(reviewFloor("implementation", "normal"), "standard");
  const lower = fixture({ choice: "codex:gpt-6.1-sol", confidence: 0.9 }, { choice: "standard", confidence: 0.9 });
  const p1 = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "file_relevance", criticality: "security_critical", candidates: cands(["codex"], "codex"), adapter: lower.adapter });
  assert.equal(p1.recommendation.review_tier, "stronger_reviewer");
  const raise = fixture({ choice: "codex:gpt-6.1-sol", confidence: 0.9 }, { choice: "human", confidence: 0.9 });
  const p2 = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands(["codex"], "codex"), adapter: raise.adapter });
  assert.equal(p2.recommendation.review_tier, "human");
});

test("what Jev is sent carries no task text, mission id, issue or repository, and is hashed for audit", async () => {
  const f = fixture({ choice: "codex:gpt-6.1-sol", confidence: 0.9 });
  const p = await modelPreflight({ mission: MISSION, approved_provider: "codex", task: "architecture_refactor", criticality: "security_critical", candidates: cands(["codex", "claude"], "codex"), adapter: f.adapter });
  const sent = JSON.stringify(f.sent[0]);
  for (const secret of ["run_request:", "c0139932", "jgwill", "#913", "Miadi"]) assert.ok(!sent.includes(secret), `the request leaks ${secret}`);
  assert.deepEqual(Object.keys(f.sent[0].questions.fit.criteria), ["codex:gpt-6.1-sol", "abstain"], "only eligible options and abstain are offered");
  assert.equal(p.input_hash, hashState(decisionState("architecture_refactor", "security_critical", p.candidates)));
  assert.notEqual(p.input_hash, hashState(decisionState("architecture_refactor", "normal", p.candidates)));
});

test("the real adapter posts once with the key, keeps the billing headers, and never resends", async () => {
  const config = jevConfigOf({ JEV_AI_API_KEY: "fixture-key-913", JEV_AI_BASE_URL: "http://jev.test/api" });
  const calls = [];
  const ok = jevAdapter(config, async (url, init) => {
    calls.push({ url, auth: init.headers.authorization, method: init.method });
    return new Response(JSON.stringify({ answers: { fit: { type: "choice" } } }), { status: 200, headers: { "x-jev-run-id": "r1", "x-jev-credits-charged": "3" } });
  });
  const a = await ok.decide(buildJevRequest({ task: {} }, cands(["codex"], "codex")));
  assert.deepEqual(calls, [{ url: "http://jev.test/api/v1/systemone", auth: "Bearer fixture-key-913", method: "POST" }]);
  assert.equal(a.billing.run_id, "r1");
  assert.equal(a.billing.credits_charged, "3");
  assert.ok(!JSON.stringify(a).includes("fixture-key-913"));
  let n = 0;
  const down = jevAdapter(config, async () => {
    n += 1;
    return new Response("busy", { status: 503 });
  });
  await assert.rejects(down.decide(buildJevRequest({ task: {} }, cands(["codex"], "codex"))), /503/);
  assert.equal(n, 1, "a failed call is not resent");
});

test("checkChoice holds lane-check's answer contract", () => {
  const criteria = { a: "A", b: "B" };
  assert.deepEqual(checkChoice(criteria, { type: "choice", choice: "a", confidence: 0.8, probabilities: { a: 0.8, b: 0.2 } }), []);
  assert.ok(checkChoice(criteria, { type: "choice", choice: "a", confidence: 1.2, probabilities: { a: 0.8, b: 0.2 } }).length);
  assert.ok(checkChoice(criteria, { type: "choice", choice: "a", confidence: 0.8, probabilities: { a: 0.8 } }).length);
  assert.ok(checkChoice(criteria, undefined).length);
  assert.match(checkChoice(criteria, { type: "choice", choice: "a", confidence: 0.9, probabilities: { a: 1.5, b: -0.5 } }).join(), /outside 0 and 1/, "values out of range fail even when they sum to one");
});
