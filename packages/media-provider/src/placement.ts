/**
 * Placement: which providers hold what a put matches. The narrowest scope wins (set, episode, person, factory),
 * then the rule matching more fields. The configuration refuses two rules that would tie.
 */

import { MediaError } from "./errors.js"
import { matchedFields, type MimeClass, type Nature, type PlacementRule, type Stage } from "./config.js"

export interface PlacementContext {
  /** The person the media belongs to. */
  owner?: string
  episode?: string
  set?: string
  stage: Stage
  nature?: Nature
  role?: string
  mimeType?: string
}

const SCOPE_RANK = { set: 3, episode: 2, person: 1, factory: 0 } as const

export function mimeClassOf(mimeType: string | undefined): MimeClass | undefined {
  if (!mimeType) return undefined
  const top = mimeType.split("/")[0].trim().toLowerCase()
  if (top === "audio" || top === "video" || top === "image" || top === "text") return top
  if (/^application\/(json|x-subrip|x-ndjson)/i.test(mimeType)) return "text"
  return undefined
}

function scopeApplies(rule: PlacementRule, ctx: PlacementContext): boolean {
  if (rule.owner !== undefined && rule.owner !== ctx.owner) return false
  switch (rule.scope) {
    case "factory":
      return true
    case "person":
      return ctx.owner !== undefined && rule.owner === ctx.owner
    case "episode":
      return ctx.episode !== undefined && rule.episode === ctx.episode
    case "set":
      return ctx.set !== undefined && rule.set === ctx.set
  }
}

function matches(rule: PlacementRule, ctx: PlacementContext): boolean {
  if (rule.stage !== undefined && rule.stage !== ctx.stage) return false
  if (rule.nature !== undefined && rule.nature !== ctx.nature) return false
  if (rule.role !== undefined && rule.role !== ctx.role) return false
  if (rule.mime_class !== undefined && rule.mime_class !== mimeClassOf(ctx.mimeType)) return false
  return true
}

/** The rule that places this put. */
export function resolvePlacement(rules: readonly PlacementRule[], ctx: PlacementContext, mode?: "hold" | "reference"): PlacementRule {
  const candidates = rules
    .filter((r) => (mode === undefined || r.mode === mode) && scopeApplies(r, ctx) && matches(r, ctx))
    .map((r) => ({ r, rank: SCOPE_RANK[r.scope], fields: matchedFields(r) }))
    .sort((a, b) => b.rank - a.rank || b.fields - a.fields)
  if (candidates.length === 0) {
    throw new MediaError("no_placement", "No placement rule matches this put. The configuration needs a factory rule that matches everything.")
  }
  const [first, second] = candidates
  if (second && second.rank === first.rank && second.fields === first.fields) {
    throw new MediaError("ambiguous_placement", "Two placement rules tie for this put. validateConfig refuses such a configuration.", [first.r, second.r])
  }
  return first.r
}

/** One path segment from a value: no separators, no dot segments, nothing a media server would choke on. */
function segment(name: string, value: string): string {
  const cleaned = value.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/\s+/g, " ").trim()
  if (!cleaned || cleaned === "." || cleaned === "..") {
    throw new MediaError("invalid_key", `The path variable {${name}} has no usable value (${JSON.stringify(value)}).`)
  }
  return cleaned
}

/** A named key from a rule's path template. Each variable becomes one safe segment. A missing variable is refused. */
export function renderPath(template: string, vars: Readonly<Record<string, string | undefined>>): string {
  const out = template.replace(/\{([^}]*)\}/g, (_, name: string) => {
    const value = vars[name]
    if (value === undefined || value === "") {
      throw new MediaError("invalid_key", `The path template ${template} needs {${name}}, and this put gives none.`)
    }
    return segment(name, value)
  })
  if (out.split("/").some((part) => part === "..")) throw new MediaError("invalid_key", `A named key may not climb: ${out}`)
  return out
}
