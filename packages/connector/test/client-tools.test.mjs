import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { createConnectorApp, TOOL_STATUS, VERSION } from "../dist/index.js";
import { ClientLists, RECORDING_SINCE, TOOL_ADDED, clientKeyOf, emptyClientTools } from "../dist/client-tools.js";

// jgwill/Miadi#1180, follow-up: a client keeps the tool list it fetched. The connector records the version and the
// names of each client's last tools/list, and get_capabilities says when that list is older than the running
// connector, without ever saying that the client can call a tool.

const ADMIN = "person-token-admin-0123456789abcdef";
const SERVER = randomUUID();
const CLIENT = randomUUID();
const PEOPLE = {
  [ADMIN]: { id: "person:guillaume", name: "Guillaume", role: "admin", api_tier: "write", permissions: ["*"] },
  [SERVER]: { id: "agent:server", name: "Server fixture", role: "participant", api_tier: "read", permissions: [] },
  [CLIENT]: { id: "agent:client", name: "Client fixture", role: "participant", api_tier: "read", permissions: [] },
};
const nativeKinds = {
  [SERVER]: { name: "server", hosts: ["eury", "gaia"] },
  [CLIENT]: { name: "client", hosts: [] },
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NEW = ["get_research_report_template", "get_screenwalk", "list_screenwalks", "request_screenwalk_review", "share_research_artifact", "withdraw_research_share"];
// What 0.1.47 added: an episode's circles, a circle's ceremonies, reading and contributing to one (jgwill/Miadi#1232).
const CEREMONY = ["list_episode_circles", "list_circle_ceremonies", "get_ceremony", "read_ceremony", "contribute_to_ceremony"];
// What 0.1.52 added: an intention recorded, read and revised, the one a Mission carries out (jgwill/Miadi#1280).
const INTENTION = ["record_intention", "read_intention", "revise_intention"];
// A new episode, or a relation between two, asked for from a client seat (jgwill/Miadi#1267).
const EPISODE = ["request_episode_mint", "request_episode_lineage"];
// The films and media of an episode, with the address of each (jgwill/Miadi#1218).
const MEDIA = ["list_episode_media"];
// A finished piece delivered to an episode from a person's client (jgwill/Miadi#1390).
const DELIVERY = ["request_media_delivery", "deliver_media"];
/** The tools a list fetched from 0.1.43 holds: the last version before lists were compared. Never edited. */
const BEFORE_0_1_44 = [
  "get_capabilities", "get_context", "list_circles", "get_circle",
  "list_sessions", "get_session", "search_sessions", "get_evidence",
  "read_episode_file", "get_evaluations", "get_narrative_beats", "review_lookup",
  "review_versions", "review_transcript_status", "ensure_review_transcript", "handoff_status",
  "list_records", "get_run_result", "mission_status", "mission_model_preflight",
  "provider_capabilities", "search", "fetch", "append_observation",
  "list_episode_comments", "comment_on_episode", "open_inquiry", "link_records",
  "propose_narrative_beat", "record_evaluation", "register_source_intent", "record_handoff",
  "update_handoff", "propose_work", "prepare_calendar_event", "propose_session_completion",
  "request_authorized_run", "revise_pending_request", "get_request_history", "supersede_pending_requests",
  "request_session_steer", "revoke_session_steering", "request_review_operation", "request_participant_consent",
  "request_screenwalk_reading", "request_reading_import", "request_deep_diver", "link_review_to_episode",
  "save_research", "list_research_artifacts", "read_research_artifact", "request_inquiry_episode",
  "show_decisions", "decide_request",
];

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
async function fakeFetch(url, init) {
  const u = new URL(String(url));
  if (u.host === "miadi.test" && u.pathname === "/api/identity/me") {
    const credential = new Headers(init?.headers).get("authorization")?.slice("Bearer ".length);
    const person = PEOPLE[credential];
    if (!person) return json(401, { error: "unauthorized" });
    const kind = nativeKinds[credential];
    return json(200, { person: { id: person.id }, permissions: person.permissions, ...(kind ? { kind } : {}) });
  }
  if (u.host === "miadi.test") return json(404, { error: "not_found" });
  if (u.host === "reviews.test") return json(404, { error: "not_found" });
  throw new Error(`unexpected ${url}`);
}

let server, base, state;
before(async () => {
  state = mkdtempSync(join(tmpdir(), "miadi-client-tools-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state, decisionWaitMs: 400 };
  const deps = () => ({ identify: async (token) => (PEOPLE[token] ? { ...PEOPLE[token], token } : null), fetchImpl: fakeFetch, draftReviewEnv: {}, tokenAttemptsPerWindow: 1000, log: () => {}, captions: async () => ({ state: "none_yet" }) });
  const probe = await new Promise((resolve) => {
    const s = createConnectorApp({ ...config }, deps()).app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  config.publicUrl = `http://127.0.0.1:${port}`;
  config.port = port;
  const made = createConnectorApp(config, deps());
  server = await new Promise((resolve) => {
    const s = made.app.listen(port, "127.0.0.1", () => resolve(s));
  });
  base = config.publicUrl;
});
after(async () => {
  await new Promise((r) => server.close(r));
  rmSync(state, { recursive: true, force: true });
});

const stateFile = () => join(state, "client-tools.json");
const readState = () => JSON.parse(readFileSync(stateFile(), "utf8"));

/** A client as the MCP SDK makes one: initialize first, then whatever it is asked. */
async function sdk(token) {
  const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } });
  const client = new Client({ name: "client-tools-test", version: "1.0.0" });
  await client.connect(transport);
  const call = async (name, args = {}) => JSON.parse((await client.callTool({ name, arguments: args })).content[0].text);
  return { client, transport, call, id: transport.sessionId };
}

let rpcId = 0;
/** One bare request, as a script or the factory's own pages send it: no initialize, no session. */
async function rpc(token, method, params = {}, headers = {}) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}`, ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
  });
  assert.equal(res.status, 200, `${method}: ${res.status}`);
  return { headers: res.headers, result: (await res.json()).result };
}
const capabilities = async (token, headers) => JSON.parse((await rpc(token, "tools/call", { name: "get_capabilities", arguments: {} }, headers)).result.content[0].text);

test("get_capabilities copies the caller's kind from native identity (jgwill/Miadi#1266)", async () => {
  assert.deepEqual((await capabilities(SERVER)).signed_in_as.kind, nativeKinds[SERVER]);
  assert.deepEqual((await capabilities(CLIENT)).signed_in_as.kind, nativeKinds[CLIENT]);
  assert.equal(Object.hasOwn((await capabilities(ADMIN)).signed_in_as, "kind"), false);
});

/** An OAuth sign-in as a remote client makes it, to the access token. */
async function oauth(personToken, clientName, redirect) {
  const reg = await fetch(`${base}/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: clientName, redirect_uris: [redirect], token_endpoint_auth_method: "none" }) });
  assert.equal(reg.status, 201);
  const client = await reg.json();
  const verifier = randomBytes(32).toString("base64url");
  const auth = new URL(`${base}/authorize`);
  auth.search = new URLSearchParams({ response_type: "code", client_id: client.client_id, redirect_uri: redirect, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", state: "xyz", scope: "miadi:read miadi:contribute" }).toString();
  const html = await (await fetch(auth, { redirect: "manual" })).text();
  const requestId = html.match(/name="request_id" value="([^"]+)"/)[1];
  const confirm = await fetch(`${base}/authorize/confirm`, { method: "POST", body: new URLSearchParams({ request_id: requestId, person_token: personToken, decision: "allow", contribute: "on" }), redirect: "manual" });
  const code = new URL(confirm.headers.get("location")).searchParams.get("code");
  const tokens = await (await fetch(`${base}/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier, client_id: client.client_id, redirect_uri: redirect }) })).json();
  assert.ok(tokens.access_token, "the sign-in gives an access token");
  return { client_id: client.client_id, access_token: tokens.access_token };
}

let chatgpt, claude;

test("#1180 C1: a client with no client id is given a session id, its tool list is recorded under it, and it is told nothing", async () => {
  const a = await sdk(ADMIN);
  assert.match(a.id, UUID, "the session id the connector gave at initialize");
  const tools = (await a.client.listTools()).tools.map((t) => t.name);
  const entry = readState().sessions[a.id];
  assert.equal(entry.list.version, VERSION);
  assert.deepEqual(entry.list.tools, tools, "the names recorded are the names the list answered");
  assert.equal(entry.lists, 1);
  assert.deepEqual(readState().recording_since.version, VERSION);

  const caps = await a.call("get_capabilities");
  assert.equal(caps.version, VERSION);
  assert.equal("client_tools" in caps, false, "a client whose list is this version's is told nothing");
  assert.deepEqual(caps.tools, TOOL_STATUS);
  assert.equal(readState().sessions[a.id].calls_since_list, 1);
  await a.client.close();
});

test("#1180 C2: a client that has not fetched the list is told that nothing is recorded, by version, and what it can use meanwhile", async () => {
  const b = await sdk(ADMIN);
  const caps = await b.call("get_capabilities");
  const ct = caps.client_tools;
  assert.equal(ct.state, "list_not_recorded");
  assert.equal(ct.this_version, VERSION);
  assert.equal(ct.list_fetched_at_version, "unknown");
  assert.equal(ct.list_fetched_at, null);
  assert.equal(ct.missing_from_your_list, "unknown", "with no list to compare, nothing is said to be missing");
  assert.deepEqual(ct.added_by_version, {
    "0.1.44": ["get_screenwalk", "list_screenwalks", "request_screenwalk_review"],
    "0.1.46": ["share_research_artifact", "withdraw_research_share"],
    "0.1.47": CEREMONY,
    "0.1.50": ["get_research_report_template"],
    "0.1.54": INTENTION,
    "0.1.66": EPISODE,
    "0.1.69": MEDIA,
    "0.1.70": DELIVERY,
  });
  assert.match(ct.meaning, new RegExp(`records them since version ${RECORDING_SINCE.replaceAll(".", "\\.")}`));
  assert.match(ct.meaning, /cannot be called until the client fetches the list again/);
  assert.match(ct.refresh, /^For a person: restart or reconnect the client/);
  assert.deepEqual(ct.until_refresh.map((x) => [x.instead_of, x.use]), [
    ["get_screenwalk", "get_context"],
    ["request_screenwalk_review", "review_lookup"],
    ["list_episode_circles", "list_circles"],
    ["list_circle_ceremonies", "get_circle"],
    ["get_ceremony", "get_context"],
    ["list_episode_media", "get_evidence"],
    ["request_episode_mint", "propose_work"],
    ["request_episode_lineage", "propose_work"],
  ]);
  assert.match(ct.until_refresh[0].how, /miadi-screenwalk:<id>/);
  assert.match(ct.until_refresh[0].how, /does not say whether a review exists/);
  assert.match(ct.until_refresh[1].how, /carries screenwalks/);
  assert.match(ct.until_refresh[1].how, /prepares no create request/);
  // Said before the tools map, which is left as it is: nothing is known of any one tool.
  assert.ok(Object.keys(caps).indexOf("client_tools") < Object.keys(caps).indexOf("tools"));
  assert.deepEqual(caps.tools, TOOL_STATUS);
  const entry = readState().sessions[b.id];
  assert.equal(entry.list, null);
  assert.equal(entry.calls_since_list, 1, "a client that calls tools and never lists is on record as that");

  // It fetches the list: it is told nothing more.
  await b.client.listTools();
  assert.equal("client_tools" in (await b.call("get_capabilities")), false);
  await b.client.close();
});

test("#1180 C3: a list fetched from an older version names that version and exactly the tools it lacks", async () => {
  const c = await sdk(ADMIN);
  const tools = (await c.client.listTools()).tools.map((t) => t.name);
  // The record as 0.1.43 would have left it, had it recorded: the same client, an older list.
  const s = readState();
  s.sessions[c.id].list = { version: "0.1.43", at: "2026-11-30T12:00:00.000Z", tools: tools.filter((n) => !NEW.includes(n)) };
  writeFileSync(stateFile(), JSON.stringify(s));

  const caps = await c.call("get_capabilities");
  const ct = caps.client_tools;
  assert.equal(ct.state, "list_older_than_this_version");
  assert.equal(ct.list_fetched_at_version, "0.1.43");
  assert.equal(ct.list_fetched_at, "2026-11-30T12:00:00.000Z");
  assert.deepEqual([...ct.missing_from_your_list].sort(), NEW);
  assert.equal("added_by_version" in ct, false);
  assert.match(ct.meaning, /fetched from version 0\.1\.43/);
  assert.match(ct.meaning, /your client cannot call them until it fetches the list again/);
  assert.match(ct.meaning, /names what the server offers, not what your client can call/);
  assert.deepEqual(ct.until_refresh.map((x) => [x.instead_of, x.use]).sort(), [["get_screenwalk", "get_context"], ["request_screenwalk_review", "review_lookup"]]);
  // Each missing tool says so before its status. Every other tool reads as it did.
  for (const n of NEW) {
    assert.match(caps.tools[n], /^not in your client's tool list, fetched from version 0\.1\.43 \(see client_tools\)\. On the server: /, n);
    assert.ok(caps.tools[n].endsWith(TOOL_STATUS[n]), n);
  }
  for (const n of tools.filter((x) => !NEW.includes(x))) assert.equal(caps.tools[n], TOOL_STATUS[n], n);

  // An older version with nothing missing is said as that, and the tools map is left alone.
  const s2 = readState();
  s2.sessions[c.id].list = { version: "0.1.44", at: "2026-12-02T12:00:00.000Z", tools };
  writeFileSync(stateFile(), JSON.stringify(s2));
  const same = await c.call("get_capabilities");
  assert.equal(same.client_tools.state, "list_older_than_this_version");
  assert.deepEqual(same.client_tools.missing_from_your_list, []);
  assert.match(same.client_tools.meaning, /No tool is missing from that list/);
  assert.deepEqual(same.client_tools.until_refresh, []);
  assert.deepEqual(same.tools, TOOL_STATUS);

  // What is named for meanwhile is only what the client's own list holds.
  const s3 = readState();
  s3.sessions[c.id].list = { version: "0.1.43", at: "2026-11-30T12:00:00.000Z", tools: tools.filter((n) => !NEW.includes(n) && n !== "get_context") };
  writeFileSync(stateFile(), JSON.stringify(s3));
  const narrow = (await c.call("get_capabilities")).client_tools;
  assert.deepEqual([...narrow.missing_from_your_list].sort(), ["get_context", ...NEW].sort());
  assert.deepEqual(narrow.until_refresh.map((x) => [x.instead_of, x.use]), [["request_screenwalk_review", "review_lookup"]]);

  // The client fetches the list again: nothing more is said.
  await c.client.listTools();
  assert.equal("client_tools" in (await c.call("get_capabilities")), false);
  assert.equal(readState().sessions[c.id].lists, 2);
  await c.client.close();
});

test("#1180 C4: an OAuth client is recorded under its client id, whatever the request, and is told how a person refreshes it", async () => {
  chatgpt = await oauth(ADMIN, "ChatGPT", "https://chatgpt.com/connector_platform_oauth_redirect");
  // An OAuth client is given no session id: its client id names it.
  const init = await rpc(chatgpt.access_token, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "x", version: "1" } });
  assert.equal(init.headers.get("mcp-session-id"), null);

  const told = (await capabilities(chatgpt.access_token)).client_tools;
  assert.equal(told.state, "list_not_recorded");
  assert.equal(told.refresh, "For a person: in ChatGPT, open Settings, then Apps, choose this app and press Refresh. ChatGPT then fetches the tool list again.");
  assert.equal(readState().clients[chatgpt.client_id].list, null);
  assert.equal(readState().clients[chatgpt.client_id].calls_since_list, 1);

  // The app is refreshed: one tools/list, on a request of its own.
  const listed = (await rpc(chatgpt.access_token, "tools/list")).result.tools.map((t) => t.name);
  const entry = readState().clients[chatgpt.client_id];
  assert.equal(entry.list.version, VERSION);
  assert.deepEqual(entry.list.tools, listed);
  assert.equal(entry.calls_since_list, 0);
  // A later conversation, another request: the list is the client's, and it is told nothing.
  assert.equal("client_tools" in (await capabilities(chatgpt.access_token)), false);

  // Another client of the same person has its own list.
  claude = await oauth(ADMIN, "Claude", "https://claude.ai/api/mcp/auth_callback");
  const other = (await capabilities(claude.access_token)).client_tools;
  assert.equal(other.state, "list_not_recorded");
  assert.match(other.refresh, /^For a person: reconnect this connector in the client's settings, or start a new session there/);
  assert.equal(readState().clients[claude.client_id].list, null);
});

test("#1180 C5: a bare request has no key: nothing is recorded for it, and it is told that no list is recorded", async () => {
  const before = readState();
  const listed = (await rpc(ADMIN, "tools/list")).result.tools.map((t) => t.name);
  assert.equal(listed.length, Object.keys(TOOL_STATUS).length);
  const caps = await capabilities(ADMIN);
  assert.equal(caps.client_tools.state, "list_not_recorded");
  assert.deepEqual(caps.tools, TOOL_STATUS);
  assert.deepEqual(readState(), before, "a request that names no client and no session leaves the record as it was");

  // A session id the connector did not shape is no key either.
  await rpc(ADMIN, "tools/list", {}, { "mcp-session-id": "../../oauth" });
  await rpc(ADMIN, "tools/list", {}, { "mcp-session-id": "x".repeat(200) });
  assert.deepEqual(readState(), before);
  assert.equal(clientKeyOf("direct", "../../oauth"), null);
  assert.equal(clientKeyOf(undefined, undefined), null);
  assert.deepEqual(clientKeyOf("miadi-abc", "anything"), { kind: "client", id: "miadi-abc" });
  const sid = randomUUID();
  assert.deepEqual(clientKeyOf("direct", sid.toUpperCase()), { kind: "session", id: sid });
});

test("#1180 C6: the record holds client ids, session ids, versions, names, counts and times, and no token or person", () => {
  const text = readFileSync(stateFile(), "utf8");
  for (const secret of [ADMIN, chatgpt.access_token, claude.access_token, "person:guillaume", "Guillaume", "review-token"]) assert.equal(text.includes(secret), false, "not in the record");
  const s = JSON.parse(text);
  assert.deepEqual(Object.keys(s).sort(), ["clients", "recording_since", "sessions"]);
  assert.deepEqual(Object.keys(s.clients).sort(), [chatgpt.client_id, claude.client_id].sort());
  for (const id of Object.keys(s.sessions)) assert.match(id, UUID);
  for (const e of [...Object.values(s.clients), ...Object.values(s.sessions)]) {
    assert.deepEqual(Object.keys(e).sort(), ["calls_since_list", "last_call", "list", "lists", "seen_at"]);
    if (e.list) assert.deepEqual(Object.keys(e.list).sort(), ["at", "tools", "version"]);
    if (e.last_call) assert.deepEqual(Object.keys(e.last_call).sort(), ["at", "version"]);
  }
});

test("#1180 C7: every tool is in the list 0.1.43 answered or names the version that added it", async () => {
  const listed = (await rpc(ADMIN, "tools/list")).result.tools.map((t) => t.name);
  assert.deepEqual([...listed].sort(), Object.keys(TOOL_STATUS).sort(), "TOOL_STATUS names exactly the tools a list answers");
  assert.equal(BEFORE_0_1_44.length, 54);
  for (const n of listed) assert.ok(BEFORE_0_1_44.includes(n) || TOOL_ADDED[n], `${n}: a tool added after 0.1.43 names the version that added it in TOOL_ADDED (src/client-tools.ts)`);
  for (const [n, a] of Object.entries(TOOL_ADDED)) {
    assert.ok(listed.includes(n), `${n} is a tool`);
    assert.equal(BEFORE_0_1_44.includes(n), false, n);
    assert.match(a.since, /^\d+\.\d+\.\d+$/);
    if (a.meanwhile) assert.ok(listed.includes(a.meanwhile.tool), `${n}: what is named for meanwhile is a tool`);
  }
  assert.deepEqual(Object.keys(TOOL_ADDED).sort(), [...NEW, ...CEREMONY, ...INTENTION, ...EPISODE, ...MEDIA, ...DELIVERY].sort());
});

test("#1180 C8: a record that cannot be read fails no request, and is started again at the next list", async () => {
  writeFileSync(stateFile(), "{ not json");
  const d = await sdk(ADMIN);
  const caps = await d.call("get_capabilities");
  assert.equal(caps.version, VERSION);
  assert.equal(caps.client_tools.state, "list_not_recorded");
  assert.equal((await d.client.listTools()).tools.length, Object.keys(TOOL_STATUS).length);
  assert.equal(readState().sessions[d.id].list.version, VERSION);
  assert.equal("client_tools" in (await d.call("get_capabilities")), false);
  await d.client.close();
});

test("#1180 C9: idle sessions leave the record, and the newest stay when there are many", () => {
  let held = emptyClientTools();
  const lists = new ClientLists({ read: () => structuredClone(held), write: (v) => void (held = structuredClone(v)) });
  const day = 24 * 60 * 60 * 1000;
  const t0 = Date.parse("2026-12-01T00:00:00.000Z");
  const ids = Array.from({ length: 305 }, () => randomUUID());
  ids.forEach((id, i) => lists.listed({ kind: "session", id }, "0.1.45", ["a"], new Date(t0 + i * 1000).toISOString()));
  assert.equal(Object.keys(held.sessions).length, 300);
  assert.equal(ids[0] in held.sessions, false, "the oldest went");
  assert.ok(ids[304] in held.sessions);
  lists.listed({ kind: "client", id: "miadi-abc" }, "0.1.45", ["a"], new Date(t0).toISOString());
  // Thirty-one days on, one session speaks: the idle ones go, the client stays.
  const late = randomUUID();
  lists.called({ kind: "session", id: late }, "0.1.46", new Date(t0 + 31 * day + 400 * 1000).toISOString());
  assert.deepEqual(Object.keys(held.sessions), [late]);
  assert.equal(held.sessions[late].list, null);
  assert.deepEqual(held.sessions[late].last_call.version, "0.1.46");
  assert.ok(held.clients["miadi-abc"]);
  assert.equal(lists.read(null), null);
});
