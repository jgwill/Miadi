/**
 * A transcription made on this host, for a video whose captions are missing (jgwill/Miadi#995).
 *
 * It is the second reader a transcript job tries, after YouTube's captions, and only where the host's
 * operator enabled it (`MIADI_TRANSCRIPT_LOCAL=faster-whisper`). It downloads the video's audio, which a
 * withheld source does not allow: the job holds such a source before it reaches this reader. It calls no
 * model service and costs no money. The resources are bounded: one transcription at a time, a longest video
 * (`MIADI_TRANSCRIPT_LOCAL_MAX_MINUTES`, default 90) and a time limit.
 */
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { transcriptFromJson3, type CaptionInfo, type FetchCaptions, type YtDlp } from "./captions.js";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export interface WhisperOutput {
  language: string;
  duration?: number;
  segments: { start: number; end: number; text: string }[];
}
/** Runs the engine on one audio file. Tests inject their own; production runs faster-whisper through uv. */
export type Whisper = (audioPath: string, model: string, language: string | null) => Promise<WhisperOutput>;

// The audio is decoded by ffmpeg, not by faster-whisper's own decoder, whose `av` dependency has resolved to a
// version without the keyword it passes (open() got an unexpected keyword argument 'metadata_errors').
const SCRIPT = `
import sys, json, subprocess
import numpy as np
from faster_whisper import WhisperModel
audio_path, model, lang = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else "") or None
pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", audio_path, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], check=True, capture_output=True).stdout
audio = np.frombuffer(pcm, dtype=np.float32)
m = WhisperModel(model, device="cpu", compute_type="int8")
segments, info = m.transcribe(audio, language=lang, vad_filter=True)
out = [{"start": s.start, "end": s.end, "text": s.text} for s in segments]
print(json.dumps({"language": info.language, "duration": info.duration, "segments": out}))
`;

const execWhisper: Whisper = async (audioPath, model, language) => {
  const { stdout } = await promisify(execFile)("uv", ["run", "--no-project", "--quiet", "--with", "faster-whisper", "python", "-c", SCRIPT, audioPath, model, language ?? ""], {
    timeout: 60 * 60_000,
    maxBuffer: 128 * 1024 * 1024,
  });
  return JSON.parse(stdout.trim().split("\n").pop() ?? "{}") as WhisperOutput;
};

const execYtDlp: YtDlp = async (args, cwd) => {
  await promisify(execFile)("uvx", ["--quiet", "yt-dlp@latest", "--ignore-config", "--js-runtimes", `node:${process.execPath}`, "--no-playlist", "--no-warnings", ...args], { cwd, timeout: 600_000, maxBuffer: 16 * 1024 * 1024 });
};

export interface LocalOptions {
  model?: string;
  maxMinutes?: number;
  ytdlp?: YtDlp;
  whisper?: Whisper;
}

/** Only one transcription runs at a time on this host. */
let busy: Promise<unknown> = Promise.resolve();

export function makeLocalTranscription(o: LocalOptions = {}): FetchCaptions {
  const model = o.model ?? "base";
  const maxMinutes = o.maxMinutes ?? 90;
  const ytdlp = o.ytdlp ?? execYtDlp;
  const whisper = o.whisper ?? execWhisper;
  return (videoId) => {
    const turn = busy.then(() => transcribe(videoId));
    busy = turn.catch(() => undefined);
    return turn;
  };

  async function transcribe(videoId: string) {
    if (!VIDEO_ID.test(videoId)) return { state: "none_yet" as const, message: "Not a YouTube video id." };
    const dir = mkdtempSync(join(tmpdir(), "miadi-local-transcription-"));
    const url = `https://youtu.be/${videoId}`;
    try {
      await ytdlp(["--skip-download", "--write-info-json", "--output", "video.%(ext)s", url], dir);
      let info: CaptionInfo = {};
      try {
        info = JSON.parse(readFileSync(join(dir, "video.info.json"), "utf8"));
      } catch {
        return { state: "none_yet" as const, message: "YouTube answered without the video's description of itself, so its length is unknown." };
      }
      const minutes = typeof info.duration === "number" ? info.duration / 60 : Infinity;
      if (minutes > maxMinutes) return { state: "none_yet" as const, message: `The video runs ${Number.isFinite(minutes) ? Math.round(minutes) : "an unknown number of"} minutes, past this host's local transcription limit of ${maxMinutes}.` };
      await ytdlp(["-f", "bestaudio[ext=m4a]/bestaudio", "--output", "audio.%(ext)s", url], dir);
      const audio = readdirSync(dir).find((f) => f.startsWith("audio."));
      if (!audio) return { state: "none_yet" as const, message: "The video's audio could not be downloaded." };
      const hint = typeof info.language === "string" ? info.language.split(/[-_]/)[0]!.toLowerCase() : null;
      const out = await whisper(join(dir, audio), model, hint);
      const events = out.segments
        .filter((s) => s.text.trim())
        .map((s) => ({ tStartMs: Math.round(s.start * 1000), dDurationMs: Math.max(0, Math.round((s.end - s.start) * 1000)), segs: [{ utf8: s.text }] }));
      const fetched_at = new Date().toISOString();
      const duration_s = out.duration ?? (typeof info.duration === "number" ? info.duration : undefined);
      const rendered = transcriptFromJson3(JSON.stringify({ events }), { language: out.language, fetched_at, kind: "local", engine: `faster-whisper ${model}`, ...(duration_s ? { duration_s } : {}) });
      if (!rendered) return { state: "none_yet" as const, message: "The local transcription produced no words." };
      return {
        state: "found" as const,
        ...rendered,
        language: out.language,
        track: `faster-whisper-${model}`,
        kind: "local" as const,
        basis: `transcribed on this host from the video's audio, because YouTube had no usable captions (spoken language ${info.language ?? "not stated"})`,
        method: "local_transcription" as const,
        ...(duration_s ? { duration_s } : {}),
        fetched_at,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { state: "none_yet" as const, message: `Local transcription failed: ${message.split("\n").filter(Boolean).pop()?.slice(0, 300) ?? "unknown error"}` };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

/** The host's choice: set only when its operator enabled it. */
export function localTranscriptionFromEnv(env: NodeJS.ProcessEnv = process.env, o: Pick<LocalOptions, "ytdlp" | "whisper"> = {}): FetchCaptions | undefined {
  if (env.MIADI_TRANSCRIPT_LOCAL !== "faster-whisper") return undefined;
  const max = Number(env.MIADI_TRANSCRIPT_LOCAL_MAX_MINUTES);
  return makeLocalTranscription({ model: env.MIADI_TRANSCRIPT_LOCAL_MODEL || "base", ...(Number.isFinite(max) && max > 0 ? { maxMinutes: max } : {}), ...o });
}
