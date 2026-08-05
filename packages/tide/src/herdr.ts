// Herdr transport for @miadi/tide — the sibling of the direct tmux send-keys
// path in client.ts. herdr's workspace/tab/pane/wait commands talk to the
// running herdr instance over a local unix socket; this module invokes them
// via `execFile` with ARGUMENT ARRAYS (no shell), or via an injected
// `HerdrCommandRunner` (the test seam — mirrors hermes-conductor's
// MuxCommandRunner in src/mux/backends/types.ts).
//
// Verbs driven here:
//   pane send-text <id> <text>     type literal text, no Enter      (silent)
//   pane send-keys <id> Enter      press a real Enter key           (silent)
//   pane run <id> <command>        text + Enter in one request      (silent)
//   pane read <id> --source recent-unwrapped --lines N              (text)
//   wait output <id> --match … [--regex] --timeout ms               (JSON)
//   wait agent-status <id> --status … --timeout ms                  (JSON)
//   workspace list | tab list --workspace <id> | pane list          (JSON)
//   api snapshot                   one-call observer inventory      (JSON)
//   api schema --json              capability advertisement source  (JSON)
//
// herdr pane ids are "w<N>:p<M>" (e.g. "w1:p2") as of herdr 0.7; the legacy
// dashed "1-2" form is still accepted for older releases. Live smoke against
// herdr 0.7.4 (EP137) showed ids are monotonic within a session — they do NOT
// compact or get reused when panes close, and a stale id fails loudly with
// {"error":{"code":"pane_not_found"}}. They are still session-scoped (a herdr
// restart resets them), so every action re-resolves `paneLabel` → current pane
// id at action time (never cached) when a label is provided; `pane rename`
// sets the `label` field that resolution matches on.
//
// READINESS: live-verified — smoked against a real herdr 0.7.4 instance
// (EP137 herdr-smoke lane, 2026-07-16) in addition to the injected-runner
// tests in test/herdr.test.ts.

import { execFile } from "node:child_process"
import { promisify } from "node:util"

import type {
  TideAgentStatus,
  TideHerdrAgentStatusEvent,
  TideHerdrInventory,
  TideHerdrPaneInfo,
  TideHerdrSendKeysResult,
  TideHerdrTabInfo,
  TideHerdrWaitOutputResult,
  TideHerdrWorkspaceInfo,
} from "@miadi/tide-contract"
import { TideError } from "./errors"
import { requireSteerGate, acceptGateOverrides } from "./steer-gate"
import type { SteerGateOverrides } from "./steer-gate"
import type { TideRunOptions } from "./client"

const pExecFile = promisify(execFile)

export interface HerdrCommandResult {
  stdout: string
  stderr: string
}

/** Injected command runner — the mock seam for tests (no live herdr needed). */
export type HerdrCommandRunner = (
  executable: string,
  args: readonly string[],
) => Promise<HerdrCommandResult>

export interface HerdrRunOptions extends TideRunOptions {
  /** Injected command runner; defaults to `execFile` against the herdr binary. */
  runner?: HerdrCommandRunner
  /**
   * The herdr session to address, as `herdr --session <name> …`.
   *
   * WHY THIS EXISTS. Every verb in this module invoked `herdr` bare, which
   * reaches the `default` session and only that one. Pane ids are session-scoped
   * (see the header note), so a caller holding `w1T:p1` from a session named
   * `stcbot` was asking `default` about an id that means something else there —
   * or nothing at all. On 2026-08-05 a voice card published from a non-default
   * session refused its own reply with "that pane is gone": the address was
   * right, the session was dropped between the card and the CLI.
   *
   * Omitted keeps the historical behaviour byte-for-byte (`default`).
   */
  session?: string
}

/** Prefix `--session <name>` when the caller named one. Applied in exactly two
 *  places — `runHerdr` for the read verbs, and the send-keys plan for the write
 *  ones — so a previewed argv and an executed argv cannot disagree. */
