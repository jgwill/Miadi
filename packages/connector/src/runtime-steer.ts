/**
 * The connector's half of the terminal-agent steering contract (jgwill/Miadi#930, #942; STEERING.md).
 *
 * The connector admits a correction and hands it to the bound session's own inbox. It never
 * watches tools, never waits for idle and never decides when the model reads it: that is the
 * runtime's. Each provider's adapter (jgwill/miadi-orchestration-kit) reads the same file contract:
 * <root>/<session_id>/{adapter.json,pending,claimed,expired,withdrawn,rejected,revoked,receipts.jsonl}.
 * steering-adapters.ts holds which providers have one and what each was shown to do. A provider with
 * none answers unsupported with the exact reason, and one provider's semantics are never assumed of another.
 *
 * Delivery is read from its own evidence: the connector's write, the adapter's receipt and the record
 * the agent itself wrote. A pane echo or a spinner is none of these.
 */
import { createHash } from "node:crypto";
import { appendFileSync, closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, statSync, writeFileSync, writeSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { factoryDir } from "./queue-state.js";
import { ADAPTERS, adapterOf, adapterOfRoute, isInboxRoute, type InboxRoute, type SteerableProvider } from "./steering-adapters.js";

export const STEER_PROTOCOL = 1;
/** A correction no continuation consumed in a day is stale: the work has moved on. A grant's own expiry comes sooner when it has one. */
export const ENVELOPE_TTL_MS = 24 * 60 * 60 * 1000;
export const CLAUDE_ADAPTER = "miadi-session-observability 0.1.34 or later";
export { STEERING_CONTRACT_ID } from "./steering-adapters.js";
const INBOX_DIRS = ["pending", "claimed", "expired", "withdrawn", "rejected"] as const;
/** How much transcript one read scans after the steer was queued. */
const MAX_TRANSCRIPT_SCAN = 32 * 1024 * 1024;
const MAX_NEXT_ACTIONS = 5;

export const DELIVERY_STATES = [
  "authorized",
  "forwarded_to_runtime",
  "queued_at_runtime",
  "delivered_to_agent_context",
  "acknowledged",
  "behavior_adjusted",
  "unsupported",
  "expired",
  "blocked",
  "unknown",
] as const;
export type DeliveryState = (typeof DELIVERY_STATES)[number];

export interface RuntimeDeps {
  root: string;
  claudeDir: string;
  isAlive?: (pid: number) => boolean;
}

export function steeringRoot(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_STEERING_DIR || join(factoryDir(env), "steering");
}

export function defaultRuntime(env: NodeJS.ProcessEnv = process.env): RuntimeDeps {
  return { root: steeringRoot(env), claudeDir: env.CLAUDE_CONFIG_DIR || join(env.HOME || homedir(), ".claude") };
}

const safe = (id: string): string => id.replace(/[^\w-]/g, "-");
const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");
const statOrNull = (path: string) => {
  try {
    return lstatSync(path);
  } catch {
    return null;
  }
};
const readJson = (path: string): Record<string, any> | null => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};

/** The token the agent names back in its own text: the same rule as the adapter's ackToken. */
export const ackToken = (steerId: string): string => `steer ${safe(steerId).replace(/^session_steer_request-/, "").slice(0, 8)}`;

export interface ClaudeSessionRecord {
  pid: number;
  sessionId: string;
  status?: string;
  tmux?: string;
  version?: string;
}

/** Claude Code's own record of a running session, `<claudeDir>/sessions/<pid>.json`, if its process lives. */
export function readClaudeSession(deps: RuntimeDeps, sessionId: string): ClaudeSessionRecord | null {
  return livingClaudeSessions(deps, sessionId)[0] ?? null;
}

/** Every Claude Code session of this account whose process lives, or the one with this id. */
function livingClaudeSessions(deps: RuntimeDeps, sessionId?: string): ClaudeSessionRecord[] {
  const dir = join(deps.claudeDir, "sessions");
  const alive =
    deps.isAlive ??
    ((pid: number) => {
      try {
        process.kill(pid, 0);
        return true;
      } catch {
        return false;
      }
    });
  let names: string[];
  try {
    names = readdirSync(dir).filter((n) => /^\d+\.json$/.test(n));
  } catch {
    return [];
  }
  const out: ClaudeSessionRecord[] = [];
  for (const name of names) {
    const r = readJson(join(dir, name));
    if (typeof r?.sessionId !== "string" || (sessionId && r.sessionId !== sessionId) || typeof r.pid !== "number" || !alive(r.pid)) continue;
    out.push(r as ClaudeSessionRecord);
    if (sessionId) break;
  }
  return out;
}

export type RuntimeRoute =
  | { route: InboxRoute; provider: SteerableProvider; session_id: string; seat: string; self_wakes: boolean; transcript_path?: string; adapter_version?: string }
  | { route: "none"; code: "unsupported" | "wrong_pane" | "stale_binding"; reason: string };

const defaultAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** A session's inbox folder and its adapter's file, only if this Unix account alone owns them. */
function ownedAdapter(deps: RuntimeDeps, sessionId: string): Record<string, any> | null {
  const dir = join(deps.root, safe(sessionId));
  const st = statOrNull(dir);
  if (!st?.isDirectory() || st.uid !== process.getuid?.() || (st.mode & 0o022) !== 0) return null;
  const adapter = readJson(join(dir, "adapter.json"));
  return adapter && adapter.protocol === STEER_PROTOCOL && adapter.session_id === sessionId ? adapter : null;
}

