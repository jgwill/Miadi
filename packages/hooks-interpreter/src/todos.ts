// The evolution of an agent's TODO lists across a session.
//
// Claude Code keeps its list with TaskCreate, TaskUpdate, TaskList and TaskGet (2.1.x; tasks
// carry ids) and, before that, with TodoWrite (every call is the whole list). Codex keeps it with
// update_plan (every call is the whole list, steps without ids). The session-observability
// capture writes one line per call to `_<harness>_todos.jsonl` (claude kit 0.1.64, codex kit
// 0.1.10). This module folds those lines into each list's steps: what was added, reworded,
// moved between statuses, deleted, and what the list held after each call.
//
// A Claude capture made before the ledger is read from its PostToolUse records instead, with
// the same normalization. A session uses one or the other: plugin hooks load at session start.

import type { InterpreterEvent } from "./types";

export const TODO_TOOL_NAMES: readonly string[] = [
  "TodoWrite",
  "TaskCreate",
  "TaskUpdate",
  "TaskList",
  "TaskGet",
  "update_plan"
] as const;

export type TodoItem = {
  /** Task tools give ids; TodoWrite and update_plan items have none. */
  id?: string;
  text: string;
  status: string;
  active_form?: string;
  description?: string;
  blocked_by?: string[];
  owner?: string;
};

/** `unparsed`: a Codex update_plan whose argument was code, not a literal; the list is left as it was. */
export type TodoOp = "replace" | "create" | "update" | "delete" | "list" | "get" | "unparsed";

/** One ledger line, or one PostToolUse record normalized to the same shape. */
export type TodoRecord = {
  harness: string;
  tool: string;
  op: TodoOp;
  list: string;
  at: string | null;
  tool_use_id?: string;
  prompt_id?: string;
  turn_id?: string;
  agent_id?: string;
  task_id?: string;
  item?: TodoItem;
  items?: TodoItem[];
  changes?: Record<string, unknown>;
  explanation?: string;
  /** how the call reached the capture when it was not a plain tool call (Codex code mode: `exec`) */
  via?: string;
  note?: string;
  source: "ledger" | "hook_stream";
  seq: number;
};

export type TodoChangeKind = "added" | "removed" | "reworded" | "status" | "deleted" | "edited" | "resync";

export type TodoChange = {
  kind: TodoChangeKind;
  id?: string;
  text: string;
  from?: string;
  to?: string;
  field?: string;
};

export type TodoStep = {
  /** 1-based position of this call in its list */
  n: number;
  at: string | null;
  tool: string;
  op: TodoOp;
  tool_use_id?: string;
  prompt_id?: string;
  turn_id?: string;
  agent_id?: string;
  explanation?: string;
  via?: string;
  note?: string;
  changes: TodoChange[];
  /** the list after this call */
  items: TodoItem[];
};

export type TodoList = {
  list: string;
  harness: string;
  agent_id?: string;
  first_at: string | null;
  last_at: string | null;
  steps: TodoStep[];
  /** the list after its last call; deleted tasks are left out */
  items: TodoItem[];
  counts: Record<string, number>;
  /** how often each kind of change happened over the session */
  change_counts: Partial<Record<TodoChangeKind, number>>;
};

export type TodoTimeline = {
  source: "ledger" | "hook_stream" | "none";
  updates: number;
  lists: TodoList[];
};

function str(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number") return String(value);
  return undefined;
}

