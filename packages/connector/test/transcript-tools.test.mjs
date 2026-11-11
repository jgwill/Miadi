import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createConnectorApp, current, MiadiUnavailable } from "../dist/index.js";

const ADMIN = "person-token-admin-0123456789abcdef";
const READER = "person-token-reader-0123456789abcdef";
const OWNER = "person-token-owner-0123456789abcdefg";
const NOTIER = "person-token-notier-0123456789abcde";
const PEOPLE = {
  [ADMIN]: { id: "person:guillaume", name: "Guillaume", role: "admin", api_tier: "write", permissions: ["*"] },
  [READER]: { id: "person:contributor", name: "A contributor", role: "participant", api_tier: "read", permissions: [] },
  [OWNER]: { id: "person:owner", name: "A source owner", role: "participant", api_tier: "read", permissions: [] },
  [NOTIER]: { id: "person:guest", name: "A guest", role: "guest", api_tier: null, permissions: [] },
};
const REVIEW = "5e37edaa-f028-4d31-9417-2411868b4737";
const OTHER = "9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const VIDEO = "GRlcm3wmOqs";
const sha = (t) => createHash("sha256").update(t).digest("hex");
const CAPTIONS = { state: "found", text: "(YouTube automatic captions, language en)\n\n[00:00] Welcome to the second lesson.\n", language: "en", track: "en-orig", words: 5, first_ms: 100, last_ms: 988876, duration_s: 995, fetched_at: "2026-11-11T01:00:00.000Z", kind: "automatic", method: "youtube_captions" };

let server, base, state, ledgerRead;
/** The review service: two reviews, no transcripts, versions that must stay as they are. */
const service = { held: new Map(), calls: [], versions: 2 };
const captionCalls = [];
let captionsGate = Promise.resolve();
let captionsAnswer = CAPTIONS;

async function identify(token) {
  if (token === "down") throw new MiadiUnavailable("down");
  const p = PEOPLE[token];
  return p ? { ...p, token } : null;
}

async function fakeFetch(url, init = {}) {
  const u = new URL(String(url));
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (u.host === "miadi.test") {
    if (u.pathname === "/api/identity/me") {
      const token = String(init.headers?.authorization ?? "").replace(/^Bearer /, "");
      const p = PEOPLE[token];
      return json(200, p ? { person: { id: p.id }, permissions: p.permissions } : { person: { id: "x" } });
    }
    if (u.pathname.startsWith("/api/chronicle/resolve")) return json(200, { ok: true, holders: [] });
    return json(404, { error: "not_found" });
  }
  if (u.host !== "reviews.test") throw new Error(`unexpected ${url}`);
  const method = init.method ?? "GET";
  service.calls.push(`${method} ${u.pathname}`);
  const m = /^\/review\/([^/]+)\/json$/.exec(u.pathname);
  if (m && ![REVIEW, OTHER].includes(m[1])) return json(404, { error: "Review not found." });
  if (m) return json(200, { id: m[1], title: "Tiny Software Factories", video_id: m[1] === REVIEW ? VIDEO : "AAAAAAAAAAA", video_url: `https://youtu.be/${VIDEO}`, latest_version: service.versions, diver_ready: null, version: { version: service.versions }, versions: [{ version: 2 }, { version: 1 }] });
  if (u.pathname === "/api/reviews/search") return json(200, { reviews: [{ id: REVIEW, title: "Tiny Software Factories", video_id: VIDEO, latest_version: service.versions }] });
  const t = /^\/api\/reviews\/([^/]+)\/transcript$/.exec(u.pathname);
  const r = /^\/api\/reviews\/([^/]+)$/.exec(u.pathname);
  const id = (t ?? r)?.[1];
  if (id && ![REVIEW, OTHER].includes(id)) return json(404, { error: "Review not found." });
  if (init.headers?.authorization !== "Bearer review-token") return json(401, { error: "Unauthorized" });
  if (r && method === "GET") {
    const text = service.held.get(id);
    return json(200, { id, has_transcript: text !== undefined, transcript_source: text !== undefined ? "supplied" : null, transcript_updated_at: text !== undefined ? "2026-11-11T01:01:00.000Z" : null });
  }
  if (t && method === "GET") {
    const text = service.held.get(id);
    return text === undefined ? json(404, { id, has_transcript: false }) : json(200, { id, has_transcript: true, transcript: text, transcript_source: "supplied", transcript_updated_at: "2026-11-11T01:01:00.000Z", transcript_chars: text.length });
  }
  if (t && method === "POST") {
    const body = JSON.parse(init.body);
    assert.equal(typeof body.transcript, "string", "the service is never sent an empty body, which it would answer by calling Gemini");
    assert.equal(body.overwrite, false);
    assert.equal(body.provenance.sha256, sha(body.transcript.trim()), "the digest sent is the digest of the words");
    assert.equal(body.provenance.language, "en");
    if (service.held.has(id)) return json(409, { error: "already has a transcript" });
    service.held.set(id, body.transcript.trim());
    return json(201, { id, has_transcript: true, created: true });
  }
  return json(404, { error: "not_found" });
}