function withSession(args: readonly string[], session?: string): string[] {
  const named = typeof session === "string" ? session.trim() : ""
  return named ? ["--session", named, ...args] : [...args]
}

/** Resolve the herdr binary: `TIDE_HERDR_BIN` env → `herdr` (on PATH). */
export function resolveHerdrBin(): string {
  return process.env.TIDE_HERDR_BIN?.trim() || "herdr"
}

function makeRunner(opts: HerdrRunOptions): HerdrCommandRunner {
  if (opts.runner) return opts.runner
  return async (executable, args) => {
    const { stdout, stderr } = await pExecFile(executable, args as string[], {
      timeout: opts.timeoutMs ?? 10_000,
      cwd: opts.cwd,
      maxBuffer: 8 * 1024 * 1024,
    })
    return { stdout, stderr }
  }
}

/**
 * Detail line for a failed runner call WITHOUT echoing argv values: node's
 * execFile error message embeds the full command line ("Command failed: herdr
 * pane send-text <id> <text> …") — the very values these TideError messages
 * redact (live EP137 finding; mocks never hit this because injected errors
 * carry custom messages). Prefer the child's stderr (herdr's own diagnostic,
 * e.g. its {"error":…} JSON), then the message with any "Command failed: …"
 * line stripped, then exit metadata.
 */
function describeRunnerError(err: unknown): string {
  const e = err as Partial<{ stderr: unknown; code: unknown; signal: unknown }> | null
  const stderr = typeof e?.stderr === "string" ? e.stderr.trim() : ""
  if (stderr) return stderr
  const raw = err instanceof Error ? err.message : String(err)
  // A "Command failed:" message embeds the full argv — possibly across several
  // lines when the steered text contains newlines — so discard it entirely
  // rather than stripping just the first line.
  const stripped = raw.startsWith("Command failed:") ? "" : raw.trim()
  if (stripped) return stripped
  const meta = [
    e?.code != null ? `exit code ${String(e.code)}` : null,
    typeof e?.signal === "string" && e.signal ? `killed by ${e.signal}` : null,
  ].filter(Boolean)
  return meta.length ? meta.join(", ") : "command failed"
}

/** Run one herdr CLI command, wrapping failures in TideError. */
async function runHerdr(args: string[], opts: HerdrRunOptions): Promise<HerdrCommandResult> {
  const runner = makeRunner(opts)
  try {
    return await runner(resolveHerdrBin(), withSession(args, opts.session))
  } catch (err) {
    // The verb is read off the ORIGINAL args, not the session-prefixed ones —
    // otherwise every failure would report itself as "herdr --session <name>".
    const verb = args.length >= 2 ? `${args[0]} ${args[1]}` : "operation"
    const where = opts.session ? ` in session "${opts.session}"` : ""
    throw new TideError(`herdr ${verb}${where} failed: ${describeRunnerError(err)}`, err)
  }
}

function parseHerdrJson<T>(stdout: string, what: string): T {
  try {
    return JSON.parse(stdout) as T
  } catch (err) {
    throw new TideError(`herdr ${what} returned non-JSON output`, err)
  }
}

// ── Pane targets and label→id resolution ────────────────────────────────────

// "w1:p2" is the live herdr 0.7 format; the dashed "1-2" form is legacy.
// BOTH segments are ALPHANUMERIC, not digits-only: live herdr 0.7.4 (EP152,
// 2026-07-18) lists ids like "w2:pE" and "w2:pQ" once a workspace has grown
// past p9, and herdr's own API schema (`herdr api schema --json`, protocol 16)
// types pane_id as a plain string with no pattern. This is the ONE pattern
// family agreed with the tide-contract lineage (npm 0.2.3, EP152 wave-2
// reconciliation): w[0-9A-Za-z]+:p[0-9A-Za-z]+. The legacy dashed form stays
// digits-only as observed on older releases.
export const HERDR_PANE_ID_PATTERN = /^(w[0-9A-Za-z]+:p[0-9A-Za-z]+|[0-9]+-[0-9]+)$/

