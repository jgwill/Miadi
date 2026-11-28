// Shared types for @miadi/hooks-interpreter.
//
// The Interpreter/Observer role is specified in
// @miadi/hooks-core docs/observer-interpreter-role.md. This package is the
// consumer side of the canonical hook taxonomy: it reads another agent's
// sessiondata exhaust and emits RISE-framed aspects plus a ceremony entry.
//
// HONESTY NOTE (measured 2026-08-15 against /src/_sessiondata, 4,169 session
// directories): the JSONL on disk is NOT `HookEventEnvelope`. hooks-core's
// fileSink writes the *stamped payload*, not the envelope (see
// packages/hooks-core/src/sinks/fileSink.ts), and the live claude producer is
// bash that does not stamp at all. So there is no `schema_version`, no
// `trace_id`, no `routing`, and no `idempotency_key` in the files this package
// reads. `InterpreterEvent` is therefore its own shape, derived from what is
// really there, and it names the provenance of every field it infers.

import type { AgentKind, CanonicalEvent } from "@miadi/hooks-core";

// hooks-core v0.5.0 AGENT_KINDS = claude | codex | gemini | hermes | copilot.
// `openclaw` writes into the same sessiondata root (measured: 10 sessions with
// _openclaw_*.jsonl) but is absent from that union, so the interpreter carries
// it in its own type and maps it through its own fallback table.
export type InterpreterAgent = AgentKind | "openclaw";

export const INTERPRETER_AGENTS: readonly InterpreterAgent[] = [
  "claude",
  "codex",
  "gemini",
  "hermes",
  "copilot",
  "openclaw"
] as const;

// Where the canonical event name came from.
//   record_native — record.hook_event_name went through hooks-core NATIVE_EVENT_MAP
//   file_stem     — a synthetic-ledger filename declared the meaning (see read.ts)
//   fallback      — the interpreter's own FALLBACK_EVENT_MAP (documented, not hooks-core)
//   unmapped      — nothing claimed it; canonical_event is null and the raw name is kept
//   side_ledger   — not a hook event: a ledger the capture keeps beside the hook stream
//                   (the binding line, the files-written index, the publication index).
//                   canonical_event is null and native_event is the ledger's stem; the
//                   projection reads these records for what they are. Since 0.5.0.
export type MappingSource = "record_native" | "file_stem" | "fallback" | "unmapped" | "side_ledger";

// Where `at` came from. `inferred_file_mtime` is an UPPER BOUND, not the real
// event time: it is the last write to the file the record lives in.
export type TimeSource =
  | "captured_at"
  | "timestamp"
  | "record_field"
  | "inferred_file_mtime"
  | "absent";

export type InterpreterEvent = {
  session_id: string;
  canonical_event: CanonicalEvent | null;
  native_event: string | null;
  mapping_source: MappingSource;
  /** ISO-8601 when known. null when the producer wrote no time at all. */
  at: string | null;
  at_source: TimeSource;
  /** true when `at` is a bound or a borrowed value, not the producer's own stamp. */
  at_inferred: boolean;
  agent: InterpreterAgent;
  /** true when the agent came from a sibling-file heuristic, not a filename prefix. */
  agent_inferred: boolean;
  source_file: string;
  /** 1-based line where this record starts. */
  line: number;
  /** read order across the whole session; the only reliable ordering for claude. */
  seq: number;
  payload: Record<string, unknown>;
};

export type SkippedFile = { file: string; reason: string };

export type ReadReport = {
  session_id: string;
  session_dir: string;
  files_read: string[];
  files_skipped: SkippedFile[];
  lines_seen: number;
  records_parsed: number;
  /** lines that never became JSON, single or accumulated. Never throws. */
  malformed_skipped: number;
  /** records recovered by accumulating pretty-printed JSON across lines. */
  multiline_recovered: number;
  /** records recovered from lines that held several records glued together; absent when none. Since 0.14.0. */
  glued_recovered?: number;
  /** byte-identical records collapsed (the same event written to two ledgers). */
  duplicates_collapsed: number;
  /** one-line records `lineFilter` skipped unparsed; absent without a filter. Since 0.11.0. */
  filtered_out?: number;
  /** files cut off at maxBytesPerFile; their tail was not read. */
  truncated_files: string[];
  /** native event names no map claimed, with counts — the honest residue. */
  unmapped_native_events: Record<string, number>;
  /**
   * Records read from side ledgers, by stem (`terminal_binding`, `files_written`,
   * `publications`). They are not hook events and are not counted as unmapped, and they
   * take no part in `ordering`. Since 0.5.0.
   */
  side_ledgers?: Record<string, number>;
  /** agents seen, in first-seen order. */
  agents: InterpreterAgent[];
  /**
   * How far the returned event order can be trusted.
   *
   *   producer-timestamps — every record carried its own stamp; the array is chronological.
   *   mixed               — some did; the array is sorted but unstamped records sit at a bound.
   *   file-append-order   — none did (a whole claude session). Order WITHIN a file is the
   *                         harness's append order and is real; order BETWEEN files is the
   *                         alphabetical order the directory was read in and means nothing.
   *
   * Nothing downstream may treat "the last element" as "the latest event" unless this
   * says producer-timestamps. See project.ts deriveState.
   */
  ordering: EventOrdering;
};

export type EventOrdering = "producer-timestamps" | "mixed" | "file-append-order";

export type SessionRead = {
  events: InterpreterEvent[];
  report: ReadReport;
};
