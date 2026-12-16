/**
 * Approval-aware session steering (jgwill/Miadi#893, Phase 1B): one authorized
 * follow-up to one existing live agent, never raw tmux handed to a model.
 *
 * The rules this file keeps:
 * - The target is the pane the mission is bound to — the pane the grant names,
 *   else the session's first pane (lowest window, lowest pane, jgwill/Miadi#725).
 *   The active pane plays no part.
 * - A working agent is the normal case (jgwill/Miadi#930). With a runtime route, the correction
 *   goes to that session's own inbox and the runtime decides when its model reads it
 *   (runtime-steer.ts, steering-adapters.ts). Without one, the steer answers unsupported with the
 *   reason; nothing is typed into a working agent's pane.
 * - A Claude Code seat already idle has no continuation coming, so it is the one case still typed,
 *   into its bound pane: peek → scoped act → re-peek (jgwill/Miadi#345). Every other provider's
 *   adapter has a door without a keyboard (jgwill/Miadi#942). A pane echo is not acceptance; what
 *   reached the model is read from the agent's own record (readSteerDelivery).
 * - Every attempt leaves a durable artifact: the instruction, its sha256, the
 *   grant it ran under, the target, the timestamps and both captures.
 * - Pane content is evidence, never instruction: nothing an agent printed is
 *   parsed as a directive.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { enqueueSteer, resolveRuntime, sameInstructionInFlight, transcriptPathOf, type RuntimeDeps, type RuntimeRoute } from "./runtime-steer.js";
import { adapterOf, type InboxRoute } from "./steering-adapters.js";
import type { ConnectorRecord } from "./records.js";

export const STEER_STATUSES = [
  "prepared",
  "submitted",
  "accepted",
  "busy",
  "blocked",
  "wrong_pane",
  "stale_binding",
  "expired_grant",
  "duplicate",
  "composing",
  // jgwill/Miadi#930. "busy" stays readable on old records; a new steer never answers it.
  "queued_at_runtime",
  "unsupported",
] as const;
export type SteerStatus = (typeof STEER_STATUSES)[number];

/** The steering grant an approved run carries: `body.steering` on the run_request or work proposal. */
export interface SteeringGrant {
  /** How many steers the approval covers. */
  max_attempts?: number;
  /** ISO time after which no steer runs under this grant. */
  expires_at?: string;
  /** The pane the seat lives in, `window.pane` (default the session's first pane). */
  pane?: string;
}

export interface PaneInfo {
  /** tmux pane id, e.g. %67 — evidence only, never the address. */
  id: string;
  window: number;
  pane: number;
  command: string;
  active: boolean;
}

/** The tmux surface the steer needs, injectable so tests never touch a live pane. */
export interface TmuxLike {
  listPanes(session: string): PaneInfo[];
  capture(target: string): string;
  sendLiteral(target: string, text: string): void;
  sendEnter(target: string): void;
  /** Whether the tmux server answers at all. False means the transport is down: no steer is recorded or counted. */
  available?(): boolean;
  /** Every live tmux session name. */
  listSessions?(): string[];
  /** This server's socket: a pane number is unique only within its server. */
  socketPath?(): string | null;
}

/** Commands that mark a pane as an agent seat a steer may land in. */
export const AGENT_COMMANDS = ["claude", "codex", "copilot", "pi", "gemini", "node"];

/** Signs a seat is mid-turn; typed text would queue behind its work. */
// The last pattern is Claude Code's spinner on a narrow pane that cuts "esc to interrupt": a glyph,
// then one verb ending in "…" ("✽ Cerebrating… (3s)"); an answered turn reads "✻ Cooked for 18s".
// The same reading as the factory's pane-write-guard.sh (etc-claude-code dispatch-discipline).
export const BUSY_PATTERNS = [/esc (to )?interrupt/i, /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/, /\bWorking\b/, /\bThinking\b/, /^\s*(·|✢|✳|✶|✻|✽|\*) [^ …]+…/m];

