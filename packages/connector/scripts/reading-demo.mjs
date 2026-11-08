#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { Ledger } from "../dist/store.js";
import { ReadingWorkflow } from "../dist/reading/workflow.js";
import { hash } from "../dist/reading/contract.js";
import { createReadingRuntime, video, transcript, sourceText } from "../test/fixtures/reading/runtime.mjs";

const out = resolve(process.argv[2] ?? "/tmp/miadi-925-demo");
mkdirSync(out, { recursive: true, mode: 0o700 });
// A fresh store per demonstration; prior samples are never overwritten.
const run = join(out, randomUUID()); mkdirSync(run, { mode: 0o700 });
const ledger = new Ledger(join(run, "ledger.jsonl"));
const actor = { person_id: "person:synthetic-author", name: "Synthetic author", client_id: "fixture" };
const sourceId = `source_intent:${randomUUID()}`, requestId = `run_request:${randomUUID()}`;
const put = (id, body, extra) => ledger.appendDurable({ id, kind: id.split(":")[0], created_at: new Date().toISOString(), actor, refs: [], evidence_refs: [], body, ...extra });
put(sourceId, { video_id: video, readiness: "released_for_review" }, { state: "ready" });
put(requestId, { reading: { source_intent: sourceId, language: "en", rights: transcript.rights, providers: ["fixture"] } }, { approval_state: "approved" });
let remote;
const workflow = new ReadingWorkflow(run, { ...createReadingRuntime(), lookup: async () => null,
  verifySource: async source => ({ url: source.url, text: sourceText, fetched_at: new Date().toISOString() }),
  atomicImport: true,
  importExact: async input => { remote ??= { id: "12345678-1234-4234-8234-123456789abc", version: 1, video_id: video, markdown: input.markdown }; return { id: remote.id, version: remote.version }; },
  readExact: async () => remote,
});
const staged = await workflow.run(requestId);
if (staged.status !== "awaiting_editorial_decision") throw new Error(staged.status);
const stage = name => staged.receipts.find(r => r.stage === name && r.status === "completed").artifact;
writeFileSync(join(run, "transcript.json"), JSON.stringify(stage("transcript"), null, 2) + "\n");
for (const name of ["v1", "v2", "v3"]) writeFileSync(join(run, `${name}.md`), stage(name).markdown);
writeFileSync(join(run, "diff.json"), JSON.stringify(stage("v3").diffs, null, 2) + "\n");
const approval = `run_request:${randomUUID()}`, candidate = stage("v3");
put(approval, { reading_import: { workflow_id: staged.workflow_id, sha256: candidate.sha256, expected_version: 0, expected_sha256: hash(""), public_release: true } }, { approval_state: "approved" });
const imported = await workflow.importApproved(approval);
const report = { synthetic_only: true, external_calls: 0, provider_cost_usd: 0, staged_status: staged.status, final_status: imported.status, workflow_id: staged.workflow_id, request_id: requestId, candidate_sha256: candidate.sha256, bytes: candidate.bytes, transcript_sha256: stage("transcript").sha256, receipts: imported.receipts.map(({ artifact, ...receipt }) => receipt), out: run };
writeFileSync(join(run, "proof.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ ...report, receipts: report.receipts.map(r => ({ stage: r.stage, status: r.status, attempt: r.attempt, artifact_refs: r.artifact_refs })) }, null, 2));
