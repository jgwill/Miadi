// An intention as its own record, written as a structural tension chart through
// @medicine-wheel/ontology-core/stc-contract, and the one Mission that carries it out (jgwill/Miadi#1280).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkChartStore, storeFromRecords, getDesiredOutcome, getFlatActionSteps, getChartEntity } from "@medicine-wheel/ontology-core/stc-contract";

import { createConnectorApp, current, intentionsStore, intentionsStorePath, writeIntentionsStore, INTENTIONS_STORE_FILE } from "../dist/index.js";

const STEWARD = "person-token-intent-steward-0123456";
const OTHER_WRITER = "person-token-intent-writer-01234567";
const READER = "person-token-intent-reader-01234567";
const PEOPLE = {
  [STEWARD]: { id: "person:guillaume", name: "Guillaume", role: "admin", api_tier: "write", permissions: ["*"] },
  [OTHER_WRITER]: { id: "person:factory", name: "Miadi Factory", role: "admin", api_tier: "write", permissions: ["*"] },
  [READER]: { id: "person:mira", name: "Mira", role: "participant", api_tier: "read", permissions: [] },
};
const providersProbe = {
  which: (cli) => (cli === "claude" ? `/usr/bin/${cli}` : null),
  versionOf: () => undefined,
  exists: (path) => path.endsWith(".claude"),
  home: "/home/test",
};
// Miadi answers nothing these tests need: a draft Mission or an issue lookup finds nothing.
const fakeFetch = async () => new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "content-type": "application/json" } });

let server;
let base;
let state;
before(async () => {
  state = mkdtempSync(join(tmpdir(), "miadi-connector-intentions-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state };
  const deps = () => ({
    identify: async (token) => (PEOPLE[token] ? { ...PEOPLE[token], token } : null),
    draftReviewEnv: {},
    fetchImpl: fakeFetch,
    factoryDir: mkdtempSync(join(tmpdir(), "miadi-connector-intentions-factory-")),
    tokenAttemptsPerWindow: 1000,
    providersProbe,
    modelOf: (p) => (p === "claude" ? "opus" : null),
    log: () => {},
  });
  server = await new Promise((resolve) => {
    createConnectorApp({ ...config }, deps()).app.listen(0, "127.0.0.1", function () {
      resolve(this);
    });
  });
  const port = server.address().port;
  await new Promise((r) => server.close(r));
  config.publicUrl = `http://127.0.0.1:${port}`;
  config.port = port;
  const { app } = createConnectorApp(config, deps());
  server = await new Promise((resolve) => {
    const s = app.listen(port, "127.0.0.1", () => resolve(s));
  });
  base = config.publicUrl;
});
after(() => new Promise((r) => server.close(r)));

let rpcId = 0;
async function call(token, name, args = {}) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }),
  });
  assert.equal(res.status, 200, `tools/call ${name}: ${res.status}`);
  const result = (await res.json()).result;
  return { isError: Boolean(result.isError), data: JSON.parse(result.content[0].text) };
}
const record = (token, args) => call(token, "record_intention", args);
const CHART = {
  label: "Intention records in the connector",
  desired_outcome: "A Mission names the one intention it carries out, and mission_status shows it.",
  current_reality: "A run request carries an intention sentence and nothing else.",
  action_steps: ["Record the intention as a chart", "Link a Mission to it"],
};