/** Every living adapter that says it runs in this pane of this tmux server. Exactly one is an address; none or two are not. */
function adaptersInPane(deps: RuntimeDeps, pane: string, socket?: string | null): Record<string, any>[] {
  const alive = deps.isAlive ?? defaultAlive;
  let names: string[];
  try {
    names = readdirSync(deps.root);
  } catch {
    return [];
  }
  const out: Record<string, any>[] = [];
  for (const name of names) {
    const adapter = ownedAdapter(deps, name);
    // A pane number is unique only within its server, and a host runs several (jgwill/Miadi#942).
    if (adapter?.pane === pane && typeof adapter.pid === "number" && alive(adapter.pid) && (!socket || adapter.tmux_socket === socket)) out.push(adapter);
  }
  return out;
}

/** The agent session running in one tmux pane: from Claude Code's registry, else from the one living adapter that names this pane. */
export function seatInPane(deps: RuntimeDeps, seat: { session: string; pane_id: string; socket?: string | null }): { session_id: string; provider: SteerableProvider } | null {
  const claude = livingClaudeSessions(deps).find((r) => r.tmux && tmuxSeat(r.tmux).session === seat.session && tmuxSeat(r.tmux).pane_id === seat.pane_id);
  if (claude) return { session_id: claude.sessionId, provider: "claude" };
  const here = adaptersInPane(deps, seat.pane_id, seat.socket);
  return here.length === 1 && adapterOf(here[0]!.provider) ? { session_id: String(here[0]!.session_id), provider: here[0]!.provider } : null;
}

/** Where the Claude Code sessions whose id starts with these characters run, on this account (jgwill/Miadi#1306). */
export function claudeSeatsById(deps: RuntimeDeps, idStart: string): { session_id: string; session: string; pane_id: string }[] {
  return livingClaudeSessions(deps).flatMap((r) => {
    const seat = r.tmux && r.sessionId.startsWith(idStart.toLowerCase()) ? tmuxSeat(r.tmux) : null;
    return seat?.session && seat.pane_id ? [{ session_id: r.sessionId, session: seat.session, pane_id: seat.pane_id }] : [];
  });
}

/** Claude Code writes its seat as `<tmux session>:@<window>.%<pane>`. */
const tmuxSeat = (tmux: string): { session?: string; pane_id?: string } => {
  const m = /^(.*):[^:]*\.(%\d+)$/.exec(tmux);
  return m ? { session: m[1]!, pane_id: m[2]! } : {};
};

/** A provider with no registry of its own: its adapter's file says who it is, and its pid and pane are checked. */
function resolveAdapterSession(deps: RuntimeDeps, binding: { session_id?: string; pane_id?: string; socket?: string | null }, spec: (typeof ADAPTERS)[SteerableProvider]): RuntimeRoute {
  const alive = deps.isAlive ?? defaultAlive;
  const { session_id, pane_id, socket } = binding;
  const notLoaded = `The ${spec.name} session${pane_id ? ` in pane ${pane_id}` : ""} has no steering adapter loaded. Adapters load when a session starts, so one started before ${spec.adapter} ${spec.min_adapter_version} cannot be steered. A session started now can.`;
  let adapter: Record<string, any> | null;
  if (session_id) {
    adapter = ownedAdapter(deps, session_id);
    if (!adapter) return { route: "none", code: "unsupported", reason: notLoaded };
  } else {
    if (!pane_id) return { route: "none", code: "unsupported", reason: "The mission's binding names neither a session id nor a pane, so no exact session's inbox can be addressed." };
    const here = adaptersInPane(deps, pane_id, socket);
    if (!here.length) return { route: "none", code: "unsupported", reason: notLoaded };
    if (here.length > 1) return { route: "none", code: "wrong_pane", reason: `${here.length} sessions claim pane ${pane_id}, so which one the mission means cannot be told.` };
    adapter = here[0];
  }
  if (adapter.provider !== spec.provider) return { route: "none", code: "wrong_pane", reason: `The session in pane ${pane_id ?? "(unnamed)"} is ${adapter.provider}, and this mission is bound to ${spec.provider}.` };
  if (typeof adapter.pid !== "number" || !alive(adapter.pid)) return { route: "none", code: "stale_binding", reason: `${spec.name} session ${adapter.session_id} is not running on this host.` };
  if (pane_id && adapter.pane && adapter.pane !== pane_id) return { route: "none", code: "wrong_pane", reason: `${spec.name} session ${adapter.session_id} is in pane ${adapter.pane}, not ${pane_id}, the pane its mission is bound to.` };
  if (socket && adapter.tmux_socket && adapter.tmux_socket !== socket) return { route: "none", code: "wrong_pane", reason: `${spec.name} session ${adapter.session_id} runs on another tmux server, not the one its mission is bound to.` };
  const seat = readJson(join(deps.root, safe(adapter.session_id), "seat.json"));
  return {
    route: spec.route,
    provider: spec.provider,
    session_id: adapter.session_id,
    seat: typeof seat?.status === "string" ? seat.status : "unknown",
    self_wakes: spec.self_wakes,
    ...(typeof adapter.transcript_path === "string" ? { transcript_path: adapter.transcript_path } : {}),
    ...(typeof adapter.adapter_version === "string" ? { adapter_version: adapter.adapter_version } : {}),
  };
}

/**
 * Mission → session → runtime, from what each one signed: the runner's receipt names the session and
 * pane, the agent's own record says it runs there, and the adapter's file says this session loaded
 * its adapter. The inbox belongs to this Unix account alone or it is not used.
 */
