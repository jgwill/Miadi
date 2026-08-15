// Per-session projection — what was the mission, what ran, what was created,
// where the human redirected it, when it stopped.
//
// This is a fold over InterpreterEvent[]. It reads only the five canonical
// events the Interpreter contract names (prompt.submit, tool.before/after,
// plan_or_pde.proposed, assistant.stop, feedback.corrective) plus session.end
// for closure, and it says out loud when a field is a bound rather than a fact.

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
  corrections: Correction[];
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

/** The human's own words, per harness. Never invents text that is not there. */
function promptText(payload: Record<string, unknown>): string | null {
  const direct = str(payload["prompt"]) ?? str(payload["user_prompt"]) ?? str(payload["message"]);
  if (direct) return direct;
  const extra = payload["extra"];
  if (extra && typeof extra === "object" && !Array.isArray(extra)) {
    const value = str((extra as Record<string, unknown>)["user_message"]);
    if (value) return value;
  }
  const context = payload["context"];
  if (context && typeof context === "object" && !Array.isArray(context)) {
    const value = str((context as Record<string, unknown>)["content"]);
    if (value) return value;
  }
  return null;
}

function correctionText(payload: Record<string, unknown>): string | null {
  return (
    str(payload["user_feedback_message"]) ??
    str(payload["feedback"]) ??
    promptText(payload)
  );
}

function firstLine(text: string, max = 240): string {
  const line = text.split("\n").find((l) => l.trim().length > 0) ?? text;
  const trimmed = line.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

export function projectSession(
  events: InterpreterEvent[],
  report: ReadReport
): SessionProjection {
  const prompts: Prompt[] = [];
  const corrections: Correction[] = [];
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
        corrections.push({
          at: event.at,
          at_inferred: event.at_inferred,
          text: correctionText(event.payload),
          rejected_tool: str(event.payload["rejected_tool_name"]),
          rejected_tool_use_id: str(event.payload["rejected_tool_use_id"]),
          agent: event.agent
        });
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
  if (closed) {
    return {
      status: "session-closed",
      since: closed.at,
      detail: "The harness wrote a session-end record; the session is over."
    };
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
