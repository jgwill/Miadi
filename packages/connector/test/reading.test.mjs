import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { ReadingWorkflow, workflowId } from "../dist/reading/workflow.js";
import { hash, canonicalVideo, ReadingBlocked } from "../dist/reading/contract.js";
import { academic } from "../dist/reading/markdown.js";
import { reviewAdapter, literatureVerifier } from "../dist/reading/adapters.js";
import { Ledger } from "../dist/store.js";
import { createReadingRuntime, video, transcript, initial, sourceText } from "./fixtures/reading/runtime.mjs";

export function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "miadi-reading-925-"));
  const ledger = new Ledger(join(dir, "ledger.jsonl"));
  const actor = { person_id: "person:author", name: "Synthetic author", client_id: "fixture" };
  const sourceId = `source_intent:${randomUUID()}`, requestId = `run_request:${randomUUID()}`;
  const scope = { source_intent: sourceId, kind: "research-inquiry", language: "en", rights: transcript.rights, providers: ["fixture"], max_cost_usd: 0, allow_media_access: false, allow_external_processing: false, max_field_words: 55, max_fields: 6 };
  const put = (id, body, extra = {}) => ledger.appendDurable({ id, kind: id.split(":")[0], actor, created_at: new Date().toISOString(), refs: [], evidence_refs: [], body, ...extra });
  const source = () => put(sourceId, { video_id: video, readiness: "released_for_review" }, { state: "ready" });
  const request = () => put(requestId, { reading: scope }, { approval_state: "approved" });
  source(); request();
  let remote = null, importCalls = 0;
  const events = [];
  const runtime = createReadingRuntime();
  for (const name of ["acquire", "generateV1", "generateSurvey", "generateReflection"]) {
    const original = runtime[name];
    runtime[name] = async c => { events.push(name); return original(c); };
  }
  const adapters = { ...runtime,
    lookup: async () => null,
    verifySource: async s => ({ url: s.url, text: sourceText, fetched_at: "2026-11-04T14:01:00Z" }),
    atomicImport: true,
    importExact: async input => {
      importCalls++;
      if (!remote) {
        if (input.expected_version !== 0 || input.expected_sha256 !== hash("")) throw new Error("stale base");
        remote = { id: "12345678-1234-4234-8234-123456789abc", version: 1, markdown: input.markdown, video_id: input.video_id };
      }
      assert.equal(hash(remote.markdown), input.sha256);
      return { id: remote.id, version: remote.version };
    },
    readExact: async () => remote,
  };
  const workflow = () => new ReadingWorkflow(dir, adapters);
  const id = workflowId(actor.person_id, video);
  const edit = () => {
    const candidate = workflow().receipts(id).find(r => r.stage === "v3" && r.status === "completed").artifact;
    const rid = `run_request:${randomUUID()}`;
    put(rid, { reading_import: { workflow_id: id, sha256: candidate.sha256, expected_version: candidate.expected_version, expected_sha256: candidate.expected_sha256, public_release: true } }, { approval_state: "approved" });
    return rid;
  };
  return { dir, ledger, actor, sourceId, requestId, scope, put, source, request, adapters, workflow, id, edit, events, calls: () => importCalls };
}

test("released source stores exact transcript before any generator, V1/V2/V3 stay immutable and final import is separate", async () => {
  const f = fixture();
  const gen = f.adapters.generateV1;
  f.adapters.generateV1 = async c => {
    const saved = f.workflow().receipts(f.id).find(r => r.stage === "transcript" && r.status === "completed");
    assert.equal(saved.artifact.text, transcript.text);
    assert.equal(saved.artifact.sha256, hash(transcript.text));
    assert.deepEqual(saved.artifact.segments, transcript.segments);
    assert.equal(saved.artifact.source_part_id, c.source_part_id);
    return gen(c);
  };
  const out = await f.workflow().run(f.requestId);
  assert.equal(out.status, "awaiting_editorial_decision");
  assert.deepEqual(f.events, ["acquire", "generateV1", "generateSurvey", "generateReflection"]);
  assert.equal(f.calls(), 0);
  const v1 = out.receipts.find(r => r.stage === "v1" && r.status === "completed");
  const v2 = out.receipts.find(r => r.stage === "v2" && r.status === "completed");
  const v3 = out.receipts.find(r => r.stage === "v3" && r.status === "completed");
  assert.equal(v1.artifact.markdown, initial);
  let replay = initial;
  for (const diff of v3.artifact.diffs) {
    assert.equal(hash(replay), diff.base_sha256);
    replay = replay.slice(0, diff.at) + diff.addition + replay.slice(diff.at);
    assert.equal(hash(replay), diff.sha256);
  }
  assert.equal(replay, v3.artifact.markdown);
  assert.ok(v2.artifact.markdown.indexOf("## Academic Fields") < v2.artifact.markdown.indexOf("## Aspects"));
  assert.match(replay, /AI-generated Ava–Mia/);
  assert.match(replay, /Contradiction to test/);
  assert.equal((await f.workflow().importApproved(f.edit())).status, "imported");
  assert.equal(f.calls(), 1);
  assert.equal((await f.workflow().importApproved(f.edit())).status, "imported");
  assert.equal(f.calls(), 1);
  assert.equal(f.workflow().receipts(f.id).find(r => r.stage === "v1" && r.status === "completed").artifact.markdown, initial);
});

