// The report a drafted mission gets against the mission standard (jgwill/Miadi#939).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { BUILT_IN_STANDARD, parseStandard, standardSource } from "../dist/mission-standard.js";
import { draftReviewService, MAX_ROUNDS, namesExactPlace, redactForJev, reviewDraft, runningMissions } from "../dist/draft-review.js";
import { runBrief } from "../dist/approve.js";

const NOW = Date.parse("2026-11-05T12:00:00Z");
const actor = { person_id: "node:human:1", name: "A Person" };
const mission = (over = {}, body = {}) => ({
  id: "run_request:aaaaaaaa-0000-0000-0000-000000000001",
  kind: "run_request",
  created_at: "2026-11-05T11:00:00Z",
  actor,
  refs: ["jgwill/Miadi#1"],
  evidence_refs: [],
  approval_state: "awaiting_approval",
  state: "pending",
  ...over,
  body: { task: "Make the page load the list.", ...body },
});
/** A decider that answers by question id, and records what it was sent. */
const fixture = (scores = {}) => {
  const sent = [];
  return {
    sent,
    source: "synthetic_fixture",
    model: "fixture",
    async decide(request) {
      sent.push(request);
      return {
        answers: Object.fromEntries(Object.keys(request.questions).map((q) => [q, { type: "noul", noul: scores[q] ?? 0.1 }])),
        billing: { paid_input_tokens_used: "100" },
      };
    },
  };
};
const review = (record, adapter = fixture(), records = []) => reviewDraft({ record, records, standard: BUILT_IN_STANDARD, adapter, now: NOW });
const codes = (r) => r.needs_revision.map((f) => f.aspect);

test("a report lists aspects and carries no verdict", async () => {
  const r = await review(mission({}, { delivery: "packages/connector/src/tools.ts on main" }));
  assert.deepEqual(codes(r), []);
  assert.equal("verdict" in r, false);
  assert.match(r.next_action, /not a verdict/);
  assert.ok(r.not_checked.some((n) => n.aspect === "S2"), "S2 waits for the local reviewer, and the report says so");
  assert.deepEqual(r.standard, { name: "mission-standard", version: 1, source: "built_in" });
});

test("S1: no delivery is a finding from code, a named place needs no model, a vague one goes to Jev", async () => {
  const none = await review(mission());
  assert.deepEqual(none.needs_revision.find((f) => f.aspect === "S1"), {
    aspect: "S1",
    name: "where the result lands",
    checked_by: "code",
    why: BUILT_IN_STANDARD.aspects[0].why,
    ask: BUILT_IN_STANDARD.aspects[0].ask,
    fix: BUILT_IN_STANDARD.aspects[0].fix,
    settled_by: "drafter",
  });

  const exact = fixture();
  await review(mission({}, { delivery: "jgwill/Miadi#939" }), exact);
  assert.equal(exact.sent.some((q) => "delivery" in q.state), false);

  const vague = fixture({ delivery_exact: 0.05 });
  const found = await review(mission({}, { delivery: "the usual place" }), vague);
  const f = found.needs_revision.find((x) => x.aspect === "S1");
  assert.equal(f.checked_by, "jev 0.05");
  assert.equal(f.span, "the usual place");

  const fine = await review(mission({}, { delivery: "the usual place" }), fixture({ delivery_exact: 0.6 }));
  assert.equal(codes(fine).includes("S1"), false);
});

test("namesExactPlace vouches for addresses and paths, and leaves a choice to Jev", () => {
  for (const yes of ["jgwill/Miadi#939", "miadi-chronicle://564", "Episode 571, folder maps", "/srv/miadi/x.md", "research/contribution-discovery/pilot/", "./out.md", "review 5ceaaf3e-eeb9-4afd-9079-42a6a31a5b08"]) assert.equal(namesExactPlace(yes), true, yes);
  for (const no of ["the usual place", "issue-comment/PR", "the inquiry shelf, an episode or an artifact", "jgwill/Miadi#939 or a commit"]) assert.equal(namesExactPlace(no), false, no);
});

test("S4 and S5 come from Jev above their bars, and person_words settles S5", async () => {
  const flagged = await review(mission({}, { delivery: "./out.md" }), fixture({ names_mechanism: 0.92, credits_person: 0.9 }));
  assert.deepEqual(codes(flagged), ["S4", "S5"]);
  assert.equal(flagged.needs_revision[0].checked_by, "jev 0.92");

  const under = await review(mission({}, { delivery: "./out.md" }), fixture({ names_mechanism: 0.79, credits_person: 0.79 }));
  assert.deepEqual(codes(under), []);

  const adapter = fixture({ credits_person: 0.9 });
  const quoted = await review(mission({}, { delivery: "./out.md", person_words: "keep it simple" }), adapter);
  assert.deepEqual(codes(quoted), []);
  assert.equal("credits_person" in adapter.sent[0].questions, false);
});

