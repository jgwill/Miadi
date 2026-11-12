/**
 * A Research Participant seat on the connector (jgwill/Miadi#976,
 * rispecs/research-participant/participation-surface.spec.md and
 * contribution-delivery-and-trace.spec.md).
 *
 * The claims: a seat signs in through OAuth only, for this connector as the
 * resource; it is shown and may call only its profile's tools; it reads and
 * cites only what its grant's audience admits; its records name it, the person
 * who answers for it, its client profile and its grant, whatever a payload
 * says; a delivery is staged privately, read back and answered with a receipt,
 * once per idempotency key, with no other effect; and each call is logged as
 * server-observed. A person who signs in keeps today's tools.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createConnectorApp, TOOL_STATUS } from "../dist/index.js";
import { identifyThroughMiadi } from "../dist/people.js";
import { operationsFile } from "../dist/participation.js";

const KEY = "test-connector-key-0123456789-research-participant";
const SEAT = "seat-token-research-participant-0123456789";
const ADMIN = "person-token-admin-0123456789abcdef";
const SEAT_ID = "node:agent:research-participant";
const IN_REVIEW = "5ceaaf3e-eeb9-4afd-9079-42a6a31a5b08";
const OUT_REVIEW = "6c3f477f-3606-47bf-871c-29bf66a3988e";
const LINKED_REVIEW = "09de3362-2418-4172-8250-fdcd913c0aa0";

const seatDescription = {
  profile: {
    id: "external_research_contributor",
    version: 1,
    label: "External research contributor",
    // A profile that names save_research too: the floor no seat holds still keeps it out.
    tools: ["get_capabilities", "get_participation_context", "get_context", "search", "fetch", "get_evidence", "read_episode_file", "review_versions", "list_records", "handoff_status", "begin_contribution", "checkpoint_contribution", "get_contribution", "deliver_contribution", "append_observation", "open_inquiry", "link_records", "record_handoff", "update_handoff", "propose_work", "revise_pending_request", "get_run_result", "get_request_history", "save_research"],
    never: ["publish", "commit", "push"],
  },
  client_profile: { id: "perplexity-research", version: 1, label: "Perplexity research", provider: "Perplexity" },
  grant: {
    id: "grant:test",
    environment: "production",
    audience: [
      { ref: "miadi-chronicle://563", include_linked: false },
      { ref: `miadi-review:${IN_REVIEW}`, include_linked: true },
    ],
    issued_at: "2026-11-11T00:00:00.000Z",
    expires_at: "2027-02-09T00:00:00.000Z",
  },
  accountable_person: { id: "person:guillaume", name: "Guillaume" },
};

let server, base, state;
const miadiCalls = [];

async function fakeFetch(url, init = {}) {
  const u = new URL(String(url));
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (u.host === "miadi.test") {
    const token = String(init.headers?.authorization ?? "").replace(/^Bearer /, "");
    const vouched = init.headers?.["x-miadi-connector-key"] === KEY;
    miadiCalls.push({ path: u.pathname + u.search, vouched, token });
    if (u.pathname === "/api/identity/me") {
      if (token === SEAT) return json(200, { person: { id: SEAT_ID, name: "Research Participant", role: "integration_ai" }, permissions: [], api_tier: vouched ? "read" : null, seat: seatDescription });
      if (token === ADMIN) return json(200, { person: { id: "person:guillaume", name: "Guillaume", role: "admin" }, permissions: ["*"], api_tier: "write" });
      return json(401, { error: "Sign in first" });
    }
    if (u.pathname.startsWith("/api/chronicle/resolve")) return json(200, { ok: true, uri: u.searchParams.get("uri") });
    if (u.pathname === "/api/chronicle/episodes/563/files") return json(200, { episode: { number: 563 }, files: [] });
    if (/^\/api\/chronicle\/episodes\/563\/(screenwalks|reviews)$/.test(u.pathname)) return json(200, { items: [] });
    return json(404, { error: "not_found" });
  }
  if (u.host === "reviews.test") {
    if (u.pathname === "/api/reviews/search") return json(200, { reviews: [IN_REVIEW, OUT_REVIEW].map((id) => ({ id, title: `Review ${id.slice(0, 8)}`, latest_version: 1 })) });
    const m = /^\/review\/([0-9a-f-]{36})\/json$/.exec(u.pathname);
    if (m) return json(200, { id: m[1], title: "A review", video_id: "abc", latest_version: 1, version: { version: 1, model: "m", created_at: "2026-11-01T00:00:00Z", markdown: "# A review", data: {} }, versions: [{ version: 1 }] });
    return json(404, { error: "not_found" });
  }
  return fetch(url, init);
}

before(async () => {
  state = mkdtempSync(join(tmpdir(), "miadi-connector-seat-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state, connectorKey: KEY };
  const probe = await new Promise((resolve) => {
    const s = createConnectorApp({ ...config }, { identify: identifyThroughMiadi("http://miadi.test", fakeFetch, KEY), fetchImpl: fakeFetch }).app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  config.publicUrl = `http://127.0.0.1:${port}`;
  config.port = port;
  const { app } = createConnectorApp(config, { identify: identifyThroughMiadi("http://miadi.test", fakeFetch, KEY), fetchImpl: fakeFetch });
  server = await new Promise((resolve) => {
    const s = app.listen(port, "127.0.0.1", () => resolve(s));
  });
  base = config.publicUrl;
});

after(() => new Promise((r) => server.close(r)));

let rpcId = 0;
async function rpc(token, method, params = {}) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
  });
  return { status: res.status, body: res.status === 200 ? await res.json() : await res.text() };
}

async function call(token, name, args = {}) {
  const r = await rpc(token, "tools/call", { name, arguments: args });
  assert.equal(r.status, 200, `tools/call ${name}: ${r.status}`);
  const result = r.body.result ?? {};
  const text = result.content?.[0]?.text;
  let data;
  try {
    data = text ? JSON.parse(text) : r.body.error;
  } catch {
    data = { text };
  }
  return { isError: Boolean(result.isError || r.body.error), data };
}

/** An OAuth sign-in with the given person token, naming `resource` (or not), as Perplexity's connector would. */
async function signIn(token, resource) {
  const reg = await fetch(`${base}/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: "Perplexity", redirect_uris: ["https://www.perplexity.ai/rest/connections/oauth_callback"], token_endpoint_auth_method: "none" }),
  });
  const client = await reg.json();
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const auth = new URL(`${base}/authorize`);
  auth.search = new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: "https://www.perplexity.ai/rest/connections/oauth_callback",
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: "s",
    scope: "miadi:read miadi:contribute",
    ...(resource ? { resource } : {}),
  }).toString();
  const html = await (await fetch(auth, { redirect: "manual" })).text();
  const requestId = html.match(/name="request_id" value="([^"]+)"/)[1];
  const confirm = await fetch(`${base}/authorize/confirm`, { method: "POST", body: new URLSearchParams({ request_id: requestId, person_token: token, decision: "allow", contribute: "on" }), redirect: "manual" });
  if (confirm.status !== 302) return { status: confirm.status, html: await confirm.text() };
  const code = new URL(confirm.headers.get("location")).searchParams.get("code");
  const tok = await fetch(`${base}/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier, client_id: client.client_id, redirect_uri: "https://www.perplexity.ai/rest/connections/oauth_callback", ...(resource ? { resource } : {}) }),
  });
  return { status: 302, access: (await tok.json()).access_token };
}

