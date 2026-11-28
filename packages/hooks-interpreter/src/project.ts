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
import { memoryFromFileWritten, memoryFromLedger, mergeMemories, type MemoryNote } from "./memory";
import { derivePlanProposals } from "./read";
import { joinSessions, type BindingLineInput, type SessionJoin } from "./sessions";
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
  /** the user prompt this call answered, when the harness recorded it. Since 0.5.0. */
  prompt_id?: string;
  /**
   * Code Mode: the tool_use_id of the REPL call whose script made this call. Since 0.14.0.
   * The capture names no script for a call. Among the latest scripts its thread (the main thread,
   * or the subagent its agent_id names) opened before it in the PreToolUse ledger, it is the one
   * whose code holds the call's own text (`callKey`), else the newest.
   */
  script?: string;
  /**
   * Code Mode: this call's script ended and this call has no result of its own: a hook
   * refused it, or it failed before it ran. Its outcome is then "failed". Since 0.14.0.
   */
  refused?: true;
};

/** What a Code Mode session did through its scripts (jgwill/Miadi#1113). Since 0.14.0. */
export type CodeModeSummary = {
  /** REPL calls: each runs one script. */
  scripts: number;
  /** scripts that ended, with their PostToolUse. */
  scripts_ended: number;
  /** calls made inside scripts: the tool_use_id is "repl_<uuid>". */
  calls: number;
  /** calls inside scripts that ended without a result of their own. */
  refused: number;
  /** Poll calls: the agent waiting for its scripts' output. */
  waits: number;
  /** the calls made inside scripts, by tool. */
  calls_by_tool: Record<string, number>;
  /** what the counts rest on. */
  note: string;
};

/** The tool that runs a Code Mode script, the tool that waits for one, and its calls' id prefix. */
export const SCRIPT_TOOL = "REPL";
export const WAIT_TOOL = "Poll";
export const SCRIPT_CALL_PREFIX = "repl_";

export type Creation = {
  path: string;
  tools: string[];
  /** tool calls that wrote it: distinct tool_use_ids across both sources */
  writes: number;
  // ── added in 0.5.0, from the files-written index ─────────────────────────
  /** created, changed, moved: as the files-written index saw each call. */
  kinds?: string[];
  /** the newest copy, relative to the session dir (`written/<absolute path>`). */
  copy?: string;
  /** where the path came from: a write tool's input, the files-written index, or both. */
  sources?: ("tool-input" | "files-written")[];
};

/**
 * One line of `_claude_files_written.jsonl`: a file a tool call created, changed or
 * moved, and its sanitized copy under the session's `written/` (kit 0.1.11). Since 0.5.0.
 */
export type FileWritten = {
  path: string;
  kind: string | null;
  tool_name: string | null;
  tool_use_id: string | null;
  agent_id: string | null;
  prompt_id: string | null;
  size: number | null;
  sha256: string | null;
  /** relative to the session dir; null when the file was listed and not copied */
  copy: string | null;
  note: string | null;
  at: string | null;
};

/**
 * One line of `_claude_publications.jsonl`: something the session put where other
 * people see it (kit 0.1.12). `kind` is artifact, artifact-asset, issue, issue-comment,
 * pr, pr-comment, release, gist, commit, push or npm. Since 0.5.0.
 */
export type Publication = {
  kind: string;
  url: string | null;
  repo: string | null;
  tool_name: string | null;
  tool_use_id: string | null;
  agent_id: string | null;
  prompt_id: string | null;
  at: string | null;
  /** the rest of the line: title, path, number, action, sha, branch, verified, package… */
  detail: Record<string, unknown>;
};

/** The session's own binding line, folded: who and where it ran. Since 0.5.0. */
export type SessionBinding = Omit<SessionJoin, "live" | "inventory">;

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
  /** the plan's file under the session dir, from a plans index (Codex Plan Mode). Since 0.12.0. */
  path?: string;
};

export type Prompt = {
  at: string | null;
  at_inferred: boolean;
  text: string;
  seq: number;
  /** the harness's id for this prompt; tool calls and files carry it too. Since 0.5.0. */
  prompt_id?: string;
  /** the images the person attached to this prompt, in the order attached. Since 0.13.0. */
  images?: PromptImage[];
};

