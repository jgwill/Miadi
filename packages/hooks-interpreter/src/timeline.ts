// One session as one document in order of time: what was asked, each steering, each change of
// the agent's TODO lists, the files written and the commits, every entry joined to the words it
// answers. `digest` and `todos` each hold a part of this. A reader who rebuilds the intention a
// flat list left out needs them interleaved (jgwill/miadi-orchestration-kit#250).
//
// MEASURED 2026-12-23 on gaia, Claude Code 2.1.357, 25 sessions of one account:
//   - Every text typed into a session reaches the prompt hook with its words, the ones typed
//     while the agent works included (102 of 102).
//   - A text typed while the agent works carries the prompt_id of the turn that runs, and so do
//     the calls after it. The id alone joins them to the turn's first words. An entry therefore
//     answers the LATEST words at or before it that carry its id.
//   - Claude's hook records carry no time. The transcript has one for each prompt and each call,
//     to the millisecond, and the tool_use_id joins the two. Codex stamps each record.
//
// The view opens the captures of the account that runs it and nobody else's: the session's
// folder, each ledger in it and the transcript are checked by owner before they are opened.

import { createReadStream, existsSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { createInterface } from "node:readline";

import { transcriptOf } from "./activity";
import { promptTextOf } from "./classify";
import { MACHINE_PROMPT, checkCommit, clip, commitsIn, gitDirOf } from "./digest";
import { WRITE_TOOLS, projectSession, toolTarget, type SessionProjection } from "./project";
import { readSession, resolveSessionDir, type ReadSessionOptions } from "./read";
import { parseInstant } from "./search";
import { buildTodoTimeline, describeTodoChange, summarizeCounts, todoMark, type TodoChange, type TodoItem, type TodoList } from "./todos";
import type { InterpreterEvent } from "./types";

export const TIMELINE_KINDS = ["prompt", "steering", "todo", "file", "commit"] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];

export const TIMELINE_LIMITS = {
  entries: 150,
  openingChars: 4000,
  steeringChars: 1200,
  itemChars: 200,
  pathsPerEntry: 8,
  changesPerEntry: 12
} as const;

/**
 * Where an entry's time came from.
 *   transcript: the line of the transcript with the same tool_use_id, or the same words
 *   capture:    the record's own stamp
 *   same_call:  another ledger's stamp for the same tool_use_id
 *   bound:      none of these; the first timed call that carries its prompt_id, so it is no later
 *   unknown:    no time at all; the entry is listed last
 */
export type TimelineTimeSource = "transcript" | "capture" | "same_call" | "bound" | "unknown";

type Base = {
  at: string | null;
  at_source: TimelineTimeSource;
  /** Claude's id for the turn; several texts can carry one */
  prompt_id?: string;
  /** Codex's id for the turn */
  turn_id?: string;
  agent_id?: string;
};

/** Which words an entry answers: `P1` the opening prompt, `S1`, `S2`… each steering. */
type Answering = {
  answers: string | null;
  /** `time`: its turn id belongs to no typed text (a notification woke the agent), so the latest words before it */
  answers_by: "prompt_id" | "turn_id" | "time" | null;
};

export type TimelineWords = Base & {
  kind: "prompt" | "steering";
  ref: string;
  text: string;
  chars: number;
  clipped: boolean;
  /** true: typed while the agent worked. null when no transcript says. */
  mid_turn: boolean | null;
};

export type TimelineTodo = Base & Answering & {
  kind: "todo";
  list: string;
  /** the call's position in its list, as `todos` numbers it */
  step: number;
  tool: string;
  changes: TodoChange[];
  more_changes?: number;
  explanation?: string;
  note?: string;
};

export type TimelineFiles = Base & Answering & {
  kind: "file";
  until: string | null;
  writes: number;
  /** the files a write tool named first, then the most written; `more` counts the ones left out */
  files: { path: string; writes: number; kinds: string[] }[];
  more: number;
};

export type TimelineCommit = Base & Answering & {
  kind: "commit";
  sha: string;
  subject: string | null;
  branch: string | null;
  repo: string | null;
  dir: string | null;
  /** null when it was not checked or the tree is not on this host */
  on_origin: boolean | null;
  /** not on origin by its sha, and the same change is there under another (a rebase) */
  patch_on_origin: boolean | null;
};

/** Entries left out by `limit`, at the place they stood. */
export type TimelineGap = {
  kind: "gap";
  at: string | null;
  until: string | null;
  left_out: Partial<Record<TimelineKind, number>>;
};

export type TimelineEntry = TimelineWords | TimelineTodo | TimelineFiles | TimelineCommit | TimelineGap;

function isWords(e: TimelineEntry): e is TimelineWords {
  return e.kind === "prompt" || e.kind === "steering";
}

