import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createConnectorApp } from "../dist/server.js";

const VIDEO = "E89glQjF9SU";
const REVIEW = "82115b13-1123-4c0f-9715-aaca23df6bd5";
const WORDS = "(YouTube automatic captions, language en, uncorrected, fetched 2026-11-06. They run from 00:02 to 00:05.)\n\n[00:02] the words Jerry read\n";
const OWNER = "owner-person-token-000000";
const PEOPLE = { [OWNER]: { id: "node:human:1:owner", name: "Guillaume", role: "admin", api_tier: "write", permissions: [] } };
let server, base, dir, rpcId = 0, stored = [], mailed = [], captionReads = 0, reviewExists = false;

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const fakeFetch = async (url, init = {}) => {
  const u = String(url);
  if (u.includes("/api/reviews/search")) return json({ reviews: reviewExists ? [{ id: REVIEW, video_id: VIDEO, title: "t", latest_version: 1 }] : [] });
  if (u.endsWith("/api/reviews")) { reviewExists = true; return json({ id: REVIEW, version: 1 }, 201); }
  if (u.endsWith("/mail")) { mailed.push({ url: u, ...JSON.parse(init.body) }); return json({ delivery: { sent: true } }, 201); }
  if (u.endsWith("/transcript")) { stored.push({ url: u, transcript: JSON.parse(init.body).transcript }); return json({ ok: true }, 201); }
  return json({}, 404);
};

before(async () => {
  dir = mkdtempSync(join(tmpdir(), "miadi-consent-test-"));
  const config = { publicUrl: "http://127.0.0.1:9", host: "127.0.0.1", port: 9, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", reviewToken: "rt", stateDir: dir, factoryDir: dir, inquiryRepo: "owner/shelf", decisionWaitMs: 5000 };
  const deps = { identify: async (t) => (PEOPLE[t] ? { ...PEOPLE[t], token: t } : null), draftReviewEnv: {}, fetchImpl: fakeFetch, factoryDir: dir, tokenAttemptsPerWindow: 1000, log: () => {}, captions: async () => { captionReads++; return { state: "found", text: WORDS, language: "en", track: "en-orig", words: 4, first_ms: 2000, last_ms: 5000, fetched_at: "2026-11-06T00:00:00.000Z" }; } };
  const probe = await new Promise((resolve) => { const s = createConnectorApp({ ...config }, deps).app.listen(0, "127.0.0.1", () => resolve(s)); });
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  config.publicUrl = `http://127.0.0.1:${port}`;
  config.port = port;
  const { app } = createConnectorApp(config, deps);
  server = await new Promise((resolve) => { const s = app.listen(port, "127.0.0.1", () => resolve(s)); });
  base = config.publicUrl;
});
after(async () => {
  await new Promise((r) => server.close(r));
  rmSync(dir, { recursive: true, force: true });
});

async function call(name, args) {
  const res = await fetch(`${base}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${OWNER}` }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }) });
  assert.equal(res.status, 200);
  const result = (await res.json()).result;
  return { isError: Boolean(result.isError), data: JSON.parse(result.content[0].text) };
}
const form = (o) => ({ method: "POST", body: new URLSearchParams(o) });
const keyOf = (url) => new URL(url).searchParams.get("k");
const local = (url) => `${base}${new URL(url).pathname}${new URL(url).search}`;