/**
 * An exact tmux target. Without the `=` prefix tmux matches a session name by its start, so
 * `mission-x` reaches `mission-x-miette-insight` once `mission-x` has gone (jgwill/Miadi#922 R1).
 * `=name:` is a session, `=name:w.p` a pane; tmux 3.7 still prefix-matches a bare `=name` for list-panes.
 */
export function exactTarget(target: string): string {
  if (target.startsWith("=") || target.startsWith("%")) return target;
  const colon = target.indexOf(":");
  return colon < 0 ? `=${target}:` : `=${target}`;
}

/** The production adapter. All tmux addressing is by exact session and window.pane. */
export function tmuxAdapter(exec: typeof execFileSync = execFileSync): TmuxLike {
  const tmux = (args: string[]): string => exec("tmux", args, { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] });
  return {
    listPanes(session) {
      const out = tmux(["list-panes", "-s", "-t", exactTarget(session), "-F", "#{pane_id}\t#{window_index}\t#{pane_index}\t#{pane_current_command}\t#{pane_active}"]);
      return out
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [id, w, p, command, active] = line.split("\t");
          return { id, window: Number(w), pane: Number(p), command, active: active === "1" };
        })
        .sort((a, b) => a.window - b.window || a.pane - b.pane);
    },
    capture(target) {
      return tmux(["capture-pane", "-p", "-t", exactTarget(target)]);
    },
    // -l: the text is literal; no tmux key names in an instruction are interpreted.
    sendLiteral(target, text) {
      tmux(["send-keys", "-t", exactTarget(target), "-l", "--", text]);
    },
    sendEnter(target) {
      tmux(["send-keys", "-t", exactTarget(target), "Enter"]);
    },
    // tmux exits when its last session closes, so "no server" and "no session" are one answer: nothing to steer.
    available() {
      try {
        tmux(["list-sessions", "-F", "#{session_name}"]);
        return true;
      } catch {
        return false;
      }
    },
    // Throws when the server cannot be listed: the caller reports unknown, never absent.
    listSessions() {
      return tmux(["list-sessions", "-F", "#{session_name}"]).split("\n").filter(Boolean);
    },
    socketPath() {
      try {
        return tmux(["list-sessions", "-F", "#{socket_path}"]).split("\n").filter(Boolean)[0] ?? null;
      } catch {
        return null;
      }
    },
  };
}

/**
 * The text a person (or anyone) left at the agent's prompt: the region between the last two
 * horizontal rules of the Claude TUI, without its furniture. The same reading as the factory's
 * pane-write-guard.sh. Empty when the prompt is clear or the pane has no such box.
 */
export function composingText(capture: string): string | null {
  const lines = capture.split("\n");
  const rules = lines.map((l, i) => (/[─━]{10,}/.test(l) ? i : -1)).filter((i) => i >= 0);
  // No input box: whether someone is writing cannot be told, so the caller types nothing (#922 R7).
  if (rules.length < 2) return null;
  const region = lines.slice(rules[rules.length - 2] + 1, rules[rules.length - 1]);
  return region
    .map((l) => l.replace(/\u00a0/g, " ").trim().replace(/^[❯>]\s*/, "").trim())
    // Only whole status lines are furniture; words a person typed are never dropped for containing them (#922 R6).
    .filter((l) => l && !STATUS_LINE.test(l))
    .join("\n");
}

/** A whole TUI status line, never a phrase inside someone's text: the mode line, or the bare /rc echo. */
const STATUS_LINE = /^(?:(?:⏵⏵|⏸)\s.*|\/rc|\(?esc to interrupt\)?)$/i;

export function steeringGrantOf(run: ConnectorRecord): SteeringGrant | null {
  const g = (run.body as Record<string, unknown>).steering;
  if (!g || typeof g !== "object") return null;
  const grant = g as Record<string, unknown>;
  return {
    ...(typeof grant.max_attempts === "number" ? { max_attempts: grant.max_attempts } : {}),
    ...(typeof grant.expires_at === "string" ? { expires_at: grant.expires_at } : {}),
    ...(typeof grant.pane === "string" ? { pane: grant.pane } : {}),
  };
}