let access;

test("a seat signs in through OAuth only, and only for this connector as the resource", async () => {
  const direct = await rpc(SEAT, "tools/list");
  assert.equal(direct.status, 401, "a seat's Miadi token is not accepted at /mcp directly");
  const noResource = await signIn(SEAT);
  assert.equal(noResource.status, 400);
  assert.match(noResource.html, /Research Participant seat/);
  const elsewhere = await signIn(SEAT, "https://another.example/mcp");
  assert.equal(elsewhere.status, 400, "a sign-in for another resource is refused");
  const signed = await signIn(SEAT, `${base}/mcp/`);
  assert.equal(signed.status, 302, "this connector's /mcp, trailing slash or not");
  access = signed.access;
  assert.ok(access);
  assert.ok(miadiCalls.some((c) => c.path === "/api/identity/me" && c.token === SEAT && c.vouched), "Miadi is told the connector is asking");
});

test("a seat is shown and may call only its profile's tools, never one the floor keeps out", async () => {
  const listed = (await rpc(access, "tools/list")).body.result.tools.map((t) => t.name).sort();
  for (const t of ["get_participation_context", "begin_contribution", "deliver_contribution", "append_observation", "get_contribution"]) assert.ok(listed.includes(t), t);
  for (const t of ["save_research", "request_authorized_run", "request_session_steer", "show_decisions", "list_sessions", "review_lookup", "request_review_operation"]) assert.ok(!listed.includes(t), t);
  const hidden = await rpc(access, "tools/call", { name: "save_research", arguments: { title: "x", markdown: "y" } });
  assert.ok(hidden.body.error || hidden.body.result?.isError, "a tool outside the profile cannot be called");
  const caps = await call(access, "get_capabilities");
  assert.equal(caps.data.seat.accountable_person.name, "Guillaume");
  assert.equal(caps.data.seat.client_profile.id, "perplexity-research");
  assert.equal(caps.data.signed_in_as.miadi_api_tier, "read");
  assert.ok(!("save_research" in caps.data.tools));
  assert.ok("deliver_contribution" in caps.data.tools);
});