test("a person named in a withheld video decides its words on their own link, and nobody else can", async () => {
  await call("register_source_intent", { video: VIDEO, intention: "a relative is in it", readiness: "withheld" });

  // The review is approved while the source is withheld: the words wait.
  const create = await call("request_review_operation", { operation: "create", video: VIDEO });
  const approved = await fetch(create.data.approval_url.replace(/^https?:\/\/[^/]+/, base), form({ person_token: OWNER, decision: "approve", version: "1" }));
  assert.equal(approved.status, 200);
  const held = (await call("get_run_result", { record_id: create.data.id })).data;
  assert.equal(held.record.completion_receipt.transcript.outcome, "held_source_withheld");
  assert.equal(stored.length, 0);
  assert.equal(captionReads, 0, "a withheld source is not read for the review");

  // The owner asks. Nothing is sent, and the words are read so the person decides on exact text.
  const asked = await call("request_participant_consent", { video: VIDEO, person_name: "Jerry (Gerico)", person_id: "node:human:2:jerry", asked_by: "William", question: "William recorded a video you are in. May its words go beside its review?" });
  assert.equal(asked.isError, false);
  assert.equal(captionReads, 1);
  assert.match(asked.data.body.transcript, /chars$/, "the words stay out of the answer to the model");
  assert.equal(asked.data.body.review_id, REVIEW);
  const url = local(asked.data.consent_url);

  // The wrong key opens nothing and says nothing.
  const wrong = await fetch(url.replace(/k=.*/, `k=${"x".repeat(43)}`));
  assert.equal(wrong.status, 404);
  assert.doesNotMatch(await wrong.text(), /Jerry/);

  // The link opens the question without any sign-in, and opening it decides nothing.
  const open = await fetch(url);
  assert.equal(open.status, 200);
  assert.equal(open.headers.get("x-robots-tag"), "noindex");
  const page = await open.text();
  assert.match(page, /Jerry \(Gerico\), one question/);
  assert.match(page, /May its words go beside its review/);
  assert.match(page, /the words Jerry read/);
  assert.match(page, /already public/, "the page says the review is already public");
  assert.equal((await call("get_run_result", { record_id: asked.data.id })).data.record.approval_state, "awaiting_approval");

  // Nobody steps around them: not the owner's release, not the approval page.
  const release = await call("register_source_intent", { video: VIDEO, intention: "again", readiness: "released_for_review" });
  assert.equal(release.isError, true);
  assert.equal(release.data.error, "consent_required");
  const byWriter = await fetch(asked.data.approval_url.replace(/^https?:\/\/[^/]+/, base), form({ person_token: OWNER, decision: "approve", version: "1" }));
  assert.equal(byWriter.status, 403);
  assert.match(await byWriter.text(), /Only Jerry \(Gerico\) decides this/);
  const asWriter = await (await fetch(asked.data.approval_url.replace(/^https?:\/\/[^/]+/, base), form({ person_token: OWNER }))).text();
  assert.doesNotMatch(asWriter, /value="approve"/, "the approval page offers no approve button for this kind");
  assert.ok(asWriter.includes("/consent/"), "whoever asked is shown the link to send");
  assert.equal(stored.length, 0);

  // The asker reads the email on the approval page, and it goes once, when they press Send.
  assert.match(asWriter, /The email to Jerry \(Gerico\), not sent yet/);
  assert.match(asWriter, /has one question for you/);
  assert.equal(mailed.length, 0, "reading the page sends nothing");
  const send = () => fetch(asked.data.approval_url.replace(/^https?:\/\/[^/]+/, base), form({ person_token: OWNER, decision: "send_consent_mail" }));
  const sent = await send();
  assert.equal(sent.status, 200);
  assert.match(await sent.text(), /The email to Jerry \(Gerico\) was sent/);
  assert.equal(mailed.length, 1);
  assert.match(mailed[0].url, /people\/node%3Ahuman%3A2%3Ajerry\/mail$/);
  assert.equal(mailed[0].subject, "William has one question for you");
  assert.ok(mailed[0].text.includes(asked.data.consent_url), "the email carries the person's link");
  assert.equal((await send()).status, 409, "a second press sends nothing");
  assert.equal(mailed.length, 1);

  // Their yes releases the source and stores exactly what they read.
  const yes = await fetch(url.split("?")[0], form({ k: keyOf(asked.data.consent_url), answer: "yes", words: "ok by me" }));
  assert.equal(yes.status, 200);
  assert.match(await yes.text(), /You said yes/);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].transcript, WORDS.trim());
  assert.equal(captionReads, 1, "what they read is what is published, not a second reading");
  const done = (await call("get_run_result", { record_id: asked.data.id })).data;
  assert.equal(done.record.approval_state, "approved");
  assert.equal(done.record.completion_receipt.decided_by.person_id, "node:human:2:jerry");
  assert.equal(done.record.completion_receipt.via, "consent-link");
  assert.equal(done.record.completion_receipt.instructions, "ok by me");
  assert.equal(done.record.completion_receipt.outcome, "released");
  assert.equal(done.record.completion_receipt.transcript.outcome, "stored");
  const after = (await call("get_run_result", { record_id: create.data.id })).data;
  assert.equal(after.record.completion_receipt.transcript.outcome, "stored");
  assert.match(after.record.completion_receipt.transcript.source, /Jerry \(Gerico\) read and said yes to/);

  // The same answer sent again runs nothing, and the link shows where it stands.
  const again = await fetch(url.split("?")[0], form({ k: keyOf(asked.data.consent_url), answer: "yes" }));
  assert.match(await again.text(), /You said yes/);
  assert.equal(stored.length, 1);
});

test("not yet keeps the words off the review, and the owner cannot release them around that answer", async () => {
  const other = "AI8pEq-zgKQ";
  await call("register_source_intent", { video: other, intention: "someone is in it", readiness: "withheld" });
  const asked = await call("request_participant_consent", { video: other, person_name: "Someone" });
  assert.match(asked.data.body.question, /Guillaume recorded this video, and you appear in it/);
  const before = stored.length;
  const no = await fetch(local(asked.data.consent_url).split("?")[0], form({ k: keyOf(asked.data.consent_url), answer: "not_yet", words: "ask me after the show" }));
  assert.match(await no.text(), /You said not yet/);
  assert.equal(stored.length, before);
  const done = (await call("get_run_result", { record_id: asked.data.id })).data;
  assert.equal(done.record.approval_state, "declined");
  assert.equal(done.record.completion_receipt.instructions, "ask me after the show");
  const release = await call("register_source_intent", { video: other, intention: "again", readiness: "released_for_review" });
  assert.equal(release.data.error, "consent_required");
  assert.match(release.data.message, /they said not yet/);
});

test("a source that was never registered, or is already released, has no one to ask", async () => {
  const none = await call("request_participant_consent", { video: "RmvcdLU70So", person_name: "Someone" });
  assert.equal(none.data.error, "not_found");
  await call("register_source_intent", { video: "VtAGhZ4ORk8", intention: "ours", readiness: "released_for_review" });
  const released = await call("request_participant_consent", { video: "VtAGhZ4ORk8", person_name: "Someone" });
  assert.equal(released.data.error, "already_released");
});