/**
 * One line of `_claude_images.jsonl`: an image a person attached to a prompt, from the iOS
 * app, the web or a paste, kept under the session's `images/<message_uuid>/` (kit 0.1.52,
 * layout 2; `images/<prompt_id>/` in 0.1.50 and 0.1.51). The prompt's hook record holds its
 * text only, so this index is how a prompt meets its images: both carry the harness's prompt
 * id, and since layout 2 the line also carries the start of its prompt's text, because one id
 * can sit on many transcript lines (a fork's copied history, queued messages). Since 0.13.0.
 */
export type PromptImage = {
  prompt_id: string | null;
  /** the transcript line that carried the images */
  message_uuid: string | null;
  /** 1-based position among the prompt's images, in the order the person attached them */
  index: number | null;
  /** how many images that prompt carried */
  count: number | null;
  /** relative to the session dir; null when the image was listed and not kept */
  path: string | null;
  media_type: string | null;
  bytes: number | null;
  sha256: string | null;
  /** file: the original Claude Code saved for an upload; transcript: decoded from the transcript, which may be downscaled */
  kept_from: string | null;
  /** the original's path, when the image was kept from it */
  original: string | null;
  /** when the person sent the prompt, from the transcript */
  prompted_at: string | null;
  /** the `seq` of the prompt in `prompts` it was joined to; null when none is its own */
  prompt_seq: number | null;
  /** the start of the text of the line that carried it, spaces folded (layout 2). Since 0.13.1. */
  prompt_text: string | null;
  /** how many of the person's lines in the transcript carry its prompt id (layout 2). Since 0.13.1. */
  prompt_lines: number | null;
  note: string | null;
};

