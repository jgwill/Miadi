// Session reader — raw, heterogeneous, un-enveloped JSONL in, typed
// InterpreterEvent out.
//
// WHAT IS REALLY ON DISK (measured 2026-08-15, /src/_sessiondata, 4,169 dirs):
//
//   claude   _claude_<Event>.jsonl   keys: cwd, hook_event_name, permission_mode,
//                                    prompt_id, session_id, tool_input, tool_name,
//                                    tool_use_id, transcript_path
//                                    NO captured_at, NO captured_by, NO trace_id.
//   codex    _codex_<Event>.jsonl    same plus model, turn_id, captured_at, captured_by
//   gemini   _gemini_<Event>.jsonl   plus timestamp (ISO-Z) AND captured_at (local offset)
//   hermes   _hermes_<event>.jsonl   keys: hook_event_name, tool_name, tool_input,
//                                    session_id, cwd, extra, captured_at, captured_by
//   openclaw _openclaw_<x>.jsonl     NO hook_event_name at all: type + action +
//                                    sessionKey + timestamp + context
//
// So a reader that requires `HookEventEnvelope` reads nothing that exists. This
// one normalises instead, and reports what it could not claim rather than
// hiding it.
//
// Four tolerances this reader had to grow, each paid for by a real file:
//   1. Pretty-printed JSON inside a `.jsonl` file. `_claude_CorrectiveFeedback.jsonl`
//      is multi-line objects — 26 lines, 2 records. Line-by-line parsing reads zero.
//   2. Aggregate ledgers. `_<agent>_hooks_all.jsonl` is a superset of every other
//      file in the directory (verified: all 64 pre_tool_use + 64 post_tool_use +
//      user_prompt_submit + corrective_feedback + session_start records of one
//      hermes session appear inside its hooks_all). Read by default = double count.
//   3. Alias files. `_codex_UserPromptSubmit.jsonl` and `_codex_user_inputs.jsonl`
//      hold byte-identical record sets; so do `_gemini_SessionStart.jsonl` /
//      `_gemini_session_starts.jsonl` and `_claude_AssistantResponse.jsonl` /
//      `_claude_Stop.jsonl`. Content dedupe collapses them.
//   4. Derived ledgers whose records carry the ORIGINAL native event name.
//      `_hermes_corrective_feedback.jsonl` records say `hook_event_name:
//      "pre_llm_call"` — which maps to prompt.submit. The filename is the only
//      thing that knows it is corrective feedback, so for that documented set of
//      filenames the file stem wins over the record.
//   5. Two records on one line, `…}{"session_id"…`. The kit's line writer appended a record and
//      its newline in two writes, and hooks fired at once by the parallel calls of a Code Mode
//      script interleaved them (9 of 416 PreToolUse lines of session 3623a66e, 2026-11-28,
//      jgwill/Miadi#1113). Such a line read as the start of a pretty-printed record, and every
//      line after it was swallowed into that accumulation: 63 of 416 records were read. A glued
//      line is split at its top-level boundaries, and an accumulation ends at the next line that
//      is a whole record at column 0.

