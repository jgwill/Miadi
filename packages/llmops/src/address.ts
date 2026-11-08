/**
 * The LLMOps address grammar.
 *
 *   miadi-tracing:<domain>/<resource>/<id>[@<v>]   canonical, every resource
 *   miadi-trace:<domain>/<id>                      tracing        → …/trace/<id>
 *   miadi-prompt:<domain>/<name>[@<v>]             prompts        → …/prompt/<name>[@<v>]
 *   miadi-score:<domain>/<id>                      evaluation     → …/score-config/<id>
 *   miadi-skill:<domain>/<name>[@<v>]              skills, its own canonical form
 *
 * An address names the domain, the resource, the id and the version, and
 * never the provider (D1 of the vocabulary). A form without a domain names
 * nothing. Every `miadi-tracing:` address already held keeps resolving: the
 * canonical form is read by `parseTracingRef` of `@miadi/tracing`, the one
 * reader the app and the chronicle use.
 */

import { parseSkillRef, skillReference } from "@miadi/episodic-memory-schema"
import { parseTracingRef, tracingReference } from "@miadi/tracing"
import { RESOURCE_CONCEPTS, SKILL_CONCEPT, type Capability, type Class, type Domain, type Resource } from "./vocabulary.js"

export const CANONICAL_SCHEME = "miadi-tracing:"

/** The per-capability forms, keyed by the resource each one names. */
export const SHORT_SCHEMES: Partial<Record<Resource, string>> = {
  trace: "miadi-trace:",
  prompt: "miadi-prompt:",
  "score-config": "miadi-score:",
}

const SHORT_FORM = /^miadi-(trace|prompt|score):(?:\/\/)?([a-z]+)\/(.+)$/i
const SHORT_RESOURCE: Record<string, Resource> = { trace: "trace", prompt: "prompt", score: "score-config" }

/** An address as this package reads it. */
export interface LlmopsAddress {
  domain: Domain
  resource: Resource
  /** The provider's id for the resource; a prompt's id is its name. */
  id: string
  /** A pinned version, when the address names one (`…@2`). */
  version?: number
  /** The canonical spelling. */
  canonical: string
  /** The per-capability spelling, for a resource that has one. */
  short?: string
  class: Class
  capability: Capability
}

/** Read an address in the canonical form or a per-capability form. Null for anything else. */
export function parseAddress(input: unknown): LlmopsAddress | null {
  if (typeof input !== "string") return null
  const raw = input.trim()
  let key: string
  const short = SHORT_FORM.exec(raw)
  if (short) {
    key = `${short[2]}/${SHORT_RESOURCE[short[1]!.toLowerCase()]}/${short[3]}`
  } else if (raw.toLowerCase().startsWith(CANONICAL_SCHEME)) {
    key = raw.slice(CANONICAL_SCHEME.length).replace(/^\/\//, "")
  } else {
    // A node id (`tracing:`), a bare key or a form without a domain is not an address.
    return null
  }
  const ref = parseTracingRef(`${CANONICAL_SCHEME}${key}`)
  if (!ref) return null
  const address: LlmopsAddress = {
    domain: ref.domain,
    resource: ref.resource,
    id: ref.id,
    canonical: tracingReference(ref.domain, ref.resource, ref.id, ref.version),
    class: RESOURCE_CONCEPTS[ref.resource].class,
    capability: RESOURCE_CONCEPTS[ref.resource].capability,
  }
  if (ref.version !== undefined) address.version = ref.version
  const scheme = SHORT_SCHEMES[ref.resource]
  if (scheme) address.short = `${scheme}${ref.domain}/${ref.id}${ref.version !== undefined ? `@${ref.version}` : ""}`
  return address
}

/** The canonical spelling of any accepted form, or null. */
export function canonicalAddress(input: unknown): string | null {
  return parseAddress(input)?.canonical ?? null
}

/** A skill's address as this package reads it. */
export interface SkillAddress {
  domain: Domain
  name: string
  version?: number
  canonical: string
  class: typeof SKILL_CONCEPT.class
  capability: typeof SKILL_CONCEPT.capability
}

/** Read a `miadi-skill:` address. Null for anything else: a skill is never a `miadi-tracing:` resource. */
export function parseSkillAddress(input: unknown): SkillAddress | null {
  const ref = parseSkillRef(input)
  if (!ref) return null
  const address: SkillAddress = { domain: ref.domain, name: ref.name, canonical: ref.reference, class: SKILL_CONCEPT.class, capability: SKILL_CONCEPT.capability }
  if (ref.version !== undefined) address.version = ref.version
  return address
}

/** Write a skill's address. */
export function formatSkillAddress(ref: { domain: Domain; name: string; version?: number }): string {
  return skillReference(ref.domain, ref.name, ref.version)
}

/**
 * Write an address. `short` gives the per-capability form when the resource
 * has one, and the canonical form otherwise.
 */
export function formatAddress(
  ref: { domain: Domain; resource: Resource; id: string; version?: number },
  options: { form?: "canonical" | "short" } = {},
): string {
  const canonical = tracingReference(ref.domain, ref.resource, ref.id, ref.version)
  if (options.form !== "short") return canonical
  return parseAddress(canonical)?.short ?? canonical
}
