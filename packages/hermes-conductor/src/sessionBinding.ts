import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export type SessionBindingEvent = "session.start" | "session.end" | "session.reset";

export interface TerminalBindingName {
  name: string;
  source: string;
  since: number;
  former: string[];
}

export interface TerminalBindingTeam {
  id: string;
  source: string;
}

export interface TmuxTerminalBinding {
  session: string;
  window: number;
  pane: number;
  pane_id?: string;
  socket?: string;
}

/**
 * Append-only identity record consumed by IronSilk/Tide 0.9.35+.
 *
 * `tmux` is deliberately optional: gateway and messaging sessions are real
 * Hermes sessions but do not occupy a terminal pane. Consumers must never
 * invent pane coordinates for them.
 */
export interface TerminalBindingRecord {
  at: string;
  event: SessionBindingEvent;
  source: string;
  agent: string;
  session_id: string;
  cwd: string;
  pid: number;
  argv: string[];
  launch_alias: string;
  name: TerminalBindingName;
  tmux?: TmuxTerminalBinding;
  team: TerminalBindingTeam;
  episode: string | null;
  platform?: string;
  model?: string;
  reason?: string;
}

export interface MakeTerminalBindingInput {
  event: SessionBindingEvent;
  sessionId: string;
  at?: string;
  source?: string;
  agent?: string;
  cwd?: string;
  pid?: number;
  argv?: string[];
  launchAlias?: string;
  name?: string;
  nameSource?: string;
  formerNames?: string[];
  tmux?: TmuxTerminalBinding;
  team?: TerminalBindingTeam;
  episode?: string | null;
  platform?: string;
  model?: string;
  reason?: string;
}

function validSessionId(value: string): boolean {
  return Boolean(value) && value !== "." && value !== ".." && !value.includes("/") && !value.includes("\\");
}

export function makeTerminalBinding(input: MakeTerminalBindingInput): TerminalBindingRecord {
  if (!validSessionId(input.sessionId)) {
    throw new Error(`invalid session id: ${JSON.stringify(input.sessionId)}`);
  }
  const at = input.at ?? new Date().toISOString();
  const record: TerminalBindingRecord = {
    at,
    event: input.event,
    source: input.source ?? "hermes-plugin",
    agent: input.agent ?? "hermes",
    session_id: input.sessionId,
    cwd: input.cwd ?? "",
    pid: input.pid ?? 0,
    argv: [...(input.argv ?? [])],
    launch_alias: input.launchAlias ?? "",
    name: {
      name: input.name ?? "",
      source: input.nameSource ?? "hermes",
      since: Date.parse(at),
      former: [...(input.formerNames ?? [])]
    },
    team: input.team ?? { id: "unassigned", source: "no rule matched" },
    episode: input.episode ?? null
  };
  if (input.tmux) record.tmux = { ...input.tmux };
  if (input.platform) record.platform = input.platform;
  if (input.model) record.model = input.model;
  if (input.reason) record.reason = input.reason;
  return record;
}

export function appendTerminalBinding(record: TerminalBindingRecord, sessionRoot: string): string {
  mkdirSync(join(sessionRoot, record.session_id), { recursive: true });
  const dataDir = join(sessionRoot, "data");
  mkdirSync(dataDir, { recursive: true });
  const path = join(dataDir, "terminal_bindings.jsonl");
  appendFileSync(path, `${JSON.stringify(record)}\n`);
  return path;
}