import { createHash } from "node:crypto";
import { closeSync, createReadStream, existsSync, openSync, readdirSync, readSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { createInterface } from "node:readline";

import {
  AGENT_KINDS,
  isCanonicalEvent,
  stableStringify,
  toCanonicalEvent,
  type AgentKind,
  type CanonicalEvent
} from "@miadi/hooks-core";

import {
  INTERPRETER_AGENTS,
  type EventOrdering,
  type InterpreterAgent,
  type InterpreterEvent,
  type MappingSource,
  type ReadReport,
  type SessionRead,
  type SkippedFile,
  type TimeSource
} from "./types";

// Matches hooks-core's own CLI default (src/cli.ts). On this host /src is a
// symlink to /a/src, so both spellings reach the same inode.
export const DEFAULT_SESSIONDATA_ROOT = "/src/_sessiondata";

/**
 * The interpreter's OWN fallback map — deliberately not in hooks-core.
 *
 * hooks-core omits synthetic ledger events from NATIVE_EVENT_MAP on purpose
 * ("derived by dedicated hooks, not dispatched as native events" — events.ts).
 * They exist on disk anyway, and `feedback.corrective` is one of the five events
 * the Interpreter contract requires, so the interpreter claims them here rather
 * than pretending hooks-core already did.
 */
export const FALLBACK_EVENT_MAP: Record<string, CanonicalEvent> = {
  // synthetic ledger events, every agent's spelling
  CorrectiveFeedback: "feedback.corrective",
  corrective_feedback: "feedback.corrective",
  AcceptedRedirection: "approval.accepted_redirection",
  accepted_redirection: "approval.accepted_redirection",
  // hermes native names present on disk but absent from NATIVE_EVENT_MAP.hermes
  permission_request: "approval.request",
  subagent_start: "subagent.start",
  on_error: "error.occurred",
  // openclaw — the agent kind hooks-core v0.5.0 does not have. Native name is
  // synthesised as `${type}_${action}` because openclaw writes no hook_event_name.
  message_received: "prompt.submit",
  message_sent: "assistant.stop",
  gateway_startup: "session.start",
  gateway_shutdown: "session.end",
  session_compact_before: "context.pre_compact",
  command_new: "notification"
};

/**
 * Filenames whose stem declares the event regardless of what the records say.
 * Only synthetic ledgers written by a dedicated hook belong here — see tolerance
 * 4 above. Everything else lets the record win.
 */
export const SYNTHETIC_LEDGER_STEMS: Record<string, CanonicalEvent> = {
  CorrectiveFeedback: "feedback.corrective",
  corrective_feedback: "feedback.corrective",
  AcceptedRedirection: "approval.accepted_redirection",
  accepted_redirection: "approval.accepted_redirection"
};

/**
 * Ledgers the session-observability capture keeps beside the hook stream, by file stem.
 * Their records are not hook events: each is read by the projection for what it is.
 *
 *   terminal_binding  `_terminal_binding.jsonl`: one line per session start, end, rename
 *                     or observation, with the pane, team and episode at that moment
 *                     (jgwill/miadi-orchestration-kit#56). The same lines as the root's
 *                     data/terminal_bindings.jsonl, for this session only.
 *   files_written     `_claude_files_written.jsonl`: one line per file a tool call
 *                     created, changed or moved, with its copy under written/
 *                     (jgwill/miadi-orchestration-kit#82, kit 0.1.11).
 *   publications      `_claude_publications.jsonl`: one line per Artifact page, GitHub
 *                     issue, comment or pull request, commit, push or npm release
 *                     (kit 0.1.12).
 *   memory            `_claude_memory.jsonl`: one line per memory file Claude wrote under
 *                     <config>/projects/<key>/memory/, with its frontmatter fields
 *                     (jgwill/miadi-orchestration-kit#111, kit 0.1.25). Read since 0.9.0.
 *   plans             `_codex_plans.jsonl`: one line per plan a Codex session proposed in Plan
 *                     Mode, with its file under plans/ (kit codex 0.1.4, jgwill/miadi-orchestration-kit#98).
 *                     Codex holds such a plan as its own rollout item and calls no plan tool,
 *                     so this ledger is its only trace in the capture. Read since 0.12.0.
 *   images            `_claude_images.jsonl`: one line per image a person attached to a prompt,
 *                     kept under images/<prompt_id>/ with the prompt's id (kit 0.1.50). The
 *                     prompt's hook record holds its text only. Read since 0.13.0.
 *   todos             `_claude_todos.jsonl`, `_codex_todos.jsonl`: one line per call of a TODO
 *                     tool (TaskCreate, TaskUpdate, TaskList, TaskGet, TodoWrite; Codex
 *                     update_plan), normalized (claude kit 0.1.64, codex kit 0.1.10). Folded by
 *                     todos.ts into each list's evolution. Read since 0.17.0.
 *
 * Before 0.5.0 they were read as hook records nobody claimed and counted in
 * `unmapped_native_events`.
 */
export const SIDE_LEDGER_STEMS: ReadonlySet<string> = new Set([
  "terminal_binding",
  "files_written",
  "publications",
  "memory",
  "plans",
  "images",
  "todos"
]);

/**
 * Tool names that mean "an intention was surfaced before it became code". Codex's update_plan
 * left this list in 0.17.0: it is the session's TODO checklist, read by todos.ts.
 */
export const PLAN_TOOL_NAMES: readonly string[] = [
  "ExitPlanMode",
  "exit_plan_mode"
] as const;

export type ReadSessionOptions = {
  /** sessiondata root. Default: $MIADI_SESSIONDATA_ROOT or /src/_sessiondata. */
  root?: string;
  /** Collapse byte-identical records written to two ledgers. Default true. */
  dedupe?: boolean;
  /** Read `_<agent>_hooks_all.jsonl` too. Default false — it is a superset. */
  includeAggregateLedgers?: boolean;
  /** Read `_transcript_final.jsonl`. Default false — replica of progressive. */
  includeTranscripts?: boolean;
  /** Stop reading a file past this many bytes and mark it truncated. Default 64 MiB. */
  maxBytesPerFile?: number;
  /** Give up accumulating a pretty-printed record after this many lines. Default 2000. */
  maxPendingLines?: number;
  /**
   * Keep a one-line record only when its raw line passes, tested before the line is
   * parsed, with the stem of the ledger it is in. A reader that wants a few records of a
   * large ledger (`search`) parses only those. A pretty-printed record is always parsed.
   * What it skips is counted in `report.filtered_out`. Since 0.11.0.
   */
  lineFilter?: (line: string, stem: string) => boolean;
  /**
   * Read only the files that pass, by name and stem. The rest are listed in `files_skipped`
   * with the reason. Since 0.11.0.
   */
  fileFilter?: (name: string, stem: string) => boolean;
};

const DEFAULT_MAX_BYTES = 64 * 1024 * 1024;
const DEFAULT_MAX_PENDING = 2000;

const AGENT_SET = new Set<string>(INTERPRETER_AGENTS);
const CORE_AGENT_SET = new Set<string>(AGENT_KINDS);

/** Files that are indexes across sessions, not this session's stream. */
const CROSS_SESSION_FILES = new Set([
  "session_index.jsonl",
  "sessions.jsonl",
  "session_starts_all.jsonl",
  "gemini_session_starts_all.jsonl",
  "codex_session_starts_all.jsonl",
  "hermes_hooks_all.jsonl"
]);

export function resolveSessionDir(idOrDir: string, root?: string): string {
  const base = root ?? process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  if (idOrDir.includes("/") || isAbsolute(idOrDir)) return resolve(idOrDir);
  return join(base, idOrDir);
}

/** `_claude_PreToolUse.jsonl` → { agent: "claude", stem: "PreToolUse" }. */
export function parseSessionFileName(file: string): {
  agent: InterpreterAgent | null;
  stem: string;
} {
  const name = basename(file).replace(/\.jsonl$/i, "");
  const m = /^_([a-z]+)_(.+)$/.exec(name);
  if (m && AGENT_SET.has(m[1])) {
    return { agent: m[1] as InterpreterAgent, stem: m[2] };
  }
  return { agent: null, stem: name.replace(/^_/, "") };
}

/** Why the reader leaves a file of a session directory unread, or null when it reads it. Exported since 0.11.0. */
export function readerSkipReason(
  name: string,
  opts: Required<Pick<ReadSessionOptions, "includeAggregateLedgers" | "includeTranscripts">>
): string | null {
  if (!name.endsWith(".jsonl")) return "not a .jsonl file";
  if (name.startsWith("last_")) return "tail snapshot; duplicates the last record of its ledger";
  if (CROSS_SESSION_FILES.has(name)) return "cross-session index, not this session's stream";
  if (!opts.includeAggregateLedgers && /_hooks_all\.jsonl$/.test(name)) {
    return "aggregate ledger; superset of the per-event files (includeAggregateLedgers to read)";
  }
  if (!opts.includeAggregateLedgers && /^openclaw_events_all\.jsonl$/.test(name)) {
    return "aggregate ledger; superset of the per-event files (includeAggregateLedgers to read)";
  }
  if (/_transcript_latest\.jsonl$/.test(name)) return "pointer file duplicating the transcript";
  if (!opts.includeTranscripts && /^_?transcript(_final)?\.jsonl$/.test(name)) {
    return "full transcript replica, not a hook stream (includeTranscripts to read)";
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Native event name, in the order of decreasing trustworthiness. */
function deriveNativeEvent(
  record: Record<string, unknown>,
  stem: string,
  agent: InterpreterAgent
): string | null {
  const declared = str(record["hook_event_name"]);
  if (declared) return declared;
  if (agent === "openclaw") {
    const type = str(record["type"]);
    const action = str(record["action"]);
    if (type && action) return `${type}_${action}`;
    if (type) return type;
  }
  // Transcript-shaped records (`_responses_progressive.jsonl`) carry `type`
  // (assistant | user | system) and no hook name. Prefixed so they can never be
  // confused with a real native event.
  const type = str(record["type"]);
  if (type) return `progressive:${type}`;
  return stem || null;
}

function mapCanonical(
  agent: InterpreterAgent,
  nativeEvent: string | null,
  stem: string
): { canonical: CanonicalEvent | null; source: MappingSource } {
  if (SIDE_LEDGER_STEMS.has(stem)) return { canonical: null, source: "side_ledger" };
  const stemOverride = SYNTHETIC_LEDGER_STEMS[stem];
  if (stemOverride) return { canonical: stemOverride, source: "file_stem" };
  if (!nativeEvent) return { canonical: null, source: "unmapped" };
  if (CORE_AGENT_SET.has(agent)) {
    const mapped = toCanonicalEvent(agent as AgentKind, nativeEvent);
    if (mapped) return { canonical: mapped, source: "record_native" };
  }
  const fallback = FALLBACK_EVENT_MAP[nativeEvent];
  if (fallback) return { canonical: fallback, source: "fallback" };
  // A producer may already speak canonical (the gateway path does).
  if (isCanonicalEvent(nativeEvent)) {
    return { canonical: nativeEvent, source: "record_native" };
  }
  return { canonical: null, source: "unmapped" };
}

function deriveTime(
  record: Record<string, unknown>,
  fileMtime: string,
  side = false
): { at: string | null; source: TimeSource; inferred: boolean } {
  // The binding line stamps its records `at`; only side ledgers are read for that key.
  const sideAt = side ? str(record["at"]) : null;
  if (sideAt) return { at: sideAt, source: "record_field", inferred: false };
  const capturedAt = str(record["captured_at"]);
  if (capturedAt) return { at: capturedAt, source: "captured_at", inferred: false };
  const timestamp = str(record["timestamp"]);
  if (timestamp) return { at: timestamp, source: "timestamp", inferred: false };
  for (const key of ["launched_at", "completed_at", "created_at", "time"]) {
    const value = str(record[key]);
    if (value) return { at: value, source: "record_field", inferred: false };
  }
  // Nothing in the record. The file's mtime is a true UPPER BOUND — the record
  // was written no later than the last write to its file — and nothing more.
  return { at: fileMtime, source: "inferred_file_mtime", inferred: true };
}

/**
 * Tolerant record stream over one file.
 *
 * Never throws on a bad line: a line that is not JSON either starts a
 * pretty-printed accumulation or is counted as malformed and dropped.
 */
async function* streamRecords(
  file: string,
  maxBytes: number,
  maxPendingLines: number,
  counters: { lines: number; malformed: number; multiline: number; glued: number; filtered: number; truncated: boolean },
  keep?: (line: string) => boolean
): AsyncGenerator<{ record: Record<string, unknown>; line: number }> {
  const stream = createReadStream(file, { encoding: "utf8" });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });

  let bytes = 0;
  let lineNo = 0;
  let pending: string[] = [];
  let pendingStart = 0;

  try {
    for await (const raw of rl) {
      lineNo += 1;
      counters.lines += 1;
      bytes += Buffer.byteLength(raw, "utf8") + 1;
      if (bytes > maxBytes) {
        counters.truncated = true;
        break;
      }

      const trimmed = raw.trim();

      if (pending.length === 0) {
        if (trimmed.length === 0) continue;
        // A whole object on one line is a record or a malformed line, never the start of a
        // pretty-printed one, so the filter can drop it unparsed.
        if (keep && trimmed.length > 1 && trimmed.startsWith("{") && trimmed.endsWith("}") && !keep(trimmed)) {
          counters.filtered += 1;
          continue;
        }
        const single = tryParse(trimmed);
        if (single) {
          yield { record: single, line: lineNo };
          continue;
        }
        const glued = splitGlued(trimmed);
        if (glued) {
          counters.glued += glued.length;
          for (const record of glued) yield { record, line: lineNo };
          continue;
        }
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
          pending = [raw];
          pendingStart = lineNo;
          continue;
        }
        counters.malformed += 1;
        continue;
      }

      // A whole record at column 0 is a line of its own: the accumulation before it was malformed.
      // A pretty-printed record's inner lines are indented.
      if (raw.startsWith("{") && raw.trimEnd().endsWith("}")) {
        const own = tryParse(trimmed) ?? null;
        const pieces = own ? [own] : splitGlued(trimmed);
        if (pieces) {
          counters.malformed += pending.length;
          pending = [];
          if (!own) counters.glued += pieces.length;
          for (const record of pieces) yield { record, line: lineNo };
          continue;
        }
      }
      pending.push(raw);
      const joined = tryParse(pending.join("\n"));
      if (joined) {
        counters.multiline += 1;
        const at = pendingStart;
        pending = [];
        yield { record: joined, line: at };
        continue;
      }
      if (pending.length >= maxPendingLines) {
        counters.malformed += pending.length;
        pending = [];
      }
    }
  } finally {
    rl.close();
    stream.destroy();
  }

  if (pending.length > 0) counters.malformed += pending.length;
}