/** Validate a herdr pane id (e.g. "w1:p2"). Unlike tmux there is no `%` prefix to add. */
export function normalizeHerdrPaneTarget(pane: string): string {
  const trimmed = pane.trim()
  if (!HERDR_PANE_ID_PATTERN.test(trimmed)) {
    const tmuxHint = /^%?[0-9]+$/.test(trimmed)
      ? `; "${trimmed}" looks like a tmux pane id — pass multiplexer:"tmux" (or omit multiplexer) for tmux panes`
      : ""
    throw new TideError(
      `invalid herdr pane id "${pane}" (expected "w<workspace>:p<pane>", e.g. "w1:p2"); herdr ids are session-scoped — pass paneLabel to resolve by label instead${tmuxHint}`,
    )
  }
  return trimmed
}

/**
 * One row from `herdr pane list` — the covenant shape (tide-contract 0.2.2's
 * `TideHerdrPaneInfo`) plus a `title` field tolerated for other herdr builds
 * (live 0.7.4 rows never carry it; label→id resolution is label-ONLY — the
 * title fallback was removed by the EP152 wave-2 W2 hardening).
 */
export interface HerdrPaneInfo extends TideHerdrPaneInfo {
  title?: string
}

/** One row from `herdr workspace list` — the covenant shape (tide-contract 0.2.3). */
export type HerdrWorkspaceInfo = TideHerdrWorkspaceInfo

/** One row from `herdr tab list` — the covenant shape (tide-contract 0.2.3). */
export type HerdrTabInfo = TideHerdrTabInfo

// herdr JSON envelopes nest payloads under `result` (the same nesting
// hermes-conductor parses in src/mux/backends/herdr.ts:
// result.workspace.workspace_id, result.root_pane.pane_id, result.pane.pane_id).
// Bare-object and bare-array shapes are tolerated for forward compatibility.
function unwrapList<T>(payload: unknown, key: "panes" | "workspaces" | "tabs", what: string): T[] {
  if (Array.isArray(payload)) return payload as T[]
  const env = payload as { result?: Record<string, unknown>; [k: string]: unknown } | null
  const nested = env?.result?.[key] ?? env?.[key]
  if (Array.isArray(nested)) return nested as T[]
  throw new TideError(`herdr ${what} returned an unexpected JSON shape`)
}

/** `herdr pane list` — JSON inventory of panes across workspaces. */
export async function listHerdrPanes(opts: HerdrRunOptions = {}): Promise<HerdrPaneInfo[]> {
  const { stdout } = await runHerdr(["pane", "list"], opts)
  return unwrapList<HerdrPaneInfo>(parseHerdrJson<unknown>(stdout, "pane list"), "panes", "pane list")
}

/** `herdr workspace list` — JSON inventory of workspaces. */
export async function listHerdrWorkspaces(opts: HerdrRunOptions = {}): Promise<HerdrWorkspaceInfo[]> {
  const { stdout } = await runHerdr(["workspace", "list"], opts)
  return unwrapList<HerdrWorkspaceInfo>(
    parseHerdrJson<unknown>(stdout, "workspace list"),
    "workspaces",
    "workspace list",
  )
}

/** `herdr tab list --workspace <id>` — JSON inventory of tabs in a workspace. */
export async function listHerdrTabs(workspace: string, opts: HerdrRunOptions = {}): Promise<HerdrTabInfo[]> {
  const { stdout } = await runHerdr(["tab", "list", "--workspace", workspace], opts)
  return unwrapList<HerdrTabInfo>(parseHerdrJson<unknown>(stdout, "tab list"), "tabs", "tab list")
}

export interface HerdrInventoryOptions extends HerdrRunOptions {
  /** Also list tabs per workspace (extra CLI spawns) and annotate each with its workspace_id. */
  includeTabs?: boolean
}

/**
 * One-call herdr inventory snapshot for cockpit surfaces: workspaces + panes
 * (and tabs on request) through a single verb, so route handlers stay thin.
 * Pane rows already carry workspace_id/tab_id/label/agent_status/cwd on live
 * 0.7.4 — the UI can group panes by workspace without the tabs leg.
 */