export function resolveRuntime(deps: RuntimeDeps, binding: { session_id?: string; pane_id?: string; provider?: string; socket?: string | null }): RuntimeRoute {
  const { session_id, pane_id, provider } = binding;
  const spec = provider ? adapterOf(provider) : ADAPTERS.claude;
  if (provider && !spec) {
    return { route: "none", code: "unsupported", reason: `No steering adapter exists for provider "${provider}". Another provider's hooks are not assumed of it.` };
  }
  if (provider && provider !== "claude") return resolveAdapterSession(deps, binding, spec!);
  if (!session_id) return { route: "none", code: "unsupported", reason: "The mission's binding names no session id, so no exact session's inbox can be addressed." };
  const record = readClaudeSession(deps, session_id);
  if (!record) return { route: "none", code: "stale_binding", reason: `Claude Code session ${session_id} is not running on this host.` };
  const seatPane = record.tmux?.match(/%\d+$/)?.[0];
  if (pane_id && seatPane && seatPane !== pane_id) {
    return { route: "none", code: "wrong_pane", reason: `Claude Code session ${session_id} is in pane ${seatPane}, not ${pane_id}, the pane its mission is bound to.` };
  }
  const adapter = ownedAdapter(deps, session_id);
  if (!adapter) {
    return {
      route: "none",
      code: "unsupported",
      reason: `Claude Code session ${session_id} has no steering adapter loaded. Hooks load at session start, so a session started before ${CLAUDE_ADAPTER} cannot receive a correction mid-turn.`,
    };
  }
  return {
    route: "claude_hook_inbox",
    provider: "claude",
    session_id,
    seat: record.status ?? "unknown",
    self_wakes: false,
    ...(typeof adapter.transcript_path === "string" ? { transcript_path: adapter.transcript_path } : {}),
    ...(typeof adapter.adapter_version === "string" ? { adapter_version: adapter.adapter_version } : {}),
  };
}

export interface SteerEnvelope {
  protocol: number;
  steer: string;
  grant: string;
  session_id: string;
  instruction: string;
  instruction_sha256: string;
  from: { person_id?: string; name?: string; via?: string };
  queued_at: string;
  expires_at: string;
  transcript_path?: string;
  transcript_offset?: number;
  /** A person decided this exact steer: the grant it cites no longer speaks for it. */
  decided?: boolean;
  /** The provider whose adapter this was addressed to. */
  provider?: string;
}

function findEnvelope(root: string, sessionId: string, steer: string): { state: (typeof INBOX_DIRS)[number]; file: string; envelope: SteerEnvelope | null } | null {
  const dir = join(root, safe(sessionId));
  const suffix = `-${safe(steer)}.json`;
  for (const state of INBOX_DIRS) {
    let names: string[];
    try {
      names = readdirSync(join(/*turbopackIgnore: true*/ dir, state));
    } catch {
      continue;
    }
    const name = names.find((n) => n.endsWith(suffix));
    if (name) return { state, file: join(/*turbopackIgnore: true*/ dir, state, name), envelope: readJson(join(/*turbopackIgnore: true*/ dir, state, name)) as SteerEnvelope | null };
  }
  return null;
}

/**
 * The steer already on its way with these same words under this grant: one correction, one delivery.
 * A standing permission looks only at what no agent has read yet: it outlives any one piece of work, and
 * the same words may be meant again another day (jgwill/Miadi#1306).
 */
export function sameInstructionInFlight(deps: RuntimeDeps, sessionId: string, grant: string, instruction: string, unreadOnly = false): string | null {
  const dir = join(deps.root, safe(sessionId));
  const hash = sha256(instruction);
  for (const state of unreadOnly ? (["pending"] as const) : (["pending", "claimed"] as const)) {
    let names: string[];
    try {
      names = readdirSync(join(/*turbopackIgnore: true*/ dir, state));
    } catch {
      continue;
    }
    for (const name of names) {
      const e = readJson(join(/*turbopackIgnore: true*/ dir, state, name));
      if (e?.grant === grant && e.instruction_sha256 === hash) return e.steer;
    }
  }
  return null;
}

/**
 * Put one correction in the session's inbox, durably: fsync, then one rename into pending/, so the
 * adapter never reads half a file. The steer's id keeps it single across a retry or a connector restart.
 */
export function enqueueSteer(
  deps: RuntimeDeps,
  args: { steer: string; grant: string; session_id: string; instruction: string; from: SteerEnvelope["from"]; grant_expires_at?: string; decided?: boolean; transcript_path?: string; provider?: string; now?: Date },
): { already: boolean; file: string; envelope: SteerEnvelope } {
  const known = findEnvelope(deps.root, args.session_id, args.steer);
  if (known?.envelope) return { already: true, file: known.file, envelope: known.envelope };
  const now = args.now ?? new Date();
  const dir = join(deps.root, safe(args.session_id));
  const pending = join(dir, "pending");
  mkdirSync(pending, { recursive: true, mode: 0o700 });
  const ttl = now.getTime() + ENVELOPE_TTL_MS;
  const grantEnd = args.grant_expires_at ? Date.parse(args.grant_expires_at) : NaN;
  const envelope: SteerEnvelope = {
    protocol: STEER_PROTOCOL,
    steer: args.steer,
    grant: args.grant,
    session_id: args.session_id,
    instruction: args.instruction,
    instruction_sha256: sha256(args.instruction),
    from: args.from,
    queued_at: now.toISOString(),
    expires_at: new Date(Number.isNaN(grantEnd) ? ttl : Math.min(ttl, grantEnd)).toISOString(),
    ...(args.decided ? { decided: true } : {}),
    ...(args.provider ? { provider: args.provider } : {}),
    ...(args.transcript_path ? { transcript_path: args.transcript_path, transcript_offset: transcriptSize(args.transcript_path) } : {}),
  };
  // Ordered by name: never before an envelope already waiting.
  const last = readdirSync(pending).filter((n) => n.endsWith(".json")).sort().at(-1);
  const order = Math.max(now.getTime(), last ? Number(last.split("-")[0]) + 1 : 0);
  const name = `${String(order).padStart(15, "0")}-${safe(args.steer)}.json`;
  const tmp = join(dir, `.tmp-${safe(args.steer)}`);
  const fd = openSync(tmp, "w", 0o600);
  try {
    writeSync(fd, JSON.stringify(envelope));
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, join(pending, name));
  return { already: false, file: join(pending, name), envelope };
}