test("missing captions, unavailable provider, summaries and wrong channel never generate V1", async t => {
  for (const [label, modify] of [
    ["missing captions", f => { f.adapters.acquire = async () => null; }],
    ["unavailable", f => { f.adapters.providers.transcript.available = false; }],
    ["summary", f => { f.adapters.acquire = async () => ({ ...transcript, kind: "summary" }); }],
    ["commentary", f => { f.adapters.acquire = async () => ({ ...transcript, channel: "commentary" }); }],
    ["wrong rights", f => { f.adapters.acquire = async () => ({ ...transcript, rights: "unknown" }); }],
    ["wrong language", f => { f.adapters.acquire = async () => ({ ...transcript, language: "fr" }); }],
    ["wrong video", f => { f.adapters.acquire = async () => ({ ...transcript, video_id: "OTHERVIDEO1" }); }],
    ["fake timing", f => { f.adapters.acquire = async () => ({ ...transcript, segments: [] }); }],
  ]) await t.test(label, async () => {
    const f = fixture(); modify(f);
    assert.equal((await f.workflow().run(f.requestId)).status, "blocked_transcript");
    assert.ok(!f.events.includes("generateV1"));
    assert.equal(f.calls(), 0);
  });
});

test("permission and zero budget guard all providers before use", async t => {
  for (const [label, change] of [
    ["paid", p => { p.max_cost_usd = 0.01; }],
    ["external", p => { p.external = true; }],
    ["media", p => { p.media = true; }],
    ["unknown provider", p => { p.id = "not-authorized"; }],
    ["NaN price", p => { p.max_cost_usd = NaN; }],
    ["unsafe retry", p => { p.idempotent = false; }],
  ]) await t.test(label, async () => {
    const f = fixture(); change(f.adapters.providers.transcript);
    assert.equal((await f.workflow().run(f.requestId)).status, "blocked_permission");
    assert.deepEqual(f.events, []);
  });
});

test("nonzero budgets require a separately approved strict budget with provider binding", async () => {
  const f = fixture(); f.scope.max_cost_usd = 1; f.request();
  await assert.rejects(f.workflow().run(f.requestId), /blocked_permission/);
  const bid = `run_request:${randomUUID()}`;
  f.scope.budget_approval_ref = bid; f.request();
  f.put(bid, { reading_budget: { source_intent: f.sourceId } }, { approval_state: "approved" });
  await assert.rejects(f.workflow().run(f.requestId), /blocked_permission/);
  f.put(bid, { reading_budget: { source_intent: f.sourceId, max_cost_usd: 1, providers: ["fixture"] } }, { approval_state: "approved" });
  assert.equal((await f.workflow().run(f.requestId)).status, "awaiting_editorial_decision");
});

test("uploading, withholding and unapproved grants never acquire media", async () => {
  const f = fixture();
  f.put(f.sourceId, { video_id: video, readiness: "uploading" }, { state: "pending" });
  await assert.rejects(f.workflow().run(f.requestId), /withheld/);
  f.source(); f.put(f.requestId, { reading: f.scope }, { approval_state: "awaiting_approval" });
  await assert.rejects(f.workflow().run(f.requestId), /blocked_permission/);
  assert.deepEqual(f.events, []);
});