export async function getHerdrInventory(opts: HerdrInventoryOptions = {}): Promise<TideHerdrInventory> {
  const [workspaces, panes] = await Promise.all([listHerdrWorkspaces(opts), listHerdrPanes(opts)])
  const inventory: TideHerdrInventory = {
    multiplexer: "herdr",
    captured_at: new Date().toISOString(),
    workspaces,
    panes,
  }
  if (opts.includeTabs) {
    const perWorkspace = await Promise.all(
      workspaces
        .map((ws) => ws.workspace_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0)
        .map(async (id) => (await listHerdrTabs(id, opts)).map((tab) => ({ ...tab, workspace_id: id }))),
    )
    inventory.tabs = perWorkspace.flat()
  }
  return inventory
}

// ── Daemon-facing observer inventory + capability advertisement (EP152) ─────

/**
 * The `result.snapshot` payload of `herdr api snapshot` — the whole observer
 * inventory in ONE round-trip over the herdr unix socket (socket method
 * `session.snapshot`): every workspace, tab, pane, and detected agent, plus
 * the focus triple and the server's version/protocol. Loosely typed like
 * HerdrPaneInfo: the named fields are the ones observed live on herdr 0.7.4
 * (EP152, 2026-07-18); unknown fields pass through.
 */
export interface HerdrSnapshot {
  version?: string
  protocol?: number
  focused_workspace_id?: string | null
  focused_tab_id?: string | null
  focused_pane_id?: string | null
  workspaces?: HerdrWorkspaceInfo[]
  tabs?: HerdrTabInfo[]
  panes?: HerdrPaneInfo[]
  /** Panes with a detected agent — same row shape as `panes`, minus `scroll`. */
  agents?: HerdrPaneInfo[]
  layouts?: unknown[]
  [key: string]: unknown
}

/**
 * `herdr api snapshot` — the smallest daemon-facing observer inventory:
 * read-only, one CLI call, one socket round-trip underneath. Prefer this over
 * stitching `workspace list` + `tab list` + `pane list` when a whole-instance
 * view is needed (the three-call stitch can tear across concurrent changes;
 * the snapshot is one consistent read).
 */
export async function getHerdrSnapshot(opts: HerdrRunOptions = {}): Promise<HerdrSnapshot> {
  const { stdout } = await runHerdr(["api", "snapshot"], opts)
  const payload = parseHerdrJson<unknown>(stdout, "api snapshot")
  const env = payload as { result?: { snapshot?: unknown }; snapshot?: unknown } | null
  const snap = env?.result?.snapshot ?? env?.snapshot
  if (!snap || typeof snap !== "object" || Array.isArray(snap)) {
    throw new TideError("herdr api snapshot returned an unexpected JSON shape")
  }
  return snap as HerdrSnapshot
}

/**
 * Capability advertisement for the herdr backend, DERIVED live from
 * `herdr api schema --json` (a bare JSON-schema document: protocol,
 * schema_version, and `schemas.request.oneOf[*].properties.method.const` —
 * 85 socket methods on herdr 0.7.4 / protocol 16). Nothing here is
 * hard-coded per herdr version: a herdr that gains or loses a method
 * advertises differently. The boolean views are deterministic reads over
 * `methods` in the MISSION vocabulary (inventory / snapshot / labels /
 * agents / wait / lifecycle).
 */