function transcriptSize(path: string): number {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
}

/**
 * Revoke a grant or one steer for this session. The marker stops whatever the adapter would consume
 * next, and what is still pending moves out at once. A rename decides any race with the adapter,
 * so the answer is exact: revoked here, or already consumed.
 */
export function revokeInInbox(deps: RuntimeDeps, sessionId: string, target: { grant: string; steer?: string }, reason: string): { revoked: string[]; already_consumed: string[] } {
  const dir = join(deps.root, safe(sessionId));
  const out = { revoked: [] as string[], already_consumed: [] as string[] };
  if (!statOrNull(dir)) return out;
  mkdirSync(join(dir, "revoked"), { recursive: true, mode: 0o700 });
  writeFileSync(join(dir, "revoked", safe(target.steer ?? target.grant)), `${JSON.stringify({ reason, at: new Date().toISOString() })}\n`, { mode: 0o600 });
  const pending = join(dir, "pending");
  mkdirSync(join(dir, "withdrawn"), { recursive: true, mode: 0o700 });
  let names: string[] = [];
  try {
    names = readdirSync(pending);
  } catch {
    // Nothing queued.
  }
  for (const name of names) {
    const e = readJson(join(pending, name));
    if (!e || e.grant !== target.grant || (target.steer && e.steer !== target.steer)) continue;
    try {
      renameSync(join(pending, name), join(dir, "withdrawn", name));
      appendFileSync(join(dir, "receipts.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), source: "connector", steer: e.steer, state: "revoked", reason })}\n`, { mode: 0o600 });
      out.revoked.push(e.steer);
    } catch {
      out.already_consumed.push(e.steer);
    }
  }
  // What the agent's runtime already took cannot be stopped, and the answer says which.
  let taken: string[] = [];
  try {
    taken = readdirSync(join(dir, "claimed"));
  } catch {
    // Nothing consumed yet.
  }
  for (const name of taken) {
    const e = readJson(join(dir, "claimed", name));
    if (!e || e.grant !== target.grant || (target.steer && e.steer !== target.steer) || out.already_consumed.includes(e.steer)) continue;
    out.already_consumed.push(e.steer);
  }
  return out;
}

export interface DeliveryReceipt {
  state: DeliveryState | "runtime_hook_emitted" | "in_model_request" | "seat_was_idle" | "seat_woken" | "emit_failed" | "wake_not_submitted" | "left_provider_queue";
  at?: string;
  source: "connector" | "runtime_inbox" | "runtime_hook" | "claude_transcript" | "pi_session" | "copilot_events" | "codex_rollout" | "connector_clock" | "factory_runner";
  detail?: Record<string, unknown>;
}

export interface SteerDelivery {
  state: DeliveryState;
  route: string;
  provider?: string;
  session_id?: string;
  receipts: DeliveryReceipt[];
  /**
   * While it waits, what will carry it: `next_tool_or_turn_end` for a working seat;
   * `runner_wakes_idle_seat` for a seat already idle, which the factory runner's next pass prompts;
   * `session_not_running` until a person resumes it, or it expires;
   * `provider_queue` once it sits in the provider's own queue, which drains at its next continuation.
   */
  continuation?: "next_tool_or_turn_end" | "runner_wakes_idle_seat" | "session_not_running" | "provider_queue";
  /** It has waited longer than this route should take, or its door refused it: still on its way, and not on time. */
  overdue?: boolean;
  /** What the agent did after it received it, from its transcript. Whether that follows the correction is a person's judgment unless the steer named what to look for. */
  next_actions?: { at?: string; tool: string; input: string }[];
  behavior?: "not_observed_yet" | "not_judged" | "expected_action_seen" | "expected_action_not_seen";
  note: string;
}

interface TranscriptEvidence {
  delivered?: { at?: string; attachment?: string; hook_event?: string; tool_use_id?: string };
  acknowledged?: { at?: string; text: string };
  next_actions: { at?: string; tool: string; input: string }[];
  actions_seen: number;
  raw_inputs: string[];
}

function readTail(path: string, offset: number): string | null {
  let fd: number;
  try {
    fd = openSync(path, "r");
  } catch {
    return null;
  }
  try {
    const size = statSync(path).size;
    const start = Math.max(Math.min(offset, size), size - MAX_TRANSCRIPT_SCAN);
    const buffer = Buffer.alloc(size - start);
    readSync(fd, buffer, 0, buffer.length, start);
    return buffer.toString("utf8");
  } finally {
    closeSync(fd);
  }
}

const textOf = (content: unknown): string => {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((b) => (b && typeof b === "object" && (b as any).type === "text" ? String((b as any).text ?? "") : "")).join("\n");
};

/**
 * What Claude Code itself recorded about this steer. Only an attachment naming the steer's id shows
 * it entered the model's context, and only the agent's own later text can acknowledge it. Tool
 * results and the agent's quotes of the id do not count as delivery.
 */
export function readTranscriptEvidence(path: string, offset: number, steer: string): TranscriptEvidence {
  const out: TranscriptEvidence = { next_actions: [], actions_seen: 0, raw_inputs: [] };
  const text = readTail(path, offset);
  if (text === null) return out;
  const token = `${ackToken(steer)} received`.toLowerCase();
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (!out.delivered && !line.includes(steer)) continue;
    let d: Record<string, any>;
    try {
      d = JSON.parse(line);
    } catch {
      continue;
    }
    if (!out.delivered) {
      // Claude Code writes hook_success with the hook's stdout first: that shows the hook exited. These show it entered the context.
      const admitted = d.type === "attachment" && ["hook_additional_context", "hook_blocking_error", "queued_command"].includes(d.attachment?.type);
      // A woken model reads it as a meta user message, never a tool result that quotes the id.
      const wakeMessage = d.type === "user" && d.isMeta === true && textOf(d.message?.content).includes(steer);
      if (!admitted && !wakeMessage) continue;
      out.delivered = {
        at: d.timestamp,
        attachment: admitted ? d.attachment.type : "meta_user_message",
        hook_event: admitted ? (d.attachment.hookEvent ?? "Stop") : "Stop",
        ...(admitted && d.attachment.toolUseID ? { tool_use_id: d.attachment.toolUseID } : {}),
      };
      continue;
    }
    if (d.type !== "assistant") continue;
    const content = d.message?.content;
    const said = textOf(content);
    if (!out.acknowledged && said.toLowerCase().includes(token)) out.acknowledged = { at: d.timestamp, text: said.slice(0, 500) };
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block?.type !== "tool_use") continue;
      out.actions_seen++;
      const input = JSON.stringify(block.input ?? {});
      if (out.next_actions.length < MAX_NEXT_ACTIONS) {
        out.next_actions.push({ at: d.timestamp, tool: String(block.name), input: input.slice(0, 200) });
        out.raw_inputs.push(input);
      }
    }
  }
  return out;
}

