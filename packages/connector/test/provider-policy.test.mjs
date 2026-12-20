// Codex runs only on its requester's own choice for that mission (jgwill/Miadi#926): the pure
// rule, its binding to one version, who may make it, and the check where a brief is written.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { authorizeProvider, briefAttributes, CHOICE_TTL_MS, providerPolicyOf } from "../dist/provider-policy.js";
import { contentHash } from "../dist/revisions.js";
import { executeApproved, rerun } from "../dist/approve.js";
import { candidatesFor, modelPreflight } from "../dist/model-preflight.js";
import { discoverProviders, resolveProvider } from "../dist/providers.js";

const GUILLAUME = { person_id: "person:guillaume", name: "Guillaume", client_id: "miadi-chatgpt", client_name: "ChatGPT" };
const OTHER = { person_id: "person:other", name: "Another person", client_id: "approval-page" };
const NOW = Date.parse("2026-11-04T15:00:00Z");

const runRequest = (over = {}) => ({
  id: "run_request:926-unit",
  kind: "run_request",
  created_at: "2026-11-04T14:00:00Z",
  actor: GUILLAUME,
  refs: ["jgwill/Miadi#926"],
  evidence_refs: [],
  circle: "engineering",
  approval_state: "awaiting_approval",
  state: "pending",
  body: { task: "A bounded task.", provider: "codex", resolved_provider: "codex" },
  ...over,
});
const choice = (request, over = {}) => ({
  id: `provider_choice:${Math.random().toString(16).slice(2)}`,
  kind: "provider_choice",
  created_at: "2026-11-04T14:30:00Z",
  actor: { person_id: request.actor.person_id, name: request.actor.name, client_id: "approval-page" },
  refs: [request.id],
  evidence_refs: [],
  body: { request_id: request.id, provider: "codex", version: 1, content_hash: contentHash(request), ...(over.body ?? {}) },
  ...Object.fromEntries(Object.entries(over).filter(([k]) => k !== "body")),
});
const policy = (actor, codex, at = "2026-11-04T13:00:00Z") => ({
  id: `provider_policy:${codex}-${actor.person_id}`,
  kind: "provider_policy",
  created_at: at,
  actor,
  refs: [],
  evidence_refs: [],
  body: { codex },
});

test("the caller's provider field alone authorizes nothing, from any client", () => {
  const r = runRequest();
  const a = authorizeProvider(r, [r], { now: NOW, requireFresh: true });
  assert.equal(a.state, "needs_person_choice");
  assert.equal(a.authorized, false);
  assert.equal(a.requested, "codex");
  assert.match(a.explanation, /asked through ChatGPT/);
  assert.deepEqual(briefAttributes(a), {}, "nothing for the runner to accept");
  const fromClaude = runRequest({ actor: { ...GUILLAUME, client_name: "Claude" } });
  assert.equal(authorizeProvider(fromClaude, [fromClaude]).authorized, false);
});

test("the requester's choice binds this request, this version and this content only", () => {
  const r = runRequest();
  const c = choice(r);
  const a = authorizeProvider(r, [r, c], { now: NOW, requireFresh: true });
  assert.equal(a.state, "person_choice");
  assert.equal(a.choice.record, c.id);
  assert.deepEqual(briefAttributes(a), { provider_authorization: "person_choice", provider_choice: c.id });

  const other = runRequest({ id: "run_request:926-other" });
  assert.equal(authorizeProvider(other, [other, c], { now: NOW, requireFresh: true }).authorized, false, "another mission is not covered");
  const revised = runRequest({ version: 2, body: { ...r.body, task: "A wider task." } });
  const stale = authorizeProvider(revised, [revised, c], { now: NOW, requireFresh: true });
  assert.equal(stale.authorized, false);
  assert.match(stale.not_binding[0].why, /version 1; the request is at version 2/);
  const swapped = runRequest({ body: { ...r.body, task: "Same version, other content." } });
  assert.equal(authorizeProvider(swapped, [swapped, c], { now: NOW, requireFresh: true }).authorized, false, "a content swap under the same version is caught by the hash");
});

test("a choice older than the window does not carry an approval; once approved, the brief checks the binding only", () => {
  const r = runRequest();
  const old = choice(r, { created_at: new Date(NOW - CHOICE_TTL_MS - 1000).toISOString() });
  const atApproval = authorizeProvider(r, [r, old], { now: NOW, requireFresh: true });
  assert.equal(atApproval.authorized, false);
  assert.match(atApproval.not_binding[0].why, /older than 24 hours/);
  assert.equal(authorizeProvider(r, [r, old], { now: NOW }).authorized, true, "a rerun of the approved mission keeps its choice");
});

test("a choice by anyone but the requester, or by a service token, binds nothing", () => {
  const r = runRequest();
  const byOther = choice(r, { actor: OTHER });
  const a = authorizeProvider(r, [r, byOther], { now: NOW, requireFresh: true });
  assert.equal(a.authorized, false);
  assert.match(a.not_binding[0].why, /Another person is not the requester/);
  const writerRequest = runRequest({ id: "run_request:926-writer", actor: { person_id: "system:writer", name: "Miadi (writer token)", client_id: "direct" } });
  const selfChosen = choice(writerRequest);
  const writerPolicy = policy(writerRequest.actor, "selectable");
  assert.equal(authorizeProvider(writerRequest, [writerRequest, selfChosen, writerPolicy], { now: NOW, requireFresh: true }).authorized, false, "an agent's token cannot grant itself Codex");
});