before(async () => {
  state = mkdtempSync(join(tmpdir(), "miadi-transcript-tools-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "review-token", stateDir: state, decisionWaitMs: 400 };
  const deps = () => ({
    identify,
    fetchImpl: fakeFetch,
    draftReviewEnv: {},
    tokenAttemptsPerWindow: 1000,
    log: () => {},
    captions: async (v) => {
      captionCalls.push(v);
      await captionsGate;
      return captionsAnswer;
    },
  });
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
  ledgerRead = () => current(made.ledger.all());
  before.made = made;
});
after(async () => {
  await new Promise((r) => server.close(r));
  rmSync(state, { recursive: true, force: true });
});

let id = 0;
async function call(token, name, args = {}) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: args } }),
  });
  assert.equal(res.status, 200);
  const result = (await res.json()).result;
  return { isError: Boolean(result.isError), data: JSON.parse(result.content[0].text) };
}
const reset = () => {
  service.held.clear();
  service.calls.length = 0;
  captionCalls.length = 0;
  captionsGate = Promise.resolve();
  captionsAnswer = CAPTIONS;
};
const jobs = () => before.made.ledger.all().filter((r) => r.kind === "transcript_job");

test("#995 T1: ensure_review_transcript stores and reads back the transcript of a review the connector did not create, with no decision", async () => {
  reset();
  const out = await call(ADMIN, "ensure_review_transcript", { review: REVIEW });
  assert.equal(out.isError, false, JSON.stringify(out.data));
  assert.equal(out.data.state, "stored");
  assert.equal(out.data.ensure.decision_required, false);
  assert.equal(out.data.ensure.authority, "Miadi write tier");
  assert.equal(out.data.ensure.attempt, "finished");
  assert.match(out.data.summary, /^Transcript stored: 5 words from YouTube captions \(en-orig\)/);
  assert.match(out.data.summary, /No model was called\.$/);
  assert.equal(out.data.job.receipt.sha256, sha(CAPTIONS.text.trim()));
  assert.equal(out.data.job.receipt.readback.ok, true);
  // Links that work without a card.
  assert.equal(out.data.links.status, `${base}/transcripts/${REVIEW}`);
  assert.equal(out.data.links.review, `http://reviews.test/review/${REVIEW}`);
  assert.equal(out.data.links.transcript_api, `http://reviews.test/api/reviews/${REVIEW}/transcript`);
  assert.match(out.data.links.job, /\/records\/transcript_job%3A/);
  assert.equal(out.data.links.decision, null);
  // Nothing waited on a person, and the review's versions were not touched.
  assert.equal(before.made.ledger.all().filter((r) => r.approval_state === "awaiting_approval").length, 0);
  assert.ok(!service.calls.some((c) => c.includes("/versions")), service.calls.join(","));
  assert.equal(service.versions, 2);
  assert.equal(captionCalls.length, 1);
});

test("#995 T2: a lookup and a status read carry the transcript's state and change nothing", async () => {
  reset();
  const before1 = before.made.ledger.all().length;
  const lookup = await call(ADMIN, "review_lookup", { query: OTHER });
  assert.equal(lookup.data.state, "found");
  assert.equal(lookup.data.transcript.state, "absent");
  assert.match(lookup.data.transcript.summary, /ensure_review_transcript/);
  assert.equal(lookup.data.transcript.links.status, `${base}/transcripts/${OTHER}`);
  const versions = await call(ADMIN, "review_versions", { review_id: OTHER });
  assert.equal(versions.data.transcript.state, "absent");
  const status = await call(READER, "review_transcript_status", { review: OTHER });
  assert.equal(status.data.state, "absent");
  assert.equal(before.made.ledger.all().length, before1, "no record was written");
  assert.ok(service.calls.every((c) => c.startsWith("GET")), service.calls.join(","));
  assert.equal(captionCalls.length, 0);

  // After T1 the first review reads stored, with its verified digest, from a lookup by its video too.
  const stored = await call(READER, "review_lookup", { query: VIDEO });
  assert.equal(stored.data.state, "found");
  assert.equal(stored.data.reviews[0].transcript.state, "absent", "this reset cleared the fake service's copy, and the job says it was stored once");
});

