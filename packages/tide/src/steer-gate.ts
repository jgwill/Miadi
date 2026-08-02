// Steer-layer approval gate for @miadi/tide — the TypeScript port of the
// Python runtime's 3-part guarded-send gate (EP152 wave-2 W1; adversarial
// finding: sendKeys/sendKeysViaHerdr executed with no posture, no TTY, no
// approval artifact while `tide operator send --run` enforced all three).
//
// Python source of record (runtime/tide-runtime):
//   terminal_send.py  SEND_BOUNDARY — the covenant string, reproduced below
//   cli.py operator_send / _require_controller_execution — enforcement order:
//     1. resolution_status == "resolved"   (target visible in LIVE inventory)
//     2. cfg.mode == NavigatorMode.ACTIVE_CONTROLLER (wire value "controller"
//        in ${MIADI_HOME|~/.miadi/navigator}/config.yml; observer default)
//     3. stdin.isatty() OR TIDE_ALLOW_NON_INTERACTIVE_RUN=1 (Tide Studio /
//        approval-queue-fronted services set the env after their own review)
//   config.py _controller_ttl_expired — a controller lease older than
//     controller.ttl_minutes (default 30, 0 = no expiry) counts as observer.
//     Python persists that downgrade when IT loads config; this reader cannot
//     write, so it applies the same expiry arithmetic on every read.
//
// The gate is multiplexer-agnostic: callers (tmux client.ts, herdr herdr.ts)
// compute target liveness their own way and pass the probes in. Every probe
// is injectable (the test seam); none of the injection points can DISABLE the
// gate — they only answer its three questions.

import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

import { TideError } from "./errors"

/** Verbatim covenant string from terminal_send.py (SEND_BOUNDARY). */
export const STEER_BOUNDARY =
  "explicit target, reviewed message source, dry-run by default, " +
  "ACTIVE_CONTROLLER + interactive local TTY required for send"

/** Wire values from tide_runtime.models.NavigatorMode ("controller", not "active_controller"). */
export type SteerPostureMode = "observer" | "controller" | "unknown"

export interface SteerPosture {
  /** Effective mode after TTL arithmetic — an expired controller lease reads as "observer". */
  mode: SteerPostureMode
  /** Where the posture came from (config path, or "default: observer" when absent). */
  source: string
  enabled_at?: string
  ttl_minutes?: number
  /** True when config said "controller" but the lease exceeded ttl_minutes. */
  expired?: boolean
}

/**
 * Injectable probes answering the gate's three questions. Absent probes fall
 * back to the real host: config.yml posture, process.stdin TTY, process.env.
 * `resolveTarget` has NO default — liveness is multiplexer-specific and the
 * calling transport must supply it.
 */
export interface SteerGateOverrides {
  readPosture?: () => SteerPosture | Promise<SteerPosture>
  isInteractive?: () => boolean
  env?: Record<string, string | undefined>
  /** Override the transport's liveness probe (tests / pre-verified callers). */
  resolveTarget?: () => boolean | Promise<boolean>
}

export interface SteerGateInputs extends SteerGateOverrides {
  /** Human-readable target, only used in refusal reasons. */
  target: string
  /** Is the target visible in the LIVE multiplexer inventory right now? */
  resolveTarget: () => boolean | Promise<boolean>
}

export interface SteerGateDecision {
  allowed: boolean
  /** Every failed check, in Python enforcement order; empty when allowed. */
  reasons: string[]
  posture: SteerPosture
  target_resolved: boolean
  interactive_tty: boolean
  non_interactive_override: boolean
  boundary: string
}

function expandHome(p: string): string {
  if (p === "~") return homedir()
  if (p.startsWith("~/")) return join(homedir(), p.slice(2))
  return p
}

/** `${MIADI_HOME || ~/.miadi/navigator}` — mirrors tide_runtime.paths.get_config_dir(). */
export function resolveNavigatorDir(env: Record<string, string | undefined> = process.env): string {
  const override = env.MIADI_HOME?.trim()
  return override ? expandHome(override) : join(homedir(), ".miadi", "navigator")
}

