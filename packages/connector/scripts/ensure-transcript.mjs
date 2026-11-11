#!/usr/bin/env node
// A factory worker acquires a review's transcript under the approved mission that names the review (jgwill/Miadi#995).
// The worker's account has no Miadi API tier, so the mission a person with the write tier approved is its authority,
// and the job records it. The same job, receipts and status as ensure_review_transcript.
//   ensure-transcript.mjs <review id | miadi-review:id> --mission run_request:<id> [--status] [--verify]
import { join } from "node:path";
import { configFromEnv } from "../dist/config.js";
import { youtubeCaptions } from "../dist/captions.js";
import { localTranscriptionFromEnv } from "../dist/local-transcription.js";
import { reviewIdOf, videoIdOf } from "../dist/reviews.js";
import { Ledger } from "../dist/store.js";
import { ensureTranscript, missionAuthority, reviewTranscriptService, transcriptStatus } from "../dist/transcript-job.js";
import { announceTranscriptOutcome, eventsDir } from "../dist/review-events.js";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const review = args.find((a) => !a.startsWith("--") && a !== value("--mission"));
const mission = value("--mission");
const id = review ? reviewIdOf(review) : null;
if (!id || (!mission && !flag("--status"))) {
  console.error("usage: ensure-transcript.mjs <review id> --mission run_request:<id> [--verify] | <review id> --status [--verify]");
  process.exit(2);
}

const config = configFromEnv();
const ledger = new Ledger(join(config.stateDir, "ledger.jsonl"));
const io = {
  ledger,
  // The same lock folder as the connector service, so the two never run one review's job at once.
  lockDir: join(config.stateDir, "transcript-locks"),
  service: reviewTranscriptService(config),
  captions: youtubeCaptions,
  ...(localTranscriptionFromEnv() ? { local: localTranscriptionFromEnv() } : {}),
  log: (e) => console.error(JSON.stringify(e)),
  // The job's ending is announced in the event ledger, as the connector announces it (jgwill/Miadi#995).
  outcome: (job, receipt) => announceTranscriptOutcome(job, receipt, eventsDir()),
};
const links = (job) => ({
  status: `${config.publicUrl}/transcripts/${id}`,
  review: `${config.reviewUrl}/review/${id}`,
  transcript_api: `${config.reviewUrl}/api/reviews/${id}/transcript`,
  ...(job ? { job: `${config.publicUrl}/records/${encodeURIComponent(job)}` } : {}),
  decision: null,
});

const page = await fetch(`${config.reviewUrl}/review/${id}/json`, { signal: AbortSignal.timeout(30_000) });
if (!page.ok) {
  console.error(`The review service answered ${page.status} for ${id}.`);
  process.exit(1);
}
const shown = await page.json();
const video = shown.video_id || videoIdOf(String(shown.video_url ?? ""));
if (flag("--status")) {
  console.log(JSON.stringify(await transcriptStatus(io, { review_id: id, video_id: video, verify: flag("--verify") }, links), null, 2));
  process.exit(0);
}
const covered = missionAuthority(ledger.all(), mission, id);
if (!covered.ok) {
  console.error(covered.reason);
  process.exit(3);
}
const actor = { person_id: process.env.MIADI_ACCOUNT_PERSON ?? "system:factory-worker", name: "Miadi factory worker", client_id: "ensure-transcript.mjs" };
const ensured = ensureTranscript(io, { review_id: id, video_id: video, actor, trigger: `ensure-transcript.mjs under ${mission}`, refs: [mission], authority: covered.authority });
await ensured.done;
const status = await transcriptStatus(io, { review_id: id, video_id: video, verify: flag("--verify") }, links);
console.log(JSON.stringify(status, null, 2));
process.exitCode = status.state === "stored" ? 0 : 1;