test("#1280 R1: an intention is recorded as a chart the stc contract accepts, and read back through the contract", async () => {
  const r = await record(STEWARD, CHART);
  assert.equal(r.isError, false, JSON.stringify(r.data));
  const i = r.data;
  assert.match(i.id, /^intention:[0-9a-f-]{36}$/);
  assert.equal(i.state, "open");
  assert.deepEqual(i.steward, { person_id: "person:guillaume", name: "Guillaume" });
  assert.equal(i.version, 1);
  assert.equal(i.mission, null);
  assert.ok(i.provisional.length > 0, "what comes from the draft model is named provisional");

  // The stored chart is the contract's own records: its check passes and its readers find each part.
  const store = storeFromRecords(i.chart.records);
  assert.deepEqual(checkChartStore(store), { conforms: true, charts: 1, skipped: 0, problems: [] });
  assert.equal(getChartEntity(store, i.chart.id).entityType, "structural_tension_chart");
  assert.deepEqual(getDesiredOutcome(store, i.chart.id).observations, [CHART.desired_outcome]);
  assert.deepEqual(getFlatActionSteps(store, i.chart.id).map((s) => s.observations[0]), CHART.action_steps);
  assert.equal(i.chart.current_reality, CHART.current_reality);
  assert.equal(i.chart.fulfilled, false);

  const read = await call(STEWARD, "read_intention", { id: i.id });
  assert.equal(read.data.label, CHART.label);
  assert.equal(read.data.chart.desired_outcome, CHART.desired_outcome);
  const list = await call(STEWARD, "read_intention", {});
  assert.ok(list.data.intentions.some((x) => x.id === i.id));

  // A retry with the same key gets the first intention back.
  const once = await record(STEWARD, { ...CHART, idempotency_key: "intent-once" });
  const again = await record(STEWARD, { ...CHART, idempotency_key: "intent-once" });
  assert.equal(again.data.id, once.data.id);
});

test("#1280 R1: revisions keep who and when; only the steward revises; fulfilled is the chart's completion", async () => {
  const i = (await record(STEWARD, CHART)).data;
  const other = await call(OTHER_WRITER, "revise_intention", { id: i.id, state: "fulfilled" });
  assert.equal(other.isError, true);
  assert.equal(other.data.error, "forbidden");
  assert.match(other.data.message, /Only its steward, Guillaume/);

  const done = await call(STEWARD, "revise_intention", { id: i.id, expected_version: 1, state: "fulfilled", current_reality: "Both results exist.", reason: "the PR is open" });
  assert.equal(done.isError, false, JSON.stringify(done.data));
  assert.equal(done.data.id, i.id, "the intention keeps its id");
  assert.equal(done.data.state, "fulfilled");
  assert.equal(done.data.chart.fulfilled, true);
  assert.equal(done.data.version, 2);
  const [v1, v2] = done.data.revisions;
  assert.deepEqual(v1.by, { person_id: "person:guillaume", name: "Guillaume" });
  assert.deepEqual(v2.changed.sort(), ["current_reality", "state"]);
  assert.equal(v2.reason, "the PR is open");
  assert.ok(Date.parse(v2.at) >= Date.parse(v1.at));

  const stale = await call(STEWARD, "revise_intention", { id: i.id, expected_version: 1, label: "late" });
  assert.equal(stale.data.error, "stale_version");
});

test("#1280 R1: a parent that would make an intention its own ancestor is refused", async () => {
  const a = (await record(STEWARD, { ...CHART, label: "A" })).data;
  const b = (await record(STEWARD, { ...CHART, label: "B", parent: a.id })).data;
  const c = (await record(STEWARD, { ...CHART, label: "C", parent: b.id })).data;
  assert.equal(b.parent, a.id);
  assert.equal(c.chart.parent_chart, b.chart.id, "the parent is the chart's parentChart");
  assert.equal(c.chart.level, 2);
  assert.deepEqual((await call(STEWARD, "read_intention", { id: a.id })).data.children.map((x) => x.id), [b.id]);

  const cycle = await call(STEWARD, "revise_intention", { id: a.id, parent: c.id });
  assert.equal(cycle.isError, true);
  assert.equal(cycle.data.error, "invalid_parent");
  assert.match(cycle.data.message, /intentions form no cycle/);
  const self = await call(STEWARD, "revise_intention", { id: a.id, parent: a.id });
  assert.equal(self.data.error, "invalid_parent");
  assert.equal((await call(STEWARD, "read_intention", { id: a.id })).data.version, 1, "nothing was written");

  const unknown = await record(STEWARD, { ...CHART, parent: "intention:00000000-0000-4000-8000-000000000000" });
  assert.equal(unknown.data.error, "invalid_parent");
});