/** One line of an agent's own record, in the terms delivery reads: words it was given, or what the model said and did. */
interface AgentLine {
  kind: "input" | "assistant";
  at?: string;
  text: string;
  tools: { name: string; input: unknown }[];
  record: string;
}

const blockText = (content: unknown): string => {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((b) => (b && typeof b === "object" && typeof (b as any).text === "string" ? (b as any).text : "")).join("\n");
};

/**
 * The record each provider writes, read from real sessions of it (jgwill/Miadi#942). A role a person
 * or the runtime speaks in counts as given to the model. A tool's output quoting the words never does.
 */
const LINE_READERS: Record<Exclude<SteerableProvider, "claude">, (d: Record<string, any>) => AgentLine | null> = {
  // ~/.pi/agent/sessions/.../<id>.jsonl
  pi: (d) => {
    if (d.type !== "message") return null;
    const m = d.message ?? {};
    if (m.role === "user") return { kind: "input", at: d.timestamp, text: blockText(m.content), tools: [], record: "user_message" };
    if (m.role !== "assistant") return null;
    const blocks = Array.isArray(m.content) ? m.content : [];
    return { kind: "assistant", at: d.timestamp, text: blockText(blocks), tools: blocks.filter((b: any) => b?.type === "toolCall").map((b: any) => ({ name: String(b.name), input: b.arguments ?? {} })), record: "assistant_message" };
  },
  // ~/.copilot/session-state/<id>/events.jsonl
  copilot: (d) => {
    const data = d.data ?? {};
    if (d.type === "user.message") return { kind: "input", at: d.timestamp, text: String(data.content ?? ""), tools: [], record: "user.message" };
    if (d.type !== "assistant.message") return null;
    return { kind: "assistant", at: d.timestamp, text: String(data.content ?? ""), tools: (Array.isArray(data.toolRequests) ? data.toolRequests : []).map((t: any) => ({ name: String(t.name), input: t.arguments ?? {} })), record: "assistant.message" };
  },
  // ~/.codex/sessions/.../rollout-*.jsonl
  codex: (d) => {
    if (d.type !== "response_item") return null;
    const p = d.payload ?? {};
    if (p.type === "message" && (p.role === "developer" || p.role === "user")) return { kind: "input", at: d.timestamp, text: blockText(p.content), tools: [], record: `${p.role}_message` };
    if (p.type === "message" && p.role === "assistant") return { kind: "assistant", at: d.timestamp, text: blockText(p.content), tools: [], record: "assistant_message" };
    if (p.type === "function_call" || p.type === "custom_tool_call" || p.type === "local_shell_call") {
      return { kind: "assistant", at: d.timestamp, text: "", tools: [{ name: String(p.name ?? p.type), input: p.arguments ?? p.input ?? p.action ?? {} }], record: p.type };
    }
    return null;
  },
};

