// Per-session projection — what was the mission, what ran, what was created,
// where the human redirected it, when it stopped.
//
// This is a fold over InterpreterEvent[]. It reads only the five canonical
// events the Interpreter contract names (prompt.submit, tool.before/after,
// plan_or_pde.proposed, assistant.stop, feedback.corrective) plus session.end
// for closure, and it says out loud when a field is a bound rather than a fact.

import {
  buildDerivations,
  classifyCorrections,
  correctionTextOf,
  promptTextOf,
  rejectedToolOf,
  type ClassificationReport,
  type CorrectionConfidence,
  type CorrectionDispute,
  type CorrectionVerdict
} from "./classify";
import { derivePlanProposals } from "./read";
import type { InterpreterAgent, InterpreterEvent, ReadReport } from "./types";

export type SessionStatus =
  | "no-events-found"
  | "awaiting-first-prompt"
  | "tool-in-flight"
  | "resting-after-response"
  | "redirected-by-human"
  | "session-closed";

export type SessionState = {
  status: SessionStatus;
  /** timestamp of the event that put it in this state; null when unstamped. */
  since: string | null;
  /** plain sentence a human can read without knowing the enum. */
  detail: string;
};

export type ToolRun = {
  tool: string;
  tool_use_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  outcome: "completed" | "failed" | "in-flight";
  /** best-effort subject: a file path, a command, a url, a query. */
  target: string | null;
  seq: number;
};

export type Creation = {
  path: string;
  tools: string[];
  writes: number;
};

export type Correction = {
  at: string | null;
  at_inferred: boolean;
  text: string | null;
  rejected_tool: string | null;
  rejected_tool_use_id: string | null;
  agent: InterpreterAgent;
  // ── added in 0.2.0: the classification's own provenance ──────────────────
  /** how much this classification is worth. See classify.ts. */
  confidence: CorrectionConfidence;
  /** the payload fields that carried it, by name. */
  evidence: string[];
  /** contradictions and weaknesses found against the session's prompts. */
  disputed_by: CorrectionDispute[];
  /** false for items in `corrections_disputed`. */
  counted: boolean;
  /** one sentence a human reads without knowing the enums. */
  reason: string;
};

export type PlanProposal = {
  at: string | null;
  at_inferred: boolean;
  summary: string | null;
  seq: number;
};

export type Prompt = {
  at: string | null;
  at_inferred: boolean;
  text: string;
  seq: number;
};

export type SessionProjection = {
  session_id: string;
  session_dir: string;
  agents: InterpreterAgent[];
  mission: Prompt | null;
  prompts: Prompt[];
  tool_runs: ToolRun[];
  tool_counts: Record<string, number>;
  creations: Creation[];
  plans_proposed: PlanProposal[];
  /**
   * Human redirections this projection stands behind.
   *
   * CHANGED IN 0.2.0 and deliberately: 0.1.0 counted every record that landed in
   * a ledger named "corrective feedback", which on hermes is every user turn.
   * A record whose ONLY evidence is that filename and whose content contradicts
   * the claim — it is the session's first turn, or it is the mission itself —
   * now moves to `corrections_disputed` instead of inflating this number.
   * Nothing is dropped: both arrays together are every record the reader
   * classified as corrective.
   */
  corrections: Correction[];
  /** classified corrective, then refused, each carrying its `reason`. */
  corrections_disputed: Correction[];
  /** what `corrections.length` is actually worth, in a sentence. */
  corrections_note: string;
  /** the full confidence surface for every derived field, not just time. */
  classification: ClassificationReport;
  stops: number;
  first_at: string | null;
  last_at: string | null;
  /** names how first_at/last_at were obtained, including when they are bounds. */
  time_note: string;
  state: SessionState;
  read: ReadReport;
};

const WRITE_TOOLS = new Set([
  "Write",
  "Edit",
  "MultiEdit",
  "NotebookEdit",
  "apply_patch",
  "write_file",
  "replace",
  "create_file",
  "edit_file"
]);

