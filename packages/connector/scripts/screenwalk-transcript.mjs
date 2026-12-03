#!/usr/bin/env node
// A registered screenwalk gets its transcript without a review (jgwill/Miadi#1182, D3).
//
// The registration is where a walk is read and verified, and its timeframes are checked against a transcript. This
// acquires the words of the walk's video the way a review's transcript job does (YouTube's captions, then a
// transcription made on this host when the video has none), and stores them in the registry through its transcript
// act, by a steward's token. No review is created, no model service is called and nothing here costs money.
//
//   screenwalk-transcript.mjs <registry id>... --keep <dir> [--acquire | --store] [--replace]
//                             [--max-minutes <n>] [--agent "<name>"] [--session <id>] [--seat "<words>"]
//
//   --keep <dir>     where each transcript is kept as <id>.txt with its receipt <id>.json. A kept one is not acquired again.
//   --acquire        acquire and keep only. --store: store what is kept, acquiring nothing.
//   --replace        store even when the registration already holds a transcript (the earlier file stays).
//   --max-minutes    the longest video the local transcription takes (default MIADI_TRANSCRIPT_LOCAL_MAX_MINUTES, else 90).
//   --agent …        the agent that ran this, recorded as who stored the transcript. Without it, the token's person.
//
// The token is MIADI_PERSON_TOKEN (or MIADI_TOKEN): its person holds screenwalk_steward. Miadi is
// MIADI_CONNECTOR_MIADI_URL, else http://127.0.0.1:3335. A source registered as withheld is never read.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { coverage, sourceOf, youtubeCaptions } from "../dist/captions.js";
import { configFromEnv } from "../dist/config.js";
import { makeLocalTranscription } from "../dist/local-transcription.js";
import { videoIdOf } from "../dist/reviews.js";
import { Ledger } from "../dist/store.js";
import { sourceStatus } from "../dist/transcript-job.js";

const args = process.argv.slice(2);
const VALUED = new Set(["--keep", "--max-minutes", "--agent", "--session", "--seat"]);
const flag = (name) => args.includes(name);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const ids = args.filter((a, i) => !a.startsWith("--") && !VALUED.has(args[i - 1] ?? "")).map((a) => a.trim().toLowerCase().replace(/^miadi-screenwalk:(\/\/)?/, ""));
const keep = value("--keep");
const token = process.env.MIADI_PERSON_TOKEN || process.env.MIADI_TOKEN;
if (!ids.length || !keep || (flag("--acquire") && flag("--store"))) {
  console.error('usage: screenwalk-transcript.mjs <registry id>... --keep <dir> [--acquire | --store] [--replace] [--max-minutes <n>] [--agent "<name>"] [--session <id>] [--seat "<words>"]');
  process.exit(2);
}
if (!token) {
  console.error("MIADI_PERSON_TOKEN is not set: the registry is read and written by a steward's token.");
  process.exit(2);
}

const config = configFromEnv();
const miadi = config.miadiUrl;
const maxMinutes = Number(value("--max-minutes") ?? process.env.MIADI_TRANSCRIPT_LOCAL_MAX_MINUTES) || 90;
const local = makeLocalTranscription({ model: process.env.MIADI_TRANSCRIPT_LOCAL_MODEL || "base", maxMinutes });
const agent = value("--agent") ? { name: value("--agent"), ...(value("--session") ? { session: value("--session") } : {}), ...(value("--seat") ? { seat: value("--seat") } : {}) } : undefined;
const sha256 = (s) => createHash("sha256").update(s).digest("hex");
mkdirSync(keep, { recursive: true });

