#!/usr/bin/env node
// GET-only evidence for the protected example. No credential or provider call.
import { writeFileSync } from "node:fs";
import { hash } from "../dist/reading/contract.js";
const base = "https://miadi-review-service.vercel.app", id = "2df86bf3-1bfc-44e9-a505-b4321a146498";
const get = async path => {
  const response = await fetch(path, { redirect: "error", signal: AbortSignal.timeout(30000), headers: { accept: "application/json, text/plain" } });
  return { status: response.status, text: await response.text() };
};
const latest = await get(`${base}/review/${id}/json`);
if (latest.status !== 200) throw new Error(`Review GET ${latest.status}`);
const review = JSON.parse(latest.text);
if (review.video_id !== "uqqTMx47SbY") throw new Error("Video mismatch");
const versions = [];
for (const { version } of review.versions) {
  const json = await get(`${base}/review/${id}/json?v=${version}`), raw = await get(`${base}/review/${id}/raw?v=${version}`);
  const parsed = JSON.parse(json.text);
  if (parsed.version?.version !== version || raw.status !== 200 || raw.text !== parsed.version.markdown) throw new Error(`Exact read-back failed v${version}`);
  versions.push({ version, model: parsed.version.model, sha256: hash(raw.text), bytes: Buffer.byteLength(raw.text), markdown_json_parity: true });
}
const transcript = await get(`${base}/review/${id}/transcript?format=json`);
const miadi = (process.env.MIADI_PUBLIC_URL || process.env.MIADI_URL_BASE || process.env.MIADI_API_URL || "http://127.0.0.1:3335").replace(/\/$/, "");
const catalog = await get(`${miadi}/api/factory/review-workflow`);
const capabilities = await get(`${base}/api/reviews/capabilities`);
const after = JSON.parse((await get(`${base}/review/${id}/json`)).text);
const report = { checked_at: new Date().toISOString(), methods: ["GET"], writes: 0, provider_calls: 0, review_id: id, video_id: review.video_id, latest_version: review.latest_version, updated_at: review.updated_at, versions, transcript: { status: transcript.status, present: Boolean(review.transcript), ...(transcript.status === 200 ? { sha256: hash(JSON.parse(transcript.text).transcript), bytes: Buffer.byteLength(JSON.parse(transcript.text).transcript), source: JSON.parse(transcript.text).transcript_source } : { next_action: "Existing review has no retrievable transcript. Engineering mission does not authorize acquisition, regeneration or attachment." }) }, catalog: { status: catalog.status, ...(catalog.status === 200 ? { body: JSON.parse(catalog.text) } : {}) }, atomic_import_capability: { status: capabilities.status, implemented: capabilities.status === 200 && capabilities.text.includes("sha256-cas-v1") }, unchanged_during_read: after.latest_version === review.latest_version && after.updated_at === review.updated_at };
if (!report.unchanged_during_read) throw new Error("Reference review moved during read; rerun a fresh read-only regression");
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