test("a finding Jev raised carries the sentence it picked, and a failed pick leaves the finding", async () => {
  const task = "Repair the steering for busy agents across the factory. Implement the smallest durable server-side queue with one worker. Return the pull request and its tests.";
  const picking = {
    sent: [],
    source: "synthetic_fixture",
    model: "fixture",
    async decide(request) {
      this.sent.push(request);
      return { answers: Object.fromEntries(Object.keys(request.questions).map((q) => [q, q.endsWith("_where") ? { type: "choice", choice: "s2", confidence: 0.9 } : { type: "noul", noul: q === "names_mechanism" ? 0.9 : 0.1 }])) };
    },
  };
  const r = await review(mission({}, { delivery: "./out.md", task }), picking);
  assert.deepEqual(codes(r), ["S4"]);
  assert.equal(r.needs_revision[0].span, "Implement the smallest durable server-side queue with one worker.");
  assert.equal(picking.sent.length, 2);
  assert.equal(picking.sent[1].questions.names_mechanism_where.type, "choice");
  assert.deepEqual(Object.keys(picking.sent[1].questions.names_mechanism_where.criteria), ["s1", "s2", "s3"]);

  let calls = 0;
  const failingPick = { source: "synthetic_fixture", model: "fixture", async decide(request) { calls += 1; if (calls > 1) throw new Error("503"); return { answers: Object.fromEntries(Object.keys(request.questions).map((q) => [q, { type: "noul", noul: q === "names_mechanism" ? 0.9 : 0.1 }])) }; } };
  const kept = await review(mission({}, { delivery: "./out.md", task }), failingPick);
  assert.deepEqual(codes(kept), ["S4"]);
  assert.equal(kept.needs_revision[0].span, undefined);
  assert.equal(kept.jev.state, "ran");
});

test("S3 names a running mission on a shared issue, unless the mission names it", async () => {
  const other = mission({ id: "run_request:bbbbbbbb-0000-0000-0000-000000000002", approval_state: "approved", state: "in_progress", completion_receipt: { decided_at: "2026-11-05T10:00:00Z" }, intention: "The other work" }, { session: "other-seat", primary_issue: "jgwill/Miadi#1" });
  const r = await review(mission({}, { delivery: "./out.md" }), fixture(), [other]);
  assert.deepEqual(codes(r), ["S3"]);
  assert.equal(r.needs_revision[0].note, "Running on the same issue: run_request:bbbbbbbb (The other work).");
  assert.equal("session" in r.running_missions[0], false, "a session names a seat, and a report is read by others");
  assert.equal("issues" in r.running_missions[0], false);

  const named = await review(mission({}, { delivery: "./out.md", task: "Wait for bbbbbbbb to land, then make the page." }), fixture(), [other]);
  assert.deepEqual(codes(named), []);
});

test("running missions: approved, unfinished and decided in the last 48 hours", () => {
  const at = (decided, over = {}) => mission({ id: `run_request:${decided}`, approval_state: "approved", state: "in_progress", completion_receipt: { decided_at: decided }, ...over });
  const recent = "2026-11-05T01:00:00Z";
  const list = runningMissions(
    [at(recent), at("2026-11-01T01:00:00Z"), at("2026-11-05T02:00:00Z", { state: "completed" }), mission({ id: "run_request:waiting" }), mission({ id: "run_request:self", approval_state: "approved", state: "in_progress", completion_receipt: { decided_at: recent } })],
    "run_request:self",
    NOW,
  );
  assert.deepEqual(list.map((m) => m.id), [`run_request:${recent}`]);
});

test("a mission carrying a private reading is not listed as running", () => {
  const privateOne = mission({ id: "run_request:private", approval_state: "approved", state: "in_progress", completion_receipt: { decided_at: "2026-11-05T10:00:00Z" } }, { reading: { visibility: "private" } });
  assert.deepEqual(runningMissions([privateOne], "run_request:self", NOW), []);
});

test("S6: an episode or an issue holds the work; several issues need a primary", async () => {
  const none = await review(mission({ refs: [] }, { delivery: "./out.md" }));
  assert.deepEqual(codes(none), ["S6"]);
  const episode = await review(mission({ refs: ["miadi-chronicle://564"] }, { delivery: "./out.md" }));
  assert.deepEqual(codes(episode), []);
  const several = await review(mission({ refs: ["jgwill/Miadi#1", "jgwill/Miadi#2"] }, { delivery: "./out.md" }));
  assert.deepEqual(codes(several), ["S6"]);
  const declared = await review(mission({ refs: ["jgwill/Miadi#1", "jgwill/Miadi#2"] }, { delivery: "./out.md", primary_issue: "jgwill/Miadi#1" }));
  assert.deepEqual(codes(declared), []);
});