async function door(method, id, body) {
  const res = await fetch(`${miadi}/api/screenwalks/registrations/${encodeURIComponent(id)}`, {
    method,
    headers: { accept: "application/json", authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(120_000),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

/** The words of one video, kept as the registry will write them: one text, one final newline. */
async function acquire(id, videoId) {
  const textFile = join(keep, `${id}.txt`);
  const receiptFile = join(keep, `${id}.json`);
  if (existsSync(textFile) && existsSync(receiptFile)) {
    const receipt = JSON.parse(readFileSync(receiptFile, "utf8"));
    const bytes = readFileSync(textFile, "utf8");
    if (sha256(bytes) !== receipt.sha256) return { failed: `The kept text ${textFile} is no longer the one its receipt names. Remove both to acquire it again.` };
    return { text: bytes, receipt, kept: true };
  }
  if (flag("--store")) return { failed: `Nothing is kept for ${id} in ${keep}.` };
  if (sourceStatus(new Ledger(join(config.stateDir, "ledger.jsonl")).all(), videoId) === "withheld") return { failed: "The source is registered as withheld, so its words are not read." };
  let answer = await youtubeCaptions(videoId);
  // As the transcript job does: the audio is transcribed here only when the video has no usable captions at all.
  if (answer.state !== "found" && answer.absent) answer = await local(videoId);
  if (answer.state !== "found") return { failed: answer.message ?? "No captions yet, and no transcription was made." };
  const text = `${answer.text.replace(/\r\n?/g, "\n").trim()}\n`;
  const receipt = {
    screenwalk: id,
    video_id: videoId,
    method: answer.method ?? "youtube_captions",
    source: sourceOf(answer),
    language: answer.language,
    track: answer.track,
    ...(answer.basis ? { basis: answer.basis } : {}),
    words: answer.words,
    covers: coverage(answer),
    chars: text.length,
    // Of the file as the registry writes it, so sha256sum of the stored transcript-<stamp>.txt gives the same.
    sha256: sha256(text),
    fetched_at: answer.fetched_at,
    host: hostname(),
  };
  writeFileSync(textFile, text);
  writeFileSync(receiptFile, `${JSON.stringify(receipt, null, 2)}\n`);
  return { text, receipt, kept: false };
}

/** Where the words come from, as the registration will say it (300 characters at most). */
const sourceWords = (r) => `${r.source}, ${r.language}, covers ${r.covers}, ${r.words} words, sha256 ${r.sha256}, acquired on ${r.host} ${String(r.fetched_at).slice(0, 10)} with no review`.slice(0, 300);

let failures = 0;
for (const id of ids) {
  const out = { screenwalk: id };
  try {
    const read = await door("GET", id);
    if (read.status !== 200 || !read.json?.registration) throw new Error(`The registry answered ${read.status} for ${id}: ${read.json?.message ?? "no registration"}`);
    let registration = read.json.registration;
    if (registration.test === true) throw new Error("A test record gets no transcript.");
    const videoId = videoIdOf(String(registration.video?.url ?? ""));
    if (!videoId) throw new Error("The registration's video URL names no YouTube video id.");
    out.video_id = videoId;
    if (registration.knowledge?.transcript?.state === "stored" && !flag("--replace")) {
      console.log(JSON.stringify({ ...out, state: "already_stored", source: registration.knowledge.transcript.source, file: registration.knowledge.transcript.file }));
      continue;
    }
    const got = await acquire(id, videoId);
    if (got.failed) throw new Error(got.failed);
    Object.assign(out, { kept: join(keep, `${id}.txt`), reused: got.kept, ...got.receipt });
    if (flag("--acquire")) {
      console.log(JSON.stringify({ ...out, state: "acquired" }));
      continue;
    }
    const body = () => ({ action: "transcript", expected_revision: registration.revision, text: got.text, source: sourceWords(got.receipt), ...(agent ? { agent } : {}) });
    let stored = await door("POST", id, body());
    if (stored.status === 409) {
      // The registration moved between the read and the write: read it once more and write against what it is now.
      const again = await door("GET", id);
      if (again.json?.registration) registration = again.json.registration;
      stored = await door("POST", id, body());
    }
    if (stored.status !== 200) throw new Error(`The registry refused the transcript (${stored.status}): ${stored.json?.message ?? "no message"}`);
    const t = stored.json.registration.knowledge.transcript;
    console.log(JSON.stringify({ ...out, state: "stored", revision: stored.json.registration.revision, file: t.file, by: t.by, at: t.at, landing: stored.json.landing }));
  } catch (error) {
    failures += 1;
    console.log(JSON.stringify({ ...out, state: "failed", message: error instanceof Error ? error.message : String(error) }));
  }
}
process.exit(failures ? 1 : 0);