export type SessionProjection = {
  session_id: string;
  session_dir: string;
  agents: InterpreterAgent[];
  mission: Prompt | null;
  prompts: Prompt[];
  tool_runs: ToolRun[];
  tool_counts: Record<string, number>;
  /** a Code Mode session's scripts, their calls and waits; null outside Code Mode. Since 0.14.0. */
  code_mode: CodeModeSummary | null;
  creations: Creation[];
  /** every line of the files-written index, in index order; empty without one. Since 0.5.0. */
  files_written: FileWritten[];
  /** every line of the publication index, in index order; empty without one. Since 0.5.0. */
  publications: Publication[];
  /**
   * the memory files the session wrote, oldest first: from `_claude_memory.jsonl` (kit 0.1.25),
   * else derived from the files-written index with no frontmatter read. Since 0.9.0.
   */
  memories: MemoryNote[];
  /**
   * every line of the images index, in index order, each joined to its prompt by prompt id;
   * empty without one. The same objects hang under `prompts[].images`. Since 0.13.0.
   */
  images: PromptImage[];
  /** the session's binding line folded (name, team, episode, pane, host); null without one. Since 0.5.0. */
  binding: SessionBinding | null;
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

/** Tools whose input names a file they write. Exported since 0.11.0 (search). */
export const WRITE_TOOLS: ReadonlySet<string> = new Set([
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

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function promptIdOf(payload: Record<string, unknown>): { prompt_id?: string } {
  const id = str(payload["prompt_id"]);
  return id ? { prompt_id: id } : {};
}

const PUBLICATION_FIELDS = new Set([
  "timestamp", "session_id", "kind", "url", "repo", "tool_name", "tool_use_id", "agent_id", "prompt_id"
]);

function fileWrittenOf(event: InterpreterEvent): FileWritten | null {
  const p = event.payload;
  const path = str(p["path"]);
  if (!path) return null;
  return {
    path,
    kind: str(p["kind"]),
    tool_name: str(p["tool_name"]),
    tool_use_id: str(p["tool_use_id"]),
    agent_id: str(p["agent_id"]),
    prompt_id: str(p["prompt_id"]),
    size: num(p["size"]),
    sha256: str(p["sha256"]),
    copy: str(p["copy"]),
    note: str(p["note"]),
    at: event.at
  };
}

/** Text with its runs of white space folded to one space, for comparing a prompt's two records. */
function foldText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function promptImageOf(event: InterpreterEvent): PromptImage | null {
  const p = event.payload;
  const path = str(p["path"]);
  const prompt_id = str(p["prompt_id"]);
  if (!path && !prompt_id) return null;
  return {
    prompt_id,
    message_uuid: str(p["message_uuid"]),
    index: num(p["index"]),
    count: num(p["count"]),
    path,
    media_type: str(p["media_type"]),
    bytes: num(p["bytes"]),
    sha256: str(p["sha256"]),
    kept_from: str(p["kept_from"]),
    original: str(p["original"]),
    prompted_at: str(p["prompted_at"]),
    prompt_seq: null,
    prompt_text: str(p["prompt_text"]),
    prompt_lines: num(p["prompt_lines"]),
    note: str(p["note"])
  };
}

function publicationOf(event: InterpreterEvent): Publication | null {
  const p = event.payload;
  const kind = str(p["kind"]);
  if (!kind) return null;
  const detail: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(p)) {
    if (!PUBLICATION_FIELDS.has(key) && value !== null && value !== undefined) detail[key] = value;
  }
  return {
    kind,
    url: str(p["url"]),
    repo: str(p["repo"]),
    tool_name: str(p["tool_name"]),
    tool_use_id: str(p["tool_use_id"]),
    agent_id: str(p["agent_id"]),
    prompt_id: str(p["prompt_id"]),
    at: event.at,
    detail
  };
}

/** The session's own lines folded the way `join` folds the root's binding line. */
function bindingOf(events: InterpreterEvent[], sessionId: string): SessionBinding | null {
  const lines = events
    .filter((e) => e.native_event === "terminal_binding")
    .sort((a, b) => a.seq - b.seq)
    .map((e) => e.payload as BindingLineInput);
  if (lines.length === 0) return null;
  const joins = joinSessions({ lines });
  const join = joins.find((j) => j.session_id === sessionId) ?? joins[0];
  if (!join) return null;
  const { live: _live, inventory: _inventory, ...binding } = join;
  return binding;
}

/** The subject a tool acted on, in the order the harnesses actually spell it. */
/** How many of a thread's latest scripts a call may belong to. */
const RECENT_SCRIPTS = 6;

/**
 * Text of a call that its script's code holds literally, or "": the longest unquoted run of a
 * shell command (values a script interpolates arrive quoted, after the harness's `cd '<dir>' &&`),
 * or a file's name. The same rule as tide-runtime's `call_key`. Since 0.14.0.
 */
export function callKey(tool: string, input: Record<string, unknown>): string {
  const command = str(input["command"]);
  if (tool === "Bash" && command) {
    const line = command.trim().replace(/^(?:cd (?:'[^']*'|\S+) && )+/, "").split("\n")[0] ?? "";
    const best = line.split(/'[^']*'|"[^"]*"/).map((run) => run.trim()).reduce((a, b) => (b.length > a.length ? b : a), "");
    return best.length >= 8 ? best : "";
  }
  for (const key of ["file_path", "notebook_path", "path"]) {
    const value = str(input[key]);
    if (value) {
      const base = value.replace(/\/+$/, "").split("/").pop() ?? "";
      return base.length >= 4 ? base : "";
    }
  }
  return "";
}

/** A REPL call's PostToolUse lists the calls its script had refused (`tool_response.refusedCalls`). */
function scriptReportsRefusals(payload: Record<string, unknown>): boolean {
  const response = payload["tool_response"];
  if (!response || typeof response !== "object") return false;
  const refused = (response as Record<string, unknown>)["refusedCalls"];
  return Array.isArray(refused) ? refused.length > 0 : typeof refused === "string" && refused.trim().length > 0;
}

function codeModeSummary(runs: ToolRun[], scriptsWithRefusals: ReadonlySet<string>): CodeModeSummary | null {
  const scripts = runs.filter((r) => r.tool === SCRIPT_TOOL);
  const calls = runs.filter((r) => r.script || r.tool_use_id?.startsWith(SCRIPT_CALL_PREFIX));
  if (scripts.length === 0 && calls.length === 0) return null;
  const callsByTool: Record<string, number> = {};
  for (const c of calls) callsByTool[c.tool] = (callsByTool[c.tool] ?? 0) + 1;
  const refused = calls.filter((c) => c.refused).length;
  const unplaced = calls.filter((c) => !c.script).length;
  const notes = [
    "Each call is given to the script opened most recently before it in the PreToolUse ledger: the capture names no script for a call.",
    refused > 0
      ? `${refused} call(s) ended with their script and no result of their own${scriptsWithRefusals.size > 0 ? `; ${scriptsWithRefusals.size} script(s) reported refused calls` : ""}.`
      : "",
    unplaced > 0 ? `${unplaced} call(s) came before any script in the ledger and are given to none.` : ""
  ].filter(Boolean);
  return {
    scripts: scripts.length,
    scripts_ended: scripts.filter((s) => s.outcome !== "in-flight").length,
    calls: calls.length,
    refused,
    waits: runs.filter((r) => r.tool === WAIT_TOOL).length,
    calls_by_tool: callsByTool,
    note: notes.join(" ")
  };
}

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
  // A Write is in both sources under one tool_use_id; it counts once.
  const writeIds = new Map<string, Set<string>>();
  const addCreation = (
    path: string,
    tool: string,
    toolUseId: string | null,
    source: "tool-input" | "files-written",
    kind?: string | null,
    copy?: string | null
  ): void => {
    let c = creations.get(path);
    if (!c) {
      c = { path, tools: [], writes: 0, sources: [] };
      creations.set(path, c);
      writeIds.set(path, new Set());
    }
    const ids = writeIds.get(path) as Set<string>;
    if (!toolUseId || !ids.has(toolUseId)) {
      c.writes += 1;
      if (toolUseId) ids.add(toolUseId);
    }
    if (!c.tools.includes(tool)) c.tools.push(tool);
    if (!c.sources?.includes(source)) c.sources?.push(source);
    if (kind) {
      c.kinds ??= [];
      if (!c.kinds.includes(kind)) c.kinds.push(kind);
    }
    if (copy) c.copy = copy;
  };
  const filesWritten: FileWritten[] = [];
  const publications: Publication[] = [];
  const memoryLedger: MemoryNote[] = [];
  const images: PromptImage[] = [];
  const byToolUseId = new Map<string, ToolRun>();
  let stops = 0;
  let closed: InterpreterEvent | null = null;
  // Code Mode: the script a call is given to, and the scripts that said they had calls refused.
  // A subagent's calls carry its agent_id, and its scripts run beside the main thread's. The
  // recent scripts of each thread, newest last, with their code.
  const recentScripts = new Map<string, { run: ToolRun; code: string }[]>();
  const scriptsWithRefusals = new Set<string>();

  // PASS 1 — index every tool.before. Pairing must not depend on the order the
  // events arrive in: sessiondata files are read in directory-sort order, which
  // puts `_claude_PostToolUse.jsonl` ahead of `_claude_PreToolUse.jsonl`, and an
  // unstamped producer gives nothing to re-sort by. A one-pass fold reported
  // every completed call as still running.
  for (const event of events) {
    if (event.canonical_event !== "tool.before") continue;
    // One call recorded twice is one run. The legacy Codex hooks wrote each shell call to
    // `_codex_bash_commands.jsonl` in a shape of their own, so content dedupe keeps both,
    // and the second copy read as a call that never finished (Codex session 01a1db2b).
    const id = str(event.payload["tool_use_id"]);
    if (id && byToolUseId.has(id)) continue;
    const tool = toolName(event);
    toolCounts[tool] = (toolCounts[tool] ?? 0) + 1;
    const run: ToolRun = {
      tool,
      tool_use_id: str(event.payload["tool_use_id"]),
      started_at: event.at,
      finished_at: null,
      outcome: "in-flight",
      target: toolTarget(event.payload),
      seq: event.seq,
      ...promptIdOf(event.payload)
    };
    toolRuns.push(run);
    if (run.tool_use_id && !byToolUseId.has(run.tool_use_id)) {
      byToolUseId.set(run.tool_use_id, run);
    }
    const thread = str(event.payload["agent_id"]) ?? "";
    const recent = recentScripts.get(thread) ?? [];
    if (tool === SCRIPT_TOOL) {
      recent.push({ run, code: str(toolInput(event.payload)["code"]) ?? "" });
      if (recent.length > RECENT_SCRIPTS) recent.shift();
      recentScripts.set(thread, recent);
    } else if (run.tool_use_id?.startsWith(SCRIPT_CALL_PREFIX) && recent.length > 0) {
      // The hooks fire as the calls run, so a call belongs to the newest script, except a script
      // that runs past 30 s and keeps calling while the next one runs: a shell command its code
      // holds and the newest script's does not goes to it (critic U16, jgwill/Miadi#1113). A file
      // name is not compared: scripts build paths from variables, and one name recurs across them.
      const newest = recent[recent.length - 1];
      const key = tool === "Bash" ? callKey(tool, toolInput(event.payload)) : "";
      const holders = key && !newest.code.includes(key) ? recent.filter((s) => s.code.includes(key)) : [];
      const script = (holders.length === 1 ? holders[0] : newest).run.tool_use_id;
      if (script) run.script = script;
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
            seq: event.seq,
            ...promptIdOf(event.payload)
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
        if (tool === SCRIPT_TOOL && id && scriptReportsRefusals(event.payload)) scriptsWithRefusals.add(id);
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
            seq: event.seq,
            ...promptIdOf(event.payload)
          });
        }
        if (WRITE_TOOLS.has(tool) && outcome === "completed") {
          const target = toolTarget(event.payload);
          if (target) addCreation(target, tool, id, "tool-input");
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
        if (event.mapping_source !== "side_ledger") break;
        if (event.native_event === "files_written") {
          const f = fileWrittenOf(event);
          if (f) filesWritten.push(f);
        } else if (event.native_event === "publications") {
          const pub = publicationOf(event);
          if (pub) publications.push(pub);
        } else if (event.native_event === "memory") {
          const m = memoryFromLedger(event.payload, report.session_id, event.at);
          if (m) memoryLedger.push(m);
        } else if (event.native_event === "images") {
          const image = promptImageOf(event);
          if (image) images.push(image);
        }
        break;
    }
  }
  toolRuns.sort((a, b) => a.seq - b.seq);
  // A call inside a script that ended without a result of its own will never have one: a hook
  // refused it (a refused PreToolUse writes no PostToolUse), or it failed before it ran. Left
  // in flight, it held a finished session at "tool-in-flight" forever (jgwill/Miadi#1113).
  for (const run of toolRuns) {
    if (run.outcome !== "in-flight" || !run.script) continue;
    const script = byToolUseId.get(run.script);
    if (!script || script.outcome === "in-flight") continue;
    run.outcome = "failed";
    run.refused = true;
  }
  const codeMode = codeModeSummary(toolRuns, scriptsWithRefusals);
  // A prompt meets its images by the harness's prompt id, which both records carry. When
  // several prompts share the id, the image line's own text picks one. A line whose id sits
  // on several transcript lines and whose text matches no prompt is not guessed: in a forked
  // session every copied prompt carries one id (27 lines in e1c06072).
  const promptsById = new Map<string, Prompt[]>();
  for (const p of prompts) {
    if (!p.prompt_id) continue;
    const list = promptsById.get(p.prompt_id);
    if (list) list.push(p);
    else promptsById.set(p.prompt_id, [p]);
  }
  const lineOrder = new Map<string, number>();
  for (const image of images) {
    const key = image.message_uuid ?? image.prompt_id ?? "";
    if (!lineOrder.has(key)) lineOrder.set(key, lineOrder.size);
    const candidates = image.prompt_id ? promptsById.get(image.prompt_id) ?? [] : [];
    if (candidates.length === 0) continue;
    const want = image.prompt_text ? foldText(image.prompt_text).slice(0, 60) : null;
    let target = want
      ? candidates.find((p) => {
          const have = foldText(p.text).slice(0, 60);
          return have.length > 0 && (have.startsWith(want) || want.startsWith(have));
        })
      : undefined;
    if (!target) {
      if (want && (image.prompt_lines ?? 1) > 1) continue;
      target = candidates[0];
    }
    if (!target) continue;
    image.prompt_seq = target.seq;
    (target.images ??= []).push(image);
  }
  const orderOf = (im: PromptImage) => lineOrder.get(im.message_uuid ?? im.prompt_id ?? "") ?? 0;
  for (const p of prompts) p.images?.sort((a, b) => orderOf(a) - orderOf(b) || (a.index ?? 0) - (b.index ?? 0));
  // The files-written index sees what a write tool's input cannot: Bash, MCP servers, moves.
  for (const f of filesWritten) {
    addCreation(f.path, f.tool_name ?? "unknown", f.tool_use_id, "files-written", f.kind, f.copy);
  }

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
    at: str(event.payload["planned_at"]) ?? event.at,
    at_inferred: event.payload["planned_at"] ? false : event.at_inferred,
    summary: str(event.payload["title"]) ?? toolTarget(event.payload) ?? str(event.payload["tool_name"]) ?? str(event.payload["path"]),
    seq: event.seq,
    ...(str(event.payload["path"]) ? { path: str(event.payload["path"]) as string } : {})
  }));

  // The window is the hook stream's. Side ledgers are stamped by the capture, and a
  // binding line can outlive the session's last hook record.
  const hookEvents = events.filter((e) => e.mapping_source !== "side_ledger");
  const stamped = hookEvents.filter((e) => e.at && !e.at_inferred).map((e) => e.at as string);
  stamped.sort();
  const anyTime = hookEvents.filter((e) => e.at).map((e) => e.at as string);
  anyTime.sort();

  const firstAt = stamped[0] ?? anyTime[0] ?? null;
  const lastAt = stamped[stamped.length - 1] ?? anyTime[anyTime.length - 1] ?? null;
  const timeNote =
    stamped.length > 0
      ? `${stamped.length} of ${hookEvents.length} records carry a producer timestamp; the window is theirs.${
          events.length > hookEvents.length
            ? ` ${events.length - hookEvents.length} side-ledger record(s) count as unstamped for ordering.`
            : ""
        } Event order: ${report.ordering}.`
      : hookEvents.length > 0
        ? "No record in this session carries a producer timestamp — claude's bash hooks do not stamp. The window shown is the file mtime upper bound, not the event time, and event order is file-append-order only."
        : "No events read.";

  const state = deriveState(events, report, prompts, toolRuns, corrections, closed, stops);

  const classification: ClassificationReport = {
    corrections: correctionClassification,
    derived: buildDerivations({
      corrections: correctionClassification,
      plansProposed: plans.length,
      creations: creations.size,
      creationsFromIndex: filesWritten.length > 0,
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
    code_mode: codeMode,
    creations: [...creations.values()].sort((a, b) => b.writes - a.writes),
    files_written: filesWritten,
    publications,
    memories: mergeMemories(
      memoryLedger,
      filesWritten.map((f) => memoryFromFileWritten(f, report.session_id)).filter((m): m is MemoryNote => m !== null)
    ),
    images,
    binding: bindingOf(events, report.session_id),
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
  // Since 0.5.0 the binding line's `at` is read, so a stamped session-end record can be
  // ordered against it. Hermes writes a binding start and no binding end: an end record
  // stamped after that start closed the session, and before 0.5.0 it read as begun again.
  // Hermes also writes on_session_end and keeps going (46 of about 650 sessions on gaia,
  // 2026-10-11), so a stamped hook record after the end keeps the session open.
  if (lastBinding && bindingAt && closed && closed.at && !closed.at_inferred) {
    const endMs = Date.parse(closed.at);
    const startMs = Date.parse(bindingAt);
    const afterEnd = events.some(
      (e) =>
        e.mapping_source !== "side_ledger" &&
        !e.at_inferred &&
        e.at !== null &&
        Date.parse(e.at) > endMs
    );
    if (Number.isFinite(endMs) && Number.isFinite(startMs) && endMs > startMs && !afterEnd) {
      return {
        status: "session-closed",
        since: closed.at,
        detail: `The session-end record (${closed.at}) is newer than the binding line's last start (${bindingAt}); the session is over.`
      };
    }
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
  // The newest HOOK record: a side ledger's line says nothing about what the agent did last.
  const hookEvents = events.filter((e) => e.mapping_source !== "side_ledger");
  const newest = hookEvents[hookEvents.length - 1] ?? events[events.length - 1];

  if (ordered) {
    const last = newest;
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
    since: newest.at,
    detail: `${orderNote}; ${stops} assistant stop(s) recorded and every tool call resolved.`
  };
}