export interface HerdrCapabilities {
  multiplexer: "herdr"
  /** False when the schema probe failed (binary missing, server down, bad JSON). */
  available: boolean
  /** Binary the probe used (TIDE_HERDR_BIN → "herdr" on PATH). */
  binary: string
  /** Socket protocol number from the schema document (16 on herdr 0.7.4). */
  protocol: number | null
  schema_version: number | null
  /** Sorted socket method ids, e.g. "pane.list", "session.snapshot". */
  methods: string[]
  /** Why the probe failed, when `available` is false. */
  reason?: string
  /** workspace.list + tab.list + pane.list */
  inventory: boolean
  /** session.snapshot (the one-call observer inventory above) */
  snapshot: boolean
  /** pane.rename — durable labels for session-scoped pane ids */
  labels: boolean
  /** agent.list — detected-agent inventory with agent_status */
  agents: boolean
  /** pane.wait_for_output */
  wait_output: boolean
  /** events.wait — event subscription (agent-status waits ride on it) */
  wait_events: boolean
  /**
   * workspace.create + tab.create + pane.split + pane.close are ADVERTISED by
   * the server schema. Advertised is not authorized (W10b): the server
   * answering a method exists says nothing about whether this client may
   * drive it.
   */
  lifecycle_advertised: boolean
  /**
   * Whether THIS CLIENT is authorized to drive lifecycle mutation
   * (create/split/close). Constant `false`: the EP152 safety ladder
   * (G0 observe → … → G4 close) and William's per-unit gate exist as mission
   * law, not yet as code — no lifecycle verb ships in @miadi/tide until the
   * closure-receipts contract does. Flips only with that implementation.
   */
  lifecycle_authorized: false
}

function extractSchemaMethods(doc: unknown): {
  protocol: number | null
  schema_version: number | null
  methods: string[]
} {
  const d = doc as {
    protocol?: unknown
    schema_version?: unknown
    schemas?: { request?: { oneOf?: unknown } }
  } | null
  const variants = d?.schemas?.request?.oneOf
  if (!Array.isArray(variants)) {
    throw new TideError("herdr api schema returned an unexpected JSON shape (no schemas.request.oneOf)")
  }
  const methods = new Set<string>()
  for (const v of variants) {
    const m = (v as { properties?: { method?: { const?: unknown } } } | null)?.properties?.method?.const
    if (typeof m === "string") methods.add(m)
  }
  return {
    protocol: typeof d?.protocol === "number" ? d.protocol : null,
    schema_version: typeof d?.schema_version === "number" ? d.schema_version : null,
    methods: [...methods].sort(),
  }
}

/**
 * Probe the live herdr for its advertised capabilities. NEVER throws — a
 * failed probe returns `available: false` with a `reason`, so cockpit health
 * endpoints can call this unconditionally next to describeTransport().
 */
export async function describeHerdrCapabilities(opts: HerdrRunOptions = {}): Promise<HerdrCapabilities> {
  const binary = resolveHerdrBin()
  const unavailable = (reason: string): HerdrCapabilities => ({
    multiplexer: "herdr",
    available: false,
    binary,
    protocol: null,
    schema_version: null,
    methods: [],
    reason,
    inventory: false,
    snapshot: false,
    labels: false,
    agents: false,
    wait_output: false,
    wait_events: false,
    lifecycle_advertised: false,
    lifecycle_authorized: false,
  })
  try {
    const { stdout } = await runHerdr(["api", "schema", "--json"], opts)
    const { protocol, schema_version, methods } = extractSchemaMethods(
      parseHerdrJson<unknown>(stdout, "api schema"),
    )
    const has = (m: string) => methods.includes(m)
    return {
      multiplexer: "herdr",
      available: true,
      binary,
      protocol,
      schema_version,
      methods,
      inventory: has("workspace.list") && has("tab.list") && has("pane.list"),
      snapshot: has("session.snapshot"),
      labels: has("pane.rename"),
      agents: has("agent.list"),
      wait_output: has("pane.wait_for_output"),
      wait_events: has("events.wait"),
      lifecycle_advertised:
        has("workspace.create") && has("tab.create") && has("pane.split") && has("pane.close"),
      lifecycle_authorized: false,
    }
  } catch (err) {
    return unavailable(err instanceof Error ? err.message : String(err))
  }
}

export interface HerdrResolveOptions extends HerdrRunOptions {
  /**
   * Scope label resolution to one workspace (`workspace_id`, e.g. "w7").
   * Labels are only unique per operator discipline, not by herdr — scoping
   * shrinks the collision surface (EP152 wave-2 W2 hardening).
   */
  workspace?: string
}