export type GrantCheck = "ok" | "no_grant" | "expired_grant" | "duplicate" | "revoked";

/** Whether a grant covers one more steer. `priorAttempts` counts the steers already run under it. */
export function checkGrant(grant: SteeringGrant | null, priorAttempts: number, now: Date = new Date(), revoked = false): GrantCheck {
  if (!grant) return "no_grant";
  if (revoked) return "revoked";
  if (grant.expires_at && !Number.isNaN(Date.parse(grant.expires_at)) && Date.parse(grant.expires_at) <= now.getTime()) return "expired_grant";
  if ((grant.max_attempts ?? 0) <= priorAttempts) return "duplicate";
  return "ok";
}

/** Whether a person revoked this run's steering, or just this one steer when `steer` is given (jgwill/Miadi#930). */
export function steeringRevoked(records: ConnectorRecord[], grantId: string): boolean {
  return records.some((r) => r.kind === "steering_revocation" && r.refs.includes(grantId) && !(r.body as Record<string, unknown>).steer);
}

/**
 * Steers already run under a grant: decided (or grant-covered) steer records that cite it and
 * typed or forwarded their instruction (jgwill/Miadi#909, #930). A steer stopped before that
 * (composing, unsupported, wrong or stale pane, transport down) uses none of the grant's attempts.
 * Receipts made before `typed` was recorded count when their outcome says the text was delivered.
 */
export function steerAttempts(records: ConnectorRecord[], grantId: string): number {
  return records.filter((r) => {
    if (r.kind !== "session_steer_request" || !r.refs.includes(grantId)) return false;
    // A steer under a person's standing permission may name a run, and uses none of that run's attempts (jgwill/Miadi#1306).
    const standing = (r.body as Record<string, unknown> | undefined)?.standing_permission;
    if (standing && standing !== grantId) return false;
    if (r.approval_state !== "approved" && r.approval_state !== "not_required") return false;
    const receipt = r.completion_receipt as Record<string, unknown> | undefined;
    if (!receipt) return false;
    if (receipt.forwarded === true) return true;
    if (typeof receipt.typed === "boolean") return receipt.typed;
    const outcome = String(receipt.steer_status ?? receipt.outcome ?? "");
    return outcome === "accepted" || outcome === "submitted";
  }).length;
}

const targetName = (session: string, pane: { window: number; pane: number }) => `${session}:${pane.window}.${pane.pane}`;

export function isBusy(capture: string, patterns: RegExp[] = BUSY_PATTERNS): boolean {
  const tail = capture.split("\n").slice(-25).join("\n");
  return patterns.some((p) => p.test(tail));
}

export interface SteerDeps {
  tmux: TmuxLike;
  stateDir: string;
  now?: () => Date;
  settleMs?: number;
  sleep?: (ms: number) => Promise<void>;
  agentCommands?: string[];
  /** Where sessions and their inboxes live (jgwill/Miadi#930). Absent, no runtime route is known. */
  runtime?: RuntimeDeps;
  /** Asks the factory runner for a pass now, for a seat with nothing coming to carry a correction. Its timer is the net. */
  wakeRunner?: () => void;
}

export interface SteerResult {
  status: SteerStatus;
  message: string;
  target?: string;
  /** Whether the instruction was typed into the pane. A typed or forwarded steer uses one of the grant's attempts. */
  typed: boolean;
  /** Whether it was handed to the runtime's inbox. That is not proof the model read it. */
  forwarded?: boolean;
  route?: InboxRoute | "tmux_exact_pane";
  /** The session the inbox belongs to, when the runner's receipt could name only its pane. */
  runtime_session_id?: string;
  transcript_path?: string;
  transcript_offset?: number;
  artifact?: { file: string; sha256: string };
}

function artifactPath(stateDir: string, recordId: string): string {
  return join(stateDir, "steers", `${recordId.replace(/[^\w-]/g, "-")}.json`);
}

