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
  | { state: "found"; text: string; language: string; track: string; words: number; first_ms: number; last_ms: number; duration_s?: number; fetched_at: string; kind?: CaptionKind; basis?: string; method?: TranscriptMethod; segments?: { start_ms: number; end_ms: number; text: string }[] }
  /** `absent`: the video has no usable caption track at all, as opposed to a track not made yet or a reader that failed. */
  | { state: "none_yet"; message?: string; absent?: boolean };

export type FetchCaptions = (videoId: string) => Promise<CaptionsAnswer>;

export type CaptionKind = "manual" | "automatic" | "local";
/** How the words were obtained: the uploader's or YouTube's captions, or a transcription made on this host. */
export type TranscriptMethod = "youtube_captions" | "local_transcription";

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
  /** The caption track or transcription the words came from, and why that one (jgwill/Miadi#995). */
  track?: string;
  method?: TranscriptMethod;
  basis?: string;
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
export function transcriptFromJson3(raw: string, o: { language: string; duration_s?: number; fetched_at: string; kind?: CaptionKind; engine?: string }) {
  const events: { tStartMs?: number; dDurationMs?: number; segs?: { utf8?: string }[] }[] = JSON.parse(raw).events ?? [];
  const paragraphs: { at: number; end: number; text: string }[] = [];
  let end = 0;
  let first = -1;
  let last = 0;
  for (const e of events) {
    const words = (e.segs ?? []).map((s) => s.utf8 ?? "").join("").replace(/\s+/g, " ").trim();
    if (!words) continue;
    const start = e.tStartMs ?? 0;
    const open = paragraphs[paragraphs.length - 1];
    if (!open || start - end >= PAUSE_MS || words.startsWith(">>") || open.text.length >= PARAGRAPH_CHARS) paragraphs.push({ at: start, end: start + (e.dDurationMs ?? 0), text: words });
    else open.text += ` ${words}`;
    end = Math.max(end, start + (e.dDurationMs ?? 0));
    paragraphs[paragraphs.length - 1]!.end = Math.max(paragraphs[paragraphs.length - 1]!.end, end);
    if (first < 0) first = start;
    last = end;
  }
  if (!paragraphs.length) return null;
  const covered = { first_ms: first, last_ms: last, duration_s: o.duration_s };
  const what =
    o.kind === "manual"
      ? "YouTube captions written for the video"
      : o.kind === "local"
        ? `Transcription made on this host${o.engine ? ` by ${o.engine}` : ""} from the video's audio`
        : "YouTube automatic captions";
  const header = `(${what}, language ${o.language}, uncorrected, fetched ${o.fetched_at.slice(0, 10)}. They run from ${coverage(covered)}. Names may be misheard, and a voice the ${o.kind === "local" ? "transcription" : "captions"} did not catch is absent.)`;
  const body = paragraphs.map((p) => `[${clock(p.at)}] ${p.text}`).join("\n\n");
  return {
    text: `${header}\n\n${body}\n`,
    words: paragraphs.reduce((n, p) => n + p.text.split(" ").length, 0),
    first_ms: first,
    last_ms: last,
    /** The timecoded paragraphs, for a reader that checks claims against where they were said. */
    segments: paragraphs.map((p) => ({ start_ms: p.at, end_ms: p.end, text: p.text })),
  };
}

/** What yt-dlp says of a video, from its info.json: the spoken language and the tracks YouTube lists. */
export interface CaptionInfo {
  language?: string | null;
  duration?: number;
  title?: string;
  subtitles?: Record<string, unknown>;
  automatic_captions?: Record<string, unknown>;
}

export type CaptionChoice = { track: string; language: string; kind: "manual" | "automatic"; basis: string } | { none: string };

/**
 * The one caption track that holds what the video's speaker said.
 *
 * YouTube auto-dubs a video into many languages and lists an `-orig` captions track for each dub, so
 * "any `-orig` track" can be a dub (jgwill/Miadi#995: the first one found for an English video was
 * Bengali). The spoken language is the video's own `language`. A track the uploader wrote in that
 * language comes first, then YouTube's original-language automatic track. With no stated language a
 * single `-orig` track is the answer and several are refused, never guessed.
 */
export function chooseCaptionTrack(info: CaptionInfo): CaptionChoice {
  const auto = Object.keys(info.automatic_captions ?? {});
  const manual = Object.keys(info.subtitles ?? {}).filter((k) => k !== "live_chat");
  const stated = typeof info.language === "string" ? info.language.split(/[-_]/)[0]!.toLowerCase() : "";
  if (!stated || stated === "und") {
    const orig = auto.filter((k) => k.endsWith("-orig"));
    if (orig.length === 1) return { track: orig[0]!, language: orig[0]!.slice(0, -"-orig".length), kind: "automatic", basis: "the video lists one original-language track and names no spoken language" };
    return { none: orig.length ? `The video names no spoken language and lists ${orig.length} original-language caption tracks, so none is taken for what was said.` : "The video lists no captions." };
  }
  const own = (k: string) => k.split(/[-_]/)[0]!.toLowerCase() === stated;
  const written = manual.find((k) => k.toLowerCase() === String(info.language).toLowerCase()) ?? manual.find(own);
  if (written) return { track: written, language: stated, kind: "manual", basis: `captions written for the video in its spoken language (${info.language})` };
  if (auto.includes(`${stated}-orig`)) return { track: `${stated}-orig`, language: stated, kind: "automatic", basis: `YouTube's original-language automatic track for the spoken language (${info.language})` };
  // An older listing names the original track without the suffix, and only when no track carries one.
  if (!auto.some((k) => k.endsWith("-orig")) && auto.includes(stated)) return { track: stated, language: stated, kind: "automatic", basis: `YouTube's automatic track for the spoken language (${info.language})` };
  return { none: `The video is spoken in ${info.language} and has no caption track in that language yet.` };
}

