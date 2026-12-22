/**
 * The factory's media configuration: which providers exist and which placement rules choose among them.
 * One JSON document, at the path named by MIADI_MEDIA_PROVIDERS. It holds no secret: a provider names its
 * credentials by `credential_ref`, and the adapter reads the variables that start with it.
 */

import { MediaError } from "./errors.js"

export type Scope = "factory" | "person" | "episode" | "set"
export type Stage = "working" | "produced" | "distributed"
export type Nature = "take" | "rendering"
export type MimeClass = "audio" | "video" | "image" | "text"
export type Mode = "hold" | "reference"

export const STAGES: readonly Stage[] = ["working", "produced", "distributed"]
export const NATURES: readonly Nature[] = ["take", "rendering"]
export const MIME_CLASSES: readonly MimeClass[] = ["audio", "video", "image", "text"]
export const PATH_VARIABLES = ["episode", "production", "set", "title", "name", "ext", "digest"] as const

export interface ProviderConfig {
  id: string
  /** host, dropbox, r2, or the kind of a later adapter. */
  kind: string
  label?: string
  scope: "factory" | "person"
  /** The person whose provider it is, when scope is person. */
  owner?: string
  enabled?: boolean
  /** A name starting with MIADI_, never a value. */
  credential_ref?: string
  signed_read_seconds?: number
  settings?: Record<string, unknown>
}

export interface PlacementRule {
  id?: string
  scope: Scope
  owner?: string
  episode?: string
  set?: string
  stage?: Stage
  nature?: Nature
  role?: string
  mime_class?: MimeClass
  mode: Mode
  layout?: "digest" | "named"
  /** For layout named. Variables: {episode} {production} {set} {title} {name} {ext} {digest}. */
  path?: string
  /** In order. The first holds the bytes before a put answers. */
  providers: string[]
  pin_cache?: boolean
}

export interface MediaConfig {
  providers: ProviderConfig[]
  placement: PlacementRule[]
}

const PROVIDER_ID = /^[a-z0-9][a-z0-9-]*$/
const CREDENTIAL_REF = /^MIADI_[A-Z0-9_]+$/
const MATCH_FIELDS = ["stage", "nature", "role", "mime_class"] as const

/** The fields a rule matches on, set. */
export function matchedFields(rule: PlacementRule): number {
  return MATCH_FIELDS.filter((f) => rule[f] !== undefined).length
}

function scopeRef(rule: PlacementRule): string {
  return [rule.scope, rule.owner ?? "", rule.episode ?? "", rule.set ?? ""].join("|")
}

/** Two rules could match the same put when no field is set in both with different values. */
function couldCoMatch(a: PlacementRule, b: PlacementRule): boolean {
  return MATCH_FIELDS.every((f) => a[f] === undefined || b[f] === undefined || a[f] === b[f])
}

function ruleName(rule: PlacementRule, index: number): string {
  return rule.id ? `rule ${rule.id}` : `placement[${index}]`
}