test("duplicate URLs and two approved triggers reuse one video workflow", async () => {
  assert.equal(canonicalVideo(`https://youtu.be/${video}?feature=shared`), video);
  assert.equal(canonicalVideo(`https://www.youtube.com/watch?v=${video}`), video);
  assert.throws(() => canonicalVideo(`https://evilyoutube.com/watch?v=${video}`));
  const f = fixture(); await f.workflow().run(f.requestId);
  const other = `run_request:${randomUUID()}`;
  f.put(other, { reading: f.scope }, { approval_state: "approved" });
  assert.equal((await f.workflow().run(other)).status, "duplicate_video");
  assert.equal((await f.workflow().run(f.requestId)).status, "awaiting_editorial_decision");
  assert.equal(f.events.length, 4);
});

test("concurrent release refuses a second worker, then restart resumes from transcript", async () => {
  const f = fixture();
  const generate = f.adapters.generateV1;
  let unlock; const gate = new Promise(r => { unlock = r; });
  f.adapters.generateV1 = async c => { await gate; return generate(c); };
  const first = f.workflow().run(f.requestId);
  while (!f.workflow().receipts(f.id).some(r => r.stage === "v1" && r.status === "started")) await new Promise(r => setTimeout(r, 5));
  await assert.rejects(f.workflow().run(f.requestId), /failed_retryable/);
  unlock(); await first;
  const count = f.events.length;
  await f.workflow().run(f.requestId);
  assert.equal(f.events.length, count);
  const second = fixture();
  second.adapters.generateV1 = async () => { throw new Error("process interrupted"); };
  assert.equal((await second.workflow().run(second.requestId)).status, "failed_retryable");
  second.adapters.generateV1 = generate;
  assert.equal((await second.workflow().run(second.requestId)).status, "awaiting_editorial_decision");
  assert.equal(second.events.filter(e => e === "acquire").length, 1);
});

test("dead worker recovery and torn ledger preserve completed transcript", async () => {
  const f = fixture();
  const lock = join(f.dir, "reading-locks", hash(f.id)); mkdirSync(lock, { recursive: true });
  writeFileSync(join(lock, "pid"), "2147483647");
  writeFileSync(join(f.dir, "ledger.jsonl"), '{"torn":', { flag: "a" });
  assert.equal((await f.workflow().run(f.requestId)).status, "awaiting_editorial_decision");
  assert.equal(f.workflow().receipts(f.id).filter(r => r.stage === "transcript" && r.status === "completed").length, 1);
  assert.ok(readFileSync(join(f.dir, "ledger.jsonl"), "utf8").includes('{"torn":\n'));
});

test("citation honesty blocks fabricated excerpts, unknown references and source timecodes", async t => {
  for (const type of ["excerpt", "whitespace", "source", "timestamp"]) await t.test(type, async () => {
    const f = fixture(), gen = f.adapters.generateSurvey;
    f.adapters.generateSurvey = async c => {
      const x = await gen(c);
      if (type === "excerpt") x.sources[0].excerpt = "Invented quotation that nobody retrieved";
      if (type === "whitespace") x.sources[0].excerpt = " ".repeat(25);
      if (type === "source") x.fields[0].source_ids = ["missing"];
      if (type === "timestamp") x.fields[0].at_ms = 999999;
      return x;
    };
    assert.equal((await f.workflow().run(f.requestId)).status, "blocked_citations");
    assert.ok(!f.events.includes("generateReflection"));
  });
});

test("existing review reuses its exact base without duplicate V1", async () => {
  const f = fixture();
  f.adapters.lookup = async () => ({ id: "existing", version: 4, video_id: video, markdown: initial });
  const r = await f.workflow().run(f.requestId);
  assert.equal(r.status, "awaiting_editorial_decision");
  assert.ok(!f.events.includes("generateV1"));
  assert.equal(r.receipts.find(x => x.stage === "v3" && x.status === "completed").artifact.expected_version, 4);
});

test("author dialogue stays exact, separate and immutable", async () => {
  const f = fixture(), text = "**Mia:** This is supplied.\r\n\r\n**Ava:** Keep [unclear] exactly.  \n";
  const companion = { text, author: "Author", tool: "Apple AI", supplied_at: "2026-11-04T14:00:00Z" };
  f.put(f.requestId, { reading: f.scope, reading_companion: companion }, { approval_state: "approved" });
  const out = await f.workflow().run(f.requestId);
  const candidate = out.receipts.find(x => x.stage === "v3" && x.status === "completed").artifact;
  assert.ok(candidate.markdown.includes(text)); assert.equal(candidate.manifest.companion.text, text);
  assert.match(candidate.markdown, /Author-supplied Companion Dialogue/);
  await assert.rejects(f.workflow().run(f.requestId, { ...companion, text: "a later contribution" }), /blocked_permission/);
});