/** A place where a list went back on itself. */
export type TodoReturn = {
  /** reopened: completed, then not. reworded_back: a wording it had left. added_again: deleted or removed, then added. */
  kind: "reopened" | "reworded_back" | "added_again";
  id?: string;
  text: string;
  step: number;
  at: string | null;
};

export type TimelineList = {
  list: string;
  harness: string;
  /** set when a subagent kept this list: a level under the main one */
  agent_id?: string;
  calls: number;
  first_at: string | null;
  last_at: string | null;
  counts: Record<string, number>;
  /** as it ended */
  items: TodoItem[];
  /** what left the list, and at which call */
  deleted: { id?: string; text: string; from?: string; step: number; at: string | null }[];
  returns: TodoReturn[];
};

export type SessionTimeline = {
  session_id: string;
  session_dir: string;
  agents: string[];
  name: string | null;
  episode: string | null;
  cwd: string | null;
  state: { status: string };
  window: { first_at: string | null; last_at: string | null };
  /** how many of each kind the session holds, before any bound */
  totals: Record<TimelineKind, number>;
  entries: TimelineEntry[];
  lists: TimelineList[];
  left_out: {
    /** by `limit`; each gap entry says where */
    by_limit: Partial<Record<TimelineKind, number>>;
    /** by since, until or kinds */
    by_filter: Partial<Record<TimelineKind, number>>;
    /** prompts the harness or another session wrote */
    machine_prompts: number;
    /** writes under a temp folder, .git, node_modules or __pycache__, outside the session's cwd */
    passing_files: { writes: number; paths: number };
    /** ledgers of this folder another account owns: named, never opened */
    not_owned: string[];
    truncated_ledgers: string[];
  };
  notes: string[];
};

export type TimelineOptions = ReadSessionOptions & {
  /** most entries to list (default 150) */
  limit?: number;
  since?: string;
  until?: string;
  kinds?: TimelineKind[];
  /** every typed text whole */
  full?: boolean;
  /** list the writes under temp folders too */
  allFiles?: boolean;
  /** check each commit against the tree's remotes (default true) */
  checkGit?: boolean;
  now?: number;
};

export class NotOwnCapture extends Error {}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function iso(value: string | null | undefined): string | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

