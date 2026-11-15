/**
 * Ensuring a review holds its video's transcript (jgwill/Miadi#995).
 *
 * Processing a review needs the words of the video it reviews. Before this, only an approved `create`
 * stored captions, so a review made anywhere else (the review service's own page, a manual edit,
 * another client) never got a transcript and nothing said so. One job per review now does it:
 *
 * 1. reuse: the review service already holds one, which stays (it is read back and its digest kept);
 * 2. source: a source registered as withheld is neither read nor stored, until it is released;
 * 3. acquire: the video's spoken-language captions, then a local transcription where the host enables it
 *    when the video has none. No model service is called and nothing here costs money;
 * 4. store: one POST that never overwrites;
 * 5. readback: the stored text is read from the service and its digest compared with what was sent.
 *
 * The job is a ledger record with a receipt that each stage extends before the next call, so a
 * restart resumes from what was written. A caption track YouTube has not made yet is tried again every
 * 15 minutes for three days. A job states what failed, who can remedy it, and when it tries again.
 * It runs under the authority that already covers processing a review: a person who may contribute and
 * either holds the write tier or registered the source. No separate transcript decision exists.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { TRANSCRIPT_RETRY_MS, TRANSCRIPT_WINDOW_MS, coverage, sourceOf, type CaptionsAnswer, type FetchCaptions, type TranscriptMethod } from "./captions.js";
import { current, newRecordId, type Actor, type ConnectorRecord } from "./records.js";
import type { Ledger } from "./store.js";

export type TranscriptState = "unknown" | "absent" | "acquiring" | "stored" | "failed" | "held";

export type StageName = "requested" | "reuse_check" | "source_check" | "acquire" | "store" | "readback";
export interface JobStage {
  stage: StageName;
  status: "started" | "completed" | "waiting" | "blocked" | "failed";
  at: string;
  detail?: string;
  attempt?: number;
}

export interface JobFailure {
  code: string;
  message: string;
  remedy: string;
  /** Who can do the remedy: the host's operator, the source's owner, or no one (the job retries by itself). */
  owner: "operator" | "source_owner" | "none";
  retry: string;
}

export interface Readback {
  ok: boolean;
  sha256: string;
  chars: number;
  source: string | null;
  updated_at: string | null;
  checked_at: string;
}

export interface TranscriptJobReceipt {
  state: TranscriptState;
  /** The finer outcome: acquiring, waiting_for_captions, held_source_withheld, stored, already_present, failed. */
  phase: string;
  review_id: string;
  video_id: string;
  trigger: string;
  since: string;
  attempts: number;
  last_attempt_at?: string;
  next_attempt_at?: string;
  give_up_at?: string;
  method?: TranscriptMethod | "existing";
  source?: string;
  language?: string;
  track?: string;
  basis?: string;
  chars?: number;
  words?: number;
  sha256?: string;
  covers?: string;
  stored_at?: string;
  readback?: Readback;
  failure?: JobFailure;
  /** The approved mission a worker later ran this job under (missionAuthority), recorded with the job it joined. */
  authority?: Record<string, unknown>;
  /** How many times this window ran the host's transcription of the audio. */
  local_attempts?: number;
  stages: JobStage[];
}

export interface ServiceAnswer {
  /** 0: the service could not be asked (no token, or unreachable). */
  status: number;
  error?: string;
}
export interface ReviewTranscriptService {
  state(reviewId: string): Promise<ServiceAnswer & { has_transcript?: boolean; source?: string | null; updated_at?: string | null }>;
  read(reviewId: string): Promise<ServiceAnswer & { transcript?: string; source?: string | null; updated_at?: string | null }>;
  store(reviewId: string, transcript: string, provenance?: Provenance): Promise<ServiceAnswer & { ok: boolean }>;
}

/**
 * Where the words came from, sent with the transcript. The review service ignores it until it keeps it
 * (packages/review-service/prompts/261111-transcript-provenance.md); after that it refuses a wrong digest.
 */
export interface Provenance {
  method: string;
  language?: string;
  track?: string;
  covers?: string;
  fetched_at?: string;
  by: string;
  sha256: string;
}