test("a person keeps today's tools; the seat-only tools are not offered to them", async () => {
  const listed = (await rpc(ADMIN, "tools/list")).body.result.tools.map((t) => t.name);
  assert.ok(listed.includes("save_research") && listed.includes("request_authorized_run") && listed.includes("get_contribution"));
  assert.ok(!listed.includes("deliver_contribution") && !listed.includes("begin_contribution"));
  const known = new Set(Object.keys(TOOL_STATUS));
  assert.ok(listed.every((t) => known.has(t)), "every tool a person sees has a status");
});

test("a seat reads what its audience admits, and is refused the rest", async () => {
  assert.equal((await call(access, "get_evidence", { episode: "miadi-chronicle://563" })).isError, false);
  const outside = await call(access, "get_evidence", { episode: "564" });
  assert.equal(outside.data.error, "outside_audience");
  assert.equal((await call(access, "get_context", { ref: "miadi-chronicle://600" })).data.error, "outside_audience");
  assert.equal((await call(access, "review_versions", { review_id: IN_REVIEW })).isError, false);
  assert.equal((await call(access, "review_versions", { review_id: OUT_REVIEW })).data.error, "outside_audience");
  const found = await call(access, "search", { query: "review" });
  assert.deepEqual(found.data.results.map((r) => r.id), [`miadi-review:${IN_REVIEW}`]);
  assert.equal(found.data.omitted.count, 1);
});

let contribution;