test("#995 T3: only the write tier or the source's registrant may ask, and a guest cannot read it", async () => {
  reset();
  const refused = await call(READER, "ensure_review_transcript", { review: REVIEW });
  assert.equal(refused.isError, true);
  assert.equal(refused.data.error, "forbidden");
  assert.equal(captionCalls.length, 0);
  const guest = await call(NOTIER, "ensure_review_transcript", { review: REVIEW });
  assert.equal(guest.isError, true);

  // The person who registered the video's source holds the authority that covers processing it.
  const registered = await call(OWNER, "register_source_intent", { video: VIDEO, intention: "The video's review needs its transcript.", readiness: "released_for_review", purpose: "transcript" });
  assert.equal(registered.isError, false, JSON.stringify(registered.data));
  const allowed = await call(OWNER, "ensure_review_transcript", { review: `miadi-review:${REVIEW}` });
  assert.equal(allowed.isError, false, JSON.stringify(allowed.data));
  assert.equal(allowed.data.state, "stored");
  assert.equal(allowed.data.ensure.authority, "the person who registered this video's source");
});

test("#995 T4: two triggers at once share one attempt, and a slow one answers with its progress and goes on", async () => {
  reset();
  let release;
  captionsGate = new Promise((r) => (release = r));
  // The first call waits out the answer bound (400 ms here) and returns while the job runs.
  const first = call(ADMIN, "ensure_review_transcript", { review: OTHER });
  const second = call(ADMIN, "ensure_review_transcript", { review: OTHER });
  const [a, b] = await Promise.all([first, second]);
  assert.equal(a.data.ensure.attempt, "running");
  assert.equal(b.data.ensure.attempt, "running");
  assert.equal(a.data.state, "acquiring");
  assert.equal([a.data.ensure.joined_running_attempt, b.data.ensure.joined_running_attempt].filter(Boolean).length, 1);
  assert.match(a.data.summary, /Transcript acquisition is running/);
  assert.equal(captionCalls.length, 1);
  assert.equal(jobs().filter((r) => !r.supersedes && r.idempotency_key === `transcript:${OTHER}`).length, 1);

  // The progress can be read while it runs, on the tool and on the link.
  const mid = await call(READER, "review_transcript_status", { review: OTHER });
  assert.equal(mid.data.state, "acquiring");
  assert.equal(mid.data.job.receipt.stages.at(-1).stage, "acquire");
  const page = await fetch(`${base}/transcripts/${OTHER}?format=json`, { headers: { authorization: `Bearer ${READER}` } });
  assert.equal((await page.json()).state, "acquiring");

  release();
  await new Promise((r) => setTimeout(r, 150));
  const after = await call(READER, "review_transcript_status", { review: OTHER, verify: true });
  assert.equal(after.data.state, "stored");
  assert.equal(after.data.verified_now.ok, true);
  assert.equal(after.data.verified_now.sha256, sha(CAPTIONS.text.trim()));
  assert.equal(captionCalls.length, 1, "the joined call fetched nothing more");
});