test("a person's policy is their own, the latest wins, and it never reaches another person's request", () => {
  assert.equal(providerPolicyOf([], "person:guillaume").codex, "per_mission_choice");
  const records = [policy(GUILLAUME, "selectable", "2026-11-04T10:00:00Z"), policy(GUILLAUME, "per_mission_choice", "2026-11-04T11:00:00Z")];
  assert.equal(providerPolicyOf(records, "person:guillaume").codex, "per_mission_choice");
  records.push(policy(GUILLAUME, "selectable", "2026-11-04T12:00:00Z"));
  const r = runRequest();
  assert.equal(authorizeProvider(r, [r, ...records]).state, "policy_selectable");
  const theirs = runRequest({ id: "run_request:926-theirs", actor: OTHER });
  assert.equal(authorizeProvider(theirs, [theirs, ...records]).authorized, false);
});

test("providers that need no choice are untouched; with no provider the runner's default applies", () => {
  for (const p of ["claude", "copilot", "pi"]) {
    const r = runRequest({ body: { task: "x", provider: p, resolved_provider: p } });
    assert.equal(authorizeProvider(r, [r]).state, "not_required", p);
  }
  const none = runRequest({ body: { task: "x" } });
  assert.equal(authorizeProvider(none, [none]).state, "not_required");
});

test("resolution never picks Codex by default: it is Claude Code, or a request for a name", () => {
  const probe = (installed) => ({ which: (c) => (installed.includes(c) ? `/usr/bin/${c}` : null), versionOf: () => undefined, exists: () => true, home: "/h" });
  assert.equal(resolveProvider(undefined, discoverProviders(probe(["codex", "claude"]))).provider.id, "claude");
  assert.equal(resolveProvider(undefined, discoverProviders(probe(["codex", "pi"]))).state, "provider_needs_explicit_selection", "Pi does not stand in for Claude Code");
  assert.equal(resolveProvider(undefined, discoverProviders(probe(["codex"]))).state, "provider_needs_explicit_selection", "nothing falls back to Codex");
});

test("the #913 preflight without Jev: Codex is ineligible until chosen, and a reported Codex launch without it fails closed", async () => {
  const probe = { which: (c) => `/usr/bin/${c}`, versionOf: () => undefined, exists: () => true, home: "/h" };
  const found = discoverProviders(probe);
  const unchosen = { authorized: false, provider: "codex", requester: { person_id: "person:guillaume", name: "Guillaume" } };
  const cands = candidatesFor(found, "codex", () => null, "requested", unchosen);
  assert.equal(cands.find((c) => c.provider === "codex").eligible, false);
  const mission = { id: "run_request:926-unit", resolution: "exact", authorizes_actions: true };
  const p = await modelPreflight({ mission, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands, routerWhenAbsent: "router_unconfigured" });
  assert.equal(p.state, "abstained");
  assert.equal(p.decider.router, "router_unconfigured");
  const launched = await modelPreflight({ mission, approved_provider: "codex", task: "implementation", criticality: "normal", candidates: cands, provider_authorization: unchosen, launch: { provider: "codex", model: "gpt", evidence: "codex process" } });
  assert.equal(launched.state, "provider_not_authorized");
});

// The check where a brief is written: an approval and every rerun go through executeApproved.
const ledgerOf = (records) => ({ all: () => records, append: (r) => (records.push(r), r) });
const approver = { id: "person:guillaume", name: "Guillaume", api_tier: "write", token: "t" };
const deps = (records, factoryDir) => ({ config: { stateDir: factoryDir, reviewUrl: "http://reviews.test" }, ledger: ledgerOf(records), miadi: {}, identify: async () => null, factoryDir, tmuxSessions: () => [], startAccounts: async () => ({ state: "unsupported", accounts: [], why: "an older Miadi" }) });

test("dispatch: an approved Codex run with no binding choice writes no brief; with one, the brief carries it", async () => {
  const factoryDir = mkdtempSync(join(tmpdir(), "connector-926-"));
  const approved = runRequest({ approval_state: "approved", state: "in_progress" });
  const refused = await executeApproved(approved, approver, deps([approved], factoryDir));
  assert.equal(refused.outcome, "failed");
  assert.equal(refused.provider_authorization.state, "needs_person_choice");
  assert.ok(!existsSync(join(factoryDir, "queue")) || readdirSync(join(factoryDir, "queue")).length === 0, "no brief was written");

  const c = choice(approved);
  const ok = await executeApproved(approved, approver, deps([approved, c], factoryDir));
  assert.equal(ok.outcome, "queued");
  assert.match(readFileSync(join(factoryDir, "queue", ok.file), "utf8"), new RegExp(`provider="codex" provider_authorization="person_choice" provider_choice="${c.id}"`));
});

test("retry: a rerun of a failed Codex run checks again and stays failed without a choice", async () => {
  const factoryDir = mkdtempSync(join(tmpdir(), "connector-926-rerun-"));
  const failed = runRequest({ id: "run_request:926-rerun", approval_state: "approved", state: "blocked", completion_receipt: { decision: "approve", outcome: "failed" } });
  const records = [failed];
  const out = await rerun(failed, approver, deps(records, factoryDir), { via: "approval-page" });
  assert.equal(out.state, "blocked");
  assert.equal(out.receipt.outcome, "failed");
  assert.match(out.receipt.message, /No brief was written/);
});

test("a service-token request is told it cannot run Codex, never that the token may choose", () => {
  const r = runRequest({ id: "run_request:926-svc", actor: { person_id: "system:writer", name: "Miadi (writer token)", client_id: "direct" } });
  const a = authorizeProvider(r, [r]);
  assert.equal(a.authorized, false);
  assert.match(a.explanation, /made with a service token \(Miadi \(writer token\)\)\. Only a person chooses Codex/);
  assert.doesNotMatch(a.explanation, /when Miadi \(writer token\) chooses/);
});