test("#1280 R1: intentions are read and written at Miadi's write tier only", async () => {
  const i = (await record(STEWARD, CHART)).data;
  for (const [tool, args] of [["record_intention", CHART], ["read_intention", { id: i.id }], ["read_intention", {}]]) {
    const r = await call(READER, tool, args);
    assert.equal(r.isError, true, tool);
    assert.equal(r.data.error, "forbidden", tool);
  }
  const listed = await call(READER, "list_records", {});
  assert.equal(JSON.stringify(listed.data).includes(i.id), false, "list_records shows no intention below the write tier");
  const page = (token) => fetch(`${base}/records/${encodeURIComponent(i.id)}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ person_token: token }) });
  const below = await page(READER);
  assert.equal(below.status, 403);
  assert.match(await below.text(), /write tier only/);
  assert.equal((await page(STEWARD)).status, 200);
});

test("#1280 R2: a Mission names its intention, mission_status shows it, and a second Mission is refused naming the first", async () => {
  const i = (await record(STEWARD, CHART)).data;
  const run = await call(STEWARD, "request_authorized_run", { task: "Carry out the intention.", circle: "engineering", intention_id: i.id, idempotency_key: "mission-1" });
  assert.equal(run.isError, false, JSON.stringify(run.data));
  assert.equal(run.data.body.intention_id, i.id);

  const status = await call(STEWARD, "mission_status", { ref: run.data.id });
  assert.deepEqual(status.data.intention, { id: i.id, label: CHART.label, state: "open", steward: { person_id: "person:guillaume", name: "Guillaume" } });
  const byIntention = await call(STEWARD, "mission_status", { ref: i.id });
  assert.equal(byIntention.data.subject.id, run.data.id, "an intention's id reads its Mission");
  assert.equal((await call(STEWARD, "read_intention", { id: i.id })).data.mission.id, run.data.id);

  // The same request retried is the same Mission, not a second one.
  const retry = await call(STEWARD, "request_authorized_run", { task: "Carry out the intention.", circle: "engineering", intention_id: i.id, idempotency_key: "mission-1" });
  assert.equal(retry.data.id, run.data.id);

  for (const [token, tool, args] of [
    [STEWARD, "propose_work", { title: "Again", desired_outcome: "The same intention, twice.", circle: "engineering", intention_id: i.id }],
    [OTHER_WRITER, "request_authorized_run", { task: "Another seat tries.", circle: "engineering", intention_id: i.id }],
  ]) {
    const second = await call(token, tool, args);
    assert.equal(second.isError, true, tool);
    assert.equal(second.data.error, "intention_has_mission");
    assert.match(second.data.message, new RegExp(run.data.id));
    assert.equal(second.data.detail.mission.id, run.data.id);
  }
});

test("#1280 R2: a proposal names an intention too, and requests without one work as before", async () => {
  const i = (await record(STEWARD, CHART)).data;
  const proposal = await call(STEWARD, "propose_work", { title: "Intention records", desired_outcome: "They exist.", circle: "engineering", intention_id: i.id });
  assert.equal(proposal.isError, false, JSON.stringify(proposal.data));
  assert.equal(proposal.data.body.intention_id, i.id);

  const plain = await call(STEWARD, "request_authorized_run", { task: "A run with no intention.", circle: "engineering" });
  assert.equal(plain.isError, false, JSON.stringify(plain.data));
  assert.equal("intention_id" in plain.data.body, false);
  const plainStatus = await call(STEWARD, "mission_status", { ref: plain.data.id });
  assert.equal("intention" in plainStatus.data, false);

  const unknown = await call(STEWARD, "request_authorized_run", { task: "x", circle: "engineering", intention_id: "intention:00000000-0000-4000-8000-000000000000" });
  assert.equal(unknown.data.error, "not_found");
  const below = await call(READER, "propose_work", { title: "x", desired_outcome: "y", circle: "engineering", intention_id: i.id });
  assert.equal(below.data.error, "forbidden");

  const fulfilled = (await record(STEWARD, CHART)).data;
  await call(STEWARD, "revise_intention", { id: fulfilled.id, state: "fulfilled" });
  const late = await call(STEWARD, "request_authorized_run", { task: "x", circle: "engineering", intention_id: fulfilled.id });
  assert.equal(late.data.error, "intention_fulfilled");
});

test("Episode 548, settled 2026-12-13: one live Mission per intention; a declined one stays in its history and frees it", async () => {
  const i = (await record(STEWARD, CHART)).data;
  const first = await call(STEWARD, "request_authorized_run", { task: "First attempt.", circle: "engineering", intention_id: i.id });
  assert.equal(first.isError, false, JSON.stringify(first.data));
  const sentBack = await fetch(first.data.approval_url, { method: "POST", body: new URLSearchParams({ person_token: STEWARD, decision: "request_revision", instructions: "Name the delivery." }) });
  assert.equal(sentBack.status, 200);
  const whileRevising = await call(OTHER_WRITER, "request_authorized_run", { task: "Another seat.", circle: "engineering", intention_id: i.id });
  assert.equal(whileRevising.data.error, "intention_has_mission", "sent back for revision is the same Mission, still live");
  const revised = await call(STEWARD, "revise_pending_request", { request_id: first.data.id, expected_version: 1, reason: "Name the delivery.", changes: { delivery: "jgwill/Miadi#1280" } });
  assert.equal(revised.isError, false, JSON.stringify(revised.data));

  const declined = await fetch(first.data.approval_url, { method: "POST", body: new URLSearchParams({ person_token: STEWARD, decision: "decline", note: "Not this way.", version: "2" }) });
  assert.equal(declined.status, 200);
  const read = (await call(STEWARD, "read_intention", { id: i.id })).data;
  assert.equal(read.mission, null, "no live Mission once it is declined");
  assert.deepEqual(read.missions.map((m) => [m.id, m.ended]), [[first.data.id, "declined"]], "the declined Mission stays in the history");

  const second = await call(STEWARD, "propose_work", { title: "Second attempt", desired_outcome: "It exists.", circle: "engineering", intention_id: i.id });
  assert.equal(second.isError, false, JSON.stringify(second.data));
  const after = (await call(STEWARD, "read_intention", { id: i.id })).data;
  assert.equal(after.mission.id, second.data.id);
  assert.deepEqual(after.missions.map((m) => m.id), [second.data.id, first.data.id]);
  const third = await call(OTHER_WRITER, "request_authorized_run", { task: "A third.", circle: "engineering", intention_id: i.id });
  assert.equal(third.data.error, "intention_has_mission");
  assert.equal(third.data.detail.mission.id, second.data.id, "the refusal names the live one");
});

test("stc contract version 2 (@medicine-wheel/ontology-core 0.32.0): the chart names its steward and holds its Missions as the contract does", async () => {
  const i = (await record(STEWARD, CHART)).data;
  // The stored chart names its steward the contract's way.
  const stored = getChartEntity(storeFromRecords(i.chart.records), i.chart.id);
  assert.deepEqual(stored.metadata.steward, { personId: "person:guillaume", name: "Guillaume" });
  assert.deepEqual(i.chart.steward, { personId: "person:guillaume", name: "Guillaume" });
  assert.equal(i.chart.mission, null);
  assert.deepEqual(i.chart.mission_history, []);
  assert.deepEqual(i.chart.problems, []);

  const first = await call(STEWARD, "request_authorized_run", { task: "First attempt.", circle: "engineering", intention_id: i.id });
  const live = (await call(STEWARD, "read_intention", { id: i.id })).data;
  assert.equal(live.chart.mission.missionId, first.data.id);
  assert.equal(live.chart.mission.run, first.data.id, "a run request is the run its Mission came from");
  assert.equal(live.chart.mission.startedBy, "person:guillaume");
  assert.equal(live.chart.mission.ending, undefined);

  await fetch(first.data.approval_url, { method: "POST", body: new URLSearchParams({ person_token: STEWARD, decision: "decline", note: "Not this way.", version: "1" }) });
  const second = await call(STEWARD, "propose_work", { title: "Second attempt", desired_outcome: "It exists.", circle: "engineering", intention_id: i.id });
  const read = (await call(STEWARD, "read_intention", { id: i.id })).data;
  assert.equal(read.chart.mission.missionId, second.data.id);
  assert.equal(read.chart.mission.run, undefined, "a work proposal names no run");
  assert.deepEqual(read.chart.mission_history.map((m) => [m.missionId, m.ending, m.endedBy]), [[first.data.id, "declined", first.data.id]]);
  assert.deepEqual(read.chart.problems, [], "the chart with its Missions passes the contract's check: one live Mission, the ended one with its ending");
  // The stored records are unchanged: the Missions are put on the chart when it is read.
  assert.equal(getChartEntity(storeFromRecords(read.chart.records), read.chart.id).metadata.mission, undefined);
});

test("connector 0.1.58: the steward marks action steps done, they are completed steps on the chart, and an unchanged step stays done when the list is revised", async () => {
  const i = (await record(STEWARD, { ...CHART, action_steps: ["Write the contract", "Publish it", "Consume it"] })).data;
  assert.deepEqual(i.chart.action_steps.map((s) => s.done), [false, false, false]);

  const two = await call(STEWARD, "revise_intention", { id: i.id, expected_version: 1, completed_steps: [2, 1, 1], current_reality: "The contract is written and published.", reason: "steps 1 and 2 done" });
  assert.equal(two.isError, false, JSON.stringify(two.data));
  assert.deepEqual(two.data.chart.action_steps.map((s) => s.done), [true, true, false], "read back through the contract's isComplete");
  assert.deepEqual(two.data.revisions[1].changed.sort(), ["completed_steps", "current_reality"]);
  assert.deepEqual(two.data.chart.problems, []);
  const stepRecord = two.data.chart.records.find((r) => r.name?.endsWith("_action_1"));
  assert.equal(stepRecord.metadata.completionStatus, true, "the chart record itself says completed");

  // A new step inserted before them: the unchanged texts keep their done state at their new numbers.
  const moved = await call(STEWARD, "revise_intention", { id: i.id, action_steps: ["Name the steward", "Write the contract", "Publish it", "Consume it"] });
  assert.equal(moved.isError, false, JSON.stringify(moved.data));
  assert.deepEqual(moved.data.chart.action_steps.map((s) => s.done), [false, true, true, false]);

  const outside = await call(STEWARD, "revise_intention", { id: i.id, completed_steps: [5] });
  assert.equal(outside.data.error, "invalid_steps");
  assert.match(outside.data.message, /Step 5 is not one of this intention's 4 action steps/);

  const none = await call(STEWARD, "revise_intention", { id: i.id, completed_steps: [] });
  assert.deepEqual(none.data.chart.action_steps.map((s) => s.done), [false, false, false, false]);
  const same = await call(STEWARD, "revise_intention", { id: i.id, completed_steps: [] });
  assert.match(same.data.note, /Nothing differs/);
});

test("connector 0.1.59: a client holding an older tool list sends completed_steps as its JSON text, and it is read as the list it spells", async () => {
  const i = (await record(STEWARD, { ...CHART, action_steps: ["One", "Two"] })).data;
  const text = await call(STEWARD, "revise_intention", { id: i.id, completed_steps: "[2]" });
  assert.equal(text.isError, false, JSON.stringify(text.data));
  assert.deepEqual(text.data.chart.action_steps.map((s) => s.done), [false, true]);
  // Text that spells no list is still refused, by the input check, whose answer is plain text.
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${STEWARD}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name: "revise_intention", arguments: { id: i.id, completed_steps: "two" } } }),
  });
  const refused = (await res.json()).result;
  assert.equal(refused.isError, true);
  assert.match(refused.content[0].text, /completed_steps/);
});

test("every intention is written as one coaia-narrative store with its steward and Missions, for Asterion to project privately", async () => {
  const { data: i } = await record(STEWARD, { ...CHART, label: "An intention Asterion reads", idempotency_key: "store-1" });
  await call(STEWARD, "request_authorized_run", { task: "Carry it out.", circle: "engineering", intention_id: i.id, idempotency_key: "store-mission-1" });
  const ledger = readFileSync(join(state, "ledger.jsonl"), "utf8").split("\n").map((l) => l.replace(/^\0+/, "")).filter(Boolean).map((l) => JSON.parse(l));
  const folded = current(ledger);
  const text = intentionsStore(folded);
  const store = storeFromRecords(text.trim().split("\n").map((l) => JSON.parse(l)));
  assert.deepEqual(checkChartStore(store).problems ?? [], [], "the store keeps the contract");
  const chartId = i.chart.id;
  const chart = getChartEntity(store, chartId);
  assert.equal(chart.metadata.steward.name, "Guillaume");
  assert.match(chart.metadata.mission.missionId, /^run_request:/);
  assert.equal(chart.metadata.mission.startedBy, "person:guillaume");
  assert.equal(getDesiredOutcome(store, chartId).observations[0], CHART.desired_outcome);

  const path = join(state, INTENTIONS_STORE_FILE);
  assert.equal(intentionsStorePath(join(state, "ledger.jsonl"), {}), path);
  assert.equal(intentionsStorePath(join(state, "ledger.jsonl"), { MIADI_INTENTIONS_STORE: "off" }), null);
  assert.equal(writeIntentionsStore(path, folded), "written");
  assert.equal(statSync(path).mode & 0o777, 0o600, "readable by the service's own account only");
  assert.equal(writeIntentionsStore(path, folded), "unchanged");
  assert.equal(readFileSync(path, "utf8"), text);
  assert.equal(intentionsStore([]), "", "no intention, an empty store");
});

test("#1344: a Mission decided as done outside its request runs nothing, reads done, and closes on its intention's chart", async () => {
  const i = (await record(STEWARD, { ...CHART, label: "Work done before its Mission was decided", idempotency_key: "done-elsewhere-1" })).data;
  const run = await call(STEWARD, "request_authorized_run", { task: "Carry it out.", circle: "engineering", intention_id: i.id, idempotency_key: "done-elsewhere-mission-1" });
  assert.equal(run.isError, false, JSON.stringify(run.data));
  const post = (fields) => fetch(run.data.approval_url, { method: "POST", body: new URLSearchParams({ person_token: STEWARD, version: "1", ...fields }) });

  const page = await (await fetch(run.data.approval_url, { method: "POST", body: new URLSearchParams({ person_token: STEWARD }) })).text();
  assert.match(page, /value="done_elsewhere">Done outside this request</, "the approval page offers it for a Mission");

  const bare = await post({ decision: "done_elsewhere" });
  assert.equal(bare.status, 400);
  assert.match(await bare.text(), /Say where the work was done\./);
  assert.equal((await call(STEWARD, "read_intention", { id: i.id })).data.mission.id, run.data.id, "refused, it still waits");

  const done = await post({ decision: "done_elsewhere", instructions: "jgwill/Miadi#1341, merged 480a1ed8" });
  assert.equal(done.status, 200);
  assert.match(await done.text(), /<h1>Done outside this request<\/h1>/);

  const status = (await call(STEWARD, "mission_status", { ref: run.data.id })).data;
  assert.equal(status.mission_stage, "closed", JSON.stringify(status.stage_truth ?? status));
  assert.equal(status.stage_truth.closed, true);
  assert.equal(status.stage_truth.closure_evidence.ending, "done_elsewhere");
  assert.equal(status.stage_truth.closure_evidence.decided_by, "Guillaume");
  assert.equal(status.stage_truth.queued, false, "nothing was queued");
  assert.equal(status.standing.label, "Done outside this request");
  assert.ok(status.standing.lines.some((l) => l === "Where it was done: jgwill/Miadi#1341, merged 480a1ed8"), JSON.stringify(status.standing.lines));

  const read = (await call(STEWARD, "read_intention", { id: i.id })).data;
  assert.equal(read.mission, null, "no live Mission once it is done");
  assert.equal(read.chart.mission, null);
  assert.equal(read.chart.mission_history.length, 1);
  assert.equal(read.chart.mission_history[0].missionId, run.data.id);
  assert.equal(read.chart.mission_history[0].ending, "closed");
  assert.equal(read.chart.mission_history[0].endNote, "Done outside this request: jgwill/Miadi#1341, merged 480a1ed8");
  assert.deepEqual(read.chart.problems, []);

  const again = await post({ decision: "approve" });
  assert.equal(again.status, 409, "a request done outside cannot be approved after");
  const next = await call(STEWARD, "propose_work", { title: "The next one", desired_outcome: "It exists.", circle: "engineering", intention_id: i.id });
  assert.equal(next.isError, false, "the intention is free for a new Mission");
});
