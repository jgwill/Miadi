// Canonical values from display labels. Real NCP files carry Dramatica display
// labels ("Story Goal", "Change", "Main Character Resolve") while the schema
// declares snake_case identifiers. The pairs come from the protocol's own
// terminology data, generated into `generated-terms.ts` — a compact map, so
// importing `/schema` never drags the full terminology table into a bundle.
import { TERM_MAP } from './generated-terms.js'
import {
  DYNAMIC_KINDS,
  DYNAMIC_VECTORS,
  STORYBEAT_APPRECIATIONS,
  STORYBEAT_NARRATIVE_FUNCTIONS,
  STORYPOINT_APPRECIATIONS,
  STORYPOINT_NARRATIVE_FUNCTIONS,
} from './generated.js'

export function snakeCase(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

const APPRECIATION_BY_LABEL = new Map<string, string>(TERM_MAP.appreciation_by_label)
const DYNAMIC_BY_LABEL = new Map<string, string>(TERM_MAP.dynamic_by_label)
const POV_BY_CONTEXT = new Map<string, string>(TERM_MAP.pov_by_context)
const LEGACY_TO_DRAMATICA = new Map<string, string>(TERM_MAP.legacy_to_dramatica)

function fromEnum(label: string, allowed: readonly string[]): string | undefined {
  const snake = snakeCase(label)
  return allowed.includes(snake) ? snake : undefined
}

/** Resolve a legacy label to its Dramatica label when exactly one is mapped. */
export function dramaticaLabel(label: string): string | undefined {
  const mapped = LEGACY_TO_DRAMATICA.get(label.trim().toLowerCase())
  // A cell like "Problem / Solution / Symptom / Response" names several terms at once.
  if (mapped && !mapped.includes('/')) return mapped
  return undefined
}

export function canonicalStorypointAppreciation(label: string): string | undefined {
  if (typeof label !== 'string' || label.length === 0) return undefined
  const direct = fromEnum(label, STORYPOINT_APPRECIATIONS)
  if (direct) return direct
  const byLabel = APPRECIATION_BY_LABEL.get(label.trim().toLowerCase())
  if (byLabel) return byLabel
  const dramatica = dramaticaLabel(label)
  return dramatica ? fromEnum(dramatica, STORYPOINT_APPRECIATIONS) : undefined
}

export function canonicalStorybeatAppreciation(label: string): string | undefined {
  if (typeof label !== 'string' || label.length === 0) return undefined
  const direct = fromEnum(label, STORYBEAT_APPRECIATIONS)
  if (direct) return direct
  const dramatica = dramaticaLabel(label)
  return dramatica ? fromEnum(dramatica, STORYBEAT_APPRECIATIONS) : undefined
}

export function canonicalNarrativeFunction(label: string, scope: 'storypoint' | 'storybeat'): string | undefined {
  if (typeof label !== 'string' || label.length === 0) return undefined
  const allowed = scope === 'storypoint' ? STORYPOINT_NARRATIVE_FUNCTIONS : STORYBEAT_NARRATIVE_FUNCTIONS
  const direct = fromEnum(label, allowed)
  if (direct) return direct
  const dramatica = dramaticaLabel(label)
  return dramatica ? fromEnum(dramatica, allowed) : undefined
}

export function canonicalDynamic(label: string): string | undefined {
  if (typeof label !== 'string' || label.length === 0) return undefined
  return fromEnum(label, DYNAMIC_KINDS) ?? DYNAMIC_BY_LABEL.get(label.trim().toLowerCase())
}

export function canonicalVector(label: string): string | undefined {
  if (typeof label !== 'string' || label.length === 0) return undefined
  const direct = fromEnum(label, DYNAMIC_VECTORS)
  if (direct) return direct
  const dramatica = dramaticaLabel(label)
  return dramatica ? fromEnum(dramatica, DYNAMIC_VECTORS) : undefined
}

/** The structural point of view a throughline context names, if any. */
export function povForContext(context: string): string | undefined {
  return POV_BY_CONTEXT.get(context.trim().toLowerCase())
}