function rec(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      return rec(JSON.parse(value));
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** A task, a todo or a plan step, in any harness's spelling. */
export function todoItem(value: unknown): TodoItem | null {
  const r = rec(value);
  if (!r) return null;
  const text = str(r["text"]) ?? str(r["subject"]) ?? str(r["content"]) ?? str(r["step"]);
  if (text === undefined) return null;
  const item: TodoItem = { text, status: str(r["status"]) ?? "pending" };
  const id = str(r["id"]);
  if (id) item.id = id;
  const active = str(r["active_form"]) ?? str(r["activeForm"]);
  if (active) item.active_form = active;
  const description = str(r["description"]);
  if (description) item.description = description;
  const blocked = r["blocked_by"] ?? r["blockedBy"];
  if (Array.isArray(blocked) && blocked.length > 0) item.blocked_by = blocked.map(String);
  const owner = str(r["owner"]);
  if (owner) item.owner = owner;
  return item;
}

function items(value: unknown): TodoItem[] {
  return Array.isArray(value) ? value.map(todoItem).filter((i): i is TodoItem => i !== null) : [];
}

function fromLedger(payload: Record<string, unknown>, at: string | null, seq: number): TodoRecord | null {
  const tool = str(payload["tool"]);
  const op = str(payload["op"]) as TodoOp | undefined;
  if (!tool || !op) return null;
  const record: TodoRecord = {
    harness: str(payload["harness"]) ?? "unknown",
    tool,
    op,
    list: str(payload["list"]) ?? "todos",
    at: str(payload["at"]) ?? at,
    source: "ledger",
    seq
  };
  for (const key of ["tool_use_id", "prompt_id", "turn_id", "agent_id", "task_id", "explanation", "via"] as const) {
    const v = str(payload[key]);
    if (v) record[key] = v;
  }
  const item = todoItem(payload["item"]);
  if (item) record.item = item;
  if (Array.isArray(payload["items"])) record.items = items(payload["items"]);
  const changes = rec(payload["changes"]);
  if (changes) record.changes = changes;
  if (op === "unparsed") {
    const excerpt = str(payload["call_excerpt"]);
    record.note = `its argument is code the capture did not run; the list is left as it was${excerpt ? `: ${excerpt.slice(0, 120)}` : ""}`;
  }
  return record;
}

/**
 * A Claude PostToolUse record of a todo tool, normalized as the capture's ledger line is
 * (claude kit hooks/claude_hooks/todos.jq). null for any other tool.
 */
export function todoRecordFromHook(payload: Record<string, unknown>, at: string | null, seq: number): TodoRecord | null {
  const tool = str(payload["tool_name"]);
  if (!tool || !TODO_TOOL_NAMES.includes(tool)) return null;
  const input = rec(payload["tool_input"]) ?? {};
  const response = rec(payload["tool_response"]) ?? {};
  const agent = str(payload["agent_id"]);
  const base = {
    harness: tool === "update_plan" ? "codex" : "claude",
    tool,
    at,
    source: "hook_stream" as const,
    seq,
    ...(str(payload["tool_use_id"]) ? { tool_use_id: str(payload["tool_use_id"]) } : {}),
    ...(str(payload["prompt_id"]) ? { prompt_id: str(payload["prompt_id"]) } : {}),
    ...(str(payload["turn_id"]) ? { turn_id: str(payload["turn_id"]) } : {}),
    ...(agent ? { agent_id: agent } : {})
  };
  switch (tool) {
    case "TodoWrite":
      return { ...base, op: "replace", list: agent ? `todos@${agent}` : "todos", items: items(input["todos"]) };
    case "update_plan":
      return {
        ...base,
        op: "replace",
        list: agent ? `plan@${agent}` : "plan",
        items: items(input["plan"]),
        ...(str(input["explanation"]) ? { explanation: str(input["explanation"]) } : {})
      };
    case "TaskCreate": {
      const task = rec(response["task"]) ?? input;
      const item = todoItem({ ...input, ...task });
      return { ...base, op: "create", list: "tasks", ...(str(task["id"]) ? { task_id: str(task["id"]) } : {}), ...(item ? { item } : {}) };
    }
    case "TaskUpdate": {
      const { taskId, ...changes } = input;
      return {
        ...base,
        op: changes["status"] === "deleted" ? "delete" : "update",
        list: "tasks",
        ...(str(taskId) ? { task_id: str(taskId) } : {}),
        changes
      };
    }
    case "TaskList":
      return { ...base, op: "list", list: "tasks", items: items(response["tasks"]) };
    case "TaskGet": {
      const item = todoItem(response["task"]);
      return { ...base, op: "get", list: "tasks", ...(str(input["taskId"]) ? { task_id: str(input["taskId"]) } : {}), ...(item ? { item } : {}) };
    }
  }
  return null;
}

/** The todo records of a session, oldest first: its ledger when it has one, else its hook stream. */
export function todoRecords(events: InterpreterEvent[]): { source: TodoTimeline["source"]; records: TodoRecord[] } {
  const ledger: TodoRecord[] = [];
  const stream: TodoRecord[] = [];
  for (const event of events) {
    if (event.mapping_source === "side_ledger" && event.native_event === "todos") {
      const r = fromLedger(event.payload, event.at, event.seq);
      if (r) ledger.push(r);
    } else if (event.canonical_event === "tool.after") {
      const r = todoRecordFromHook(event.payload, event.at, event.seq);
      if (r) stream.push(r);
    }
  }
  const pick = ledger.length > 0 ? ledger : stream;
  const seen = new Set<string>();
  const records = pick
    .sort((a, b) => a.seq - b.seq)
    .filter((r) => {
      // one call is one record: a ledger line written twice (a retried hook) counts once
      if (!r.tool_use_id) return true;
      const key = `${r.list}\u0000${r.tool_use_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return { source: ledger.length > 0 ? "ledger" : stream.length > 0 ? "hook_stream" : "none", records };
}

function copy(list: TodoItem[]): TodoItem[] {
  return list.map((i) => ({ ...i, ...(i.blocked_by ? { blocked_by: [...i.blocked_by] } : {}) }));
}

/** Changes between two whole lists whose items have no ids: matched by text, then by position. */
export function diffTodoLists(prev: TodoItem[], next: TodoItem[]): TodoChange[] {
  const changes: TodoChange[] = [];
  const prevUsed = new Array<boolean>(prev.length).fill(false);
  const match = new Array<number>(next.length).fill(-1);
  next.forEach((item, j) => {
    const i = prev.findIndex((p, k) => !prevUsed[k] && p.text === item.text);
    if (i >= 0) {
      prevUsed[i] = true;
      match[j] = i;
    }
  });
  // An unmatched item where an unmatched one stood is the same item, reformulated, unless the one
  // that stood there was completed and this one is not: then the list went on to another step.
  // Without this a new plan written over a finished one reads as every step reopened (0.18.1).
  next.forEach((item, j) => {
    if (match[j] < 0 && j < prev.length && !prevUsed[j] && !(prev[j].status === "completed" && item.status !== "completed")) {
      prevUsed[j] = true;
      match[j] = j;
    }
  });
  next.forEach((item, j) => {
    const i = match[j];
    if (i < 0) {
      changes.push({ kind: "added", text: item.text, to: item.status });
      return;
    }
    const before = prev[i];
    if (before.text !== item.text) changes.push({ kind: "reworded", text: item.text, from: before.text, to: item.text });
    if (before.status !== item.status) changes.push({ kind: "status", text: item.text, from: before.status, to: item.status });
  });
  prev.forEach((item, i) => {
    if (!prevUsed[i]) changes.push({ kind: "removed", text: item.text, from: item.status });
  });
  return changes;
}

const FIELD_NAMES: Record<string, string> = { subject: "text", content: "text", activeForm: "active_form", blockedBy: "blocked_by" };

function applyUpdate(state: TodoItem[], id: string, raw: Record<string, unknown>): TodoChange[] {
  let item = state.find((i) => i.id === id);
  const changes: TodoChange[] = [];
  if (!item) {
    // a task created before the capture saw it, or by another session on a shared list
    item = { id, text: str(raw["subject"]) ?? `#${id}`, status: "pending" };
    state.push(item);
    changes.push({ kind: "added", id, text: item.text, field: "first seen in an update" });
  }
  for (const [key, value] of Object.entries(raw)) {
    const field = FIELD_NAMES[key] ?? key;
    if (field === "status") {
      const to = str(value);
      if (to && to !== item.status) {
        changes.push({ kind: "status", id, text: item.text, from: item.status, to });
        item.status = to;
      }
    } else if (field === "text") {
      const to = str(value);
      if (to && to !== item.text) {
        changes.push({ kind: "reworded", id, text: to, from: item.text, to });
        item.text = to;
      }
    } else if (field === "description" || field === "active_form" || field === "owner") {
      const to = str(value);
      if (to && to !== item[field]) {
        changes.push({ kind: "edited", id, text: item.text, field, ...(item[field] ? { from: item[field] } : {}), to });
        item[field] = to;
      }
    } else if (value !== undefined && value !== null) {
      changes.push({ kind: "edited", id, text: item.text, field: key, to: typeof value === "string" ? value : JSON.stringify(value) });
    }
  }
  return changes;
}

function resync(state: TodoItem[], snapshot: TodoItem[]): { items: TodoItem[]; changes: TodoChange[] } {
  const changes: TodoChange[] = [];
  const merged = snapshot.map((s) => {
    const known = s.id ? state.find((i) => i.id === s.id) : state.find((i) => i.text === s.text);
    if (!known) changes.push({ kind: "resync", id: s.id, text: s.text, field: "not seen before", to: s.status });
    else if (known.status !== s.status) changes.push({ kind: "resync", id: s.id, text: s.text, field: "status", from: known.status, to: s.status });
    else if (known.text !== s.text) changes.push({ kind: "resync", id: s.id, text: s.text, field: "text", from: known.text, to: s.text });
    return { ...(known ?? {}), ...s, ...(known?.description && !s.description ? { description: known.description } : {}) };
  });
  return { items: merged, changes };
}

function counts(list: TodoItem[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of list) out[i.status] = (out[i.status] ?? 0) + 1;
  return out;
}

/** Fold a session's todo records into its lists, each with every step it went through. */
export function buildTodoTimeline(events: InterpreterEvent[]): TodoTimeline {
  const { source, records } = todoRecords(events);
  const lists = new Map<string, { list: TodoList; state: TodoItem[] }>();
  for (const r of records) {
    let entry = lists.get(r.list);
    if (!entry) {
      entry = {
        list: {
          list: r.list,
          harness: r.harness,
          ...(r.agent_id ? { agent_id: r.agent_id } : {}),
          first_at: r.at,
          last_at: r.at,
          steps: [],
          items: [],
          counts: {},
          change_counts: {}
        },
        state: []
      };
      lists.set(r.list, entry);
    }
    let changes: TodoChange[] = [];
    switch (r.op) {
      case "replace": {
        const next = copy(r.items ?? []);
        changes = diffTodoLists(entry.state, next);
        entry.state = next;
        break;
      }
      case "create": {
        if (!r.item) break;
        const id = r.task_id ?? r.item.id;
        const existing = id ? entry.state.find((i) => i.id === id) : undefined;
        if (existing) {
          changes = applyUpdate(entry.state, id as string, { subject: r.item.text, status: r.item.status });
        } else {
          const item = { ...r.item, ...(id ? { id } : {}) };
          entry.state.push(item);
          changes = [{ kind: "added", ...(id ? { id } : {}), text: item.text, to: item.status }];
        }
        break;
      }
      case "update": {
        if (r.task_id) changes = applyUpdate(entry.state, r.task_id, r.changes ?? {});
        break;
      }
      case "delete": {
        const i = entry.state.findIndex((t) => t.id === r.task_id);
        const text = i >= 0 ? entry.state[i].text : `#${r.task_id ?? "?"}`;
        changes = [{ kind: "deleted", ...(r.task_id ? { id: r.task_id } : {}), text, ...(i >= 0 ? { from: entry.state[i].status } : {}) }];
        if (i >= 0) entry.state.splice(i, 1);
        break;
      }
      case "list": {
        const out = resync(entry.state, r.items ?? []);
        entry.state = out.items;
        changes = out.changes;
        break;
      }
      case "get": {
        if (r.item) {
          const out = resync(entry.state.filter((i) => i.id === (r.task_id ?? r.item?.id)), [{ ...r.item, ...(r.task_id ? { id: r.task_id } : {}) }]);
          changes = out.changes;
          const i = entry.state.findIndex((t) => t.id === (r.task_id ?? r.item?.id));
          if (i >= 0) entry.state[i] = out.items[0];
          else entry.state.push(out.items[0]);
        }
        break;
      }
    }
    const list = entry.list;
    list.steps.push({
      n: list.steps.length + 1,
      at: r.at,
      tool: r.tool,
      op: r.op,
      ...(r.tool_use_id ? { tool_use_id: r.tool_use_id } : {}),
      ...(r.prompt_id ? { prompt_id: r.prompt_id } : {}),
      ...(r.turn_id ? { turn_id: r.turn_id } : {}),
      ...(r.agent_id ? { agent_id: r.agent_id } : {}),
      ...(r.explanation ? { explanation: r.explanation } : {}),
      ...(r.via ? { via: r.via } : {}),
      ...(r.note ? { note: r.note } : {}),
      changes,
      items: copy(entry.state)
    });
    for (const c of changes) list.change_counts[c.kind] = (list.change_counts[c.kind] ?? 0) + 1;
    if (r.at) {
      if (!list.first_at || r.at < list.first_at) list.first_at = r.at;
      if (!list.last_at || r.at > list.last_at) list.last_at = r.at;
    }
  }
  const out: TodoList[] = [];
  for (const { list, state } of lists.values()) {
    list.items = copy(state);
    list.counts = counts(state);
    out.push(list);
  }
  return { source, updates: records.length, lists: out };
}

const MARK: Record<string, string> = { pending: "[ ]", in_progress: "[>]", completed: "[x]", deleted: "[-]" };

/** The sign a status is drawn with. Exported since 0.18.0. */
export function todoMark(status: string): string {
  return MARK[status] ?? `[${status}]`;
}

/** One change as a line. Exported since 0.18.0. */
export function describeTodoChange(c: TodoChange): string {
  const who = c.id ? `#${c.id} ` : "";
  switch (c.kind) {
    case "added":
      return `+ ${who}${todoMark(c.to ?? "pending")} ${c.text}${c.field ? ` (${c.field})` : ""}`;
    case "removed":
      return `- ${who}${c.text}`;
    case "deleted":
      return `✗ ${who}${c.text}`;
    case "reworded":
      return `~ ${who}"${c.from}" → "${c.to}"`;
    case "status":
      return `→ ${who}${c.text}: ${c.from} → ${c.to}`;
    case "edited":
      return `· ${who}${c.text}: ${c.field} set`;
    case "resync":
      return `= ${who}${c.text}: ${c.field}${c.from ? ` ${c.from} → ${c.to}` : ""} (the list call disagreed with what the capture had folded)`;
  }
}

export function summarizeCounts(c: Record<string, number>): string {
  const order = ["completed", "in_progress", "pending"];
  const keys = [...order.filter((k) => c[k]), ...Object.keys(c).filter((k) => !order.includes(k))];
  return keys.map((k) => `${c[k]} ${k}`).join(", ") || "empty";
}

/** The timeline as text: each list, each call with what it changed, then the list as it ended. */
export function renderTodoTimeline(t: TodoTimeline, opts: { items?: boolean } = {}): string[] {
  const out: string[] = [];
  if (t.lists.length === 0) {
    out.push("todos     none: no TodoWrite, Task or update_plan call was captured");
    return out;
  }
  out.push(`todos     ${t.lists.length} list${t.lists.length === 1 ? "" : "s"}, ${t.updates} call${t.updates === 1 ? "" : "s"} (from the ${t.source === "ledger" ? "todos ledger" : "PostToolUse records"})`);
  for (const list of t.lists) {
    out.push("");
    out.push(`list ${list.list} · ${list.harness}${list.agent_id ? ` · agent ${list.agent_id}` : ""} · ${list.steps.length} call${list.steps.length === 1 ? "" : "s"} · ends ${summarizeCounts(list.counts)}`);
    for (const step of list.steps) {
      out.push(`  ${String(step.n).padStart(2)} ${step.at ?? "?"} ${step.tool}${step.explanation ? ` · ${step.explanation}` : ""}`);
      if (step.note) out.push(`       (${step.note})`);
      else if (step.changes.length === 0) out.push(`       (no change)`);
      for (const c of step.changes) out.push(`       ${describeTodoChange(c)}`);
      if (opts.items) for (const i of step.items) out.push(`         ${todoMark(i.status)} ${i.id ? `#${i.id} ` : ""}${i.text}`);
    }
    out.push(`  final:`);
    for (const i of list.items) out.push(`    ${todoMark(i.status)} ${i.id ? `#${i.id} ` : ""}${i.text}`);
  }
  return out;
}