test("legacy import, unapproved exact hash and read-back mismatch are refused", async () => {
  const f = fixture(); await f.workflow().run(f.requestId);
  const rid = f.edit(); f.adapters.atomicImport = false;
  await assert.rejects(f.workflow().importApproved(rid), /blocked_permission/); assert.equal(f.calls(), 0);
  f.adapters.atomicImport = true;
  f.adapters.readExact = async () => ({ id: "12345678-1234-4234-8234-123456789abc", version: 1, video_id: video, markdown: "changed" });
  await assert.rejects(f.workflow().importApproved(rid), /failed_retryable/);
  assert.ok(!f.workflow().receipts(f.id).some(r => r.stage === "import" && r.status === "completed"));
});

test("lost import response replays the identical durable operation key", async () => {
  const f = fixture(); await f.workflow().run(f.requestId); const rid = f.edit();
  const original = f.adapters.importExact; let crashed = false; const keys = [];
  f.adapters.importExact = async input => { keys.push(input.idempotency_key); const receipt = await original(input); if (!crashed) { crashed = true; throw new Error("lost response"); } return receipt; };
  await assert.rejects(f.workflow().importApproved(rid));
  assert.equal((await f.workflow().importApproved(rid)).status, "imported");
  assert.equal(keys.length, 2); assert.equal(keys[0], keys[1]);
});

test("changed editorial hashes, stale review versions and a declined import cannot write", async () => {
  const f = fixture(); await f.workflow().run(f.requestId); const good = f.edit();
  const original = f.ledger.all().find(r => r.id === good);
  const wrong = `run_request:${randomUUID()}`;
  f.put(wrong, { reading_import: { ...original.body.reading_import, sha256: "0".repeat(64) } }, { approval_state: "approved" });
  await assert.rejects(f.workflow().importApproved(wrong), /blocked_permission/); assert.equal(f.calls(), 0);
  f.put(wrong, original.body, { approval_state: "declined" });
  await assert.rejects(f.workflow().importApproved(wrong), /blocked_permission/); assert.equal(f.calls(), 0);
  f.adapters.importExact = async () => { throw new ReadingBlocked("blocked_permission", "Concurrent editor advanced the base; atomic CAS refused the write."); };
  await assert.rejects(f.workflow().importApproved(good), /blocked_permission/);
  assert.equal(f.calls(), 0);
  assert.ok(f.workflow().receipts(f.id).some(r => r.stage === "import" && r.status === "blocked_permission"));
});

test("real HTTP adapter refuses stale/fallback versions, auth errors, duplicate matches and unnegotiated writes", async () => {
  let writes = 0;
  const fake = async (url, init = {}) => {
    if (init.method === "POST") writes++;
    return new Response(JSON.stringify({ error: "unavailable" }), { status: 404 });
  };
  const a = reviewAdapter("https://review.invalid", "fixture-token", fake);
  assert.equal(await a.discoverAtomicImport(), false);
  await assert.rejects(a.importExact({ video_id: video, markdown: "content", expected_version: 0, expected_sha256: hash(""), sha256: hash("content"), idempotency_key: "fixed" }), /blocked_permission/);
  assert.equal(writes, 0);
  for (const status of [401, 403, 409, 429, 503]) {
    const b = reviewAdapter("https://review.invalid", "fixture-token", async () => new Response("{}", { status }));
    await assert.rejects(b.lookup(video));
    await assert.rejects(b.storeTranscript("12345678-1234-4234-8234-123456789abc", transcript.text));
  }
  const fallback = reviewAdapter("https://review.invalid", "fixture-token", async () => Response.json({ version: { version: 2, markdown: "wrong" } }));
  await assert.rejects(fallback.readExact("12345678-1234-4234-8234-123456789abc", 1), /failed_retryable/);
});

test("literature verification refuses unapproved hosts and forwards no credentials", async () => {
  let call;
  const verify = literatureVerifier(["www.w3.org"], async (url, init) => { call = init; return new Response("<p>Public primary source text</p>"); });
  await assert.rejects(verify({ url: "http://127.0.0.1/private" }), /blocked_citations/);
  await verify({ url: "https://www.w3.org/TR/prov-o/" });
  assert.equal(call.redirect, "error"); assert.ok(!call.headers.authorization);
});