test("a contribution keeps the person's input apart, and the seat's records name who answers for it", async () => {
  const refused = await call(access, "begin_contribution", { inquiry: "miadi-chronicle://600", intention: "x", mode: "conversation", input: { reference: "thread" }, idempotency_key: "b0" });
  assert.equal(refused.data.error, "outside_audience");
  const begun = await call(access, "begin_contribution", {
    inquiry: "563",
    intention: "Map what the Research Participant needs",
    mode: "research",
    input: { reference: "https://www.perplexity.ai/search/40bbbaa0-a006-4985-a07d-142d6716c79a" },
    idempotency_key: "b1",
    claimed_model: "some-model",
  });
  assert.equal(begun.isError, false, JSON.stringify(begun.data));
  contribution = begun.data.contribution_id;
  assert.equal(begun.data.input_ref, `${contribution}#input`);
  const again = await call(access, "begin_contribution", { inquiry: "563", intention: "x", mode: "research", input: { reference: "y" }, idempotency_key: "b1" });
  assert.equal(again.data.contribution_id, contribution, "the same key gives the same contribution");
  const actor = begun.data.record.actor;
  assert.equal(actor.person_id, SEAT_ID);
  assert.deepEqual(actor.on_behalf_of, { person_id: "person:guillaume", name: "Guillaume" });
  assert.deepEqual(actor.client_profile, { id: "perplexity-research", version: 1 });
  assert.equal(actor.grant_id, "grant:test");
  assert.deepEqual(actor.claimed_model, { name: "some-model", verified: false });

  const obs = await call(access, "append_observation", { text: "The brief reads two files; the code holds more.", claim_category: "assistant_interpretation", refs: ["miadi-chronicle://563"], contribution_id: contribution, role: "admin" });
  assert.equal(obs.isError, false, JSON.stringify(obs.data));
  assert.equal(obs.data.contribution_id, contribution);
  assert.equal(obs.data.actor.person_id, SEAT_ID, "a role in the payload changes nothing about who acted");
  const stray = await call(access, "append_observation", { text: "x", claim_category: "observed", refs: ["miadi-chronicle://563", "miadi-chronicle://600"] });
  assert.equal(stray.data.error, "outside_audience", "every Miadi reference a seat cites is admitted");
  const external = await call(access, "append_observation", { text: "x", claim_category: "source_claim", refs: ["miadi-chronicle://563", "https://www.rfc-editor.org/rfc/rfc8693"] });
  assert.equal(external.isError, false, "a URL outside Miadi may be cited");
  const foreign = await call(access, "append_observation", { text: "x", claim_category: "observed", contribution_id: "contribution:00000000-0000-4000-8000-000000000000" });
  assert.equal(foreign.data.error, "not_found");
});

test("a linked reference is admitted for an entry that includes what is linked to it", async () => {
  assert.equal((await call(access, "review_versions", { review_id: LINKED_REVIEW })).data.error, "outside_audience");
  const link = await call(ADMIN, "link_records", { from: `miadi-review:${IN_REVIEW}`, to: `miadi-review:${LINKED_REVIEW}`, relation: "continues" });
  assert.equal(link.isError, false, JSON.stringify(link.data));
  assert.equal((await call(access, "review_versions", { review_id: LINKED_REVIEW })).isError, false);
});

test("a delivery is staged privately, read back, and answered with one receipt per key", async () => {
  const text = "# What the seat found\n\nRFC 8693 keeps a delegate's identity apart.\n";
  const delivered = await call(access, "deliver_contribution", {
    contribution_id: contribution,
    title: "Participation findings",
    files: [{ path: "findings.md", text }],
    findings: [{ statement: "A delegate keeps its own identity.", claim_category: "source_claim", sources: [{ url: "https://www.rfc-editor.org/rfc/rfc8693", retrieved_at: "2026-11-08" }] }],
    capabilities_used: ["web search"],
    idempotency_key: "d1",
  });
  assert.equal(delivered.isError, false, JSON.stringify(delivered.data));
  const r = delivered.data.receipt;
  assert.equal(r.handoff, "stored");
  assert.deepEqual(r.side_effects, []);
  assert.equal(r.audience, "private");
  assert.equal(r.verified[0].sha256, createHash("sha256").update(text).digest("hex"));
  assert.equal(r.verified[0].bytes, Buffer.byteLength(text));
  assert.ok(existsSync(join(state, "contributions", r.location, "files", "findings.md")));
  const retry = await call(access, "deliver_contribution", { contribution_id: contribution, title: "again", files: [{ path: "other.md", text: "other" }], idempotency_key: "d1" });
  assert.equal(retry.data.replayed, true);
  assert.equal(retry.data.receipt.artifact_id, r.artifact_id);
  assert.equal(retry.data.receipt.version, r.version);
  const bad = await call(access, "deliver_contribution", { contribution_id: contribution, title: "x", files: [{ path: "../escape.md", text: "x" }], idempotency_key: "d2" });
  assert.equal(bad.data.error, "invalid_delivery");
  const v2 = await call(access, "deliver_contribution", { contribution_id: contribution, title: "Participation findings", files: [{ path: "findings.md", text: text + "\nRevised.\n" }], artifact_id: r.artifact_id, idempotency_key: "d3" });
  assert.equal(v2.data.receipt.version, 2);
});