/** What a provider other than Claude Code recorded about this steer, by the same rule as readTranscriptEvidence. */
export function readAgentEvidence(provider: SteerableProvider, path: string, offset: number, steer: string): TranscriptEvidence {
  if (provider === "claude") return readTranscriptEvidence(path, offset, steer);
  const out: TranscriptEvidence = { next_actions: [], actions_seen: 0, raw_inputs: [] };
  const text = readTail(path, offset);
  if (text === null) return out;
  const token = `${ackToken(steer)} received`.toLowerCase();
  const reader = LINE_READERS[provider];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (!out.delivered && !line.includes(steer)) continue;
    let d: Record<string, any>;
    try {
      d = JSON.parse(line);
    } catch {
      continue;
    }
    const seen = reader(d);
    if (!seen) continue;
    if (!out.delivered) {
      if (seen.kind === "input" && seen.text.includes(steer)) out.delivered = { at: seen.at, attachment: seen.record, hook_event: adapterOf(provider)!.route };
      continue;
    }
    if (seen.kind !== "assistant") continue;
    if (!out.acknowledged && seen.text.toLowerCase().includes(token)) out.acknowledged = { at: seen.at, text: seen.text.slice(0, 500) };
    for (const tool of seen.tools) {
      out.actions_seen++;
      const input = typeof tool.input === "string" ? tool.input : JSON.stringify(tool.input ?? {});
      if (out.next_actions.length < MAX_NEXT_ACTIONS) {
        out.next_actions.push({ at: seen.at, tool: tool.name, input: input.slice(0, 200) });
        out.raw_inputs.push(input);
      }
    }
  }
  return out;
}

/** Whether a prompt typed into the bound pane reached the session: Claude Code's own user or queued-prompt record. A pane echo proves nothing. */
export function typedLineInTranscript(path: string, offset: number, instruction: string): { at?: string; record: string } | null {
  const text = readTail(path, offset);
  if (text === null) return null;
  const firstLine = instruction.split("\n")[0].slice(0, 80);
  if (!firstLine.trim()) return null;
  const needle = JSON.stringify(firstLine).slice(1, -1);
  for (const line of text.split("\n")) {
    if (!line.includes(needle)) continue;
    try {
      const d = JSON.parse(line);
      if (d.type === "attachment" && d.attachment?.type === "queued_command") return { at: d.timestamp, record: "queued_command" };
      // The person's prompt, never a tool's output that quotes the words.
      if (d.type === "user" && textOf(d.message?.content).includes(firstLine)) return { at: d.timestamp, record: "user" };
    } catch {
      // A partial last line: the next read has it whole.
    }
  }
  return null;
}

/** Find a session's transcript when its adapter did not name it. */
export function transcriptPathOf(deps: RuntimeDeps, sessionId: string): string | undefined {
  const adapter = readJson(join(deps.root, safe(sessionId), "adapter.json"));
  if (typeof adapter?.transcript_path === "string") return adapter.transcript_path;
  const projects = join(deps.claudeDir, "projects");
  try {
    for (const project of readdirSync(projects)) {
      const file = join(projects, project, `${sessionId}.jsonl`);
      if (existsSync(file)) return file;
    }
  } catch {
    // No projects folder: no transcript to read.
  }
  return undefined;
}

/**
 * Where one steer stands, each state with its source and time, for request_session_steer,
 * mission_status and get_run_result. It only reads, and it can be read at any time: ChatGPT
 * disconnecting or the connector restarting changes nothing here.
 */