/** Labels compare NFC-normalized: "é" typed composed and decomposed must be the same pane. */
const nfc = (s: string) => s.normalize("NFC")

/**
 * Resolve a durable pane label to the CURRENT herdr pane id via `pane list`.
 * Runs before every action when a label is given — herdr ids are
 * session-scoped (a herdr restart resets them), so a cached id can go stale.
 * Live 0.7.4: a stale id fails loudly with pane_not_found (ids are never
 * reused within a session); `pane rename` sets the `label` field matched here
 * (matching is label-only — live 0.7.4 rows carry no `title` field, and the
 * old title fallback could silently hit an unrelated pane on other builds).
 *
 * Hardening (EP152 wave-2 W2, adversarial findings): matching is
 * NFC-normalized, and a DUPLICATE label is a hard refusal — first-match on an
 * order-unstable inventory could steer the wrong agent. Rename the panes or
 * scope with `{ workspace }`.
 */
export async function resolveHerdrPaneId(paneLabel: string, opts: HerdrResolveOptions = {}): Promise<string> {
  const label = nfc(paneLabel.trim())
  const panes = await listHerdrPanes(opts)
  const scoped = opts.workspace ? panes.filter((p) => p.workspace_id === opts.workspace) : panes
  const matches = scoped.filter((p) => typeof p.label === "string" && nfc(p.label) === label)
  const where = opts.workspace ? ` in workspace ${opts.workspace}` : ""
  if (matches.length === 0 || !matches[0]?.pane_id) {
    throw new TideError(`no herdr pane labeled "${paneLabel.trim()}"${where} in \`herdr pane list\``)
  }
  if (matches.length > 1) {
    const seen = matches
      .map((p) => `${p.pane_id ?? "?"} (workspace ${p.workspace_id ?? "?"})`)
      .join(", ")
    throw new TideError(
      `duplicate herdr pane label "${paneLabel.trim()}"${where}: ${seen} — refusing first-match steering; ` +
        "rename the panes (`herdr pane rename`) or scope the resolution with { workspace }",
    )
  }
  return matches[0].pane_id
}

export interface HerdrTargetOptions extends HerdrResolveOptions {
  /**
   * Durable pane label; when set it wins over the pane id argument and is
   * re-resolved to the current id at action time.
   */
  paneLabel?: string
}

function resolveTarget(pane: string, opts: HerdrTargetOptions): Promise<string> {
  return opts.paneLabel
    ? resolveHerdrPaneId(opts.paneLabel, opts)
    : Promise.resolve(normalizeHerdrPaneTarget(pane))
}

// ── Steer (send-keys) ───────────────────────────────────────────────────────

export interface HerdrSendKeysOptions extends HerdrTargetOptions {
  /** Send a real Enter key after the literal text. Default true (mirrors the tmux path). */
  submit?: boolean
  /**
   * Steer-gate probe overrides (test seam / cockpit injection). The gate
   * itself cannot be disabled — these only answer its questions. See
   * steer-gate.ts (EP152 wave-2 W1).
   */
  gate?: SteerGateOverrides
}

/**
 * Assemble the steer plan for an ALREADY-TRUSTED target — no validation. Ids
 * herdr itself just returned (label resolution) must pass through unchecked:
 * re-validating them against HERDR_PANE_ID_PATTERN is the regression class
 * that broke 0.2.0 when live 0.7 ids arrived.
 */
function makeHerdrSendKeysPlan(
  target: string,
  message: string,
  submit: boolean,
  paneLabel?: string,
  session?: string,
): TideHerdrSendKeysResult {
  const plan: TideHerdrSendKeysResult = {
    multiplexer: "herdr",
    target,
    message,
    // The session is prefixed INTO the argv, not carried beside it, so there is
    // no way to execute the plan and reach a different session than the one the
    // plan says it is addressing.
    submitted: submit,
    literal_command: withSession(["pane", "send-text", target, message], session),
    submit_command: submit ? withSession(["pane", "send-keys", target, "Enter"], session) : null,
  }
  if (paneLabel !== undefined) plan.pane_label = paneLabel
  if (session !== undefined && session.trim()) plan.session = session.trim()
  return plan
}