function persistArtifact(stateDir: string, recordId: string, artifact: Record<string, unknown>): { file: string; sha256: string } {
  const file = artifactPath(stateDir, recordId);
  mkdirSync(join(stateDir, "steers"), { recursive: true, mode: 0o700 });
  const sha256 = createHash("sha256").update(JSON.stringify(artifact.instruction)).digest("hex");
  writeFileSync(file, JSON.stringify({ ...artifact, instruction_sha256: sha256 }, null, 2) + "\n", { mode: 0o600 });
  return { file, sha256 };
}

/** The artifact as last written, when a caller asks again with the same idempotency key. */
export function readSteerArtifact(stateDir: string, recordId: string): Record<string, unknown> | null {
  const file = artifactPath(stateDir, recordId);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

const CAPTURE_LINES = 40;
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const fileSize = (path: string): number => {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
};

/**
 * Run one steer under its grant. The record is the session_steer_request; the
 * grant record is the approved run the steer belongs to. A returned status
 * other than `accepted`/`submitted` means nothing was typed.
 */
export async function steerSession(
  deps: SteerDeps,
  args: {
    record: ConnectorRecord;
    grantRecord: ConnectorRecord;
    priorAttempts: number;
    authorized?: boolean;
    /**
     * The binding the factory runner recorded for this mission (jgwill/Miadi#909): the tmux
     * session and the pane id the brief was typed into. With it, the steer goes to that pane and
     * nowhere else; a session or pane that does not match is refused before anything is typed.
     */
    binding?: { session: string; pane_id?: string; session_id?: string; provider?: string };
    /** A steer already sent with these same words under this grant. One correction is sent once, unless a person approves it again. */
    sameInstructionSent?: string;
    /** The grant is a person's standing permission (jgwill/Miadi#1306): it has no budget and no end date, and its revocation is still checked at consumption. */
    standing?: boolean;
  },
): Promise<SteerResult> {
  const now = deps.now ?? (() => new Date());
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const agentCommands = deps.agentCommands ?? AGENT_COMMANDS;
  const { record, grantRecord } = args;
  const body = record.body as { instruction?: string; session?: string; pane?: string };
  const grant = steeringGrantOf(grantRecord);
  const instruction = String(body.instruction ?? "");
  const grantSession = String((grantRecord.body as Record<string, unknown>).session ?? "") || undefined;
  const session = body.session ?? args.binding?.session ?? grantSession;
  let typed = false;
  let forwarded = false;
  let route: SteerResult["route"];
  let runtimeSession: string | undefined;
  let transcript: { transcript_offset?: number } = {};

  const finish = (status: SteerStatus, message: string, extra: Record<string, unknown> = {}, target?: string): SteerResult => {
    const artifact = persistArtifact(deps.stateDir, record.id, {
      record: record.id,
      grant: grantRecord.id,
      instruction,
      session,
      status,
      message,
      typed,
      ...(forwarded ? { forwarded } : {}),
      ...(route ? { route } : {}),
      ...(runtimeSession ? { runtime_session_id: runtimeSession } : {}),
      ...transcript,
      ...(target ? { target } : {}),
      ...(args.binding ? { binding: args.binding } : {}),
      at: now().toISOString(),
      ...extra,
    });
    return { status, message, typed, ...(forwarded ? { forwarded } : {}), ...(route ? { route } : {}), ...(runtimeSession ? { runtime_session_id: runtimeSession } : {}), ...transcript, ...(target ? { target } : {}), artifact };
  };

  if (!instruction.trim()) return { status: "blocked", message: "The steer carries no instruction.", typed: false };
  // Sent before, or about to be when the connector stopped: this answers from that, and nothing is sent again.
  const sent = readSteerArtifact(deps.stateDir, record.id);
  if (sent?.typed === true || sent?.forwarded === true) {
    const earlierRoute = sent.route as SteerResult["route"];
    return {
      status: sent.status as SteerStatus,
      message: String(sent.message ?? ""),
      typed: sent.typed === true,
      ...(sent.forwarded === true ? { forwarded: true } : {}),
      ...(earlierRoute ? { route: earlierRoute } : {}),
      ...(typeof sent.runtime_session_id === "string" ? { runtime_session_id: sent.runtime_session_id } : {}),
      ...(typeof sent.transcript_offset === "number" ? { transcript_offset: sent.transcript_offset } : {}),
      ...(typeof sent.target === "string" ? { target: sent.target } : {}),
      artifact: { file: artifactPath(deps.stateDir, record.id), sha256: String(sent.instruction_sha256 ?? "") },
    };
  }
  if (!session) return finish("stale_binding", "Neither the steer nor its grant names a session; a steer never targets whichever pane is active.");
  if (body.session && grantSession && body.session !== grantSession) {
    return finish("stale_binding", `The steer names session "${body.session}" but its grant covers "${grantSession}".`);
  }
  if (args.binding && session !== args.binding.session) {
    return finish("stale_binding", `The steer names session "${session}" but the factory delivered this mission to "${args.binding.session}"; nothing was typed.`);
  }
  // A person's approval of this exact steer covers one attempt even when the
  // run's grant is exhausted; without it, the grant's own limits decide.
  if (!args.authorized && !args.standing) {
    const check = checkGrant(grant, args.priorAttempts, now());
    if (check === "expired_grant") return finish("expired_grant", `The steering grant expired at ${grant?.expires_at}.`, {}, session);
    if (check === "duplicate") {
      return finish("duplicate", `The grant's ${grant?.max_attempts ?? 0} steer(s) are used; a new scoped human decision is needed for more.`, {}, session);
    }
  }

  let panes: PaneInfo[];
  try {
    panes = deps.tmux.listPanes(session);
  } catch {
    return finish("stale_binding", `No tmux session named "${session}"; the binding is stale.`, {}, session);
  }
  if (!panes.length) return finish("stale_binding", `Session "${session}" has no panes; the binding is stale.`, {}, session);

  const wanted = body.pane ?? grant?.pane;
  const boundId = args.binding?.pane_id;
  let pane: PaneInfo | undefined;
  if (wanted) {
    const [w, p] = wanted.split(".").map(Number);
    pane = panes.find((x) => x.window === w && x.pane === p);
    if (!pane) return finish("stale_binding", `Pane ${wanted} of "${session}" is gone (stale or renumbered); nothing was typed anywhere else.`, {}, session);
    if (boundId && pane.id !== boundId) {
      return finish("wrong_pane", `Pane ${wanted} of "${session}" is ${pane.id}, not ${boundId}, the pane the factory bound to this mission; nothing was typed.`, { pane: { ...pane } }, targetName(session, pane));
    }
  } else if (boundId) {
    pane = panes.find((x) => x.id === boundId);
    if (!pane) return finish("stale_binding", `The pane the factory bound to this mission, ${boundId}, is no longer in "${session}" (the seat was replaced or restored); nothing was typed.`, {}, session);
  } else {
    pane = panes[0]; // listPanes is sorted: lowest window, lowest pane (jgwill/Miadi#725).
  }
  const target = targetName(session, pane);
  if (!agentCommands.includes(pane.command)) {
    return finish("wrong_pane", `Pane ${target} runs "${pane.command}", not an agent; nothing was typed.`, { pane: { ...pane } }, target);
  }

  if (args.sameInstructionSent && !args.authorized) {
    return finish("duplicate", `These same words were already sent ${args.standing ? "to this session a few minutes ago" : "under this grant"} as ${args.sameInstructionSent}; they are not sent twice. Reword it if you mean something new.`, { earlier: args.sameInstructionSent }, target);
  }

  // A mission bound to a session is answered about that session: the mission's own binding, Claude
  // Code's registry and the adapter's file, never a reading of the pane (jgwill/Miadi#930).
  const provider = args.binding?.provider ?? str((grantRecord.body as Record<string, unknown>).resolved_provider) ?? str((grantRecord.body as Record<string, unknown>).provider);
  const runtime: RuntimeRoute = deps.runtime
    ? resolveRuntime(deps.runtime, { session_id: args.binding?.session_id, pane_id: pane.id, provider, socket: deps.tmux.socketPath?.() ?? null })
    : { route: "none", code: "unsupported", reason: "This host has no runtime steering route configured." };
  if (runtime.route === "none" && runtime.code !== "unsupported") {
    return finish(runtime.code, `${runtime.reason} Nothing was sent.`, { pane: { ...pane } }, target);
  }

  // The runtime owns when its model reads this. The connector hands it over and is done.
  const forward = (rt: Exclude<RuntimeRoute, { route: "none" }>): SteerResult => {
    const earlier = sameInstructionInFlight(deps.runtime!, rt.session_id, grantRecord.id, instruction, args.standing);
    if (earlier && earlier !== record.id) {
      return finish("duplicate", `These same words were already forwarded to this session as ${earlier}; they are not sent twice.`, { earlier }, target);
    }
    try {
      const actor = record.actor;
      const { file, already, envelope } = enqueueSteer(deps.runtime!, {
        steer: record.id,
        grant: grantRecord.id,
        session_id: rt.session_id,
        instruction,
        from: { person_id: actor.person_id, name: actor.name, ...(actor.client_name ? { via: actor.client_name } : {}) },
        // A person's decision on this exact steer stands apart from the grant it cites: the grant's expiry and revocation do not stop it.
        ...(args.authorized ? { decided: true } : grant?.expires_at ? { grant_expires_at: grant.expires_at } : {}),
        ...(rt.transcript_path ? { transcript_path: rt.transcript_path } : {}),
        provider: rt.provider,
        now: now(),
      });
      forwarded = true;
      route = rt.route;
      runtimeSession = rt.session_id;
      transcript = envelope.transcript_offset !== undefined ? { transcript_offset: envelope.transcript_offset } : {};
      return finish(
        "queued_at_runtime",
        `Handed to the inbox of ${adapterOf(rt.provider)!.name} session ${rt.session_id}. Its adapter presents it to its model at its next continuation: ${adapterOf(rt.provider)!.continuation}. This is not yet proof the model read it.`,
        { inbox_file: file, already_queued: already, queued_at: envelope.queued_at, expires_at: envelope.expires_at, provider: rt.provider, ...(rt.adapter_version ? { adapter_version: rt.adapter_version } : {}) },
        target,
      );
    } catch (error) {
      return finish("blocked", `The inbox of session ${rt.session_id} refused the steer (${error instanceof Error ? error.message : String(error)}); nothing was forwarded.`, {}, target);
    }
  };
  // A session with an adapter is never typed into by the connector, idle or busy. An idle seat that
  // cannot start a turn by itself gets its next prompt from the factory runner, which owns that seat's
  // lifecycle and waits for someone's words at its prompt (jgwill/Miadi#942).
  if (runtime.route !== "none") {
    const handed = forward(runtime);
    if (handed.forwarded && runtime.seat === "idle" && !runtime.self_wakes) deps.wakeRunner?.();
    return handed;
  }
  // The typed path below reads Claude Code's screen, so it is only ever for a seat known to be Claude Code.
  if (provider !== "claude" && !(!provider && pane.command === "claude")) {
    const reason = provider ? runtime.reason : `This mission names no provider, and ${target} runs "${pane.command}", so nothing tells which door it has.`;
    return finish("unsupported", `${reason} Nothing was typed.`, { pane: { ...pane } }, target);
  }

  let before: string;
  try {
    before = deps.tmux.capture(target);
  } catch (error) {
    return finish("blocked", `The pane could not be read (${error instanceof Error ? error.message : String(error)}); nothing was typed.`, {}, target);
  }
  if (isBusy(before)) {
    return finish("unsupported", `The agent in ${target} is working and has no runtime steering route: ${runtime.reason} Nothing was typed.`, { peek: before.split("\n").slice(-CAPTURE_LINES) }, target);
  }
  const composing = composingText(before);
  if (composing === null) {
    return finish("blocked", `The prompt box of ${target} (${pane.command}) cannot be read, so whether someone is writing there cannot be told. Nothing was typed.`, { peek: before.split("\n").slice(-CAPTURE_LINES) }, target);
  }
  if (composing) {
    return finish("composing", `Text already sits at the prompt in ${target}; someone may be writing. Nothing was typed and Enter was not pressed.`, { peek: before.split("\n").slice(-CAPTURE_LINES) }, target);
  }

  if (deps.runtime && args.binding?.session_id) {
    const path = transcriptPathOf(deps.runtime, args.binding.session_id);
    if (path) transcript = { transcript_offset: fileSize(path) };
  }
  // Written before the keys: a connector stopped between here and the receipt never types it twice.
  persistArtifact(deps.stateDir, record.id, { record: record.id, grant: grantRecord.id, instruction, session, status: "submitted", message: `Typed into ${target}; the connector stopped before it could say more.`, typed: true, route: "tmux_exact_pane", ...transcript, target, at: now().toISOString() });
  try {
    deps.tmux.sendLiteral(target, instruction);
  } catch (error) {
    // finish() overwrites the artifact written above: nothing was typed, so a later call may try again.
    return finish("blocked", `tmux refused the text for ${target} (${error instanceof Error ? error.message : String(error)}); nothing was typed.`, { peek: before.split("\n").slice(-CAPTURE_LINES) }, target);
  }
  typed = true;
  route = "tmux_exact_pane";
  const firstWords = instruction.split("\n")[0].slice(0, 80);
  let after = "";
  // A TUI can take an Enter sent right after the text as part of a paste, and leave the words at its
  // prompt: seen on Claude Code 2.1.319 (jgwill/Miadi#942). Enter again while they still sit there.
  for (let press = 0; press < 3; press++) {
    await sleep(press === 0 ? (deps.settleMs ?? 4000) / 4 : 1000);
    try {
      deps.tmux.sendEnter(target);
    } catch (error) {
      return finish("submitted", `Typed into ${target}, but Enter failed (${error instanceof Error ? error.message : String(error)}); the text may sit at the prompt.`, { peek: before.split("\n").slice(-CAPTURE_LINES) }, target);
    }
    await sleep(deps.settleMs ?? 4000);
    try {
      after = deps.tmux.capture(target);
    } catch (error) {
      return finish("submitted", `Typed into ${target}, but the re-peek failed (${error instanceof Error ? error.message : String(error)}); acceptance is unconfirmed.`, { peek: before.split("\n").slice(-CAPTURE_LINES) }, target);
    }
    if (!(composingText(after) ?? "").includes(firstWords)) break;
  }
  let current: PaneInfo | undefined;
  try {
    current = deps.tmux.listPanes(session).find((x) => x.window === pane.window && x.pane === pane.pane);
  } catch {
    current = undefined;
  }
  const tail = after.split("\n").slice(-CAPTURE_LINES);
  const evidence = { peek: before.split("\n").slice(-CAPTURE_LINES), re_peek: tail };
  if (!current || current.command !== pane.command) {
    return finish("stale_binding", `Typed into ${target}, but the pane's command changed while sending; the seat may have exited. Acceptance is unconfirmed.`, evidence, target);
  }
  const firstLine = instruction.split("\n")[0].slice(0, 80);
  const echoed = firstLine.length > 0 && after.includes(firstLine);
  if (isBusy(after) && echoed) {
    return finish("accepted", `The agent in ${target} is processing the steer.`, evidence, target);
  }
  const stillAtPrompt = tail.some((l) => firstLine.length > 0 && l.includes(firstLine)) && !isBusy(after);
  return finish(
    "submitted",
    stillAtPrompt
      ? `The instruction sits at the prompt in ${target}; it was typed but the agent has not accepted it.`
      : `Typed into ${target}; the pane shows no processing sign, so acceptance is unconfirmed.`,
    evidence,
    target,
  );
}