test("a later session resumes from Miadi's state, and the person who answers for the seat reads and verifies what was delivered", async () => {
  await call(access, "checkpoint_contribution", { contribution_id: contribution, progress: "Findings delivered", open_branches: ["Does the client send resource?"], next_action: "Ask Guillaume who answers for the seat", idempotency_key: "c1" });
  const context = await call(access, "get_participation_context", {});
  assert.equal(context.isError, false, JSON.stringify(context.data));
  const mine = context.data.contributions.find((c) => c.contribution_id === contribution);
  assert.equal(mine.state, "delivered");
  assert.equal(mine.next_action, "Ask Guillaume who answers for the seat");
  assert.deepEqual(mine.open_branches, ["Does the client send resource?"]);
  assert.ok(context.data.inquiries.some((i) => i.ref === "miadi-chronicle://563"));
  assert.ok(context.data.omitted[0].count >= 0);

  const read = await call(ADMIN, "get_contribution", { contribution_id: contribution, include_text: true });
  assert.equal(read.isError, false, JSON.stringify(read.data));
  assert.equal(read.data.deliveries.length, 2);
  const first = read.data.deliveries[0];
  assert.equal(first.integrity, "intact");
  const file = first.manifest.files[0];
  assert.equal(createHash("sha256").update(file.text).digest("hex"), file.sha256, "a local agent verifies the bytes it reads");

  // A file changed on disk after it was stored is reported, never hidden.
  writeFileSync(join(state, "contributions", first.receipt.location, "files", "findings.md"), "tampered\n");
  const again = await call(ADMIN, "get_contribution", { contribution_id: contribution });
  assert.equal(again.data.deliveries[0].integrity, "changed_since_stored");
});

test("every call a seat makes is logged as server-observed, and nothing a person does is", async () => {
  const lines = readFileSync(operationsFile(state), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.ok(lines.length > 10);
  assert.ok(lines.every((o) => o.label === "server_observed" && o.seat_id === SEAT_ID && o.grant_id === "grant:test"));
  assert.ok(lines.every((o) => /^[0-9a-f]{32}$/.test(o.trace_id) && /^[0-9a-f]{16}$/.test(o.span_id)));
  const delivery = lines.find((o) => o.tool === "deliver_contribution" && o.outcome === "ok");
  assert.equal(delivery.contribution_id, contribution);
  assert.equal(delivery.artifact_ids.length, 1);
  assert.ok(lines.some((o) => o.outcome === "refused" && o.error === "outside_audience"));
  assert.ok(!lines.some((o) => o.tool === "link_records"), "the admin's link is not in the seat's log");
});

test("without a key Miadi shares, a seat is told why it reads nothing", async () => {
  // The same seat through a connector that holds no MIADI_CONNECTOR_KEY: Miadi gives it no tier.
  const other = mkdtempSync(join(tmpdir(), "miadi-connector-seat-nokey-"));
  const identify = identifyThroughMiadi("http://miadi.test", fakeFetch);
  const probe = await new Promise((resolve) => {
    const s = createConnectorApp({ publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", stateDir: other }, { identify, fetchImpl: fakeFetch }).app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const config = { publicUrl: `http://127.0.0.1:${port}`, host: "127.0.0.1", port, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", stateDir: other };
  const second = await new Promise((resolve) => {
    const s = createConnectorApp(config, { identify, fetchImpl: fakeFetch }).app.listen(port, "127.0.0.1", () => resolve(s));
  });
  const saved = base;
  base = config.publicUrl;
  try {
    const signed = await signIn(SEAT, `${base}/mcp`);
    assert.equal(signed.status, 302);
    const caps = await call(signed.access, "get_capabilities");
    assert.equal(caps.data.error, "unavailable");
    assert.match(caps.data.message, /MIADI_CONNECTOR_KEY/);
  } finally {
    base = saved;
    await new Promise((r) => second.close(r));
  }
});