/** The review service's own transcript door, as the connector's token reaches it. */
export function reviewTranscriptService(config: { reviewUrl: string; reviewToken?: string }, fetchImpl: typeof fetch = fetch): ReviewTranscriptService {
  const call = async (method: string, path: string, body?: unknown): Promise<{ status: number; json: any } | { status: 0; error: string }> => {
    if (!config.reviewToken) return { status: 0, error: "The connector host has no review service token." };
    try {
      const res = await fetchImpl(`${config.reviewUrl}${path}`, {
        method,
        redirect: "error",
        headers: { accept: "application/json", authorization: `Bearer ${config.reviewToken}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(60_000),
      });
      let json: any = null;
      try {
        json = await res.json();
      } catch {
        /* an answer without a body */
      }
      return { status: res.status, json };
    } catch (error) {
      return { status: 0, error: `The review service could not be reached: ${error instanceof Error ? error.message : String(error)}` };
    }
  };
  return {
    async state(id) {
      const r = await call("GET", `/api/reviews/${id}`);
      if (r.status !== 200) return { status: r.status, ...("error" in r ? { error: r.error } : {}) };
      return { status: 200, has_transcript: r.json?.has_transcript === true, source: r.json?.transcript_source ?? null, updated_at: r.json?.transcript_updated_at ?? null };
    },
    async read(id) {
      const r = await call("GET", `/api/reviews/${id}/transcript`);
      if (r.status !== 200) return { status: r.status, ...("error" in r ? { error: r.error } : {}) };
      return { status: 200, transcript: String(r.json?.transcript ?? ""), source: r.json?.transcript_source ?? null, updated_at: r.json?.transcript_updated_at ?? null };
    },
    async store(id, transcript, provenance) {
      // overwrite is explicit: an existing transcript is never replaced by a job.
      const r = await call("POST", `/api/reviews/${id}/transcript`, { transcript, overwrite: false, ...(provenance ? { provenance } : {}) });
      return { status: r.status, ok: r.status === 200 || r.status === 201, ...("error" in r ? { error: r.error } : {}) };
    },
  };
}

export interface TranscriptJobIo {
  ledger: Ledger<ConnectorRecord>;
  service: ReviewTranscriptService;
  /** The video's spoken-language captions. */
  captions?: FetchCaptions;
  /** A transcription of the video's audio made on this host, tried when the video has no captions. Never for a withheld source. */
  local?: FetchCaptions;
  now?: () => number;
  log?: (event: Record<string, unknown>) => void;
  /**
   * A folder every process that runs transcript jobs on this host shares (the connector service, the worker
   * script). An attempt holds `<lockDir>/<review id>` with its process id for as long as it runs, so two
   * processes never run one review's job at once, however long an attempt takes. A lock whose process is
   * gone is taken over. Without it, only this process's own attempts are known.
   */
  lockDir?: string;
  /** Told once each time a job reaches an ending (stored, held, failed), to announce it as a fact. Never fails the job. */
  outcome?: (job: ConnectorRecord, receipt: TranscriptJobReceipt) => void | Promise<unknown>;
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const clock = (io: Pick<TranscriptJobIo, "now">) => (io.now ?? Date.now)();
const iso = (ms: number) => new Date(ms).toISOString();

/** A job that waits three days keeps the last stages only, so its receipt does not grow with every retry. */
const MAX_STAGES = 24;
/** How many times one window runs this host's transcription of the audio before the job fails with what it last answered. */
export const MAX_LOCAL_ATTEMPTS = 3;
/** How long an attempt this process does not run may go without writing a stage before it counts as abandoned. */
export const STALE_MS = 5 * 60_000;

export const jobKey = (reviewId: string) => `transcript:${reviewId}`;
const requested = (at: string, detail: string): JobStage => ({ stage: "requested", status: "completed", at, detail });

/** What the ledger says of a video's source: released by its owner, withheld, or never registered. */
export function sourceStatus(records: ConnectorRecord[], videoId: string): "released" | "withheld" | "unregistered" {
  const intents = current(records).filter((r) => r.kind === "source_intent" && r.body.video_id === videoId);
  if (intents.some((r) => r.body.readiness === "withheld")) return "withheld";
  return intents.some((r) => r.body.readiness === "released_for_review") ? "released" : "unregistered";
}

export function jobOf(records: ConnectorRecord[], reviewId: string): ConnectorRecord | undefined {
  return current(records).find((r) => r.kind === "transcript_job" && r.idempotency_key === jobKey(reviewId));
}
export const receiptOf = (job: ConnectorRecord | undefined): TranscriptJobReceipt | undefined => (job?.completion_receipt as { transcript?: TranscriptJobReceipt } | undefined)?.transcript;

const STATE_OF: Record<TranscriptState, "in_progress" | "completed" | "blocked" | undefined> = { acquiring: "in_progress", stored: "completed", failed: "blocked", held: "blocked", absent: undefined, unknown: undefined };

/** Jobs running in this process, by review: a second trigger joins the first and spends nothing. */
const running = new WeakMap<object, Map<string, Promise<ConnectorRecord>>>();
const runningOf = (io: TranscriptJobIo) => {
  let m = running.get(io.ledger);
  if (!m) running.set(io.ledger, (m = new Map()));
  return m;
};

/**
 * Takes the review's lock for this process, or answers null when a live process holds it. The release removes
 * the lock only if it is still this process's.
 */
function takeLock(io: TranscriptJobIo, reviewId: string): (() => void) | null {
  if (!io.lockDir) return () => {};
  mkdirSync(io.lockDir, { recursive: true, mode: 0o700 });
  const file = join(io.lockDir, reviewId);
  const mine = `${process.pid}\n`;
  for (let tries = 0; tries < 2; tries += 1) {
    try {
      writeFileSync(file, mine, { flag: "wx", mode: 0o600 });
      return () => {
        try {
          if (readFileSync(file, "utf8") === mine) unlinkSync(file);
        } catch {
          /* already gone */
        }
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    let holder = NaN;
    try {
      holder = Number(readFileSync(file, "utf8").trim());
    } catch {
      continue; // released between the two calls: try again
    }
    if (Number.isSafeInteger(holder) && holder > 0 && processAlive(holder)) return null;
    // Its process is gone (a stop or a crash): the lock is taken over.
    try {
      unlinkSync(file);
    } catch {
      /* another taker removed it first */
    }
  }
  return null;
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function commit(io: TranscriptJobIo, job: ConnectorRecord, receipt: TranscriptJobReceipt, note?: string): ConnectorRecord {
  const before = receiptOf(job)?.state;
  const next = io.ledger.appendDurable({
    id: newRecordId("transcript_job"),
    kind: "transcript_job",
    created_at: iso(clock(io)),
    actor: { person_id: "system:miadi-connector", name: "Miadi connector", client_id: "transcript-job" },
    refs: job.refs,
    evidence_refs: [],
    supersedes: job.id,
    approval_state: "not_required",
    ...(STATE_OF[receipt.state] ? { state: STATE_OF[receipt.state] } : {}),
    ...(note ? { next_action: note } : {}),
    completion_receipt: { transcript: receipt },
    body: { decision: "transcript_job" },
  });
  io.log?.({ evt: "connector.transcript", job: job.id, review: receipt.review_id, state: receipt.state, phase: receipt.phase, attempts: receipt.attempts });
  const folded = current([...io.ledger.all()]).find((r) => r.id === job.id) ?? next;
  // An ending is announced once per arrival at it: stored, held or failed reached from another state.
  if (io.outcome && before !== receipt.state && (receipt.state === "stored" || receipt.state === "held" || receipt.state === "failed")) {
    Promise.resolve()
      .then(() => io.outcome!(folded, receipt))
      .catch((error) => io.log?.({ evt: "connector.transcript", job: job.id, outcome_error: error instanceof Error ? error.message : String(error) }));
  }
  return folded;
}

const failures = {
  blocked_permission: (status: number): JobFailure => ({
    code: "blocked_permission",
    message: `The review service refused the connector's credential (${status}).`,
    remedy: "Replace MIADI_REVIEW_TOKEN on the connector host (the one literal key in ~/.env), restart miadi-connector, then run ensure_review_transcript again. Nothing was stored.",
    owner: "operator",
    retry: "none until the credential is replaced",
  }),
  review_not_found: (): JobFailure => ({
    code: "review_not_found",
    message: "The review service has no review with this id.",
    remedy: "Check the review id against review_lookup. A review that was deleted cannot hold a transcript.",
    owner: "operator",
    retry: "none",
  }),
  no_captions: (message: string, local: boolean): JobFailure => ({
    code: "no_captions",
    message: `No transcript after three days of trying, and no model was called. Last answer: ${message}`,
    remedy: local
      ? "The video has no usable captions and local transcription did not produce words. The source owner can supply the exact transcript through request_review_operation store_transcript."
      : "The video has no usable captions. An operator can enable local transcription on the host (MIADI_TRANSCRIPT_LOCAL=faster-whisper) and run ensure_review_transcript again, or the source owner can supply the exact transcript through request_review_operation store_transcript.",
    owner: "operator",
    retry: "none scheduled; ensure_review_transcript starts a new three-day window",
  }),
  // The video has no captions and this host does not transcribe audio: the job still retries (a track can arrive late),
  // and names who can change the answer instead of saying nothing is needed.
  local_off: (message: string): JobFailure => ({
    code: "waiting_for_captions",
    message: `${message} Local transcription is off on this host, so the video's audio is not transcribed.`,
    remedy: "An operator enables local transcription on the host (MIADI_TRANSCRIPT_LOCAL=faster-whisper). The next pass then transcribes the audio.",
    owner: "operator",
    retry: "every 15 minutes",
  }),
  local_failed: (message: string, attempts: number): JobFailure => ({
    code: "local_transcription_failed",
    message: `The video has no usable captions, and this host's transcription of its audio produced no transcript in ${attempts} attempts. Last answer: ${message}`,
    remedy:
      "Read the last answer. A video past the host's limit needs MIADI_TRANSCRIPT_LOCAL_MAX_MINUTES raised, and an engine error needs the host repaired. Then run ensure_review_transcript again, or the source owner supplies the exact transcript through request_review_operation store_transcript.",
    owner: "operator",
    retry: "none scheduled; ensure_review_transcript starts a new window",
  }),
  no_provider: (): JobFailure => ({
    code: "provider_unavailable",
    message: "This connector host has no way to read captions.",
    remedy: "Start the connector with the captions reader its service wires (bin.ts), then run ensure_review_transcript again.",
    owner: "operator",
    retry: "none until the host is configured",
  }),
  readback_mismatch: (sent: string, held: string): JobFailure => ({
    code: "readback_mismatch",
    message: `The review service's transcript differs from what was sent (sent ${sent.slice(0, 12)}, held ${held.slice(0, 12)}).`,
    remedy: "Nothing was overwritten. Inspect the transcript at the review's transcript link. Replacing it needs overwrite authority on the review service, which is the v0 owner's.",
    owner: "operator",
    retry: "none",
  }),
  store_refused: (status: number): JobFailure => ({
    code: "store_refused",
    message: `The review service refused the transcript (${status}).`,
    remedy: "Read the review service's answer in the connector journal (connector.transcript lines), correct the cause, and run ensure_review_transcript again.",
    owner: "operator",
    retry: "none",
  }),
};

/** One attempt. Each stage is written before the next call, so a restart reads where it was. */
async function attempt(io: TranscriptJobIo, startJob: ConnectorRecord): Promise<ConnectorRecord> {
  let job = startJob;
  const at = () => iso(clock(io));
  let r: TranscriptJobReceipt = { ...receiptOf(job)!, stages: [...receiptOf(job)!.stages] };
  const mark = (stage: StageName, status: JobStage["status"], detail?: string): void => {
    r.stages = [...r.stages, { stage, status, at: at(), ...(detail ? { detail } : {}), attempt: r.attempts }].slice(-MAX_STAGES);
  };
  const save = (note?: string) => (job = commit(io, job, r, note));
  const fail = (failure: JobFailure, stage: StageName, note: string) => {
    mark(stage, "failed", failure.message);
    r = { ...r, state: "failed", phase: failure.code, failure };
    delete r.next_attempt_at;
    return save(note);
  };
  const wait = (code: string, message: string, stage: StageName, usedLocal = false, specific?: JobFailure) => {
    const expired = clock(io) - Date.parse(r.since) >= TRANSCRIPT_WINDOW_MS;
    if (expired) return fail(failures.no_captions(message, usedLocal), stage, "Three days passed without a transcript.");
    mark(stage, "waiting", specific?.message ?? message);
    const next = clock(io) + TRANSCRIPT_RETRY_MS;
    r = {
      ...r,
      state: "acquiring",
      phase: code,
      next_attempt_at: iso(next),
      give_up_at: iso(Date.parse(r.since) + TRANSCRIPT_WINDOW_MS),
      failure: specific
        ? { ...specific, retry: `every 15 minutes until ${iso(Date.parse(r.since) + TRANSCRIPT_WINDOW_MS)}` }
        : { code, message, remedy: "None needed: the connector tries again by itself.", owner: "none", retry: `every 15 minutes until ${iso(Date.parse(r.since) + TRANSCRIPT_WINDOW_MS)}` },
    };
    return save(`Tries again at ${r.next_attempt_at}.`);
  };

  // A new attempt starts from a clean slate of the last answer, keeping the history of stages.
  r = { ...r, state: "acquiring", phase: "acquiring", attempts: r.attempts + 1, last_attempt_at: at() };
  delete r.next_attempt_at;
  delete r.failure;
  mark("reuse_check", "started");
  save();

  // 1. Reuse: what the review service holds stays.
  const held = await io.service.state(r.review_id);
  if (held.status === 401 || held.status === 403) return fail(failures.blocked_permission(held.status), "reuse_check", "The review service credential must be replaced.");
  if (held.status === 404) return fail(failures.review_not_found(), "reuse_check", "The review is unknown to the review service.");
  if (held.status !== 200) return wait("review_service_unreachable", held.error ?? `The review service answered ${held.status}.`, "reuse_check");
  if (held.has_transcript) {
    mark("reuse_check", "completed", "The review already holds a transcript, which stays.");
    const verified = await readback(io, r, undefined);
    if (!verified.ok && verified.failure) return fail(verified.failure, "readback", "Readback of the held transcript failed.");
    r = { ...r, state: "stored", phase: "already_present", method: "existing", source: held.source ?? "held by the review service", readback: verified.readback, sha256: verified.readback?.sha256, chars: verified.readback?.chars, stored_at: held.updated_at ?? undefined };
    delete r.failure;
    mark("readback", "completed", `Read back ${verified.readback?.chars} characters, sha256 ${verified.readback?.sha256.slice(0, 12)}.`);
    return save("The review already held a transcript; it was read back and kept.");
  }
  mark("reuse_check", "completed", "The review service holds no transcript.");

  // 2. Source: a withheld source is neither read nor stored.
  const source = sourceStatus(io.ledger.all(), r.video_id);
  if (source === "withheld") {
    mark("source_check", "blocked", "The source is registered as withheld.");
    r = {
      ...r,
      state: "held",
      phase: "held_source_withheld",
      failure: {
        code: "held_source_withheld",
        message: "The source is registered as withheld, so its words are not read or stored.",
        remedy: "The source's owner releases it (register_source_intent with readiness released_for_review), or a person in the video decides on its consent link. The job resumes by itself once the source is released.",
        owner: "source_owner",
        retry: "on the next pass after the source is released",
      },
    };
    return save("Waiting for the source to be released.");
  }
  mark("source_check", "completed", source === "released" ? "The source is released for review." : "No source is registered for this video, and none is withheld.");

  // 3. Acquire: captions first, then a transcription of the audio on this host where its operator enabled it.
  if (!io.captions && !io.local) return fail(failures.no_provider(), "acquire", "The host has no captions reader.");
  mark("acquire", "started", "YouTube captions in the spoken language");
  save();
  let answer: CaptionsAnswer | undefined = io.captions ? await io.captions(r.video_id) : undefined;
  let usedLocal = false;
  // The audio is downloaded and transcribed only when the video has no usable caption track. A reader that failed or a
  // track not made yet waits and retries: a transient failure must not start sixteen minutes of work on this host.
  const captionsAbsent = !io.captions || (answer?.state === "none_yet" && answer.absent === true);
  // Every job starts from an authority that covers processing its review: the review service's review.created fact, a
  // person with the write tier or the source's registrant, or an approved mission. So a review whose video has no
  // captions gets its transcript from the audio as soon as it exists. A withheld source never reaches this point.
  if ((!answer || answer.state !== "found") && io.local && captionsAbsent) {
    r = { ...r, local_attempts: (r.local_attempts ?? 0) + 1 };
    mark("acquire", "waiting", `Captions: ${answer?.state === "none_yet" ? answer.message ?? "none yet" : "no reader"} Transcribing the audio on this host (attempt ${r.local_attempts} of ${MAX_LOCAL_ATTEMPTS}).`);
    save();
    usedLocal = true;
    answer = await io.local(r.video_id);
  }
  if (!answer || answer.state !== "found") {
    const message = answer?.message ?? "YouTube has no captions for this video yet.";
    // A transcription that keeps producing nothing ends as a failure a person reads, not as three days of retries.
    if (usedLocal && (r.local_attempts ?? 0) >= MAX_LOCAL_ATTEMPTS) return fail(failures.local_failed(message, r.local_attempts ?? MAX_LOCAL_ATTEMPTS), "acquire", "This host's transcription produced no transcript.");
    return wait("waiting_for_captions", message, "acquire", usedLocal, !usedLocal && captionsAbsent ? failures.local_off(message) : undefined);
  }
  const text = answer.text.trim();
  if (!text) return wait("waiting_for_captions", "The captions hold no words.", "acquire", usedLocal);
  mark("acquire", "completed", `${answer.words} words from ${sourceOf(answer)}, ${coverage(answer)}.`);
  r = { ...r, method: answer.method ?? "youtube_captions", source: sourceOf(answer), language: answer.language, track: answer.track, ...(answer.basis ? { basis: answer.basis } : {}), words: answer.words, covers: coverage(answer), chars: text.length, sha256: sha(text) };
  save();

  // 4. Store: one POST that never overwrites.
  mark("store", "started");
  save();
  const stored = await io.service.store(r.review_id, text, {
    method: r.method ?? "youtube_captions",
    ...(r.language ? { language: r.language } : {}),
    ...(r.track ? { track: r.track } : {}),
    ...(r.covers ? { covers: r.covers } : {}),
    ...(answer.fetched_at ? { fetched_at: answer.fetched_at } : {}),
    by: "miadi-connector",
    sha256: sha(text),
  });
  if (stored.status === 401 || stored.status === 403) return fail(failures.blocked_permission(stored.status), "store", "The review service credential must be replaced.");
  if (stored.status === 404) return fail(failures.review_not_found(), "store", "The review is unknown to the review service.");
  if (stored.status === 0 || stored.status >= 500) return wait("review_service_unreachable", stored.error ?? `The review service answered ${stored.status}.`, "store");
  if (stored.status === 409) {
    // A second writer stored one between the check and this call: that one stays, and it is read back, not replaced.
    mark("store", "completed", "The review service already held a transcript (another writer), which stays.");
    r = { ...r, phase: "already_present", method: "existing" };
  } else if (!stored.ok) return fail(failures.store_refused(stored.status), "store", `The review service refused the transcript (${stored.status}).`);
  else {
    mark("store", "completed", `The review service answered ${stored.status}.`);
    r = { ...r, stored_at: at() };
  }
  save();

  // 5. Readback: the stored text, read from the service, must hash to what was sent.
  const back = await readback(io, r, stored.status === 409 ? undefined : r.sha256);
  if (back.failure) {
    if (back.readback) r = { ...r, readback: back.readback };
    return fail(back.failure, "readback", "The transcript could not be verified.");
  }
  r = { ...r, state: "stored", phase: r.phase === "already_present" ? "already_present" : "stored", readback: back.readback };
  if (r.phase === "already_present") {
    // Another writer's words stand, so nothing this attempt read describes them.
    r = { ...r, source: back.readback?.source ?? "held by the review service", sha256: back.readback?.sha256, chars: back.readback?.chars };
    for (const k of ["words", "covers", "language", "track", "basis"] as const) delete r[k];
  }
  delete r.failure;
  delete r.next_attempt_at;
  mark("readback", "completed", `Read back ${back.readback?.chars} characters, sha256 ${back.readback?.sha256.slice(0, 12)}, matching what was sent.`);
  return save(r.phase === "already_present" ? "Another writer's transcript stays; it was read back." : "The transcript is stored and verified by readback.");
}

/** Reads the transcript from the service. With an expected digest, a different one is a failure. */
async function readback(io: TranscriptJobIo, r: TranscriptJobReceipt, expected: string | undefined): Promise<{ ok: boolean; readback?: Readback; failure?: JobFailure }> {
  const got = await io.service.read(r.review_id);
  if (got.status === 401 || got.status === 403) return { ok: false, failure: failures.blocked_permission(got.status) };
  if (got.status !== 200 || got.transcript === undefined) {
    return { ok: false, failure: { code: "readback_unavailable", message: got.error ?? `The review service answered ${got.status} when the transcript was read back.`, remedy: "Run ensure_review_transcript again; the stored transcript is read back without being stored a second time.", owner: "operator", retry: "on the next ensure_review_transcript" } };
  }
  const digest = sha(got.transcript);
  const readbackReceipt: Readback = { ok: expected === undefined || digest === expected, sha256: digest, chars: got.transcript.length, source: got.source ?? null, updated_at: got.updated_at ?? null, checked_at: iso(clock(io)) };
  if (!readbackReceipt.ok) return { ok: false, readback: readbackReceipt, failure: failures.readback_mismatch(expected!, digest) };
  return { ok: true, readback: readbackReceipt };
}

export interface EnsureInput {
  review_id: string;
  video_id: string;
  actor: Actor;
  trigger: string;
  refs?: string[];
  /** What entitles this run, recorded with the job: the approved mission a worker acts under. */
  authority?: Record<string, unknown>;
}

/**
 * Whether an approved mission entitles a worker to acquire this review's transcript: the person with the
 * write tier approved a run or a work proposal that names the review. The worker has no Miadi API tier of
 * its own, so the mission is its authority, and the job records it.
 */
export function missionAuthority(records: ConnectorRecord[], missionId: string, reviewId: string): { ok: true; authority: Record<string, unknown> } | { ok: false; reason: string } {
  const m = current(records).find((r) => r.id === missionId);
  if (!m || (m.kind !== "run_request" && m.kind !== "work_proposal")) return { ok: false, reason: `${missionId} is not a run or work proposal in this ledger.` };
  if (m.approval_state !== "approved") return { ok: false, reason: `${missionId} is ${m.approval_state ?? "not approved"}; a person approves it before anything runs under it.` };
  if (!m.refs.includes(`miadi-review:${reviewId}`)) return { ok: false, reason: `${missionId} does not name miadi-review:${reviewId}, so it does not cover this review.` };
  const receipt = (m.completion_receipt ?? {}) as { decided_by?: { name?: string }; decided_at?: string };
  return { ok: true, authority: { basis: "approved_mission", mission: m.id, version: m.version ?? 1, approved_by: receipt.decided_by?.name ?? null, approved_at: receipt.decided_at ?? null } };
}
export interface Ensured {
  job: ConnectorRecord;
  /** A trigger that met an attempt already running in this process joins it. */
  joined: boolean;
  /** Settles with the job once this attempt ends (stored, waiting for a retry, held or failed). Never rejects. */
  done: Promise<ConnectorRecord>;
}

/**
 * The explicit, idempotent operation: one job per review, one attempt at a time. A second trigger
 * while an attempt runs joins it. A stored job is only confirmed against the service. A failed or
 * held job starts a new window, because a person asking again has usually repaired the cause.
 */
export function ensureTranscript(io: TranscriptJobIo, input: EnsureInput): Ensured {
  const jobs = runningOf(io);
  const existing = jobOf(io.ledger.all(), input.review_id);
  const inFlight = jobs.get(input.review_id);
  if (inFlight && existing) return { job: existing, joined: true, done: inFlight };

  const now = clock(io);
  let job = existing;
  let prior: TranscriptJobReceipt | undefined;
  if (!job) {
    const receipt: TranscriptJobReceipt = { state: "acquiring", phase: "requested", review_id: input.review_id, video_id: input.video_id, trigger: input.trigger, since: iso(now), attempts: 0, stages: [requested(iso(now), input.trigger)] };
    job = io.ledger.appendDurable({
      id: newRecordId("transcript_job"),
      kind: "transcript_job",
      created_at: iso(now),
      actor: input.actor,
      refs: [...(input.refs ?? []), `miadi-review:${input.review_id}`, `https://youtu.be/${input.video_id}`],
      evidence_refs: [],
      idempotency_key: jobKey(input.review_id),
      approval_state: "not_required",
      state: "in_progress",
      body: { review_id: input.review_id, video_id: input.video_id, trigger: input.trigger, ...(input.authority ? { authority: input.authority } : {}) },
      completion_receipt: { transcript: receipt },
    });
  } else {
    prior = receiptOf(job)!;
    // A job an event opened records the approved mission a worker now runs it under.
    if (input.authority?.basis === "approved_mission" && prior.authority?.mission !== input.authority.mission) {
      prior = { ...prior, authority: input.authority };
      job = commit(io, job, prior);
    }
    // A person asking again starts a new window when the job failed or was held, because the cause is usually repaired.
    if (prior.state === "failed" || prior.state === "held") {
      const next: TranscriptJobReceipt = { ...prior, state: "acquiring", phase: "requested", trigger: input.trigger, since: iso(now), stages: [...prior.stages, requested(iso(now), input.trigger)].slice(-MAX_STAGES) };
      delete next.failure;
      delete next.next_attempt_at;
      delete next.local_attempts;
      job = commit(io, job, next);
    }
  }
  const start = job;
  // Another process on this host runs this review's attempt now: this trigger joins it by waiting for nothing.
  const release = takeLock(io, input.review_id);
  if (!release) return { job: start, joined: true, done: Promise.resolve(current(io.ledger.all()).find((r) => r.id === start.id) ?? start) };
  const run: Promise<ConnectorRecord> = (async () => {
    // A stored job is confirmed against the service and written again only if the service no longer holds the words.
    if (prior?.state === "stored") {
      const held = await io.service.state(input.review_id);
      if (held.status !== 200 || held.has_transcript) return start;
      const next: TranscriptJobReceipt = { ...prior, state: "acquiring", phase: "requested", trigger: input.trigger, since: iso(clock(io)), stages: [...prior.stages, requested(iso(clock(io)), `${input.trigger} (the review service no longer holds the transcript this job stored)`)].slice(-MAX_STAGES) };
      delete next.readback;
      return attempt(io, commit(io, start, next));
    }
    return attempt(io, start);
  })().catch((error) => {
    io.log?.({ evt: "connector.transcript", job: start.id, error: error instanceof Error ? error.message : String(error) });
    return current(io.ledger.all()).find((r) => r.id === start.id) ?? start;
  });
  const tracked: Promise<ConnectorRecord> = run.finally(() => {
    release();
    if (jobs.get(input.review_id) === tracked) jobs.delete(input.review_id);
  });
  jobs.set(input.review_id, tracked);
  return { job: start, joined: false, done: tracked };
}

/**
 * Jobs that need a pass: one a restart interrupted (acquiring, with no attempt running here), one whose retry time has
 * come, and one held for a withheld source that has been released since. Called when the connector starts and every 15 minutes.
 */
export async function settleTranscriptJobs(io: TranscriptJobIo, o: { resumeAll?: boolean } = {}): Promise<string[]> {
  const out: string[] = [];
  const jobs = runningOf(io);
  for (const job of current(io.ledger.all())) {
    if (job.kind !== "transcript_job") continue;
    const r = receiptOf(job);
    if (!r || jobs.has(r.review_id)) continue;
    // An attempt that is not waiting for a retry and that this process does not run is one a restart interrupted, or one
    // a worker's own process runs. At start (resumeAll) the first is certain. Later, it is resumed only once its last
    // stage is older than STALE_MS, so a worker's attempt in its own process is left alone.
    // With a lock folder, the lock says whether another process runs the attempt, so a free lock is resumed at once.
    const heartbeat = Date.parse(r.stages.at(-1)?.at ?? r.last_attempt_at ?? r.since);
    const interrupted = !r.next_attempt_at && (o.resumeAll === true || Boolean(io.lockDir) || clock(io) - heartbeat >= STALE_MS);
    const due =
      (r.state === "acquiring" && (r.next_attempt_at ? Date.parse(r.next_attempt_at) <= clock(io) : interrupted)) ||
      (r.state === "held" && sourceStatus(io.ledger.all(), r.video_id) !== "withheld");
    if (!due) continue;
    const release = takeLock(io, r.review_id);
    if (!release) continue; // another process on this host is running it
    const resumed = r.state === "held" ? { ...r, since: iso(clock(io)) } : r;
    const base = resumed === r ? job : commit(io, job, resumed);
    const run = attempt(io, base).catch(() => base);
    const tracked = run.finally(() => {
      release();
      if (jobs.get(r.review_id) === tracked) jobs.delete(r.review_id);
    });
    jobs.set(r.review_id, tracked);
    await tracked;
    out.push(job.id);
  }
  return out;
}

export interface TranscriptLinks {
  status: string;
  review: string;
  transcript_api: string;
  job?: string;
  decision: null;
}

export interface TranscriptStatus {
  state: TranscriptState;
  /** One plain sentence a person reads without any card. */
  summary: string;
  review_id: string;
  video_id: string | null;
  job?: { id: string; receipt: TranscriptJobReceipt };
  service: { reachable: boolean; has_transcript?: boolean; source?: string | null; updated_at?: string | null; error?: string };
  /** Present only when the caller asked to verify: read back from the service now, without writing. */
  verified_now?: Readback;
  links: TranscriptLinks;
}

export function summaryOf(s: Pick<TranscriptStatus, "state" | "job" | "service" | "verified_now">): string {
  const r = s.job?.receipt;
  const digest = (r?.readback?.sha256 ?? r?.sha256)?.slice(0, 12);
  switch (s.state) {
    case "stored": {
      const from = r?.method === "existing" ? `already held by the review service${r.source ? ` (${r.source})` : ""}` : `from ${r?.source ?? "the review service"}`;
      const size = r?.words ? `${r.words} words` : r?.chars ? `${r.chars} characters` : "text";
      const verified = r?.readback?.ok ? `read back from the review service and matching, sha256 ${digest}…` : s.verified_now?.ok ? `read back now, sha256 ${s.verified_now.sha256.slice(0, 12)}…` : "the connector has not read it back yet";
      return `Transcript stored: ${size} ${from}${r?.covers ? `, covering ${r.covers}` : ""}${r?.language ? `, language ${r.language}` : ""}; ${verified}. No model was called.`;
    }
    case "acquiring":
      return r?.next_attempt_at
        ? `Transcript not stored yet: ${r.failure?.message ?? "waiting"}. Attempt ${r.attempts}, next at ${r.next_attempt_at}, giving up at ${r.give_up_at}. No model is called.`
        : `Transcript acquisition is running (attempt ${r?.attempts ?? 1}, started ${r?.last_attempt_at ?? r?.since}). Ask again for its progress.`;
    case "held":
      return `Transcript held: ${r?.failure?.message ?? "the source is withheld"} ${r?.failure?.remedy ?? ""}`.trim();
    case "failed":
      return `Transcript not stored: ${r?.failure?.message ?? "the job failed"} Remedy (${r?.failure?.owner ?? "operator"}): ${r?.failure?.remedy ?? "see the job's stages"}`;
    case "absent":
      return "The review service holds no transcript for this review and no job is running. ensure_review_transcript acquires it.";
    default:
      return `The transcript's state is unknown: ${s.service.error ?? "the review service could not be asked"}.`;
  }
}

/**
 * Where a review's transcript stands, read from the review service and the ledger. It writes nothing:
 * `verify` reads the transcript back from the service and hashes it, and still records nothing.
 */
export async function transcriptStatus(io: TranscriptJobIo, input: { review_id: string; video_id?: string | null; verify?: boolean }, links: (jobId?: string) => TranscriptLinks): Promise<TranscriptStatus> {
  const job = jobOf(io.ledger.all(), input.review_id);
  const receipt = receiptOf(job);
  const held = await io.service.state(input.review_id);
  const reachable = held.status === 200;
  const service = { reachable, ...(reachable ? { has_transcript: held.has_transcript, source: held.source ?? null, updated_at: held.updated_at ?? null } : { error: held.error ?? `The review service answered ${held.status}.` }) };
  let state: TranscriptState;
  if (reachable && held.has_transcript) state = "stored";
  else if (receipt && receipt.state !== "stored") state = receipt.state;
  else if (receipt?.state === "stored" && reachable) state = "absent"; // the job stored one that the service no longer holds
  else state = reachable ? "absent" : receipt ? receipt.state : "unknown";
  let verified_now: Readback | undefined;
  if (input.verify && reachable && held.has_transcript) {
    const back = await readback(io, { review_id: input.review_id } as TranscriptJobReceipt, receipt?.state === "stored" ? receipt.sha256 : undefined);
    verified_now = back.readback;
  }
  const status: TranscriptStatus = {
    state,
    summary: "",
    review_id: input.review_id,
    video_id: input.video_id ?? receipt?.video_id ?? null,
    ...(job && receipt ? { job: { id: job.id, receipt } } : {}),
    service,
    ...(verified_now ? { verified_now } : {}),
    links: links(job?.id),
  };
  status.summary = summaryOf(status);
  return status;
}