/**
 * Build the exact herdr CLI argv pair for a steer WITHOUT executing it. Pure —
 * the herdr counterpart of buildSendKeysPlan(). `pane` is caller-supplied and
 * therefore validated; label→id resolution happens in sendKeysViaHerdr().
 */
export function buildHerdrSendKeysPlan(
  pane: string,
  message: string,
  submit = true,
  paneLabel?: string,
  session?: string,
): TideHerdrSendKeysResult {
  return makeHerdrSendKeysPlan(normalizeHerdrPaneTarget(pane), message, submit, paneLabel, session)
}

/**
 * Liveness probe for the steer gate: label resolution IS live proof (herdr
 * just returned the id); a raw id must appear in the current `pane list`.
 */
function herdrTargetResolved(target: string, viaLabel: boolean, opts: HerdrRunOptions): () => Promise<boolean> {
  if (viaLabel) return async () => true
  return async () => {
    const panes = await listHerdrPanes(opts)
    return panes.some((p) => p.pane_id === target)
  }
}

/**
 * Steer a herdr pane: type `message` via `herdr pane send-text`, then submit a
 * real Enter via `herdr pane send-keys … Enter` unless `submit: false`. Same
 * two-step semantics as the tmux path: if the literal step succeeds but the
 * submit step fails, the text is left on the pane unsubmitted and the thrown
 * TideError names which step failed.
 *
 * Execution is steer-gated (EP152 wave-2 W1): live-resolved target +
 * ACTIVE_CONTROLLER posture + interactive TTY (or approval-fronted override)
 * — the same 3-part boundary as `tide operator send --run`. Plan builders
 * stay ungated (dry-run is the default posture of the covenant).
 */