export function readSteerDelivery(deps: RuntimeDeps, record: { id: string; refs?: string[]; body: Record<string, unknown>; completion_receipt?: Record<string, unknown> | undefined }, now: Date = new Date()): SteerDelivery | null {
  const receipt = record.completion_receipt;
  if (!receipt) return null;
  const binding = record.body.binding as { session_id?: string } | undefined;
  const route = String(receipt.route ?? (receipt.typed ? "tmux_exact_pane" : "none"));
  // A session the runner could not name was found by its pane: the connector kept which one it reached.
  const session_id = binding?.session_id ?? (typeof receipt.runtime_session_id === "string" ? receipt.runtime_session_id : undefined);
  const receipts: DeliveryReceipt[] = [];
  const authorizedAt = receipt.decided_at as string | undefined;
  receipts.push({ state: "authorized", at: authorizedAt, source: "connector", detail: { by: receipt.decided_by, decision: receipt.decision } });
  const spec = adapterOfRoute(route);
  const base = { route, ...(spec ? { provider: spec.provider } : {}), ...(session_id ? { session_id } : {}) };

  if (route === "tmux_exact_pane") {
    receipts.push({ state: "seat_was_idle", at: authorizedAt, source: "connector", detail: { target: receipt.target } });
    receipts.push({ state: "forwarded_to_runtime", at: authorizedAt, source: "connector", detail: { target: receipt.target, typed: receipt.typed } });
    const path = session_id ? transcriptPathOf(deps, session_id) : undefined;
    const landed = path ? typedLineInTranscript(path, Number(receipt.transcript_offset ?? 0), String(record.body.instruction ?? "")) : null;
    if (landed) {
      receipts.push({ state: "delivered_to_agent_context", at: landed.at, source: "claude_transcript", detail: { record: landed.record } });
      return { ...base, state: "delivered_to_agent_context", receipts, note: "Claude Code recorded the prompt in the session's transcript." };
    }
    return { ...base, state: "unknown", receipts, note: "It was typed into the bound pane of an idle seat. No transcript record of it has been read, and a pane echo is not proof the model read it." };
  }

  if (!isInboxRoute(route) || !session_id || !spec) {
    const status = String(receipt.steer_status ?? "");
    const state: DeliveryState = status === "unsupported" ? "unsupported" : status === "expired_grant" ? "expired" : "blocked";
    receipts.push({ state, at: authorizedAt, source: "connector" });
    return { ...base, state, receipts, note: String(receipt.message ?? "Nothing was forwarded.") };
  }

  const found = findEnvelope(deps.root, session_id, record.id);
  const forwardedAt = found?.envelope?.queued_at ?? authorizedAt;
  receipts.push({ state: "forwarded_to_runtime", at: forwardedAt, source: "connector", detail: { route } });
  if (!found) return { ...base, state: "unknown", receipts, note: "The session's inbox no longer holds this steer, so where it went cannot be read." };
  receipts.push({ state: "queued_at_runtime", at: forwardedAt, source: "runtime_inbox", detail: { file: found.file, expires_at: found.envelope?.expires_at } });

  const hook = hookReceipts(deps.root, session_id, record.id);
  // Everything the adapter and the runner recorded, whatever state it stands in now.
  for (const r of hook) {
    if (r.state === "emitted") {
      const { at, state: _state, source: _source, steer: _steer, ...detail } = r;
      receipts.push({ state: "runtime_hook_emitted", at, source: "runtime_hook", detail });
    } else if (r.state === "woken") {
      receipts.push({ state: "seat_woken", at: r.at, source: "factory_runner", detail: { pane: r.pane, via: r.via } });
    } else if (r.state === "wake_not_submitted") {
      receipts.push({ state: "wake_not_submitted", at: r.at, source: "factory_runner", detail: { pane: r.pane, via: r.via } });
    } else if (r.state === "emit_failed") {
      receipts.push({ state: "emit_failed", at: r.at, source: "runtime_hook", detail: { reason: r.reason, returned: r.returned } });
    } else if (r.state === "left_provider_queue") {
      receipts.push({ state: "left_provider_queue", at: r.at, source: "runtime_hook", detail: { reason: r.reason } });
    }
  }
  const refused = hook.find((r) => r.state === "expired" || r.state === "revoked" || r.state === "blocked");

  if (found.state === "pending") {
    const expiresAt = found.envelope?.expires_at;
    if (expiresAt && Date.parse(expiresAt) <= now.getTime()) {
      receipts.push({ state: "expired", at: expiresAt, source: "connector_clock" });
      return { ...base, state: "expired", receipts, note: "It expired in the inbox before any continuation consumed it. It will not reach the model." };
    }
    const running = sessionRunning(deps, spec.provider, session_id);
    if (!running.alive) return { ...base, state: "queued_at_runtime", continuation: "session_not_running", receipts, note: `It waits in the inbox of a session that is not running. It reaches the model if that session resumes before ${expiresAt}, and otherwise expires.` };
    const when = (at: string | undefined) => (at ? `${at.slice(0, 19).replace("T", " ")} UTC` : "");
    const waitedMs = forwardedAt ? now.getTime() - Date.parse(forwardedAt) : 0;
    if (running.status === "idle" && !spec.self_wakes) {
      const failedWake = hook.some((x) => x.state === "wake_not_submitted");
      // The runner's timer passes every five minutes, so three passes without a wake is late.
      if (failedWake || waitedMs > 15 * 60_000) return { ...base, state: "queued_at_runtime", continuation: "runner_wakes_idle_seat", overdue: true, receipts, note: `The seat is idle and has not been woken since ${when(forwardedAt)}. The factory runner tries again on each pass, every five minutes, until it expires at ${when(expiresAt)}.` };
      return { ...base, state: "queued_at_runtime", continuation: "runner_wakes_idle_seat", receipts, note: "The seat went idle before a continuation carried it. The factory runner's next pass, within minutes, prompts the seat, and the correction arrives with that prompt. Nobody has to send it again." };
    }
    const refusedDoor = hook.filter((x) => x.state === "emit_failed").at(-1);
    if (refusedDoor) return { ...base, state: "queued_at_runtime", continuation: "next_tool_or_turn_end", overdue: true, receipts, note: `${spec.name} refused the hand-off (${refusedDoor.reason}), so it went back in the inbox and is tried again every ten seconds until it expires at ${when(expiresAt)}.` };
    // An adapter takes it within a second or two. Longer than a minute, it did not, and saying "soon" would be false.
    if (spec.self_wakes && waitedMs > 60_000) return { ...base, state: "queued_at_runtime", continuation: "next_tool_or_turn_end", overdue: true, receipts, note: `It has waited since ${when(forwardedAt)}, longer than ${spec.name} should take. The session runs, and has not taken it. It expires at ${when(expiresAt)}.` };
    return { ...base, state: "queued_at_runtime", continuation: "next_tool_or_turn_end", receipts, note: spec.self_wakes ? `It waits in the session's inbox. ${spec.name} takes it within a second or two, and it reaches the model at the agent's next step. This does not yet show the model read it.` : "It waits in the session's inbox. The agent's next tool end, or the end of its turn, presents it. This does not yet show the model read it." };
  }
  if (found.state === "expired") {
    receipts.push({ state: "expired", at: refused?.at, source: "runtime_hook", detail: { reason: refused?.reason } });
    return { ...base, state: "expired", receipts, note: "It expired before a continuation consumed it. It never reached the model." };
  }
  if (found.state === "withdrawn" || found.state === "rejected") {
    receipts.push({ state: "blocked", at: refused?.at, source: refused?.source === "connector" ? "connector" : "runtime_hook", detail: { reason: refused?.reason, moved_to: found.state } });
    return { ...base, state: "blocked", receipts, note: `It never reached the model: ${refused?.reason ?? found.state}.` };
  }

  // Claimed: taken for delivery, exactly once, never again whatever happens next.
  const path = found.envelope?.transcript_path ?? adapterTranscript(deps, session_id);
  const evidence = path ? readAgentEvidence(spec.provider, path, found.envelope?.transcript_offset ?? 0, record.id) : null;
  for (const r of hook.filter((x) => x.state === "in_model_request")) receipts.push({ state: "in_model_request", at: r.at, source: "runtime_hook", detail: { hook_event: r.hook_event } });
  if (!evidence?.delivered) {
    const emitted = hook.some((r) => r.state === "emitted");
    if (hook.some((r) => r.state === "left_provider_queue")) {
      return { ...base, state: "unknown", receipts, note: `${spec.name}'s run ended before a model request held it. If a person stopped the run, the words went back to their editor. It is not sent again.` };
    }
    // A provider's own queue holds it until its next continuation: waiting there is not ambiguity, while the session lives.
    if (emitted && spec.self_wakes && sessionRunning(deps, spec.provider, session_id).alive) {
      return { ...base, state: "queued_at_runtime", continuation: "provider_queue", receipts, note: `It sits in ${spec.name}'s own queue, which drains at the agent's next step. ${spec.name}'s record does not show the model read it yet.` };
    }
    return {
      ...base,
      state: "unknown",
      receipts,
      note: emitted
        ? spec.self_wakes
          ? `The adapter handed it to ${spec.name}, the session has ended and its record does not show the model read it. It is not sent again.`
          : "The runtime hook printed it, and the transcript does not show it entered the model's context yet."
        : "The hook claimed it and left no receipt, so delivery is ambiguous. It is not sent again.",
    };
  }
  const source = spec.evidence;
  receipts.push({ state: "delivered_to_agent_context", at: evidence.delivered.at, source, detail: { attachment: evidence.delivered.attachment, hook_event: evidence.delivered.hook_event, tool_use_id: evidence.delivered.tool_use_id } });
  let state: DeliveryState = "delivered_to_agent_context";
  if (evidence.acknowledged) {
    state = "acknowledged";
    receipts.push({ state: "acknowledged", at: evidence.acknowledged.at, source, detail: { text: evidence.acknowledged.text } });
  }
  const expect = typeof record.body.expect_next_action === "string" ? record.body.expect_next_action : undefined;
  let behavior: SteerDelivery["behavior"] = evidence.actions_seen ? "not_judged" : "not_observed_yet";
  if (expect && evidence.actions_seen) {
    const seen = evidence.raw_inputs.findIndex((i) => i.includes(JSON.stringify(expect).slice(1, -1)));
    behavior = seen >= 0 ? "expected_action_seen" : "expected_action_not_seen";
    if (seen >= 0) {
      state = "behavior_adjusted";
      receipts.push({ state: "behavior_adjusted", at: evidence.next_actions[seen]?.at, source, detail: { expected: expect, action: evidence.next_actions[seen] } });
    }
  }
  return {
    ...base,
    state,
    receipts,
    next_actions: evidence.next_actions,
    behavior,
    note:
      state === "behavior_adjusted"
        ? `${spec.name}'s record shows the action this correction named, after it entered the model's context.`
        : behavior === "expected_action_not_seen"
          ? `${spec.name}'s record shows it entered the model's context, and the model's next actions do not hold what this correction named.`
          : `${spec.name}'s record shows it entered the model's context. Whether the next actions follow it is a person's judgment.`,
  };
}

