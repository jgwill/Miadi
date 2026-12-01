/**
 * A delayed step's session reference, resolved to its two LLMOps addresses:
 * the session's trace, and the pinned prompt version that rehydrates it.
 *
 * Spec: `rispecs/delayed-resolution/delayed-resolution.spec.md` of Episode 297
 * (jgwill/Miadi#824), "Proposed LLMOps fields on `session`". A terminal
 * mission is `<prompt-name>.v<N>` (the `miadi-run` skill); its prompt is
 * `miadi-prompt:<domain>/<prompt-name>@<N>`.
 */

import { formatAddress, parseAddress } from "./address.js"
import { decisionsOfSession, type DecisionInstanceView, type DecisionSessionHow } from "./decisions.js"
import { isDomain, type Domain } from "./vocabulary.js"

/** The session reference a delayed step carries (AgentSessionRef). Only `trace`, `rehydrate_with` and `mission` are read here. */
export interface AgentSessionRef {
  session_id?: string
  agent?: string
  host?: string
  cwd?: string
  tmux?: string
  resume_command?: string
  inventory_record?: string
  /** The session's record: an address, or a bare provider trace id. */
  trace?: string
  /** The pinned prompt version: an address, or a mission `<prompt-name>.v<N>`. */
  rehydrate_with?: string
  /** A mission `<prompt-name>.v<N>`, read when `rehydrate_with` is unset. */
  mission?: string
}

export interface Rehydration {
  /** The canonical address of the session's trace or provider session, or null. */
  trace: string | null
  /** The canonical address of the pinned prompt version, or null. */
  rehydrate_with: string | null
  /** The same prompt version as a mission, `<prompt-name>.v<N>`, or null. */
  mission: string | null
  /**
   * The decision instances that name the session, oldest first, each with how: `made` (the
   * session ran it) or `about` (it was taken on the session). Set only when `options.decisions`
   * is given.
   */
  decisions?: Array<{ address: string; how: DecisionSessionHow }>
}

const MISSION = /^(.+)\.v(\d+)$/

/** A mission's prompt name and version, or null. */
export function parseMission(input: unknown): { name: string; version: number } | null {
  if (typeof input !== "string") return null
  const m = MISSION.exec(input.trim())
  return m ? { name: m[1]!, version: Number(m[2]) } : null
}

/** The mission spelling of a pinned prompt address, or null when the address is not a pinned prompt. */
export function missionOf(address: unknown): string | null {
  const parsed = parseAddress(address)
  return parsed && parsed.resource === "prompt" && parsed.version !== undefined ? `${parsed.id}.v${parsed.version}` : null
}

/**
 * Resolve the two fields. A full address resolves alone. A bare trace id or a
 * mission names no domain, so it resolves only when `options.domain` is given
 * (`miadi-run` creates its missions in `ceremony` unless told otherwise).
 * A prompt that is not pinned to a version cannot rehydrate: null.
 *
 * With `options.decisions` (the instances a host read from its ledgers), the session's
 * `session_id` and `tmux` also resolve to the decision instances that name it.
 */
export function resolveSessionRef(ref: AgentSessionRef, options: { domain?: Domain; decisions?: readonly DecisionInstanceView[] } = {}): Rehydration {
  const domain = isDomain(options.domain) ? options.domain : undefined

  let trace: string | null = null
  if (ref.trace) {
    const parsed = parseAddress(ref.trace)
    if (parsed) trace = parsed.resource === "trace" || parsed.resource === "session" ? parsed.canonical : null
    else if (domain && !ref.trace.includes(":")) trace = parseAddress(formatAddress({ domain, resource: "trace", id: ref.trace.trim() }))?.canonical ?? null
  }

  let rehydrate_with: string | null = null
  const given = ref.rehydrate_with ?? ref.mission
  if (given) {
    const parsed = parseAddress(given)
    if (parsed) rehydrate_with = parsed.resource === "prompt" && parsed.version !== undefined ? parsed.canonical : null
    else {
      const mission = parseMission(given)
      if (mission && domain) rehydrate_with = parseAddress(formatAddress({ domain, resource: "prompt", id: mission.name, version: mission.version }))?.canonical ?? null
    }
  }

  const resolved: Rehydration = { trace, rehydrate_with, mission: missionOf(rehydrate_with) }
  if (options.decisions) resolved.decisions = decisionsOfSession(options.decisions, ref).map(({ address, how }) => ({ address, how }))
  return resolved
}