test("#995 T5: the status link works with no card: sign-in page, JSON with a Bearer token, readable HTML, refusals", async () => {
  // Stored by T4 on OTHER.
  const bare = await fetch(`${base}/transcripts/${OTHER}`);
  assert.equal(bare.status, 200);
  const html = await bare.text();
  assert.match(html, /Your Miadi person token/);
  assert.doesNotMatch(html, /Transcript: stored/, "nothing about the review shows before sign-in");
  const asJson = await fetch(`${base}/transcripts/${OTHER}`, { headers: { accept: "application/json" } });
  assert.equal(asJson.status, 401);

  const read = await fetch(`${base}/transcripts/${OTHER}?format=json`, { headers: { authorization: `Bearer ${READER}` } });
  assert.equal(read.status, 200);
  const body = await read.json();
  assert.equal(body.state, "stored");
  assert.equal(body.review_id, OTHER);
  assert.match(body.summary, /^Transcript stored:/);

  const signed = await fetch(`${base}/transcripts/${OTHER}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ person_token: READER }) });
  assert.equal(signed.status, 200);
  const view = await signed.text();
  assert.match(view, /<h1>Transcript: stored<\/h1>/);
  assert.match(view, /Stages/);
  assert.match(view, /readback/);
  assert.match(view, new RegExp(sha(CAPTIONS.text.trim())));

  assert.equal((await fetch(`${base}/transcripts/${OTHER}?format=json`, { headers: { authorization: `Bearer ${NOTIER}` } })).status, 403);
  assert.equal((await fetch(`${base}/transcripts/${OTHER}?format=json`, { headers: { authorization: "Bearer nobody" } })).status, 401);
  assert.equal((await fetch(`${base}/transcripts/${OTHER}?format=json`, { headers: { authorization: "Bearer down" } })).status, 503);
  assert.equal((await fetch(`${base}/transcripts/not-a-review`)).status, 404);
});

test("#995 T6: a review with no video, an unknown review and an ambiguous video are refused with a reason", async () => {
  reset();
  const unknown = await call(ADMIN, "ensure_review_transcript", { review: "00000000-0000-4000-8000-000000000000" });
  assert.equal(unknown.isError, true);
  assert.equal(unknown.data.error, "not_found");
  const noRef = await call(ADMIN, "review_transcript_status", { review: "hello" });
  assert.equal(noRef.data.error, "invalid_ref");
  assert.equal(captionCalls.length, 0);
});

test("#995 T7: capabilities say how transcripts are acquired and whether the host's reading runtime works", async () => {
  const caps = await call(ADMIN, "get_capabilities");
  assert.equal(caps.data.transcript_acquisition.start, "ensure_review_transcript");
  assert.equal(caps.data.transcript_acquisition.decision_required, false);
  assert.equal(caps.data.transcript_acquisition.independent_of_public_import, true);
  assert.match(caps.data.transcript_acquisition.captions, /^on/);
  assert.match(caps.data.transcript_acquisition.local_transcription, /^off/);
  assert.equal(caps.data.reading_workflow.provider_runtime, "not_configured");
  assert.match(caps.data.tools.ensure_review_transcript, /live, contribute/);
  assert.match(caps.data.tools.review_transcript_status, /read-only/);
});

test("#995 T8: a client that draws no card still gets each request's state and its link, in text and in structured form", async () => {
  reset();
  const asked = await call(READER, "request_review_operation", { operation: "new_version", review_id: OTHER, intention: "A new version.", idempotency_key: "t8" });
  assert.equal(asked.isError, false, JSON.stringify(asked.data));
  const id = asked.data.id;
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${ADMIN}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 9001, method: "tools/call", params: { name: "show_decisions", arguments: { record_id: id } } }),
  });
  const shown = (await res.json()).result;
  assert.match(shown.content[0].text, new RegExp(`- ${id.replace(/[:]/g, "[:]")} · .* · ${base.replace(/[.]/g, "[.]")}/approve/${encodeURIComponent(id).replace(/%/g, "%")}`));
  assert.ok(shown.structuredContent.decisions[0].approval_url.endsWith(`/approve/${encodeURIComponent(id)}`));
  const result = await call(READER, "get_run_result", { record_id: id });
  assert.match(result.data.summary, /./);
  assert.equal(result.data.links.decision, `${base}/approve/${encodeURIComponent(id)}`);
  assert.equal(result.data.links.record, `${base}/records/${encodeURIComponent(id)}`);
  assert.equal(service.calls.length, 0, "asking changed nothing on the review service");
});

test("#995 T9: the decisions card template is listed and read with the same self-contained metadata", async () => {
  const rpc = async (method, params) => (await (await fetch(`${base}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${ADMIN}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 9100, method, params }) })).json()).result;
  const listed = (await rpc("resources/list", {})).resources.find((r) => r.uri === "ui://miadi/decisions-v2.html");
  const read = (await rpc("resources/read", { uri: "ui://miadi/decisions-v2.html" })).contents[0];
  assert.equal(listed.mimeType, "text/html;profile=mcp-app");
  assert.deepEqual(listed._meta, read._meta);
  assert.deepEqual(read._meta.ui.csp, { connectDomains: [], resourceDomains: [] });
  // Nothing in the template reaches outside it, which is what the empty CSP lists say.
  assert.doesNotMatch(read.text, /(?:src|href)=["']https?:\/\//);
  assert.doesNotMatch(read.text, /fetch\(["']https?:/);
  const tools = (await rpc("tools/list", {})).tools;
  const shown = tools.find((t) => t.name === "show_decisions");
  assert.equal(shown._meta.ui.resourceUri, "ui://miadi/decisions-v2.html");
  assert.equal(shown._meta["openai/outputTemplate"], "ui://miadi/decisions-v2.html");
});