/** The adapter's file names the agent's own record. A steer queued before the file named it still reads it here. */
function adapterTranscript(deps: RuntimeDeps, sessionId: string): string | undefined {
  const path = readJson(join(deps.root, safe(sessionId), "adapter.json"))?.transcript_path;
  return typeof path === "string" ? path : undefined;
}

/** Whether the session is running now and what it says it is doing, from its own registry or its adapter's files. */
function sessionRunning(deps: RuntimeDeps, provider: SteerableProvider, sessionId: string): { alive: boolean; status?: string } {
  if (provider === "claude") {
    const seat = readClaudeSession(deps, sessionId);
    return { alive: Boolean(seat), ...(seat?.status ? { status: seat.status } : {}) };
  }
  const adapter = readJson(join(deps.root, safe(sessionId), "adapter.json"));
  const alive = deps.isAlive ?? defaultAlive;
  const status = readJson(join(deps.root, safe(sessionId), "seat.json"))?.status;
  return { alive: typeof adapter?.pid === "number" && alive(adapter.pid), ...(typeof status === "string" ? { status } : {}) };
}

function hookReceipts(root: string, sessionId: string, steer: string): Record<string, any>[] {
  let text: string;
  try {
    text = readFileSync(join(root, safe(sessionId), "receipts.jsonl"), "utf8");
  } catch {
    return [];
  }
  const out: Record<string, any>[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (r.steer === steer) out.push(r);
    } catch {
      // A torn line is not a receipt.
    }
  }
  return out;
}

/**
 * What a forwarded steer's ledger record should now say, from its delivery: done once the model has
 * it, stopped once it never will. Null while it is still on its way, or if it has already settled.
 */
export function settlementOf(deps: RuntimeDeps, record: { id: string; state?: string; refs?: string[]; body: Record<string, unknown>; completion_receipt?: Record<string, unknown> | undefined }, now: Date = new Date()): { state: "completed" | "blocked"; outcome: DeliveryState; message: string; at?: string } | null {
  if (record.state !== "in_progress" || record.completion_receipt?.forwarded !== true) return null;
  const delivery = readSteerDelivery(deps, record, now);
  if (!delivery) return null;
  const at = delivery.receipts.filter((r) => r.state === delivery.state).at(-1)?.at;
  if (delivery.state === "delivered_to_agent_context" || delivery.state === "acknowledged" || delivery.state === "behavior_adjusted") {
    return { state: "completed", outcome: delivery.state, message: delivery.note, ...(at ? { at } : {}) };
  }
  if (delivery.state === "expired" || delivery.state === "blocked") {
    return { state: "blocked", outcome: delivery.state, message: delivery.note, ...(at ? { at } : {}) };
  }
  return null;
}