function flat(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Does this account own it? null when it does not exist. A system without uids has one account to ask about. */
export function isOwnCapturePath(path: string): boolean | null {
  if (!existsSync(/*turbopackIgnore: true*/ path)) return null;
  const uid = process.getuid?.();
  return uid === undefined || statSync(/*turbopackIgnore: true*/ path).uid === uid;
}

type Typed = { prompt_id: string | null; text: string; at: string; mid_turn: boolean };
type TranscriptTimes = { calls: Map<string, string>; typed: Typed[] };

function textOf(content: unknown): string | null {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return null;
  const parts = content as Record<string, unknown>[];
  if (parts.some((p) => p?.["type"] === "tool_result")) return null;
  return parts.map((p) => str(p?.["text"]) ?? "").join(" ");
}

/** When each call returned and each text was typed, from a Claude transcript. */
export async function transcriptTimes(path: string): Promise<TranscriptTimes> {
  const calls = new Map<string, string>();
  const typed: Typed[] = [];
  const rl = createInterface({ input: createReadStream(/*turbopackIgnore: true*/ path, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const raw of rl) {
    // Most lines of a transcript are neither: test the raw line before parsing it.
    const wanted = raw.includes('"tool_use"') || raw.includes('"tool_result"') || raw.includes('"promptId"') || raw.includes('"queued_command"');
    if (!wanted) continue;
    let r: Record<string, unknown>;
    try {
      r = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      continue;
    }
    const at = iso(str(r["timestamp"]));
    if (!at || r["isSidechain"]) continue;
    const attachment = r["attachment"] as Record<string, unknown> | undefined;
    if (attachment?.["type"] === "queued_command") {
      const text = textOf(attachment["prompt"]);
      if (text) typed.push({ prompt_id: null, text: flat(text), at: iso(str(attachment["timestamp"])) ?? at, mid_turn: true });
      continue;
    }
    const content = (r["message"] as Record<string, unknown> | undefined)?.["content"];
    if (Array.isArray(content)) {
      for (const part of content as Record<string, unknown>[]) {
        const id = part?.["type"] === "tool_result" ? str(part["tool_use_id"]) : part?.["type"] === "tool_use" ? str(part["id"]) : null;
        // The result's line comes after the call's, so a call that returned keeps the time it returned.
        if (id) calls.set(id, at);
      }
    }
    if (r["type"] === "user" && !r["isMeta"] && !r["isCompactSummary"]) {
      const text = textOf(content);
      if (text) typed.push({ prompt_id: str(r["promptId"]), text: flat(text), at, mid_turn: false });
    }
  }
  return { calls, typed };
}

/** The files an apply_patch names, or null when the call was not a patch. */
export function patchedFiles(patch: string): { path: string; kind: string }[] | null {
  if (!patch.includes("*** Begin Patch")) return null;
  const kinds: Record<string, string> = { "Add File": "created", "Update File": "changed", "Delete File": "deleted", "Move to": "moved" };
  return [...patch.matchAll(/^\*\*\* (Add File|Update File|Delete File|Move to): (.+)$/gm)].map((m) => ({ path: m[2].trim(), kind: kinds[m[1]] }));
}

const PASSING = /^\/(?:var\/)?tmp\/|\/(?:node_modules|\.git|__pycache__)\//;

function isPassing(path: string, cwd: string | null): boolean {
  if (!PASSING.test(path)) return false;
  // A session that works in a temp folder writes its work there.
  return !(cwd && path.startsWith(`${cwd}/`) && !PASSING.test(path.slice(cwd.length)));
}

/** Where a list went back on itself: reopened, reworded back, deleted and added again. */
export function todoReturns(list: TodoList): TodoReturn[] {
  const out: TodoReturn[] = [];
  const wordings = new Map<string, Set<string>>();
  const gone = new Set<string>();
  for (const step of list.steps) {
    for (const c of step.changes) {
      const mark = { ...(c.id ? { id: c.id } : {}), text: c.text, step: step.n, at: iso(step.at) };
      if (c.kind === "added") {
        if (gone.has(flat(c.text).toLowerCase())) out.push({ kind: "added_again", ...mark });
      } else if (c.kind === "deleted" || c.kind === "removed") {
        gone.add(flat(c.text).toLowerCase());
      } else if (c.kind === "status" && c.from === "completed") {
        out.push({ kind: "reopened", ...mark });
      } else if (c.kind === "reworded" && c.from && c.to) {
        // An item without an id is followed through its wordings.
        const key = c.id ?? c.from;
        const past = wordings.get(key) ?? new Set<string>();
        if (past.has(c.to)) out.push({ kind: "reworded_back", ...mark });
        past.add(c.from);
        if (!c.id) wordings.delete(key);
        wordings.set(c.id ?? c.to, past);
      }
    }
  }
  return out;
}

function listOf(list: TodoList): TimelineList {
  const deleted = list.steps.flatMap((step) =>
    step.changes
      .filter((c) => c.kind === "deleted" || c.kind === "removed")
      .map((c) => ({ ...(c.id ? { id: c.id } : {}), text: c.text, ...(c.from ? { from: c.from } : {}), step: step.n, at: iso(step.at) }))
  );
  return {
    list: list.list,
    harness: list.harness,
    ...(list.list.includes("@") && list.agent_id ? { agent_id: list.agent_id } : {}),
    calls: list.steps.length,
    first_at: iso(list.first_at),
    last_at: iso(list.last_at),
    counts: list.counts,
    items: list.items,
    deleted,
    returns: todoReturns(list)
  };
}

type Atom = Exclude<TimelineEntry, TimelineGap> & { seq: number };
type FileAtom = Base & { path: string; change: string | null; seq: number };

const ORDER: Record<TimelineKind, number> = { prompt: 0, steering: 0, todo: 1, file: 2, commit: 3 };

function byTime(a: { at: string | null; seq: number; kind: TimelineKind }, b: { at: string | null; seq: number; kind: TimelineKind }): number {
  if (a.at !== b.at) {
    if (a.at === null) return 1;
    if (b.at === null) return -1;
    return a.at < b.at ? -1 : 1;
  }
  return ORDER[a.kind] - ORDER[b.kind] || a.seq - b.seq;
}

/** What to keep first when the session holds more than `limit`: the words, then what changed the list's meaning. */
function rank(e: Atom): number {
  if (isWords(e)) return 0;
  if (e.kind === "todo") return e.changes.some((c) => c.kind !== "status" || c.from === "completed") ? 1 : 3;
  return e.kind === "commit" ? 2 : 4;
}

function add(into: Partial<Record<TimelineKind, number>>, kind: TimelineKind, n = 1): void {
  into[kind] = (into[kind] ?? 0) + n;
}

/** Keep `limit` entries, and leave a gap where the others stood. */
export function boundEntries(entries: Atom[], limit: number): { entries: TimelineEntry[]; left_out: Partial<Record<TimelineKind, number>> } {
  const left_out: Partial<Record<TimelineKind, number>> = {};
  const keep = new Set<Atom>();
  // The opening prompt always stays. Within a rank the newest stay: they hold the state the session ended in.
  const opening = entries.find((e) => e.kind === "prompt");
  if (opening) keep.add(opening);
  for (let r = 0; r <= 4 && keep.size < limit; r += 1) {
    const ranked = entries.filter((e) => rank(e) === r && !keep.has(e));
    for (const e of ranked.slice(-(limit - keep.size))) keep.add(e);
  }
  const out: TimelineEntry[] = [];
  for (const e of entries) {
    if (keep.has(e)) {
      const { seq: _seq, ...entry } = e;
      out.push(entry as TimelineEntry);
      continue;
    }
    add(left_out, e.kind);
    const last = out[out.length - 1];
    if (last?.kind === "gap") {
      add(last.left_out, e.kind);
      last.until = e.at ?? last.until;
    } else {
      out.push({ kind: "gap", at: e.at, until: e.at, left_out: { [e.kind]: 1 } });
    }
  }
  return { entries: out, left_out };
}

/** Read one session and put it in order of time. Throws `NotOwnCapture` for another account's. */
export async function readTimeline(idOrDir: string, options: TimelineOptions = {}): Promise<SessionTimeline> {
  const dir = resolveSessionDir(idOrDir, options.root);
  const own = isOwnCapturePath(dir);
  if (own === null) throw new Error(`no capture of ${basename(dir)} in ${join(dir, "..")}`);
  if (!own) throw new NotOwnCapture(`the capture of ${basename(dir)} belongs to another account; run this as that account`);

  const not_owned: string[] = [];
  const { events, report } = await readSession(idOrDir, {
    ...options,
    fileFilter: (name, stem) => {
      if (isOwnCapturePath(join(dir, name)) === false) {
        not_owned.push(name);
        return false;
      }
      return options.fileFilter ? options.fileFilter(name, stem) : true;
    }
  });
  const notes: string[] = [];
  let times: TranscriptTimes = { calls: new Map(), typed: [] };
  // Only a producer that stamps nothing needs its transcript.
  if (report.ordering !== "producer-timestamps") {
    const candidates = [transcriptOf(events), join(dir, "_transcript_final.jsonl")].filter((p): p is string => p !== null);
    const path = candidates.find((p) => isOwnCapturePath(p) === true);
    if (path) times = await transcriptTimes(path);
    else notes.push("No transcript of this account was found, so a prompt's time is a bound and a call's time is its ledger's.");
  }
  return buildTimeline(events, projectSession(events, report), { ...options, times, not_owned, notes });
}

/** The view over records already read. `readTimeline` is the door that checks the owner. */
export function buildTimeline(
  events: InterpreterEvent[],
  projection: SessionProjection,
  options: TimelineOptions & { times?: TranscriptTimes; not_owned?: string[]; notes?: string[] } = {}
): SessionTimeline {
  const L = TIMELINE_LIMITS;
  const times = options.times ?? { calls: new Map<string, string>(), typed: [] };
  const notes = [...(options.notes ?? [])];

  let cwd: string | null = null;
  const stamped = new Map<string, string>();
  const callEvents = new Map<string, InterpreterEvent>();
  for (const e of events) {
    cwd = cwd ?? str(e.payload["cwd"]);
    const id = str(e.payload["tool_use_id"]);
    if (!id) continue;
    const at = e.at_inferred ? null : iso(e.at);
    const returned = e.canonical_event === "tool.after";
    // The time a call returned stands over the time it was proposed.
    if (at && (returned || !stamped.has(id))) stamped.set(id, at);
    if (returned) callEvents.set(id, e);
  }
  const timeOf = (id: string | null, own: string | null): Pick<Base, "at" | "at_source"> => {
    const seen = id ? times.calls.get(id) : undefined;
    if (seen) return { at: seen, at_source: "transcript" };
    if (own) return { at: own, at_source: "capture" };
    const other = id ? stamped.get(id) : undefined;
    return other ? { at: other, at_source: "same_call" } : { at: null, at_source: "unknown" };
  };
  const idsOf = (p: Record<string, unknown>): Pick<Base, "prompt_id" | "turn_id" | "agent_id"> => ({
    ...(str(p["prompt_id"]) ? { prompt_id: str(p["prompt_id"]) as string } : {}),
    ...(str(p["turn_id"]) ? { turn_id: str(p["turn_id"]) as string } : {}),
    ...(str(p["agent_id"]) ? { agent_id: str(p["agent_id"]) as string } : {})
  });

  // The TODO steps. A step says who made it through the call it was.
  const timeline = buildTodoTimeline(events);
  const todos: (TimelineTodo & { seq: number })[] = [];
  let seq = 0;
  for (const list of timeline.lists) {
    for (const s of list.steps) {
      // A read of the list that found nothing new is not a step of the work.
      if ((s.op === "list" || s.op === "get") && s.changes.length === 0) continue;
      const changes = s.changes.map((c) => ({
        ...c,
        text: clip(c.text, L.itemChars),
        ...(c.from ? { from: clip(c.from, L.itemChars) } : {}),
        ...(c.to ? { to: clip(c.to, L.itemChars) } : {})
      }));
      todos.push({
        kind: "todo",
        ...timeOf(s.tool_use_id ?? null, timeline.source === "ledger" ? iso(s.at) : (stamped.get(s.tool_use_id ?? "") ?? null)),
        ...idsOf(s as unknown as Record<string, unknown>),
        list: list.list,
        step: s.n,
        tool: s.tool,
        changes: changes.slice(0, L.changesPerEntry),
        ...(changes.length > L.changesPerEntry ? { more_changes: changes.length - L.changesPerEntry } : {}),
        ...(s.explanation ? { explanation: clip(s.explanation, L.itemChars) } : {}),
        ...(s.note ? { note: s.note } : {}),
        answers: null,
        answers_by: null,
        seq: (seq += 1)
      });
    }
  }

  // The files: the files-written index when a call has one, else the call's own input.
  const files: FileAtom[] = [];
  const passing = new Set<string>();
  let passingWrites = 0;
  // The paths the agent named in a write tool. The scan of a shell command also sees what a checkout wrote.
  const namedPaths = new Set<string>();
  const pushFile = (path: string, change: string | null, named: boolean, base: Base): void => {
    if (!options.allFiles && isPassing(path, cwd)) {
      passing.add(path);
      passingWrites += 1;
      return;
    }
    if (named) namedPaths.add(path);
    files.push({ ...base, path, change, seq: (seq += 1) });
  };
  const indexed = new Set<string>();
  for (const e of events) {
    if (e.mapping_source !== "side_ledger" || e.native_event !== "files_written") continue;
    const path = str(e.payload["path"]);
    if (!path) continue;
    const id = str(e.payload["tool_use_id"]);
    if (id) indexed.add(id);
    pushFile(path, str(e.payload["kind"]), WRITE_TOOLS.has(str(e.payload["tool_name"]) ?? ""), { ...timeOf(id, e.at_inferred ? null : iso(e.at)), ...idsOf(e.payload) });
  }
  for (const [id, e] of callEvents) {
    const tool = str(e.payload["tool_name"]) ?? "";
    if (indexed.has(id)) continue;
    const target = toolTarget(e.payload);
    if (!target) continue;
    const base = { ...timeOf(id, e.at_inferred ? null : iso(e.at)), ...idsOf(e.payload) };
    const patched = patchedFiles(target);
    if (patched) for (const f of patched) pushFile(f.path, f.kind, true, base);
    else if (WRITE_TOOLS.has(tool) && tool !== "apply_patch") pushFile(target, null, true, base);
  }
  if (events.length > 0 && indexed.size === 0) {
    notes.push("This capture has no files-written index: a file a shell command wrote is not listed.");
  }

  // The commits: the calls, then what only the publication index holds.
  const commits: (TimelineCommit & { seq: number })[] = [];
  const pushCommit = (c: { sha: string; subject: string | null; branch: string | null; dir: string | null; repo: string | null }, base: Base): void => {
    const known = commits.find((k) => k.sha.startsWith(c.sha) || c.sha.startsWith(k.sha));
    if (known) {
      // The index checked the tree the commit was made in; the call's text is a guess at it.
      known.dir = c.dir ?? known.dir;
      known.repo = c.repo ?? known.repo;
      return;
    }
    commits.push({ kind: "commit", ...base, ...c, subject: c.subject ? clip(c.subject, 160) : null, on_origin: null, patch_on_origin: null, answers: null, answers_by: null, seq: (seq += 1) });
  };
  for (const [id, e] of callEvents) {
    const command = toolTarget(e.payload);
    if (!command) continue;
    for (const c of commitsIn(e)) {
      pushCommit(
        { sha: c.sha, subject: c.subject, branch: c.branch, dir: gitDirOf(command, str(e.payload["cwd"])), repo: null },
        { ...timeOf(id, e.at_inferred ? null : iso(e.at)), ...idsOf(e.payload) }
      );
    }
  }
  for (const p of projection.publications) {
    const sha = p.kind === "commit" ? str(p.detail["sha"]) : null;
    if (!sha) continue;
    pushCommit(
      { sha, subject: str(p.detail["subject"]), branch: str(p.detail["branch"]), dir: str(p.detail["dir"]), repo: p.repo },
      { ...timeOf(p.tool_use_id, iso(p.at)), ...(p.prompt_id ? { prompt_id: p.prompt_id } : {}), ...(p.agent_id ? { agent_id: p.agent_id } : {}) }
    );
  }

  // The words. A typed line of the transcript is used once, matched by its text, then by its id.
  const firstCall = new Map<string, string>();
  for (const e of [...todos, ...files, ...commits]) {
    for (const id of [e.prompt_id, e.turn_id]) {
      if (id && e.at && (!firstCall.has(id) || e.at < (firstCall.get(id) as string))) firstCall.set(id, e.at);
    }
  }
  for (const e of callEvents.values()) {
    const id = str(e.payload["prompt_id"]);
    const at = times.calls.get(str(e.payload["tool_use_id"]) ?? "");
    if (id && at && (!firstCall.has(id) || at < (firstCall.get(id) as string))) firstCall.set(id, at);
  }
  const unused = [...times.typed];
  const take = (match: (t: Typed) => boolean): Typed | undefined => {
    const i = unused.findIndex(match);
    return i < 0 ? undefined : unused.splice(i, 1)[0];
  };
  let machine_prompts = 0;
  const words: (TimelineWords & { seq: number })[] = [];
  for (const e of events) {
    if (e.canonical_event !== "prompt.submit") continue;
    const text = promptTextOf(e.payload)?.trim();
    if (!text) continue;
    const ids = idsOf(e.payload);
    const same = flat(text);
    const line = take((t) => t.text === same) ?? take((t) => !!t.prompt_id && t.prompt_id === ids.prompt_id && !t.mid_turn);
    if (MACHINE_PROMPT.test(text)) {
      machine_prompts += 1;
      continue;
    }
    const own = e.at_inferred ? null : iso(e.at);
    const bound = firstCall.get(ids.prompt_id ?? ids.turn_id ?? "");
    const at: Pick<Base, "at" | "at_source"> = line
      ? { at: line.at, at_source: "transcript" }
      : own
        ? { at: own, at_source: "capture" }
        : bound
          ? { at: bound, at_source: "bound" }
          : { at: null, at_source: "unknown" };
    words.push({ kind: "steering", ref: "", ...at, ...ids, text, chars: text.length, clipped: false, mid_turn: line ? line.mid_turn : null, seq: (seq += 1) });
  }
  words.sort(byTime);
  words.forEach((w, i) => {
    w.kind = i === 0 ? "prompt" : "steering";
    w.ref = i === 0 ? "P1" : `S${i}`;
    const max = options.full ? Infinity : i === 0 ? L.openingChars : L.steeringChars;
    if (w.text.length > max) {
      w.text = `${w.text.slice(0, max - 1)}…`;
      w.clipped = true;
    }
  });

  const answering = (e: Base): Answering => {
    const before = words.filter((w) => w.at !== null && (e.at === null || w.at <= e.at));
    const last = (list: typeof words) => list[list.length - 1]?.ref ?? null;
    for (const key of ["prompt_id", "turn_id"] as const) {
      const id = e[key];
      if (!id) continue;
      const same = words.filter((w) => w[key] === id);
      if (same.length === 0) continue;
      const ref = last(same.filter((w) => e.at === null || w.at === null || w.at <= e.at)) ?? same[0].ref;
      return { answers: ref, answers_by: key };
    }
    const ref = e.at === null ? null : last(before);
    return { answers: ref, answers_by: ref ? "time" : null };
  };
  for (const e of [...todos, ...commits]) Object.assign(e, answering(e));

  // Files written one after the other, with nothing else between them, are one entry.
  const singles: Atom[] = files.map((f) => {
    const { path, change, ...base } = f;
    return { kind: "file", ...base, ...answering(f), until: f.at, writes: 1, files: [{ path, writes: 1, kinds: change ? [change] : [] }], more: 0 };
  });
  const all: Atom[] = [];
  for (const e of [...words, ...todos, ...commits, ...singles].sort(byTime)) {
    const last = all[all.length - 1];
    if (e.kind === "file" && last?.kind === "file" && last.answers === e.answers && last.agent_id === e.agent_id && (last.at === null) === (e.at === null)) {
      last.writes += 1;
      last.until = e.at;
      const f = e.files[0];
      const known = last.files.find((k) => k.path === f.path);
      if (!known) last.files.push(f);
      else {
        known.writes += 1;
        for (const k of f.kinds) if (!known.kinds.includes(k)) known.kinds.push(k);
      }
    } else all.push(e);
  }
  for (const e of all) {
    if (e.kind !== "file") continue;
    e.files.sort((a, b) => Number(namedPaths.has(b.path)) - Number(namedPaths.has(a.path)) || b.writes - a.writes);
    e.more = Math.max(0, e.files.length - L.pathsPerEntry);
    e.files = e.files.slice(0, L.pathsPerEntry);
  }

  const totals = Object.fromEntries(TIMELINE_KINDS.map((k) => [k, 0])) as Record<TimelineKind, number>;
  for (const e of all) totals[e.kind] += 1;

  const now = options.now ?? Date.now();
  const since = options.since ? parseInstant(options.since, now) : null;
  const until = options.until ? parseInstant(options.until, now) : null;
  const by_filter: Partial<Record<TimelineKind, number>> = {};
  const wanted = all.filter((e) => {
    const ms = e.at ? Date.parse(e.at) : null;
    const inWindow = ms === null ? since === null && until === null : (since === null || ms >= since) && (until === null || ms <= until);
    const keep = inWindow && (!options.kinds?.length || options.kinds.includes(e.kind));
    if (!keep) add(by_filter, e.kind);
    return keep;
  });
  const bounded = boundEntries(wanted, Math.max(1, options.limit ?? L.entries));

  for (const e of bounded.entries) {
    if (e.kind !== "commit") continue;
    if (options.checkGit === false) continue;
    const checked = checkCommit(e.sha, e.dir);
    e.on_origin = checked.on_origin;
    e.patch_on_origin = checked.patch_on_origin;
    e.repo = checked.repo ?? e.repo;
    if (!e.subject && checked.subject) e.subject = clip(checked.subject, 160);
  }

  const bounds = all.filter((e) => e.at_source === "bound").length;
  const unknown = all.filter((e) => e.at_source === "unknown").length;
  if (bounds) notes.push(`${bounds} prompt(s) carry no time of their own: each is placed at the first call of its turn, so it was typed no later.`);
  if (unknown) notes.push(`${unknown} entr${unknown === 1 ? "y has" : "ies have"} no time in any record and stand at the end.`);
  if (timeline.source === "none") notes.push("No TODO call was captured. That is not evidence that the agent had no plan.");
  const timed = all.filter((e) => e.at !== null);

  return {
    session_id: projection.session_id,
    session_dir: projection.session_dir,
    agents: projection.read.agents,
    name: projection.binding?.name ?? null,
    episode: projection.binding?.episode?.id ?? null,
    cwd,
    state: { status: projection.state.status },
    window: { first_at: timed[0]?.at ?? null, last_at: timed[timed.length - 1]?.at ?? null },
    totals,
    entries: bounded.entries,
    lists: timeline.lists.map(listOf),
    left_out: {
      by_limit: bounded.left_out,
      by_filter,
      machine_prompts,
      passing_files: { writes: passingWrites, paths: passing.size },
      not_owned: options.not_owned ?? [],
      truncated_ledgers: projection.read.truncated_files
    },
    notes
  };
}

const NAMES: Record<TimelineKind, [string, string]> = {
  prompt: ["opening prompt", "opening prompts"],
  steering: ["steering", "steerings"],
  todo: ["todo step", "todo steps"],
  file: ["group of files", "groups of files"],
  commit: ["commit", "commits"]
};

function countsOf(counts: Partial<Record<TimelineKind, number>>): string {
  return TIMELINE_KINDS.filter((k) => counts[k])
    .map((k) => `${counts[k]} ${NAMES[k][counts[k] === 1 ? 0 : 1]}`)
    .join(", ");
}

function clock(at: string | null): string {
  return at ? at.slice(11, 19) : "time unknown";
}

function dateClock(at: string | null): string {
  return at ? `${at.slice(0, 10)} ${at.slice(11, 19)}` : "?";
}

function short(path: string, cwd: string | null): string {
  return cwd && path.startsWith(`${cwd}/`) ? path.slice(cwd.length + 1) : path;
}

/** The view as Markdown. Times are UTC. */
export function renderTimeline(t: SessionTimeline): string[] {
  const out: string[] = [`# Session ${t.session_id} in order of time`, ""];
  out.push(`- agent: ${t.agents.join(", ") || "unknown"}${t.name ? ` · name: ${t.name}` : ""}${t.episode ? ` · episode: ${t.episode}` : ""}`);
  out.push(`- folder: ${t.cwd ?? "unknown"}`);
  out.push(`- from ${dateClock(t.window.first_at)} to ${dateClock(t.window.last_at)}, UTC`);
  out.push(`- holds ${countsOf(t.totals) || "none of these records"}`);
  out.push(`- state: ${t.state.status}`);

  let day: string | null = null;
  let current: string | null = null;
  for (const e of t.entries) {
    const d = e.at ? e.at.slice(0, 10) : "No time recorded";
    if (d !== day) {
      out.push("", `## ${d}`, "");
      day = d;
    }
    if (e.kind === "gap") {
      out.push(`- … left out here, ${clock(e.at)} to ${dateClock(e.until)}: ${countsOf(e.left_out)}`);
      continue;
    }
    const time = `${clock(e.at)}${e.at_source === "bound" ? " or earlier" : ""}`;
    if (isWords(e)) {
      current = e.ref;
      const id = e.prompt_id ?? e.turn_id;
      out.push(`- ${time} **${e.ref} ${NAMES[e.kind][0]}**${e.mid_turn ? ", typed while the agent worked" : ""}${id ? ` · \`${id}\`` : ""} · ${e.chars} characters${e.clipped ? ", cut (--full prints it whole)" : ""}`);
      for (const l of e.text.split("\n")) out.push(`  > ${l}`.trimEnd());
      continue;
    }
    // The words an entry answers are the ones above it, except where they are not.
    const answers = e.answers !== current ? ` · answers ${e.answers ?? "no typed text"}` : "";
    const who = e.agent_id ? ` · subagent ${e.agent_id}` : "";
    if (e.kind === "todo") {
      out.push(`- ${time} **todo** ${e.list} #${e.step} · ${e.tool}${e.explanation ? ` · ${e.explanation}` : ""}${answers}${who}`);
      if (e.note) out.push(`  - (${e.note})`);
      for (const c of e.changes) out.push(`  - ${describeTodoChange(c)}`);
      if (e.more_changes) out.push(`  - … ${e.more_changes} more changes in this call (\`todos\` lists them)`);
    } else if (e.kind === "file") {
      const names = e.files.map((f) => `\`${short(f.path, t.cwd)}\`${f.writes > 1 ? ` ×${f.writes}` : ""}${f.kinds.includes("deleted") ? " (deleted)" : ""}`);
      const span = e.until && e.until !== e.at ? ` to ${e.until.slice(0, 10) === e.at?.slice(0, 10) ? clock(e.until) : dateClock(e.until)}` : "";
      out.push(`- ${time}${span} **files** ${e.writes} write${e.writes === 1 ? "" : "s"}: ${names.join(", ")}${e.more ? ` and ${e.more} more` : ""}${answers}${who}`);
    } else {
      const origin = e.on_origin === true ? "on origin" : e.patch_on_origin ? "on origin under another sha" : e.on_origin === false ? "NOT on origin" : "origin not checked";
      out.push(`- ${time} **commit** \`${e.sha}\` ${e.repo ?? e.dir ?? "?"} · ${origin} · ${e.subject ?? "(no subject)"}${answers}${who}`);
    }
  }

  if (t.lists.length) out.push("", "## The lists as they ended");
  for (const l of t.lists) {
    out.push("", `### ${l.list} (${l.harness})${l.agent_id ? `, kept by subagent ${l.agent_id}` : ""}: ${summarizeCounts(l.counts)}`, "");
    for (const i of l.items) {
      out.push(`- ${todoMark(i.status)} ${i.id ? `#${i.id} ` : ""}${i.text}${i.blocked_by?.length ? ` · blocked by ${i.blocked_by.map((b) => `#${b}`).join(", ")}` : ""}`);
      if (i.description && flat(i.description) !== flat(i.text)) out.push(`  - ${clip(i.description, 400)}`);
    }
    for (const d of l.deleted) out.push(`- ${d.from === "completed" ? "[x]" : "[-]"} ${d.id ? `#${d.id} ` : ""}${d.text} · left the list at step ${d.step}${d.from ? `, ${d.from} until then` : ""}`);
    for (const r of l.returns) out.push(`- ↩ ${r.kind.replace(/_/g, " ")} at step ${r.step}: ${r.id ? `#${r.id} ` : ""}${r.text}`);
  }

  const o = t.left_out;
  const left = [
    ...(Object.keys(o.by_limit).length ? [`${countsOf(o.by_limit)}: more than --limit allows. --limit <n>, or --since and --until, shows them.`] : []),
    ...(Object.keys(o.by_filter).length ? [`${countsOf(o.by_filter)}: outside --since, --until or --kind.`] : []),
    ...(o.machine_prompts ? [`${o.machine_prompts} prompt(s) written by the harness or another session.`] : []),
    ...(o.passing_files.writes ? [`${o.passing_files.writes} write(s) to ${o.passing_files.paths} path(s) in temp folders, .git, node_modules or __pycache__ (--all-files lists them).`] : []),
    ...(o.not_owned.length ? [`${o.not_owned.length} ledger(s) of another account, not opened: ${o.not_owned.join(", ")}.`] : []),
    ...(o.truncated_ledgers.length ? [`The tail of ${o.truncated_ledgers.join(", ")}, past --max-bytes.`] : [])
  ];
  out.push("", "## Left out", "");
  if (left.length === 0) out.push("- Nothing.");
  for (const l of left) out.push(`- ${l}`);
  if (t.notes.length) out.push("", "## What this capture cannot say", "", ...t.notes.map((n) => `- ${n}`));
  return out;
}
