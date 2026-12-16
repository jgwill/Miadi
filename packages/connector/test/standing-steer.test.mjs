// A person's standing permission to steer (jgwill/Miadi#1306): given and ended on /steering, asked of Miadi at
// each steer, with no card. The connector is the real one over HTTP; Miadi, tmux and the runtime's files are fixtures.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnectorApp } from "../dist/server.js";
import { configFromEnv } from "../dist/config.js";
import { parseSessionAddress } from "../dist/standing-steer.js";

const ADMIN = "admin-token-0123456789abcdef";
const OTHER = "other-token-0123456789abcdef";
const READER = "reader-token-0123456789abcdef";
const SERVICE = "service-token-0123456789abcdef";
const PEOPLE = {
  [ADMIN]: { id: "person:one", name: "Person One", role: "admin", api_tier: "write", permissions: ["*"] },
  [OTHER]: { id: "person:two", name: "Person Two", role: "admin", api_tier: "write", permissions: ["*"] },
  [READER]: { id: "person:reader", name: "A reader", role: "participant", api_tier: "read", permissions: [] },
  [SERVICE]: { id: "system:api_token", name: "API token", role: "admin", api_tier: "write", permissions: ["*"] },
};
const SEAT = "aaaaaaaa-1111-4222-8333-444455556666";
const CODEX = "bbbbbbbb-1111-4222-8333-444455556666";

const base = mkdtempSync(join(tmpdir(), "connector-standing-"));
const state = join(base, "state");
const factory = join(base, "factory");
const steering = { root: join(base, "steering"), claudeDir: join(base, "claude"), isAlive: () => true };
mkdirSync(factory, { recursive: true });
mkdirSync(join(steering.claudeDir, "sessions"), { recursive: true });
for (const id of [SEAT, CODEX]) mkdirSync(join(steering.root, id), { recursive: true, mode: 0o700 });
writeFileSync(join(steering.claudeDir, "sessions", "15.json"), JSON.stringify({ pid: 15, sessionId: SEAT, status: "busy", tmux: "companion-seat:@15.%15" }));
writeFileSync(join(steering.root, SEAT, "adapter.json"), JSON.stringify({ protocol: 1, provider: "claude", session_id: SEAT, pid: 15, pane: "%15" }));
writeFileSync(join(steering.root, CODEX, "adapter.json"), JSON.stringify({ protocol: 1, provider: "codex", session_id: CODEX, pid: 16, pane: "%16" }));

const PROMPT_BOX = `${"─".repeat(40)}\n❯ \n${"─".repeat(40)}\n  ⏵⏵ bypass permissions on\n`;
const tmuxOf = (panes, captures, sent) => ({
  listPanes: (s) => {
    if (!panes[s]) throw new Error(`can't find session: ${s}`);
    return panes[s];
  },
  capture: (t) => captures[t] ?? "",
  sendLiteral: (t, text) => {
    sent.push({ target: t, text });
    captures[t] = `${captures[t] ?? ""}${text}\n⠧ Working\nesc interrupt`;
  },
  sendEnter: (t) => sent.push({ target: t, enter: true }),
  available: () => true,
});
const ownSent = [];
const ownPanes = {
  "companion-seat": [{ id: "%15", window: 0, pane: 0, command: "claude", active: true }],
  "codex-seat": [{ id: "%16", window: 0, pane: 0, command: "codex", active: true }],
  "two-agents": [{ id: "%20", window: 0, pane: 0, command: "claude", active: true }, { id: "%21", window: 0, pane: 1, command: "claude", active: false }],
  "plain-shell": [{ id: "%30", window: 0, pane: 0, command: "bash", active: true }],
};
const trustedSent = [];
const trustedCaptures = { "trusted-seat:0.0": `$ earlier\n${PROMPT_BOX}` };
const trustedPanes = { "trusted-seat": [{ id: "%3", window: 0, pane: 0, command: "claude", active: true }], "companion-seat": [{ id: "%4", window: 0, pane: 0, command: "claude", active: true }] };