export async function sendKeysViaHerdr(
  pane: string,
  message: string,
  opts: HerdrSendKeysOptions = {},
): Promise<TideHerdrSendKeysResult> {
  // resolveTarget validates caller-supplied ids and trusts label-resolved ones.
  const target = await resolveTarget(pane, opts)
  const gate = acceptGateOverrides(opts.gate)
  await requireSteerGate({
    ...gate,
    target,
    resolveTarget: gate.resolveTarget ?? herdrTargetResolved(target, opts.paneLabel !== undefined, opts),
  })
  const plan = makeHerdrSendKeysPlan(target, message, opts.submit ?? true, opts.paneLabel, opts.session)
  const runner = makeRunner(opts)
  const bin = resolveHerdrBin()
  try {
    await runner(bin, plan.literal_command)
  } catch (err) {
    throw new TideError(
      `herdr pane send-text to ${plan.target} failed (typing literal text): ${describeRunnerError(err)}`,
      err,
    )
  }
  if (plan.submit_command) {
    // Same paste-staging contract as the tmux path: a TUI holds the text as
    // "[Pasted text]" after the first Enter. Settle, submit, submit again —
    // the repeat is a no-op everywhere else.
    await new Promise((resolve) => setTimeout(resolve, 200))
    try {
      await runner(bin, plan.submit_command)
    } catch (err) {
      throw new TideError(
        `herdr pane send-keys to ${plan.target} failed (submitting Enter; literal text was typed but left unsubmitted): ${describeRunnerError(err)}`,
        err,
      )
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
    try {
      await runner(bin, plan.submit_command)
    } catch {
      // Best-effort repeat: the first Enter landed.
    }
  }
  return { ...plan, sent_at: new Date().toISOString() }
}

// ── Other transport verbs ───────────────────────────────────────────────────

/**
 * `herdr pane rename <id> <label>` — set the durable label that label→id
 * resolution matches. The one command the whole re-resolution design rests on:
 * without a rename, live 0.7.4 pane rows carry no `label` field at all.
 */
export async function renameHerdrPane(
  pane: string,
  label: string,
  opts: HerdrTargetOptions = {},
): Promise<void> {
  const target = await resolveTarget(pane, opts)
  await runHerdr(["pane", "rename", target, label], opts)
}

export interface HerdrRunInPaneOptions extends HerdrTargetOptions {
  /** Steer-gate probe overrides — see HerdrSendKeysOptions.gate. */
  gate?: SteerGateOverrides
}

/**
 * `herdr pane run <id> <command>` — send the text and a real Enter in one
 * request. Steer-gated like sendKeysViaHerdr (W1-adjacent: same mutation
 * power, same boundary — an ungated `pane run` would make the gate decorative).
 */
export async function runInHerdrPane(
  pane: string,
  command: string,
  opts: HerdrRunInPaneOptions = {},
): Promise<void> {
  const target = await resolveTarget(pane, opts)
  const gate = acceptGateOverrides(opts.gate)
  await requireSteerGate({
    ...gate,
    target,
    resolveTarget: gate.resolveTarget ?? herdrTargetResolved(target, opts.paneLabel !== undefined, opts),
  })
  await runHerdr(["pane", "run", target, command], opts)
}

/**
 * `herdr pane read <id> --source recent-unwrapped --lines N` — recent terminal
 * text with soft wraps joined back together. Plain text output, not JSON —
 * returned as-is.
 */
export async function readHerdrPane(
  pane: string,
  lines = 30,
  opts: HerdrTargetOptions = {},
): Promise<string> {
  const target = await resolveTarget(pane, opts)
  const { stdout } = await runHerdr(
    ["pane", "read", target, "--source", "recent-unwrapped", "--lines", String(lines)],
    opts,
  )
  return stdout
}

export interface HerdrWaitOptions extends HerdrTargetOptions {
  /** Treat `match` as a regular expression (`--regex`). */
  regex?: boolean
  /** herdr-side wait timeout in ms (`--timeout`). */
  waitTimeoutMs?: number
}

/** `herdr wait output <id> --match … --timeout …` — blocks until the text appears. JSON result. */
export async function waitForHerdrOutput(
  pane: string,
  match: string,
  opts: HerdrWaitOptions = {},
): Promise<TideHerdrWaitOutputResult> {
  const target = await resolveTarget(pane, opts)
  const waitMs = opts.waitTimeoutMs ?? 30_000
  const args = ["wait", "output", target, "--match", match]
  if (opts.regex) args.push("--regex")
  args.push("--timeout", String(waitMs))
  // Child-process timeout must outlive the herdr-side wait — even when the
  // caller passed a smaller generic timeoutMs, which would otherwise SIGTERM
  // herdr mid-wait.
  const { stdout } = await runHerdr(args, {
    ...opts,
    timeoutMs: Math.max(opts.timeoutMs ?? 0, waitMs + 5_000),
  })
  return parseHerdrJson<TideHerdrWaitOutputResult>(stdout, "wait output")
}

/**
 * `herdr wait agent-status <id> --status … --timeout …` — blocks until the
 * agent reaches the status. On a hit, herdr 0.7.4 prints an EVENT envelope
 * ({"event":"pane.agent_status_changed","data":{pane_id, workspace_id,
 * agent_status}}), not a result envelope; on timeout it exits 1 with plain
 * text on stderr, which surfaces here as a TideError.
 */
export async function waitForHerdrAgentStatus(
  pane: string,
  status: TideAgentStatus,
  opts: HerdrWaitOptions = {},
): Promise<TideHerdrAgentStatusEvent> {
  const target = await resolveTarget(pane, opts)
  const waitMs = opts.waitTimeoutMs ?? 60_000
  const { stdout } = await runHerdr(
    ["wait", "agent-status", target, "--status", status, "--timeout", String(waitMs)],
    { ...opts, timeoutMs: Math.max(opts.timeoutMs ?? 0, waitMs + 5_000) },
  )
  return parseHerdrJson<TideHerdrAgentStatusEvent>(stdout, "wait agent-status")
}
