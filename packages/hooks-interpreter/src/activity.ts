import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";

import { DIGEST_LIMITS, typedLast } from "./digest";
import type { InterpreterEvent } from "./types";

/**
 * When a session was last active: the last text typed into it and the last reply its agent
 * wrote, both read from the transcript. A start, a resume, a rename and the metadata lines a
 * harness appends are not activity. After a terminal server is restored every session is
 * resumed, and a measure that counts the resume says all of them were active that day.
 * Earned 2026-11-29 on gaia: 134 sessions resumed 5.4 days earlier, 92 of them idle 7 to 39
 * days by this measure (jgwill/Miadi#1138).
 */
export type SessionActivity = {
  session_id: string;
  transcript_path: string | null;
  /** the last text typed in, by a person or a seat; machine prompts are skipped */
  typed_at: string | null;
  typed_how: string;
  /** the last main-thread reply of the agent */
  reply_at: string | null;
  /** the later of typed_at and reply_at */
  last_at: string | null;
  /** days since last_at, to a tenth; null when neither is known */
  idle_days: number | null;
  /** the last session start or resume in the capture, which is not activity */
  started_at: string | null;
};

function readTail(path: string, bytes: number): string {
  const size = statSync(path).size;
  const start = Math.max(0, size - bytes);
  const fd = openSync(path, "r");
  try {
    const buffer = Buffer.alloc(size - start);
    readSync(fd, buffer, 0, buffer.length, start);
    const text = buffer.toString("utf8");
    return start > 0 ? text.slice(text.indexOf("\n") + 1) : text;
  } finally {
    closeSync(fd);
  }
}

/** The main thread's transcript, from the last hook record that names one. */
export function transcriptOf(events: InterpreterEvent[]): string | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const payload = events[i].payload ?? {};
    const path = payload["transcript_path"];
    if (typeof path === "string" && path && !payload["agent_id"]) return path;
  }
  return null;
}

/** The time of the agent's last main-thread reply in the transcript's tail. */
export function lastReplyAt(transcriptPath: string | null, tailBytes: number = DIGEST_LIMITS.transcriptTailBytes): string | null {
  if (!transcriptPath || !existsSync(transcriptPath)) return null;
  const lines = readTail(transcriptPath, tailBytes).split("\n");
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const raw = lines[i];
    if (!raw.includes('"type":"assistant"')) continue;
    try {
      const record = JSON.parse(raw) as Record<string, unknown>;
      if (record["type"] !== "assistant" || record["isSidechain"]) continue;
      if (typeof record["timestamp"] === "string") return record["timestamp"];
    } catch {
      continue;
    }
  }
  return null;
}

export function activityOf(sessionId: string, events: InterpreterEvent[], now: number = Date.now(), transcript: string | null = transcriptOf(events)): SessionActivity {
  // A transcript can end with megabytes of metadata lines. When the usual tail holds neither
  // a typed turn nor a reply, read eight times as much before saying unknown.
  let tail = DIGEST_LIMITS.transcriptTailBytes;
  let typed = typedLast(transcript, tail);
  let reply = lastReplyAt(transcript, tail);
  if (!typed.at && !reply && transcript && existsSync(/*turbopackIgnore: true*/ transcript) && statSync(/*turbopackIgnore: true*/ transcript).size > tail) {
    tail *= 8;
    typed = typedLast(transcript, tail);
    reply = lastReplyAt(transcript, tail);
  }
  const last = [typed.at, reply].filter((t): t is string => !!t).sort().pop() ?? null;
  let started: string | null = null;
  for (const e of events) {
    const start = e.canonical_event === "session.start" || (e.native_event === "terminal_binding" && e.payload?.["event"] === "session.start");
    if (start && e.at && (!started || e.at > started)) started = e.at;
  }
  return {
    session_id: sessionId,
    transcript_path: transcript,
    typed_at: typed.at,
    typed_how: typed.how,
    reply_at: reply,
    last_at: last,
    idle_days: last ? Math.round((now - Date.parse(last)) / 8640000) / 10 : null,
    started_at: started
  };
}

export function renderActivity(a: SessionActivity): string {
  const idle = a.idle_days == null ? "unknown" : `${a.idle_days}d`;
  return `${a.session_id}  idle ${idle}  typed ${a.typed_at ?? "-"}  reply ${a.reply_at ?? "-"}${a.started_at ? `  started ${a.started_at} (not activity)` : ""}`;
}