const QUOTE = /^['"]|['"]$/g

/**
 * Read `mode:` and the `controller:` lease block from config.yml. NOT a YAML
 * parser — a line reader for exactly the two keys tide writes via
 * yaml.safe_dump(default_flow_style=False): a top-level scalar and one
 * two-key nested block. Anything unreadable degrades to the Python default
 * (observer), never to controller.
 */
export function readNavigatorPosture(env: Record<string, string | undefined> = process.env): SteerPosture {
  const dir = resolveNavigatorDir(env)
  const path = join(dir, "config.yml")
  let text: string
  try {
    text = readFileSync(path, "utf8")
  } catch {
    return { mode: "observer", source: `default: observer (no readable ${path})` }
  }
  let rawMode: string | undefined
  let ttl: number | undefined
  let enabledAt: string | undefined
  let inController = false
  for (const line of text.split("\n")) {
    const topLevel = /^[^\s#]/.test(line)
    if (topLevel) inController = /^controller:\s*$/.test(line)
    const mode = line.match(/^mode:\s*(.+?)\s*$/)
    if (mode) rawMode = mode[1].replace(QUOTE, "")
    if (inController && !topLevel) {
      const t = line.match(/^\s+ttl_minutes:\s*(.+?)\s*$/)
      if (t) ttl = Number(t[1].replace(QUOTE, ""))
      const e = line.match(/^\s+enabled_at:\s*(.+?)\s*$/)
      if (e) enabledAt = e[1].replace(QUOTE, "")
    }
  }
  const mode: SteerPostureMode =
    rawMode === "controller" ? "controller" : rawMode === "observer" || rawMode === undefined ? "observer" : "unknown"
  const posture: SteerPosture = { mode, source: path }
  if (enabledAt !== undefined) posture.enabled_at = enabledAt
  if (ttl !== undefined && Number.isFinite(ttl)) posture.ttl_minutes = ttl
  // config.py _controller_ttl_expired: controller + ttl>0 + parseable stamp
  // older than the lease ⇒ effective observer. An unparseable stamp with a
  // positive TTL also expires (fail closed), matching Python's None-parse path.
  if (mode === "controller") {
    const ttlMin = posture.ttl_minutes ?? 30
    if (ttlMin > 0) {
      const enabled = Date.parse(posture.enabled_at ?? "")
      if (Number.isNaN(enabled) || Date.now() - enabled > ttlMin * 60_000) {
        posture.mode = "observer"
        posture.expired = true
      }
    }
  }
  return posture
}

/**
 * Answer the three gate questions. Never throws — the decision carries every
 * failed check so cockpits can show the whole story at once (the Python CLI
 * exits on the first failure; a JSON boundary wants all of them).
 */
export async function evaluateSteerGate(inputs: SteerGateInputs): Promise<SteerGateDecision> {
  const env = inputs.env ?? process.env
  const posture = await (inputs.readPosture ? inputs.readPosture() : readNavigatorPosture(env))
  const interactive = inputs.isInteractive ? inputs.isInteractive() : process.stdin.isTTY === true
  const override = env.TIDE_ALLOW_NON_INTERACTIVE_RUN === "1"
  let resolved = false
  try {
    resolved = await inputs.resolveTarget()
  } catch {
    resolved = false // an unreachable inventory cannot prove a live target
  }

  const reasons: string[] = []
  if (!resolved) {
    reasons.push(
      `steer target ${inputs.target} is not currently resolved in the live multiplexer inventory — ` +
        "list panes/terminals and retry with a visible target",
    )
  }
  if (posture.mode !== "controller") {
    reasons.push(
      `steer execution requires ACTIVE_CONTROLLER posture (mode: controller); current posture is ` +
        `"${posture.mode}"${posture.expired ? " (controller lease expired)" : ""} — ` +
        "run `tide mode controller` from a local interactive terminal first",
    )
  }
  if (!interactive && !override) {
    reasons.push(
      "steer execution requires an interactive local terminal (TTY), or TIDE_ALLOW_NON_INTERACTIVE_RUN=1 " +
        "set by an approval-queue-fronted service after its own review",
    )
  }
  return {
    allowed: reasons.length === 0,
    reasons,
    posture,
    target_resolved: resolved,
    interactive_tty: interactive,
    non_interactive_override: override,
    boundary: STEER_BOUNDARY,
  }
}

/** Evaluate and THROW a TideError naming every failed check when refused. */
export async function requireSteerGate(inputs: SteerGateInputs): Promise<SteerGateDecision> {
  const decision = await evaluateSteerGate(inputs)
  if (!decision.allowed) {
    throw new TideError(`steer gate refused (${STEER_BOUNDARY}): ${decision.reasons.join("; ")}`)
  }
  return decision
}

// ── Trusted-override brand (EP152 wave-2 W10a) ──────────────────────────────
//
// The injectable probes are a test seam, and a seam is a channel: any caller
// that answers all three questions affirmatively — or merely smuggles
// `env: {TIDE_ALLOW_NON_INTERACTIVE_RUN:"1"}` in JSON-derived options — walks
// through the gate (W8 adversarial finding, verified live). Overrides are
// therefore only ACCEPTED when branded by trustSteerGateProbes(), which is
// deliberately NOT re-exported from the package surface (src/index.ts): tests
// and first-party wiring reach it via a direct module import; JSON cannot
// carry the brand (a module-private Symbol on a non-enumerable property), so
// request-derived gate options are structurally refused.

const TRUSTED_PROBES = Symbol("miadi.tide.steer-gate.trusted-probes")

/** Brand probe overrides as trusted. NOT exported from the package surface — import from the module directly (test seam / first-party wiring only). */
export function trustSteerGateProbes(overrides: SteerGateOverrides): SteerGateOverrides {
  const branded: SteerGateOverrides = { ...overrides }
  Object.defineProperty(branded, TRUSTED_PROBES, { value: true, enumerable: false })
  return branded
}

/**
 * William's ruling, 2026-08-02: the controller lease gates AGENTS, never the
 * authenticated human. A server route that has ALREADY authenticated a person
 * (writer token, or a named tailnet identity) may declare that presence here —
 * the person's authentication is the consent, so posture and TTY answer as
 * satisfied while target liveness still applies. This is the one sanctioned
 * way for HTTP-derived code to answer those questions (W10a stands: the raw
 * brander is not a consumer API), and it exists so the voice portal's reply
 * button is not a dead end by default. `source` must name the route and the
 * gate that authenticated the person — it is what a refused-audit reads later.
 */
export function humanConsentSteerGate(source: string): SteerGateOverrides {
  return trustSteerGateProbes({
    readPosture: () => ({ mode: "controller", source: `authenticated-human: ${source}` }),
    isInteractive: () => true,
  })
}

function isTrustedSteerGateProbes(gate: SteerGateOverrides): boolean {
  return (gate as Record<PropertyKey, unknown>)[TRUSTED_PROBES] === true
}

/**
 * Admission check for `opts.gate` at the transport boundary: absent → real
 * host probes; branded → accepted; anything else → loud refusal (a gate
 * override that reaches a steer verb without the brand is either a bug or an
 * injection — both deserve a named failure, not a silent bypass or ignore).
 */
export function acceptGateOverrides(gate: SteerGateOverrides | undefined): SteerGateOverrides {
  if (gate === undefined) return {}
  if (!isTrustedSteerGateProbes(gate)) {
    throw new TideError(
      "steer gate overrides refused: not branded by trustSteerGateProbes() — " +
        "request-derived or untrusted gate options cannot answer the gate's questions",
    )
  }
  return gate
}