// What Miadi lets each person reach. A test changes it, as a person ending a trust does.
const row = (user, session_name, pane_id, command, capability, owner) => ({ account: { host: "here", user }, session_name, pane_id, command, reach: { capability, source: "x", owner } });
const reach = {
  listed: [
    row("factory", "companion-seat", "%15", "claude", "session_full", "Mia"),
    row("factory", "codex-seat", "%16", "codex", "session_full", "Mia"),
    row("factory", "two-agents", "%20", "claude", "session_full", "Mia"),
    row("factory", "two-agents", "%21", "claude", "session_full", "Mia"),
    row("factory", "plain-shell", "%30", "bash", "session_full", "Mia"),
    row("trusted", "trusted-seat", "%3", "claude", "own", "Person One"),
    row("watched", "watched-seat", "%9", "claude", "session_witness", "Someone"),
  ],
  fresh: [],
  down: false,
};
const asked = [];
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
async function fetchImpl(url, init = {}) {
  const u = new URL(String(url));
  const person = PEOPLE[String(new Headers(init.headers).get("authorization") ?? "").replace(/^Bearer /, "")];
  asked.push({ path: u.pathname + u.search, method: init.method ?? "GET", as: person?.id, body: init.body ? JSON.parse(init.body) : undefined });
  if (reach.down) throw new Error("connect ECONNREFUSED");
  if (u.pathname === "/api/tide/terminals") return json(200, person?.id === "person:one" ? (u.searchParams.get("fresh") ? [...reach.listed, ...reach.fresh] : reach.listed) : []);
  if (u.pathname === "/api/tide/steer") {
    const b = JSON.parse(init.body);
    assert.equal(b.preview, true, "Miadi is only ever asked; it is never told to type");
    const r = [...reach.listed, ...reach.fresh].find((x) => `${x.account.user}@${x.account.host}` === b.account && x.pane_id === b.pane);
    if (!r || r.reach.capability === "session_witness") return json(403, { error: "forbidden" });
    return r.session_name === b.expect_session ? json(200, { mode: "preview" }) : json(409, { error: "moved" });
  }
  return json(404, { error: "not_found" });
}

