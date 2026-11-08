/**
 * The transcript of a reviewed video, taken from the video's own YouTube captions.
 *
 * Guillaume, 2026-11-06: "when this gets triggered and I approve it, the actual transcript of the
 * video will be available ... And I don't want us to call the API for Gemini to do it because it
 * costs too much." So an approved `create` reads the captions with a local yt-dlp and stores them.
 * Nothing here calls a model, and `store` is never sent an empty transcript, because the review
 * service answers an empty one by asking Gemini (`POST /api/reviews/:id/transcript`).
 *
 * YouTube gives a video its address before its captions exist (Episode 550, thread beat 01f2e53e),
 * so a transcript that cannot be stored yet stays in the request's receipt and is tried again.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
/** A silence this long, or a paragraph this long, starts the next timestamped paragraph. */
const PAUSE_MS = 3000;
const PARAGRAPH_CHARS = 900;

export const TRANSCRIPT_RETRY_MS = 15 * 60_000;
export const TRANSCRIPT_WINDOW_MS = 72 * 3_600_000;

export type CaptionsAnswer =
  | { state: "found"; text: string; language: string; track: string; words: number; first_ms: number; last_ms: number; duration_s?: number; fetched_at: string }
  | { state: "none_yet"; message?: string };

export type FetchCaptions = (videoId: string) => Promise<CaptionsAnswer>;

export interface TranscriptReceipt {
  outcome: "stored" | "already_present" | "waiting_for_captions" | "held_source_withheld" | "no_captions" | "no_review";
  video_id: string;
  review_id?: string;
  since: string;
  source?: string;
  language?: string;
  chars?: number;
  words?: number;
  sha256?: string;
  covers?: string;
  stored_at?: string;
  message?: string;
}

export interface TranscriptIo {
  withheld: (videoId: string) => boolean;
  captions: FetchCaptions;
  store: (reviewId: string, transcript: string) => Promise<{ status: number; ok: boolean }>;
  now?: () => number;
}