const LATIN_LANGUAGES = new Set(["en", "fr", "de", "es", "it", "pt", "nl", "sv", "da", "no", "fi", "pl", "cs", "ro", "id", "tr"]);

/** True when the words are mostly not in the script their language is written in: a wrong or dubbed track, caught before it is stored. */
export function scriptMismatch(text: string, language: string): boolean {
  if (!LATIN_LANGUAGES.has(language.split(/[-_]/)[0]!.toLowerCase())) return false;
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length < 40) return false;
  const foreign = letters.filter((c) => !/\p{Script=Latin}/u.test(c)).length;
  return foreign / letters.length > 0.2;
}

/** Runs one yt-dlp command in a directory of its own; tests inject their own. */
export type YtDlp = (args: string[], cwd: string) => Promise<void>;

const execYtDlp: YtDlp = async (args, cwd) => {
  await promisify(execFile)("uvx", ["--quiet", "yt-dlp@latest", "--ignore-config", "--js-runtimes", `node:${process.execPath}`, "--no-playlist", "--no-warnings", ...args], { cwd, timeout: 180_000, maxBuffer: 16 * 1024 * 1024 });
};

/**
 * The video's captions in the language it is spoken in, through a local yt-dlp in a directory of its own.
 * One call reads what the video lists (its spoken language and tracks), a second downloads that one track.
 */
export function makeYoutubeCaptions(ytdlp: YtDlp = execYtDlp): FetchCaptions {
  return async (videoId) => {
    if (!VIDEO_ID.test(videoId)) return { state: "none_yet", message: "Not a YouTube video id." };
    const dir = mkdtempSync(join(tmpdir(), "miadi-captions-"));
    const url = `https://youtu.be/${videoId}`;
    try {
      await ytdlp(["--skip-download", "--write-info-json", "--output", "video.%(ext)s", url], dir);
      let info: CaptionInfo;
      try {
        info = JSON.parse(readFileSync(join(dir, "video.info.json"), "utf8"));
      } catch {
        return { state: "none_yet", message: "YouTube answered without the video's description of itself." };
      }
      const choice = chooseCaptionTrack(info);
      if ("none" in choice) return { state: "none_yet", message: choice.none, absent: true };
      await ytdlp(["--skip-download", choice.kind === "manual" ? "--write-subs" : "--write-auto-subs", "--sub-langs", choice.track, "--sub-format", "json3", "--output", "video.%(ext)s", url], dir);
      const file = readdirSync(dir).find((f) => f === `video.${choice.track}.json3`);
      if (!file) return { state: "none_yet", message: `YouTube lists the ${choice.track} track but has not produced it yet.` };
      const duration_s = typeof info.duration === "number" && info.duration > 0 ? info.duration : undefined;
      const fetched_at = new Date().toISOString();
      const rendered = transcriptFromJson3(readFileSync(join(dir, file), "utf8"), { language: choice.language, fetched_at, kind: choice.kind, ...(duration_s ? { duration_s } : {}) });
      if (!rendered) return { state: "none_yet", message: "The caption track holds no words." };
      if (scriptMismatch(rendered.text, choice.language)) return { state: "none_yet", message: `The ${choice.track} track is not written in ${choice.language}, so it is not stored as what the video's speaker said.`, absent: true };
      return { state: "found", ...rendered, language: choice.language, track: choice.track, kind: choice.kind, basis: choice.basis, method: "youtube_captions", ...(duration_s ? { duration_s } : {}), fetched_at };
    } catch (error) {
      // A refusal or a timeout today may answer tomorrow, so it waits with the captions that are not there yet.
      const message = error instanceof Error ? error.message : String(error);
      return { state: "none_yet", message: message.split("\n").filter(Boolean).pop()?.slice(0, 300) ?? "yt-dlp failed" };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

export const youtubeCaptions: FetchCaptions = makeYoutubeCaptions();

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
    source: input.source ?? (supplied ? "supplied with the request" : sourceOf(answer as Extract<CaptionsAnswer, { state: "found" }>)),
    chars: text.length,
    sha256: createHash("sha256").update(text).digest("hex"),
    stored_at: new Date(now).toISOString(),
    ...(answer?.state === "found"
      ? { language: answer.language, words: answer.words, covers: coverage(answer), track: answer.track, method: answer.method ?? "youtube_captions", ...(answer.basis ? { basis: answer.basis } : {}) }
      : {}),
  };
}

/** Where found words came from, as a receipt says it. */
export function sourceOf(a: Extract<CaptionsAnswer, { state: "found" }>): string {
  return a.method === "local_transcription" ? `local transcription (${a.track})` : `YouTube captions (${a.track})`;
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