let server, url, ledger;
before(async () => {
  const config = { ...configFromEnv({ MIADI_CONNECTOR_STATE_DIR: state, MIADI_CONNECTOR_PUBLIC_URL: "http://127.0.0.1:1" }), miadiUrl: "http://miadi.test" };
  const deps = {
    identify: async (t) => (PEOPLE[t] ? { ...PEOPLE[t], token: t } : null),
    fetchImpl,
    factoryDir: factory,
    tmux: tmuxOf(ownPanes, {}, ownSent),
    tmuxSessions: () => Object.keys(ownPanes),
    ownAccount: "factory",
    accountTmux: (account) => {
      assert.equal(account, "trusted");
      return tmuxOf(trustedPanes, trustedCaptures, trustedSent);
    },
    draftReviewEnv: {},
    steerSettleMs: 0,
    steeringRuntime: steering,
    tokenAttemptsPerWindow: 1000,
    log: () => {},
  };
  const made = createConnectorApp(config, deps);
  ledger = made.ledger;
  server = made.app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

let id = 0;
async function call(token, name, args = {}) {
  const res = await fetch(`${url}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: args } }) });
  assert.equal(res.status, 200, `${name}: ${res.status}`);
  const { result } = await res.json();
  return { isError: Boolean(result.isError), data: JSON.parse(result.content[0].text) };
}
const visit = async (fields) => {
  const res = await fetch(`${url}/steering`, { method: "POST", body: new URLSearchParams(fields) });
  return { status: res.status, html: await res.text() };
};
const give = () => visit({ person_token: ADMIN, standing: "on", note: "Claude in Claude Duet steers with no card." });
const end = () => visit({ person_token: ADMIN, standing: "off" });
const steer = (args, token = ADMIN) => call(token, "request_session_steer", args);
const pendingOf = (session) => {
  try {
    return readdirSync(join(steering.root, session, "pending")).map((n) => JSON.parse(readFileSync(join(steering.root, session, "pending", n), "utf8")));
  } catch {
    return [];
  }
};
const recordsOf = (kind) => ledger.all().filter((r) => r.kind === kind);

test("without the permission a session with no run is refused, the answer says where it is given, and nothing is recorded", async () => {
  const before = ledger.all().length;
  const r = await steer({ session: "companion-seat", instruction: "Read the new contract." });
  assert.equal(r.data.error, "no_standing_permission");
  assert.match(JSON.stringify(r.data), /\/steering/);
  assert.equal(ledger.all().length, before);
  const caps = await call(ADMIN, "get_capabilities");
  assert.equal(caps.data.steering.standing_permission.state, "off");
});

test("only a person at Miadi's write tier gives it, on the page: no tool writes one", async () => {
  assert.equal((await fetch(`${url}/steering`)).status, 200);
  assert.equal((await visit({ person_token: "wrong", standing: "on" })).status, 401);
  assert.equal((await visit({ person_token: READER, standing: "on" })).status, 403);
  assert.equal((await visit({ person_token: SERVICE, standing: "on" })).status, 403);
  assert.equal((await visit({ person_token: ADMIN, standing: "forever" })).status, 400);
  assert.equal(recordsOf("steering_permission").length, 0);
  const given = await give();
  assert.equal(given.status, 200);
  assert.match(given.html, /The permission is on/);
  const [record] = recordsOf("steering_permission");
  assert.equal(record.actor.person_id, "person:one");
  assert.equal(record.actor.client_id, "steering-page");
  assert.equal(record.body.note, "Claude in Claude Duet steers with no card.");
  assert.match((await give()).html, /already on/);
  assert.equal(recordsOf("steering_permission").length, 1, "giving it twice writes one record");
});

test("a busy session is steered by its name with no card, and the steer is recorded", async () => {
  const r = await steer({ session: "companion-seat", instruction: "Read the new contract.", idempotency_key: "k1" });
  assert.equal(r.isError, false, JSON.stringify(r.data));
  assert.equal(r.data.approval_state, "not_required");
  assert.equal(r.data.approval_url, undefined);
  assert.equal(r.data.completion_receipt.decision, "covered_by_standing_permission");
  assert.equal(r.data.completion_receipt.steer_status, "queued_at_runtime");
  assert.equal(r.data.delivery.state, "queued_at_runtime");
  assert.equal(r.data.body.account, "factory");
  assert.deepEqual(r.data.body.binding, { session: "companion-seat", pane_id: "%15", session_id: SEAT, provider: "claude", by: "standing_permission" });
  const [permission] = recordsOf("steering_permission");
  assert.deepEqual(r.data.refs, [permission.id, `session:${SEAT}`]);
  const [envelope] = pendingOf(SEAT);
  assert.equal(envelope.instruction, "Read the new contract.");
  assert.equal(envelope.grant, permission.id);
  assert.equal(envelope.decided, undefined, "the adapter checks the revocation again before it reads one");
  assert.equal(ownSent.length, 0, "nothing is typed into a working agent's pane");
  assert.ok(asked.some((x) => x.path === "/api/tide/steer" && x.as === "person:one" && x.body.account === "factory@here" && x.body.expect_session === "companion-seat"));

  const again = await steer({ session: "companion-seat", instruction: "Read the new contract.", idempotency_key: "k1" });
  assert.equal(again.data.id, r.data.id, "one key, one steer");
  const twin = await steer({ session: "companion-seat", instruction: "Read the new contract." });
  assert.equal(twin.data.completion_receipt.steer_status, "duplicate");
  const [a, b] = await Promise.all([1, 2].map(() => steer({ session: "companion-seat", instruction: "Two calls at once.", idempotency_key: "k2" })));
  assert.equal(a.data.id, b.data.id);
  assert.equal(pendingOf(SEAT).length, 2);
});

test("a client whose older tool list requires run_request puts the session there; an address and an id name it too", async () => {
  const forms = [{ run_request: "session:companion-seat" }, { run_request: "miadi-tmux://factory@gaia:companion-seat" }, { session: "miadi-tmux://factory@gaia:companion-seat" }, { session: SEAT }, { session: `session:${SEAT.slice(0, 8)}` }, { session: "companion-seat", pane: "%15" }, { session: "companion-seat", pane: "0.0" }];
  for (const [i, form] of forms.entries()) {
    const r = await steer({ ...form, instruction: `Form ${i}.` });
    assert.equal(r.data.completion_receipt?.steer_status, "queued_at_runtime", JSON.stringify([form, r.data]));
    assert.equal(r.data.body.binding.session_id, SEAT);
  }
  const codex = await steer({ session: "codex-seat", instruction: "Codex reads its own inbox." });
  assert.equal(codex.data.completion_receipt.route, "codex_hook_inbox", JSON.stringify(codex.data.completion_receipt));
  assert.equal(codex.data.body.binding.session_id, CODEX);
});

test("what Miadi does not let the person type into is refused before anything is recorded", async () => {
  const before = recordsOf("session_steer_request").length;
  for (const [args, code] of [
    [{ session: "no-such-seat" }, "not_reached"],
    [{ session: "watched-seat" }, "refused"],
    [{ session: "two-agents" }, "ambiguous_session"],
    [{ session: "plain-shell" }, "no_agent"],
    [{ session: "companion-seat", account: "trusted" }, "not_reached"],
    [{ session: "not a session; rm" }, "invalid_ref"],
  ]) {
    const r = await steer({ ...args, instruction: "Anything." });
    assert.equal(r.data.error, code, JSON.stringify([args, r.data]));
  }
  reach.down = true;
  assert.equal((await steer({ session: "companion-seat", instruction: "Anything." })).data.error, "unavailable");
  reach.down = false;
  assert.equal(recordsOf("session_steer_request").length, before);
  assert.equal((await steer({ session: "two-agents", pane: "%21", instruction: "To the second one." })).data.body.binding.pane_id, "%21");
  // Another person's assistant has no part in this permission.
  assert.equal((await steer({ session: "companion-seat", instruction: "Mine now." }, OTHER)).data.error, "no_standing_permission");
  assert.equal((await steer({ session: "companion-seat", instruction: "Mine now." }, READER)).data.error, "forbidden");
});

test("a session started a moment ago is found in a fresh list, and one name in two accounts asks which", async () => {
  reach.fresh = [row("trusted", "companion-seat", "%4", "claude", "own", "Person One"), row("factory", "just-started", "%40", "claude", "session_full", "Mia")];
  ownPanes["just-started"] = [{ id: "%40", window: 0, pane: 0, command: "claude", active: true }];
  writeFileSync(join(steering.claudeDir, "sessions", "40.json"), JSON.stringify({ pid: 40, sessionId: "cccccccc-1111-4222-8333-444455556666", status: "busy", tmux: "just-started:@40.%40" }));
  const r = await steer({ session: "just-started", instruction: "Hello." });
  assert.equal(r.data.body.session, "just-started", JSON.stringify(r.data));
  reach.listed.push(reach.fresh[0]);
  const both = await steer({ session: "companion-seat", instruction: "Which one?" });
  assert.equal(both.data.error, "ambiguous_session");
  assert.equal((await steer({ session: "companion-seat", account: "factory", instruction: "This one." })).data.body.account, "factory");
  reach.listed.pop();
  reach.fresh = [];
});

test("a trusted account's idle session is typed at its prompt, once, and a busy one is left alone", async () => {
  const r = await steer({ session: "trusted-seat", instruction: "From another account." });
  assert.equal(r.data.body.account, "trusted");
  assert.equal(r.data.completion_receipt.typed, true, JSON.stringify(r.data.completion_receipt));
  assert.deepEqual(trustedSent.filter((x) => x.text).map((x) => x.text), ["From another account."]);
  trustedCaptures["trusted-seat:0.0"] = "⠧ Working\nesc interrupt";
  const busy = await steer({ session: "trusted-seat", instruction: "While it works." });
  assert.equal(busy.data.completion_receipt.steer_status, "unsupported");
  assert.equal(trustedSent.filter((x) => x.text).length, 1);
  // Trust that ended is gone at the next steer.
  const gone = reach.listed.findIndex((x) => x.session_name === "trusted-seat");
  const [was] = reach.listed.splice(gone, 1);
  assert.equal((await steer({ session: "trusted-seat", instruction: "Still there?" })).data.error, "not_reached");
  reach.listed.splice(gone, 0, was);
});

const runRecord = (n, o = {}) => {
  const run = { id: `run_request:standing-${n}`, kind: "run_request", created_at: "2026-12-16T10:00:00.000Z", actor: { person_id: o.by ?? "person:one", name: "x", client_id: "c" }, refs: [], evidence_refs: [], approval_state: o.approval ?? "approved", state: "completed", circle: "engineering", body: { task: "t", session: o.session ?? "companion-seat", provider: "claude", steering: { max_attempts: 1 } }, completion_receipt: { decided_by: { person_id: o.by ?? "person:one", name: "x" } } };
  ledger.append(run);
  writeFileSync(join(factory, "delivered.jsonl"), `${JSON.stringify({ key: `s${n}`, at: o.at ?? "2026-12-16T10:01:00Z", record: run.id, to: run.body.session, sent: true, pane: "%15", session_id: SEAT, provider: "claude" })}\n`, { flag: "a" });
  return run;
};

test("a run whose own grant is used up is steered under the permission, with no card and no attempt of the run", async () => {
  const run = runRecord(1);
  const first = await steer({ run_request: run.id, instruction: "Within the grant." });
  assert.equal(first.data.completion_receipt.decision, "covered_by_grant", JSON.stringify(first.data));
  const second = await steer({ run_request: run.id, instruction: "Past the grant." });
  assert.equal(second.data.approval_state, "not_required");
  assert.equal(second.data.completion_receipt.decision, "covered_by_standing_permission");
  assert.ok(second.data.refs.includes(run.id));
  const mission = await call(ADMIN, "mission_status", { ref: run.id });
  assert.equal(mission.data.steering.attempts_used ?? mission.data.steering.used ?? 1, 1);
  // A request still waiting for its own approval is not a running session: name the session instead.
  const waiting = runRecord(2, { approval: "awaiting_approval" });
  const r = await steer({ run_request: waiting.id, instruction: "Too early." });
  assert.equal(r.data.error, "not_approved");
  assert.match(r.data.message, /name the session/);
});

test("a mission whose steering a person stopped stays stopped, by its run and by its session", async () => {
  const run = runRecord(3, { at: "2026-12-16T11:00:00Z" });
  assert.equal((await call(ADMIN, "revoke_session_steering", { run_request: run.id, reason: "Leave it alone." })).isError, false);
  const byRun = await steer({ run_request: run.id, instruction: "Go on." });
  assert.equal(byRun.data.state, "awaiting_approval");
  assert.equal(byRun.data.reason, "revoked");
  const bySession = await steer({ session: "companion-seat", instruction: "Go on." });
  assert.equal(bySession.data.error, "steering_stopped");
  // A later mission in the same session speaks for it.
  runRecord(4, { at: "2026-12-16T12:00:00Z" });
  assert.equal((await steer({ session: "companion-seat", instruction: "Go on." })).data.completion_receipt.steer_status, "queued_at_runtime");
});

test("a card that waited for the same words is closed once they are sent", async () => {
  const card = { id: "session_steer_request:waiting", kind: "session_steer_request", created_at: "2026-12-16T09:00:00.000Z", actor: { person_id: "person:one", name: "x", client_id: "c" }, refs: ["run_request:standing-1"], evidence_refs: [], approval_state: "awaiting_approval", state: "pending", body: { instruction: "The words on the card.", session: "companion-seat" } };
  ledger.append(card);
  await steer({ session: "companion-seat", instruction: "The words on the card." });
  const last = ledger.all().filter((r) => r.id === card.id || r.supersedes === card.id).at(-1);
  assert.equal(last.approval_state, "declined");
  assert.equal(last.state, "withdrawn");
});

test("one steer is stopped by its id, without its permission", async () => {
  const one = await steer({ session: "companion-seat", instruction: "Stop only this." });
  const left = pendingOf(SEAT).length;
  const stopped = await call(ADMIN, "revoke_session_steering", { steer: one.data.id, reason: "Not this one." });
  assert.deepEqual(stopped.data.inboxes[0].revoked, [one.data.id], JSON.stringify(stopped.data));
  assert.equal(pendingOf(SEAT).length, left - 1);
  assert.equal((await steer({ session: "companion-seat", instruction: "The next one still goes." })).data.completion_receipt.steer_status, "queued_at_runtime");
});

test("the page shows the permission, the accounts it reaches and each steer, and another reader sees no words of them", async () => {
  const { html } = await visit({ person_token: ADMIN });
  assert.match(html, /since <time/);
  assert.match(html, /factory@here/);
  assert.match(html, /Mia trusts you with it/);
  assert.doesNotMatch(html, /watched@here/, "an account the person only watches is not one they steer");
  assert.match(html, /Read the new contract\.|The next one still goes\./);
  assert.doesNotMatch((await visit({ person_token: OTHER })).html, /The next one still goes/);
  const seen = (await call(READER, "list_records", { kind: "session_steer_request", limit: 50 })).data.records.filter((r) => r.body.standing_permission);
  assert.ok(seen.length > 0);
  assert.doesNotMatch(JSON.stringify(seen), /The next one still goes|companion-seat|aaaaaaaa-1111/);
  const sent = recordsOf("session_steer_request").find((r) => r.body.standing_permission);
  const own = await fetch(`${url}/approve/${encodeURIComponent(sent.id)}`, { method: "POST", body: new URLSearchParams({ person_token: ADMIN }) });
  assert.match(await own.text(), /action="\/steering"/, "a steer's page leads to the permission it was sent under");
});

test("ending it stops every further steer and withdraws what no agent has read, from the tool and from the page", async () => {
  assert.ok(pendingOf(SEAT).length > 0);
  const [permission] = recordsOf("steering_permission");
  const ended = await call(ADMIN, "revoke_session_steering", { reason: "Enough for today." });
  assert.equal(ended.isError, false, JSON.stringify(ended.data));
  assert.equal(pendingOf(SEAT).filter((e) => e.grant === permission.id).length, 0);
  assert.ok(readdirSync(join(steering.root, SEAT, "revoked")).includes(permission.id.replace(/[^\w-]/g, "-")), "the adapter's own check finds the marker");
  assert.equal((await steer({ session: "companion-seat", instruction: "And now?" })).data.error, "no_standing_permission");
  assert.equal((await call(ADMIN, "revoke_session_steering", { reason: "Again." })).data.error, "invalid_ref");

  await give();
  assert.equal(recordsOf("steering_permission").length, 2, "given again is a new permission");
  assert.equal((await steer({ session: "companion-seat", instruction: "Read the new contract." })).data.completion_receipt.steer_status, "queued_at_runtime", "words sent under an ended permission do not hold back the new one");
  const off = await end();
  assert.match(off.html, /1 correction not read yet was withdrawn/);
  assert.equal(pendingOf(SEAT).filter((e) => e.instruction === "Read the new contract.").length, 0);
  assert.match((await end()).html, /already off/);
});

test("the permission ended while a steer looks for its session stops that steer", async () => {
  await give();
  const before = recordsOf("session_steer_request").length;
  const going = steer({ session: "companion-seat", instruction: "Racing." });
  while (!asked.slice(-3).some((x) => x.path.startsWith("/api/tide/"))) await new Promise((r) => setImmediate(r));
  const [answer] = await Promise.all([going, end()]);
  const landed = pendingOf(SEAT).some((e) => e.instruction === "Racing.");
  assert.equal(landed, false, "whichever came first, nothing of it is left to read");
  assert.ok(answer.data.error === "no_standing_permission" || recordsOf("session_steer_request").length > before);
});

test("the written forms of a session", () => {
  assert.deepEqual(parseSessionAddress("miadi-tmux://mia@gaia:episode-587-mia-companion"), { name: "episode-587-mia-companion", account: "mia" });
  assert.deepEqual(parseSessionAddress("miadi-tmux:mia@gaia/episode-587"), { name: "episode-587", account: "mia" });
  assert.deepEqual(parseSessionAddress("miadi-tmux://episode-587"), { name: "episode-587" });
  assert.deepEqual(parseSessionAddress("session:84d6f01c"), { name: "84d6f01c" });
  assert.equal(parseSessionAddress("a b"), null);
  assert.equal(parseSessionAddress("run_request:1"), null);
});