/**
 * The records of a line that holds several JSON objects written one after the other, split at
 * the top-level `}{` boundaries (strings and escapes respected), or null when the line is not
 * that: one piece, or a piece that does not parse.
 */
export function splitGlued(text: string): Record<string, unknown>[] | null {
  if (!text.startsWith("{") || !text.includes("}{")) return null;
  const pieces: string[] = [];
  let depth = 0;
  let inString = false;
  let escaped = false;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") depth += 1;
    else if (ch === "}" || ch === "]") {
      depth -= 1;
      if (depth === 0) {
        pieces.push(text.slice(start, i + 1));
        start = i + 1;
        while (start < text.length && /\s/.test(text[start])) start += 1;
        i = start - 1;
      }
    }
  }
  if (start < text.length || pieces.length < 2) return null;
  const records = pieces.map(tryParse);
  return records.every((r): r is Record<string, unknown> => r !== null) ? records : null;
}

function tryParse(text: string): Record<string, unknown> | null {
  try {
    return asRecord(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * Read one session's whole stream.
 *
 * @param idOrDir a session id (joined onto the root) or a path to a session dir.
 */
export async function readSession(
  idOrDir: string,
  options: ReadSessionOptions = {}
): Promise<SessionRead> {
  const sessionDir = resolveSessionDir(idOrDir, options.root);
  const dedupe = options.dedupe !== false;
  const includeAggregateLedgers = options.includeAggregateLedgers === true;
  const includeTranscripts = options.includeTranscripts === true;
  const maxBytes = options.maxBytesPerFile ?? DEFAULT_MAX_BYTES;
  const maxPendingLines = options.maxPendingLines ?? DEFAULT_MAX_PENDING;

  const fallbackSessionId = basename(sessionDir);
  const report: ReadReport = {
    session_id: fallbackSessionId,
    session_dir: sessionDir,
    files_read: [],
    files_skipped: [],
    lines_seen: 0,
    records_parsed: 0,
    malformed_skipped: 0,
    multiline_recovered: 0,
    duplicates_collapsed: 0,
    truncated_files: [],
    unmapped_native_events: {},
    side_ledgers: {},
    agents: [],
    ordering: "file-append-order"
  };

  if (!existsSync(/*turbopackIgnore: true*/ sessionDir)) {
    return { events: [], report };
  }

  const entries = readdirSync(/*turbopackIgnore: true*/ sessionDir, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .sort();

  const candidates: string[] = [];
  const skipped: SkippedFile[] = [];
  for (const name of entries) {
    const reason =
      readerSkipReason(name, { includeAggregateLedgers, includeTranscripts }) ??
      (options.fileFilter && !options.fileFilter(name, parseSessionFileName(name).stem) ? "left out by the caller's file filter" : null);
    if (reason) {
      if (name.endsWith(".jsonl")) skipped.push({ file: name, reason });
      continue;
    }
    candidates.push(name);
  }
  report.files_skipped = skipped;

  // Agent attribution for unprefixed files (`_responses_progressive.jsonl`).
  // Measured: 1,993 sessions hold that file and 88 of them have no `_claude_*`
  // sibling, so "the dominant prefixed agent, else claude" is a heuristic and is
  // flagged as inferred on every event it produces.
  const prefixCounts = new Map<InterpreterAgent, number>();
  for (const name of candidates) {
    const { agent } = parseSessionFileName(name);
    if (agent) prefixCounts.set(agent, (prefixCounts.get(agent) ?? 0) + 1);
  }
  let dominantAgent: InterpreterAgent = "claude";
  let best = -1;
  for (const [agent, count] of prefixCounts) {
    if (count > best) {
      best = count;
      dominantAgent = agent;
    }
  }

  const events: InterpreterEvent[] = [];
  const seen = new Set<string>();
  const agentsSeen: InterpreterAgent[] = [];
  let seq = 0;

  for (const name of candidates) {
    const file = join(sessionDir, name);
    const { agent: prefixAgent, stem } = parseSessionFileName(name);
    const agent = prefixAgent ?? dominantAgent;
    const agentInferred = prefixAgent === null;

    let mtime = new Date().toISOString();
    try {
      mtime = statSync(file).mtime.toISOString();
    } catch {
      // unreadable stat is not a reason to drop the file's records
    }

    const counters = { lines: 0, malformed: 0, multiline: 0, glued: 0, filtered: 0, truncated: false };
    const filter = options.lineFilter;
    const keep = filter ? (raw: string) => filter(raw, stem) : undefined;
    for await (const { record, line } of streamRecords(file, maxBytes, maxPendingLines, counters, keep)) {
      const side = SIDE_LEDGER_STEMS.has(stem);
      const nativeEvent = side ? stem : deriveNativeEvent(record, stem, agent);
      const { canonical, source } = mapCanonical(agent, nativeEvent, stem);
      const time = deriveTime(record, mtime, side);

      // Dedupe on the payload AND the event it resolved to, never on the bytes
      // alone. Measured on hermes session 20260606_173606_b9883f: the SAME
      // record is written byte-identical into `_hermes_user_prompt_submit.jsonl`
      // and `_hermes_corrective_feedback.jsonl`, because the human's turn was
      // both a prompt and a correction. Keying on bytes alone let the
      // alphabetically-first file claim it and silently deleted the other
      // meaning — a session with one prompt read as having none. Keying on
      // payload+event still collapses the pure aliases (codex
      // UserPromptSubmit/user_inputs, gemini SessionStart/session_starts, claude
      // AssistantResponse/Stop), because those resolve to the same event.
      if (dedupe) {
        const key = createHash("sha1")
          .update(`${canonical ?? nativeEvent ?? "?"} ${stableStringify(record)}`)
          .digest("hex");
        if (seen.has(key)) {
          report.duplicates_collapsed += 1;
          continue;
        }
        seen.add(key);
      }

      if (side) {
        const sides = (report.side_ledgers ??= {});
        sides[stem] = (sides[stem] ?? 0) + 1;
      } else if (!canonical && nativeEvent) {
        report.unmapped_native_events[nativeEvent] =
          (report.unmapped_native_events[nativeEvent] ?? 0) + 1;
      }
      if (!agentsSeen.includes(agent)) agentsSeen.push(agent);

      events.push({
        session_id:
          str(record["session_id"]) ??
          str(record["sessionId"]) ??
          str(record["sessionKey"]) ??
          fallbackSessionId,
        canonical_event: canonical,
        native_event: nativeEvent,
        mapping_source: source,
        at: time.at,
        at_source: time.source,
        at_inferred: time.inferred,
        agent,
        agent_inferred: agentInferred,
        source_file: file,
        line,
        seq: seq++,
        payload: record
      });
      report.records_parsed += 1;
    }

    report.files_read.push(name);
    report.lines_seen += counters.lines;
    report.malformed_skipped += counters.malformed;
    report.multiline_recovered += counters.multiline;
    if (counters.glued) report.glued_recovered = (report.glued_recovered ?? 0) + counters.glued;
    if (filter) report.filtered_out = (report.filtered_out ?? 0) + counters.filtered;
    if (counters.truncated) report.truncated_files.push(name);
  }

  // A Codex plan turn writes two stops: `_codex_Stop.jsonl` keeps the message Codex sent, which
  // leaves the plan out, and `_codex_AssistantResponse.jsonl` carries the reply with its plan
  // (`plan_restored_from`, kit codex 0.1.4). They are one reply, so the restored one stands.
  if (dedupe) {
    const restored = events.filter(
      (e) => e.canonical_event === "assistant.stop" && str(e.payload["plan_restored_from"])
    );
    if (restored.length > 0) {
      const replaced = new Set<InterpreterEvent>();
      for (const r of restored) {
        const turn = str(r.payload["turn_id"]);
        const sent = str(r.payload["stop_last_assistant_message"]) ?? "";
        for (const e of events) {
          if (e === r || e.canonical_event !== "assistant.stop" || e.payload["plan_restored_from"]) continue;
          if (str(e.payload["turn_id"]) !== turn || e.session_id !== r.session_id) continue;
          if ((str(e.payload["last_assistant_message"]) ?? "") === sent) replaced.add(e);
        }
      }
      if (replaced.size > 0) {
        const kept = events.filter((e) => !replaced.has(e));
        report.records_parsed -= replaced.size;
        report.duplicates_collapsed += replaced.size;
        events.length = 0;
        events.push(...kept);
      }
    }
  }

  report.agents = agentsSeen;
  const declared = events.find((e) => e.session_id && e.session_id !== fallbackSessionId);
  if (declared && !events.some((e) => e.session_id === fallbackSessionId)) {
    report.session_id = declared.session_id;
  }

  // Files are read in directory-sort order, so `_claude_PostToolUse.jsonl` is
  // read BEFORE `_claude_PreToolUse.jsonl`. That is not a bug to hide behind a
  // sort: for a producer that writes no timestamps, cross-file chronology is
  // simply not recoverable, and inventing one would be exactly the failure of
  // upgrading a guess into a claim. So the reader states which case it is in
  // and only re-sorts when the producers actually stamped their records.
  // Side ledgers are stamped by the capture, not by the producer of the hook stream, so
  // their stamps never make the stream look ordered. They still count as unstamped
  // records, as they did before 0.5.0: on hermes, leaving the binding line out turned
  // `mixed` into `producer-timestamps`, and the ordered branch of deriveState then
  // trusted a newest record that 29 open tool calls contradicted (review, 2026-10-11).
  const stampedCount = events.filter(
    (e) => e.mapping_source !== "side_ledger" && e.at && !e.at_inferred
  ).length;
  const ordering: EventOrdering =
    events.length === 0 || stampedCount === 0
      ? "file-append-order"
      : stampedCount === events.length
        ? "producer-timestamps"
        : "mixed";
  report.ordering = ordering;
  if (ordering !== "file-append-order") {
    events.sort((a, b) => {
      const at = (a.at ?? "").localeCompare(b.at ?? "");
      return at !== 0 ? at : a.seq - b.seq;
    });
  }

  return { events, report };
}

/**
 * `plan_or_pde.proposed` is RESERVED in hooks-core's taxonomy and nothing emits
 * it — events.ts says so in its own comment, and no file in /src/_sessiondata
 * carries it. The Interpreter contract needs it (surfacing intent before code is
 * its highest-value moment), so this derives it from `tool.before` on a plan
 * tool. That is a seam, not a source: the day a producer emits the real event,
 * delete this and read it directly.
 */
export function derivePlanProposals(events: InterpreterEvent[]): InterpreterEvent[] {
  const plans: InterpreterEvent[] = [];
  for (const event of events) {
    // Codex Plan Mode calls no tool: its plans index (kit codex 0.1.4) is the record.
    if (event.mapping_source === "side_ledger" && event.native_event === "plans") {
      const path = str(event.payload["path"]);
      plans.push({
        ...event,
        canonical_event: "plan_or_pde.proposed",
        native_event: "plans",
        payload: { ...event.payload, ...(path ? { title: planTitle(join(dirname(event.source_file), path)) } : {}) }
      });
      continue;
    }
    if (event.canonical_event !== "tool.before") continue;
    const tool = str(event.payload["tool_name"]);
    if (!tool || !PLAN_TOOL_NAMES.includes(tool)) continue;
    plans.push({
      ...event,
      canonical_event: "plan_or_pde.proposed",
      mapping_source: "fallback",
      native_event: `${event.native_event ?? "tool.before"}:${tool}`
    });
  }
  return plans;
}

/** The first Markdown heading of a plan file, read from its first 4 KB; null when it has none. */
export function planTitle(file: string): string | null {
  let text: string;
  try {
    const fd = openSync(file, "r");
    try {
      const buffer = Buffer.alloc(4096);
      text = buffer.subarray(0, readSync(fd, buffer, 0, 4096, 0)).toString("utf8");
    } finally {
      closeSync(fd);
    }
  } catch {
    return null;
  }
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, "");
  const heading = /^#{1,6}\s+(.+)$/m.exec(body);
  return heading ? heading[1].trim() : null;
}