/** Check a configuration and return it typed. Every problem found is listed in one invalid_config error. */
export function validateConfig(input: unknown): MediaConfig {
  const problems: string[] = []
  const config = input as Partial<MediaConfig>
  if (!config || typeof config !== "object") throw new MediaError("invalid_config", "The media configuration is not an object.")
  const providers = Array.isArray(config.providers) ? config.providers : []
  const placement = Array.isArray(config.placement) ? config.placement : []
  if (!Array.isArray(config.providers) || providers.length === 0) problems.push("providers: at least one provider is needed (a host disk is enough).")
  if (!Array.isArray(config.placement)) problems.push("placement: a list of rules is needed.")

  const ids = new Set<string>()
  providers.forEach((p, i) => {
    const at = `providers[${i}]${p?.id ? ` (${p.id})` : ""}`
    if (!p || typeof p !== "object") return problems.push(`${at}: not an object.`)
    if (typeof p.id !== "string" || !PROVIDER_ID.test(p.id)) problems.push(`${at}: id is lowercase letters, digits and dashes.`)
    else if (ids.has(p.id)) problems.push(`${at}: the id is used twice.`)
    else ids.add(p.id)
    if (typeof p.kind !== "string" || !p.kind) problems.push(`${at}: kind is missing.`)
    if (p.scope !== "factory" && p.scope !== "person") problems.push(`${at}: scope is factory or person.`)
    if (p.scope === "person" && !p.owner) problems.push(`${at}: a person's provider names its owner.`)
    if (p.credential_ref !== undefined && !CREDENTIAL_REF.test(p.credential_ref)) {
      problems.push(`${at}: credential_ref is a variable name starting with MIADI_ (uppercase, digits, underscores), never a value.`)
    }
    if (p.signed_read_seconds !== undefined && !(Number.isInteger(p.signed_read_seconds) && p.signed_read_seconds > 0)) {
      problems.push(`${at}: signed_read_seconds is a positive whole number.`)
    }
  })
  const byId = new Map(providers.filter((p) => p && typeof p.id === "string").map((p) => [p.id, p]))

  placement.forEach((r, i) => {
    const at = ruleName(r ?? ({} as PlacementRule), i)
    if (!r || typeof r !== "object") return problems.push(`${at}: not an object.`)
    if (!["factory", "person", "episode", "set"].includes(r.scope)) problems.push(`${at}: scope is factory, person, episode or set.`)
    if (r.scope === "person" && !r.owner) problems.push(`${at}: a person's rule names the owner.`)
    if (r.scope === "episode" && !r.episode) problems.push(`${at}: an episode's rule names the episode.`)
    if (r.scope === "set" && !r.set) problems.push(`${at}: a set's rule names the set.`)
    if (r.stage !== undefined && !STAGES.includes(r.stage)) problems.push(`${at}: stage is working, produced or distributed.`)
    if (r.nature !== undefined && !NATURES.includes(r.nature)) problems.push(`${at}: nature is take or rendering.`)
    if (r.mime_class !== undefined && !MIME_CLASSES.includes(r.mime_class)) problems.push(`${at}: mime_class is audio, video, image or text.`)
    if (r.mode !== "hold" && r.mode !== "reference") problems.push(`${at}: mode is hold or reference.`)
    if (r.layout !== undefined && r.layout !== "digest" && r.layout !== "named") problems.push(`${at}: layout is digest or named.`)
    if (r.layout === "named") {
      if (!r.path) problems.push(`${at}: a named layout needs a path template.`)
      else {
        for (const v of r.path.match(/\{([^}]*)\}/g) ?? []) {
          if (!(PATH_VARIABLES as readonly string[]).includes(v.slice(1, -1))) problems.push(`${at}: unknown path variable ${v}.`)
        }
      }
    }
    if (r.mode === "reference" && r.layout === "named") problems.push(`${at}: a reference uploads nothing, so it has no layout.`)
    if (!Array.isArray(r.providers) || r.providers.length === 0) problems.push(`${at}: providers lists at least one provider id.`)
    else {
      for (const id of r.providers) {
        const p = byId.get(id)
        if (!p) problems.push(`${at}: provider ${id} is not configured.`)
        else if (p.enabled === false) problems.push(`${at}: provider ${id} is disabled.`)
        else if (p.scope === "person" && r.scope !== "factory" && r.owner && p.owner !== r.owner) {
          problems.push(`${at}: provider ${id} belongs to another person.`)
        } else if (p.scope === "person" && (r.scope === "factory" || !r.owner)) {
          problems.push(`${at}: provider ${id} is a person's own, so only a rule for that person's media may use it.`)
        }
      }
      if (r.mode === "reference" && r.providers.length > 1) problems.push(`${at}: a reference names one provider.`)
    }
  })

  if (!placement.some((r) => r && r.scope === "factory" && matchedFields(r) === 0)) {
    problems.push("placement: one factory rule that matches everything is needed, so every put has a place.")
  }

  for (let i = 0; i < placement.length; i++) {
    for (let j = i + 1; j < placement.length; j++) {
      const a = placement[i]
      const b = placement[j]
      if (!a || !b) continue
      if (scopeRef(a) === scopeRef(b) && matchedFields(a) === matchedFields(b) && couldCoMatch(a, b)) {
        problems.push(`${ruleName(a, i)} and ${ruleName(b, j)}: equal in scope and in what they match, so neither would win.`)
      }
    }
  }

  if (problems.length) throw new MediaError("invalid_config", `The media configuration has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`, problems)
  return { providers: providers as ProviderConfig[], placement: placement as PlacementRule[] }
}