const READ_TOOLS = new Set([
  "Read",
  "Grep",
  "Glob",
  "WebFetch",
  "WebSearch",
  "read_file",
  "search_file_content",
  "list_directory",
  "google_web_search"
]);

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function toolInput(payload: Record<string, unknown>): Record<string, unknown> {
  const raw = payload["tool_input"];
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function toolName(event: InterpreterEvent): string {
  return str(event.payload["tool_name"]) ?? "unknown";
}

/** The subject a tool acted on, in the order the harnesses actually spell it. */
export function toolTarget(payload: Record<string, unknown>): string | null {
  const input = toolInput(payload);
  for (const key of [
    "file_path",
    "notebook_path",
    "path",
    "absolute_path",
    "file",
    "command",
    "url",
    "pattern",
    "query",
    "description"
  ]) {
    const value = str(input[key]);
    if (value) return value;
  }
  const direct = str(payload["command"]);
  if (direct) return direct;
  return null;
}

// The prompt/correction text readers live in classify.ts so the classifier and
// the projection read the same field in the same order. Two spellings of "the
// prompt text" is how a count and its own justification drift apart.
const promptText = promptTextOf;
const correctionText = correctionTextOf;

export function projectSession(
  events: InterpreterEvent[],
  report: ReadReport
): SessionProjection {
  const prompts: Prompt[] = [];
  // Corrective records are COLLECTED here and graded after the prompts are
  // known — a correction can only be judged against the turn it claims to
  // redirect, so classification cannot happen inside the fold.
  const correctiveEvents: InterpreterEvent[] = [];
  const toolRuns: ToolRun[] = [];
  const toolCounts: Record<string, number> = {};
  const creations = new Map<string, Creation>();
  const byToolUseId = new Map<string, ToolRun>();
  let stops = 0;
  let closed: InterpreterEvent | null = null;

  // PASS 1 — index every tool.before. Pairing must not depend on the order the
  // events arrive in: sessiondata files are read in directory-sort order, which
  // puts `_claude_PostToolUse.jsonl` ahead of `_claude_PreToolUse.jsonl`, and an
  // unstamped producer gives nothing to re-sort by. A one-pass fold reported
  // every completed call as still running.
  for (const event of events) {
    if (event.canonical_event !== "tool.before") continue;
    const tool = toolName(event);
    toolCounts[tool] = (toolCounts[tool] ?? 0) + 1;
    const run: ToolRun = {
      tool,
      tool_use_id: str(event.payload["tool_use_id"]),
      started_at: event.at,
      finished_at: null,
      outcome: "in-flight",
      target: toolTarget(event.payload),
      seq: event.seq
    };
    toolRuns.push(run);
    if (run.tool_use_id && !byToolUseId.has(run.tool_use_id)) {
      byToolUseId.set(run.tool_use_id, run);
    }
  }

  // PASS 2 — everything else, attaching results to the runs indexed above.
  for (const event of events) {
    switch (event.canonical_event) {
      case "prompt.submit": {
        const text = promptText(event.payload);
        if (text) {
          prompts.push({
            at: event.at,
            at_inferred: event.at_inferred,
            text,
            seq: event.seq
          });
        }
        break;
      }
      case "feedback.corrective": {
        correctiveEvents.push(event);
        break;
      }
      case "tool.after":
      case "tool.after_failure": {
        const id = str(event.payload["tool_use_id"]);
        const tool = toolName(event);
        const outcome = event.canonical_event === "tool.after" ? "completed" : "failed";
        const run = id ? byToolUseId.get(id) : undefined;
        if (run) {
          run.finished_at = event.at;
          run.outcome = outcome;
        } else {
          // A `tool.after` with no matching `tool.before` is real: hermes writes
          // an empty session_id on pre_tool_call, and a truncated read loses the
          // opening half. Keep it rather than dropping the evidence.
          toolCounts[tool] = (toolCounts[tool] ?? 0) + 1;
          toolRuns.push({
            tool,
            tool_use_id: id,
            started_at: null,
            finished_at: event.at,
            outcome,
            target: toolTarget(event.payload),
            seq: event.seq
          });
        }
        if (WRITE_TOOLS.has(tool) && outcome === "completed") {
          const target = toolTarget(event.payload);
          if (target) {
            const existing = creations.get(target);
            if (existing) {
              existing.writes += 1;
              if (!existing.tools.includes(tool)) existing.tools.push(tool);
            } else {
              creations.set(target, { path: target, tools: [tool], writes: 1 });
            }
          }
        }
        break;
      }
      case "assistant.stop": {
        stops += 1;
        break;
      }
      case "session.end": {
        closed = event;
        break;
      }
      default:
        break;
    }
  }
  toolRuns.sort((a, b) => a.seq - b.seq);

  // ── classification, now that the prompts of this session are known ─────────
  const correctionClassification = classifyCorrections(
    events,
    prompts.map((p) => p.text)
  );
  const verdictBySeq = new Map<number, CorrectionVerdict>(
    correctionClassification.verdicts.map((v) => [v.seq, v])
  );
  const corrections: Correction[] = [];
  const correctionsDisputed: Correction[] = [];
  for (const event of correctiveEvents) {
    const verdict = verdictBySeq.get(event.seq);
    const correction: Correction = {
      at: event.at,
      at_inferred: event.at_inferred,
      text: correctionText(event.payload),
      rejected_tool: rejectedToolOf(event.payload),
      rejected_tool_use_id: str(event.payload["rejected_tool_use_id"]),
      agent: event.agent,
      confidence: verdict?.confidence ?? "ledger-filename-only",
      evidence: verdict?.evidence ?? [],
      disputed_by: verdict?.disputed_by ?? [],
      counted: verdict?.counted ?? true,
      reason: verdict?.reason ?? "No verdict was produced for this record."
    };
    if (correction.counted) corrections.push(correction);
    else correctionsDisputed.push(correction);
  }

  const plans: PlanProposal[] = derivePlanProposals(events).map((event) => ({
    at: event.at,
    at_inferred: event.at_inferred,
    summary: toolTarget(event.payload) ?? str(event.payload["tool_name"]),
    seq: event.seq
  }));

  const stamped = events.filter((e) => e.at && !e.at_inferred).map((e) => e.at as string);
  stamped.sort();
  const anyTime = events.filter((e) => e.at).map((e) => e.at as string);
  anyTime.sort();

  const firstAt = stamped[0] ?? anyTime[0] ?? null;
  const lastAt = stamped[stamped.length - 1] ?? anyTime[anyTime.length - 1] ?? null;
  const timeNote =
    stamped.length > 0
      ? `${stamped.length} of ${events.length} records carry a producer timestamp; the window is theirs. Event order: ${report.ordering}.`
      : events.length > 0
        ? "No record in this session carries a producer timestamp — claude's bash hooks do not stamp. The window shown is the file mtime upper bound, not the event time, and event order is file-append-order only."
        : "No events read.";

  const state = deriveState(events, report, prompts, toolRuns, corrections, closed, stops);

  const classification: ClassificationReport = {
    corrections: correctionClassification,
    derived: buildDerivations({
      corrections: correctionClassification,
      plansProposed: plans.length,
      creations: creations.size,
      agentsInferred: events.some((e) => e.agent_inferred),
      ordering: report.ordering,
      missionFromUnorderedStream: report.ordering !== "producer-timestamps" && prompts.length > 1
    })
  };

  return {
    session_id: report.session_id,
    session_dir: report.session_dir,
    agents: report.agents,
    mission: prompts[0] ?? null,
    prompts,
    tool_runs: toolRuns,
    tool_counts: toolCounts,
    creations: [...creations.values()].sort((a, b) => b.writes - a.writes),
    plans_proposed: plans,
    corrections,
    corrections_disputed: correctionsDisputed,
    corrections_note: correctionClassification.note,
    classification,
    stops,
    first_at: firstAt,
    last_at: lastAt,
    time_note: timeNote,
    state,
    read: report
  };
}

/**
 * State from EVIDENCE, not from "the last element of the array".
 *
 * When the producers stamped their records the array really is chronological
 * (report.ordering === "producer-timestamps") and the newest event decides.
 * When they did not — a whole claude session — the array's tail is whichever
 * file sorted last alphabetically, which means nothing. In that case the state
 * is derived from marks that do not need an order: a session-end record, a
 * tool.before with no matching result, a correction with no response after it.
 * The `detail` sentence names which rule fired, so a reader is never left
 * guessing how much the status is worth.
 */
function deriveState(
  events: InterpreterEvent[],
  report: ReadReport,
  prompts: Prompt[],
  toolRuns: ToolRun[],
  corrections: Correction[],
  closed: InterpreterEvent | null,
  stops: number
): SessionState {
  if (events.length === 0) {
    return {
      status: "no-events-found",
      since: null,
      detail: "No readable hook records in this session directory."
    };
  }
  // A resume or a /clear writes a new session-start after an earlier session-end, and on a
  // claude session the hook files carry no order between them. Measured 2026-10-07: a
  // resumed, live session was reported closed from the end record of its first run.
  //
  // The binding line (_terminal_binding.jsonl, T1) is timestamped and appended in order, so
  // its last start-or-end event decides. Without it, counting is the fallback: more starts
  // than ends reads as begun again. A run killed without an end record (a reboot, a pane
  // killed) breaks the count, and the detail says which rule fired.
  const binding = events
    .filter((e) => e.native_event === "terminal_binding" && (e.payload["event"] === "session.start" || e.payload["event"] === "session.end"))
    .sort((a, b) => a.seq - b.seq);
  const lastBinding = binding[binding.length - 1];
  const bindingAt = lastBinding && typeof lastBinding.payload["at"] === "string" ? (lastBinding.payload["at"] as string) : null;
  if (lastBinding?.payload["event"] === "session.end") {
    return {
      status: "session-closed",
      since: bindingAt ?? closed?.at ?? null,
      detail: `The binding line's last event is a session end${bindingAt ? ` at ${bindingAt}` : ""}; the session is over.`
    };
  }
  const starts = events.filter((e) => e.canonical_event === "session.start").length;
  const ends = events.filter((e) => e.canonical_event === "session.end").length;
  if (closed && !lastBinding && starts <= ends) {
    return {
      status: "session-closed",
      since: closed.at,
      detail: "The harness wrote a session-end record; the session is over."
    };
  }
  if (closed) {
    const open = deriveState(events, report, prompts, toolRuns, corrections, null, stops);
    const why = lastBinding
      ? `The binding line's last event is a session start${bindingAt ? ` at ${bindingAt}` : ""}, after its session-end record.`
      : `It started again after its last session-end record (${starts} starts, ${ends} end${ends === 1 ? "" : "s"}; no binding line to order them).`;
    return { ...open, detail: `${open.detail} ${why}` };
  }
  if (prompts.length === 0) {
    return {
      status: "awaiting-first-prompt",
      since: events[0].at,
      detail: "Records exist but no human prompt was captured yet."
    };
  }

  const ordered = report.ordering === "producer-timestamps";
  const inFlight = toolRuns.filter((r) => r.outcome === "in-flight");

  if (ordered) {
    const last = events[events.length - 1];
    if (last.canonical_event === "feedback.corrective") {
      return {
        status: "redirected-by-human",
        since: corrections[corrections.length - 1]?.at ?? last.at,
        detail: "Timestamped stream; the newest record is a human correction."
      };
    }
    if (inFlight.length > 0 && last.canonical_event === "tool.before") {
      return {
        status: "tool-in-flight",
        since: last.at,
        detail: `Timestamped stream; the newest record opens a tool call, ${inFlight.length} still unresolved.`
      };
    }
    return {
      status: "resting-after-response",
      since: last.at,
      detail: `Timestamped stream; ${stops} assistant stop(s) and no tool left open.`
    };
  }

  const orderNote =
    report.ordering === "mixed"
      ? "Order is partly stamped"
      : "This producer wrote no timestamps, so cross-file order is unknown";

  if (inFlight.length > 0) {
    return {
      status: "tool-in-flight",
      since: inFlight[inFlight.length - 1].started_at,
      detail: `${orderNote}; ${inFlight.length} tool call(s) opened with no recorded result.`
    };
  }
  if (corrections.length > 0 && stops === 0) {
    return {
      status: "redirected-by-human",
      since: corrections[corrections.length - 1].at,
      detail: `${orderNote}; ${corrections.length} correction(s) and no assistant response recorded after any of them.`
    };
  }
  return {
    status: "resting-after-response",
    since: events[events.length - 1].at,
    detail: `${orderNote}; ${stops} assistant stop(s) recorded and every tool call resolved.`
  };
}