test("an open Markdown fence cannot hide the academic survey", async () => {
  const s = await createReadingRuntime().generateSurvey({});
  assert.throws(() => academic("## Summary\n\nText\n\n```md\nraw", s), /blocked_citations/);
});

test("author-approved candidate revision corrects citations and preserves earlier artifacts", async () => {
  const f = fixture(), gen = f.adapters.generateSurvey;
  f.adapters.generateSurvey = async c => { const x = await gen(c); x.sources[0].excerpt = "An invented quotation never retrieved"; return x; };
  assert.equal((await f.workflow().run(f.requestId)).status, "blocked_citations");
  const old = JSON.stringify(f.workflow().receipts(f.id));
  f.adapters.generateSurvey = gen;
  const rid = `run_request:${randomUUID()}`;
  f.put(rid, { reading: { ...f.scope, revision_of: f.id } }, { approval_state: "approved" });
  const revised = await f.workflow().run(rid);
  assert.equal(revised.status, "awaiting_editorial_decision");
  assert.notEqual(revised.workflow_id, f.id);
  assert.equal(f.events.filter(e => e === "acquire").length, 1);
  assert.equal(f.events.filter(e => e === "generateV1").length, 1);
  assert.equal(JSON.stringify(f.workflow().receipts(f.id)), old);
});

test("a fresh transcript in an approved revision requires freshly grounded V1", async () => {
  const f = fixture(); await f.workflow().run(f.requestId);
  const rid = `run_request:${randomUUID()}`;
  f.put(rid, { reading: { ...f.scope, revision_of: f.id, language: "fr" } }, { approval_state: "approved" });
  f.adapters.acquire = async () => ({ ...transcript, language: "fr", text: "[00:00] Ceci est une nouvelle source." });
  const r = await f.workflow().run(rid);
  assert.equal(r.status, "awaiting_editorial_decision");
  assert.equal(f.events.filter(e => e === "generateV1").length, 2);
});

test("source withdrawal during a stage prevents subsequent generation and editorial import", async () => {
  const f = fixture(), original = f.adapters.generateSurvey;
  let sourceReads = 0;
  f.adapters.verifySource = async () => { sourceReads++; throw new Error("must not be called after withdrawal"); };
  f.adapters.generateSurvey = async c => { const result = await original(c); f.put(f.sourceId, { video_id: video, readiness: "withheld" }, { state: "blocked" }); return result; };
  assert.equal((await f.workflow().run(f.requestId)).status, "withheld");
  assert.ok(!f.events.includes("generateReflection"));
  assert.equal(sourceReads, 0);
  assert.ok(!f.workflow().receipts(f.id).some(r => ["citations", "v2"].includes(r.stage) && r.status === "completed"));
  const other = fixture(); await other.workflow().run(other.requestId); const editorial = other.edit();
  other.put(other.sourceId, { video_id: video, readiness: "withheld" }, { state: "blocked" });
  await assert.rejects(other.workflow().importApproved(editorial), /withheld/);
  assert.equal(other.calls(), 0);
});

test("an actual worker exit after transcript storage resumes without reacquisition", async () => {
  const f = fixture();
  const code = `import {ReadingWorkflow} from ${JSON.stringify(new URL("../dist/reading/workflow.js", import.meta.url).href)};
import {createReadingRuntime,sourceText} from ${JSON.stringify(new URL("./fixtures/reading/runtime.mjs", import.meta.url).href)};
const a=createReadingRuntime(); a.lookup=async()=>null; a.generateV1=async()=>process.exit(97); a.verifySource=async s=>({url:s.url,text:sourceText,fetched_at:new Date().toISOString()});
await new ReadingWorkflow(${JSON.stringify(f.dir)},a).run(${JSON.stringify(f.requestId)});`;
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
  assert.equal(child.status, 97, child.stderr);
  const saved = f.workflow().receipts(f.id).filter(r => r.stage === "transcript" && r.status === "completed");
  assert.equal(saved.length, 1);
  const resumed = await f.workflow().run(f.requestId);
  assert.equal(resumed.status, "awaiting_editorial_decision");
  assert.ok(!f.events.includes("acquire"));
  assert.equal(resumed.receipts.find(r => r.stage === "v1" && r.status === "completed").attempt, 2);
});