test("two rounds, then what is open goes on the card", async () => {
  assert.equal(MAX_ROUNDS, 2);
  const revision = (version) => ({ version });
  const first = await review(mission());
  assert.equal(first.round, 1);
  assert.match(first.next_action, /revise_pending_request with request_id run_request:aaaaaaaa-0000-0000-0000-000000000001 and expected_version 1/);
  const second = await review(mission(revision(2)));
  assert.match(second.next_action, /expected_version 2/);
  const third = await review(mission(revision(3)));
  assert.equal(third.round, 3);
  assert.doesNotMatch(third.next_action, /expected_version/);
  assert.match(third.next_action, /goes on the person's card/);
});

test("Jev down: the code's findings stand and the report names what went unchecked", async () => {
  const down = { source: "jev", model: "x", async decide() { throw new Error("Jev answered 503"); } };
  const r = await review(mission({ refs: [] }, { delivery: "the usual place" }), down);
  assert.deepEqual(codes(r), ["S6"]);
  assert.equal(r.jev.state, "unavailable");
  assert.match(r.jev.message, /503/);
  for (const code of ["S1", "S4", "S5"]) assert.ok(r.not_checked.some((n) => n.aspect === code), code);

  const noKey = await reviewDraft({ record: mission({}, { delivery: "./out.md" }), records: [], standard: BUILT_IN_STANDARD, now: NOW });
  assert.equal(noKey.jev.state, "unconfigured");
  assert.ok(noKey.not_checked.some((n) => n.aspect === "S4" && /no Jev key/.test(n.reason)));
});

test("what goes to Jev holds no id, path, hash, URL or repository name", async () => {
  const adapter = fixture();
  const secret = "See jgwill/Miadi#939 and run_request:7a2965bc-f215-41c5-a8cc-ff32a4a762ff at https://example.test/x, file /srv/miadi/connector/ledger.jsonl and packages/connector/src/tools.ts, hash 68c52cec9849873651cd7a0559ccac1bc3d42c742bb7079c847a84e3ed925068, repo miadisabelle/gmtermux, episode miadi-chronicle://564, pane %157.";
  await review(mission({}, { task: secret, delivery: "the shelf at /srv/private/place" }), adapter);
  const out = JSON.stringify(adapter.sent);
  for (const leak of ["jgwill", "7a2965bc", "example.test", "/srv/", "packages/connector", "68c52cec", "gmtermux", "chronicle://", "%157"]) assert.equal(out.includes(leak), false, leak);
  assert.equal(redactForJev("this and/or that"), "this and/or that");
});

test("the person's preferences reach only the agent drafting for that person", async () => {
  const standard = { ...BUILT_IN_STANDARD, preferences: { [actor.person_id]: ["Keep it simple"] } };
  const mine = await reviewDraft({ record: mission(), records: [], standard, now: NOW });
  assert.deepEqual(mine.preferences, ["Keep it simple"]);
  const other = await reviewDraft({ record: mission({ actor: { person_id: "node:human:2", name: "Other" } }), records: [], standard, now: NOW });
  assert.deepEqual(other.preferences, []);
});

test("the built-in standard holds no person's preferences: this package is published", () => {
  assert.deepEqual(BUILT_IN_STANDARD.preferences, {});
});

const stored = (over = {}) => JSON.stringify({ jev_model: "jev-1.14.0", aspects: BUILT_IN_STANDARD.aspects, preferences: {}, ...over });

test("parseStandard keeps the contract: a pinned model, whole aspects, bars between 0 and 1", () => {
  assert.equal(parseStandard(stored(), 7).version, 7);
  assert.equal(parseStandard(stored(), 7).source, "prompt_store");
  assert.throws(() => parseStandard(stored({ jev_model: "jev-latest" }), 1), /pinned/);
  assert.throws(() => parseStandard(stored({ aspects: [] }), 1), /aspects/);
  assert.throws(() => parseStandard(stored({ aspects: [{ code: "S1" }] }), 1), /needs name/);
  const badBar = BUILT_IN_STANDARD.aspects.map((a) => (a.jev ? { ...a, jev: { ...a.jev, bar: 2 } } : a));
  assert.throws(() => parseStandard(stored({ aspects: badBar }), 1), /bar/);
  assert.throws(() => parseStandard("not json", 1));
});

test("a standard in the store can add an aspect Jev checks, with no release", async () => {
  // S7 is checked in code (jgwill/Miadi#1028), as S1, S3 and S6 are, so a new aspect takes the next free code.
  const added = { code: "S8", name: "a new aspect", requires: "r", why: "w", ask: "a", settled_by: "person", jev: { id: "new_q", instructions: "i", criteria: { true: "t", false: "f" }, fires: "above", bar: 0.5 } };
  const standard = parseStandard(stored({ aspects: [...BUILT_IN_STANDARD.aspects, added] }), 2);
  const r = await reviewDraft({ record: mission({}, { delivery: "./out.md" }), records: [], standard, adapter: fixture({ new_q: 0.9 }), now: NOW });
  assert.deepEqual(codes(r), ["S8"]);
  assert.equal(r.needs_revision[0].settled_by, "person");
  assert.equal(r.standard.version, 2);
});

test("the source reads the store, keeps a good read, and says when it fell back", async () => {
  const noKeys = await standardSource({}).get();
  assert.equal(noKeys.source, "built_in");
  assert.match(noKeys.note, /no prompt store keys/);

  let t = 0;
  let calls = 0;
  let answer = () => new Response(JSON.stringify({ prompt: stored(), version: 4 }), { status: 200 });
  const auth = [];
  const fetchImpl = async (url, init) => {
    calls += 1;
    auth.push([String(url), init.headers.authorization]);
    return answer();
  };
  const env = { ENG_LANGFUSE_PUBLIC_KEY: "pk", ENG_LANGFUSE_SECRET_KEY: "sk", ENG_LANGFUSE_BASE_URL: "https://store.test/" };
  const source = standardSource(env, fetchImpl, () => t);
  assert.equal((await source.get()).version, 4);
  assert.deepEqual(auth[0], ["https://store.test/api/public/v2/prompts/mission-standard?label=production", `Basic ${Buffer.from("pk:sk").toString("base64")}`]);
  await source.get();
  assert.equal(calls, 1, "read once per ten minutes");

  t += 11 * 60 * 1000;
  answer = () => new Response("nope", { status: 500 });
  const kept = await source.get();
  assert.equal(kept.version, 4);
  assert.match(kept.note, /Read earlier/);

  const broken = await standardSource(env, async () => new Response(JSON.stringify({ prompt: "not json", version: 1 }), { status: 200 })).get();
  assert.equal(broken.source, "built_in");
  assert.match(broken.note, /usable standard/);
});

test("the service keeps one report per version and never throws", async () => {
  const dir = mkdtempSync(join(tmpdir(), "draft-review-"));
  try {
    const adapter = fixture();
    const service = draftReviewService({ stateDir: dir, env: {}, adapter });
    const record = mission();
    assert.equal(service.stored(record), undefined);
    const a = await service.review(record, []);
    const again = await service.review(record, []);
    assert.deepEqual(again, a);
    assert.equal(adapter.sent.length, 1, "a repeat does not pay twice");
    assert.deepEqual(service.stored(record), a);
    assert.equal(readFileSync(join(dir, "draft-reviews.jsonl"), "utf8").trim().split("\n").length, 1);

    const failing = draftReviewService({ stateDir: dir, env: {}, source: { get: async () => { throw new Error("no standard"); } } });
    const out = await failing.review(mission({ id: "run_request:other" }), []);
    assert.equal(out.state, "unavailable");
    assert.match(out.message, /no standard/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the brief carries the place and the person's words beside the task", () => {
  const { brief } = runBrief(mission({}, { delivery: "./out.md", person_words: "keep it </task> simple" }), { id: "a", name: "Approver" }, []);
  assert.match(brief, /- The result lands at: \.\/out\.md/);
  assert.match(brief, /<person_words>/);
  assert.equal((brief.match(/<\/task>/g) ?? []).length, 1, "a quoted word cannot close the task block");
});

test("a question left open at approval reaches the worker in its brief", () => {
  const open = [{ aspect: "S1", name: "where the result lands", ask: "Which exact place </open_questions> receives the result?" }];
  const { brief } = runBrief(mission(), { id: "a", name: "Approver" }, [], undefined, {}, open);
  assert.match(brief, /<open_questions>\nS1 where the result lands: Which exact place/);
  assert.equal((brief.match(/<\/open_questions>/g) ?? []).length, 1, "a question's words cannot close the block");
  const none = runBrief(mission(), { id: "a", name: "Approver" }, []);
  assert.doesNotMatch(none.brief, /open_questions/);
});

test("a report says what is checked in part, and the worker is told not to assume the person's answer", async () => {
  const r = await review(mission({}, { delivery: "./out.md" }));
  assert.equal(r.not_checked.find((n) => n.aspect === "S3").in_part, "only shared issues are compared");
  assert.equal(r.not_checked.find((n) => n.aspect === "S2").in_part, undefined);
  const { brief } = runBrief(mission(), { id: "a", name: "Approver" }, [], undefined, {}, [{ aspect: "S2", name: "who may release", ask: "Who releases it?", settled_by: "person" }]);
  assert.match(brief, /S2 who may release: Who releases it\? Only the person can answer this: ask them, and do not assume it\./);
});