function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${String(m).padStart(2, "0")}:${s}`;
}

/** The covered range in words a person reads: "00:02 to 33:03 of 62:38". */
export function coverage(a: { first_ms: number; last_ms: number; duration_s?: number }): string {
  return `${clock(a.first_ms)} to ${clock(a.last_ms)}${a.duration_s ? ` of ${clock(a.duration_s * 1000)}` : ""}`;
}

/**
 * YouTube's json3 captions as the plain `[mm:ss] text` paragraphs the review service parses into turns.
 * The words stay as YouTube wrote them. The first line says what they are. Null when they hold no words.
 */
export function transcriptFromJson3(raw: string, o: { language: string; duration_s?: number; fetched_at: string }) {
  const events: { tStartMs?: number; dDurationMs?: number; segs?: { utf8?: string }[] }[] = JSON.parse(raw).events ?? [];
  const paragraphs: { at: number; text: string }[] = [];
  let end = 0;
  let first = -1;
  let last = 0;
  for (const e of events) {
    const words = (e.segs ?? []).map((s) => s.utf8 ?? "").join("").replace(/\s+/g, " ").trim();
    if (!words) continue;
    const start = e.tStartMs ?? 0;
    const open = paragraphs[paragraphs.length - 1];
    if (!open || start - end >= PAUSE_MS || words.startsWith(">>") || open.text.length >= PARAGRAPH_CHARS) paragraphs.push({ at: start, text: words });
    else open.text += ` ${words}`;
    end = Math.max(end, start + (e.dDurationMs ?? 0));
    if (first < 0) first = start;
    last = end;
  }
  if (!paragraphs.length) return null;
  const covered = { first_ms: first, last_ms: last, duration_s: o.duration_s };
  const header = `(YouTube automatic captions, language ${o.language}, uncorrected, fetched ${o.fetched_at.slice(0, 10)}. They run from ${coverage(covered)}. Names may be misheard, and a voice the captions did not catch is absent.)`;
  const body = paragraphs.map((p) => `[${clock(p.at)}] ${p.text}`).join("\n\n");
  return { text: `${header}\n\n${body}\n`, words: paragraphs.reduce((n, p) => n + p.text.split(" ").length, 0), first_ms: first, last_ms: last };
}

const run = promisify(execFile);

/** The video's original-language automatic captions, through a local yt-dlp in a directory of its own. */
export const youtubeCaptions: FetchCaptions = async (videoId) => {
  if (!VIDEO_ID.test(videoId)) return { state: "none_yet", message: "Not a YouTube video id." };
  const dir = mkdtempSync(join(tmpdir(), "miadi-captions-"));
  try {
    await run(
      "uvx",
      [
        "--quiet",
        "yt-dlp@latest",
        "--ignore-config",
        "--js-runtimes",
        `node:${process.execPath}`,
        "--skip-download",
        "--no-playlist",
        "--no-warnings",
        "--write-auto-subs",
        "--sub-langs",
        ".*-orig",
        "--sub-format",
        "json3",
        "--write-info-json",
        "--output",
        "video.%(ext)s",
        `https://youtu.be/${videoId}`,
      ],
      { cwd: dir, timeout: 180_000, maxBuffer: 16 * 1024 * 1024 },
    );
    const file = readdirSync(dir).find((f) => /^video\.[\w-]+-orig\.json3$/.test(f));
    if (!file) return { state: "none_yet" };
    const track = file.slice("video.".length, -".json3".length);
    const language = track.slice(0, -"-orig".length);
    let duration_s: number | undefined;
    try {
      const d = JSON.parse(readFileSync(join(dir, "video.info.json"), "utf8")).duration;
      if (typeof d === "number" && d > 0) duration_s = d;
    } catch {
      /* the length is only said when it is known */
    }
    const fetched_at = new Date().toISOString();
    const rendered = transcriptFromJson3(readFileSync(join(dir, file), "utf8"), { language, fetched_at, ...(duration_s ? { duration_s } : {}) });
    if (!rendered) return { state: "none_yet", message: "The caption track holds no words." };
    return { state: "found", ...rendered, language, track, ...(duration_s ? { duration_s } : {}), fetched_at };
  } catch (error) {
    // A refusal or a timeout today may answer tomorrow, so it waits with the captions that are not there yet.
    const message = error instanceof Error ? error.message : String(error);
    return { state: "none_yet", message: message.split("\n").filter(Boolean).pop()?.slice(0, 300) ?? "yt-dlp failed" };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

/**
 * One attempt at the transcript of a created review. A source its owner registered as withheld is
 * neither read nor stored until it is released: the transcript the service holds is public.
 */
export async function transcriptStep(
  input: { video_id: string; review_id: string | null; since: string; supplied?: string; source?: string },
  io: TranscriptIo,
): Promise<TranscriptReceipt> {
  const { video_id, since } = input;
  const review_id = input.review_id ?? undefined;
  const base = { video_id, since, ...(review_id ? { review_id } : {}) };
  if (!review_id) return { ...base, outcome: "no_review", message: "The review service left no review for this video, so nothing holds a transcript. Running the request again retries it." };
  if (io.withheld(video_id)) {
    return { ...base, outcome: "held_source_withheld", message: "The source is registered as withheld. The transcript is stored once the source is released." };
  }
  const now = (io.now ?? Date.now)();
  const expired = now - Date.parse(since) >= TRANSCRIPT_WINDOW_MS;
  const waiting = (message: string): TranscriptReceipt =>
    expired ? { ...base, outcome: "no_captions", message: `No transcript after three days of trying, and no model was called. Last answer: ${message}` } : { ...base, outcome: "waiting_for_captions", message };

  const supplied = input.supplied?.trim();
  const answer = supplied ? undefined : await io.captions(video_id);
  if (answer && answer.state !== "found") return waiting(answer.message ?? "YouTube has no captions for this video yet.");
  const text = (supplied ?? (answer as Extract<CaptionsAnswer, { state: "found" }>).text).trim();
  if (!text) return waiting("The captions hold no words.");

  let stored: { status: number; ok: boolean };
  try {
    stored = await io.store(review_id, text);
  } catch (error) {
    return waiting(`The review service could not be reached: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (stored.status === 409) return { ...base, outcome: "already_present", message: "The review already holds a transcript, which stays." };
  if (!stored.ok) return waiting(`The review service answered ${stored.status}.`);
  return {
    ...base,
    outcome: "stored",
    source: input.source ?? (supplied ? "supplied with the request" : `YouTube captions (${(answer as Extract<CaptionsAnswer, { state: "found" }>).track})`),
    chars: text.length,
    sha256: createHash("sha256").update(text).digest("hex"),
    stored_at: new Date(now).toISOString(),
    ...(answer?.state === "found" ? { language: answer.language, words: answer.words, covers: coverage(answer) } : {}),
  };
}

/** What a transcript receipt says on a request's card and approval page. */
export function transcriptLines(transcript: unknown): string[] {
  const t = transcript as TranscriptReceipt | undefined;
  switch (t?.outcome) {
    case "stored":
      return [`Transcript: stored from ${t.source}${t.words ? `, ${t.words} words, ${t.covers}` : ""}. No model was called for it.`];
    case "already_present":
      return ["Transcript: the review already held one, which stays."];
    case "waiting_for_captions":
      return [`Transcript: not stored yet. ${t.message ?? ""} It is tried again every 15 minutes for three days, with no model call.`.trim()];
    case "held_source_withheld":
      return ["Transcript: held. The source is registered as withheld, and the transcript is stored once the source is released."];
    case "no_captions":
    case "no_review":
      return [`Transcript: not stored. ${t.message ?? ""}`.trim()];
    default:
      return [];
  }
}
