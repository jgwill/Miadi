// Zero-dependency NCP validator. It reports what it checked and where, so a
// caller can show evidence rather than a score.
import {
  AUDIENCE_EXPERIENTIAL_POV,
  CANONICAL_REQUIRED,
  SEQUENCE_CONSTRAINTS,
  AUTHOR_STRUCTURAL_POV,
  DYNAMIC_KINDS,
  DYNAMIC_VECTORS,
  MOMENT_FABRIC_TYPES,
  STORYBEAT_APPRECIATIONS,
  STORYBEAT_NARRATIVE_FUNCTIONS,
  STORYPOINT_APPRECIATIONS,
  STORYPOINT_NARRATIVE_FUNCTIONS,
  TONE_ABSTRACTION,
  TONE_SPATIAL,
  TONE_TEMPORAL,
} from './generated.js'
import { isDeclaredExtension, type DeclaredExtension } from './extensions.js'
import type { NcpDocument } from './types.js'

export type IssueSeverity = 'error' | 'warning'

export type IssueCode =
  | 'missing_field'
  | 'wrong_type'
  | 'unknown_enum_value'
  | 'duplicate_id'
  | 'dangling_reference'
  | 'duplicate_sequence'
  | 'sequence_not_contiguous'
  | 'sequence_out_of_range'
  | 'extension_in_use'
  | 'extension_not_allowed'
  | 'empty_collection'
  | 'missing_recommended'

export interface ValidationIssue {
  path: string
  code: IssueCode
  severity: IssueSeverity
  message: string
  expected?: readonly string[]
  received?: unknown
  /**
   * The ids of the elements the issue is about, when the path alone cannot say
   * — two beats sharing a sequence are both named here, though the path points
   * at the collection that holds them. A reader can then be taken to them.
   */
  elementIds?: readonly string[]
}

export interface ValidationCounts {
  narratives: number
  perspectives: number
  players: number
  dynamics: number
  storypoints: number
  storybeats: number
  overviews: number
  moments: number
}

export interface ValidationResult {
  /** True when no issue has severity `error`. */
  valid: boolean
  issues: ValidationIssue[]
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
  counts: ValidationCounts
  /** Declared extensions actually used by this document. */
  extensions_used: string[]
}

export interface ValidateOptions {
  /** Declared extension fields are allowed (default true). When false their use is an error. */
  allowExtensions?: boolean
  /** Beats without a tone object become errors instead of warnings (default false). */
  requireTones?: boolean
  /** Report non-contiguous beat sequences (default true, as a warning). */
  checkSequenceContiguity?: boolean
  /**
   * Enforce the canonical schema's own `required` lists, which name every field
   * including `visual`, `audio`, `illustration` and `tones`. Default false: the
   * studio needs identity and structure, and none of the shipped canonical
   * examples satisfies the full list. The lists are generated from the schema —
   * see `CANONICAL_REQUIRED`.
   */
  requireCanonicalFields?: boolean
}

const EMPTY_COUNTS: ValidationCounts = {
  narratives: 0,
  perspectives: 0,
  players: 0,
  dynamics: 0,
  storypoints: 0,
  storybeats: 0,
  overviews: 0,
  moments: 0,
}

class Collector {
  readonly issues: ValidationIssue[] = []
  readonly extensions: Set<string> = new Set()
  counts: ValidationCounts = { ...EMPTY_COUNTS }

  constructor(private readonly options: Required<ValidateOptions>) {}

  add(issue: ValidationIssue): void {
    this.issues.push(issue)
  }

  error(path: string, code: IssueCode, message: string, extra?: Partial<ValidationIssue>): void {
    this.add({ path, code, severity: 'error', message, ...extra })
  }

  warn(path: string, code: IssueCode, message: string, extra?: Partial<ValidationIssue>): void {
    this.add({ path, code, severity: 'warning', message, ...extra })
  }

  requireString(value: unknown, path: string, field: string): string | undefined {
    const holder = value as Record<string, unknown> | undefined
    const found = holder?.[field]
    if (found === undefined || found === null || found === '') {
      this.error(`${path}.${field}`, 'missing_field', `\`${field}\` is required and must be a non-empty string.`)
      return undefined
    }
    if (typeof found !== 'string') {
      this.error(`${path}.${field}`, 'wrong_type', `\`${field}\` must be a string.`, { received: found })
      return undefined
    }
    return found
  }

  optionalEnum(
    holder: Record<string, unknown>,
    path: string,
    field: string,
    allowed: readonly string[],
    escapeHatch?: { element: DeclaredExtension['element']; field: string },
  ): void {
    const value = holder[field]
    if (value === undefined || value === null) return
    if (typeof value !== 'string') {
      this.error(`${path}.${field}`, 'wrong_type', `\`${field}\` must be a string.`, { received: value })
      return
    }
    if (allowed.includes(value)) return
    const hatch = escapeHatch ? holder[escapeHatch.field] : undefined
    if (typeof hatch === 'string' && hatch.length > 0) {
      this.warn(
        `${path}.${field}`,
        'unknown_enum_value',
        `\`${value}\` is outside the canonical set, declared through \`${escapeHatch?.field}\`.`,
        { received: value },
      )
      return
    }
    this.error(
      `${path}.${field}`,
      'unknown_enum_value',
      escapeHatch
        ? `\`${value}\` is outside the canonical set. Name it in \`${escapeHatch.field}\` to declare it deliberately.`
        : `\`${value}\` is outside the canonical set.`,
      { expected: allowed, received: value },
    )
  }

  extension(element: DeclaredExtension['element'], field: string, path: string, value: unknown): void {
    if (value === undefined || value === null) return
    if (!isDeclaredExtension(element, field)) return
    const id = `${element}.${field}`
    this.extensions.add(id)
    if (this.options.allowExtensions) {
      this.warn(`${path}.${field}`, 'extension_in_use', `\`${id}\` is a declared extension, not canonical NCP.`)
    } else {
      this.error(`${path}.${field}`, 'extension_not_allowed', `\`${id}\` is an extension and extensions are disallowed.`)
    }
  }

  /**
   * Report fields the canonical schema lists as required but this element does
   * not carry. Only runs under `requireCanonicalFields`.
   */
  canonicalRequired(element: keyof typeof CANONICAL_REQUIRED, holder: Record<string, unknown>, path: string): void {
    if (!this.options.requireCanonicalFields) return
    for (const field of CANONICAL_REQUIRED[element] as readonly string[]) {
      const value = holder[field]
      const missing =
        value === undefined ||
        value === null ||
        (typeof value === 'string' && value.length === 0) ||
        (Array.isArray(value) && value.length === 0)
      if (missing) {
        this.error(`${path}.${field}`, 'missing_field', `\`${field}\` is required by the canonical schema.`)
      }
    }
  }

  uniqueIds(items: readonly unknown[], path: string): Set<string> {
    const seen = new Set<string>()
    items.forEach((item, index) => {
      const id = (item as Record<string, unknown> | undefined)?.['id']
      if (typeof id !== 'string' || id.length === 0) return
      if (seen.has(id)) {
        this.error(`${path}[${index}].id`, 'duplicate_id', `\`${id}\` is used more than once in this collection.`)
        return
      }
      seen.add(id)
    })
    return seen
  }

  get opts(): Required<ValidateOptions> {
    return this.options
  }
}

function asArray(value: unknown, path: string, field: string, c: Collector): unknown[] {
  const holder = value as Record<string, unknown> | undefined
  const found = holder?.[field]
  if (found === undefined || found === null) {
    c.error(`${path}.${field}`, 'missing_field', `\`${field}\` is required and must be an array.`)
    return []
  }
  if (!Array.isArray(found)) {
    c.error(`${path}.${field}`, 'wrong_type', `\`${field}\` must be an array.`, { received: found })
    return []
  }
  return found
}

function validateNarrative(raw: unknown, path: string, c: Collector): void {
  if (typeof raw !== 'object' || raw === null) {
    c.error(path, 'wrong_type', 'A narrative must be an object.', { received: raw })
    return
  }
  const narrative = raw as Record<string, unknown>
  c.requireString(narrative, path, 'id')
  c.requireString(narrative, path, 'title')
  c.canonicalRequired('narrative', narrative, path)

  const subtextRaw = narrative['subtext']
  if (typeof subtextRaw !== 'object' || subtextRaw === null) {
    c.error(`${path}.subtext`, 'missing_field', '`subtext` is required and must be an object.')
    return
  }
  const subtext = subtextRaw as Record<string, unknown>
  const perspectives = asArray(subtext, `${path}.subtext`, 'perspectives', c)
  const players = asArray(subtext, `${path}.subtext`, 'players', c)
  const dynamics = asArray(subtext, `${path}.subtext`, 'dynamics', c)
  const storypoints = asArray(subtext, `${path}.subtext`, 'storypoints', c)
  const storybeats = asArray(subtext, `${path}.subtext`, 'storybeats', c)

  c.counts.perspectives += perspectives.length
  c.counts.players += players.length
  c.counts.dynamics += dynamics.length
  c.counts.storypoints += storypoints.length
  c.counts.storybeats += storybeats.length

  const perspectiveIds = c.uniqueIds(perspectives, `${path}.subtext.perspectives`)
  if (perspectives.length === 0) {
    c.warn(`${path}.subtext.perspectives`, 'empty_collection', 'No perspectives: nothing states whose story this is.')
  }
  perspectives.forEach((raw, index) => {
    const at = `${path}.subtext.perspectives[${index}]`
    if (typeof raw !== 'object' || raw === null) {
      c.error(at, 'wrong_type', 'A perspective must be an object.', { received: raw })
      return
    }
    const perspective = raw as Record<string, unknown>
    c.requireString(perspective, at, 'id')
    c.canonicalRequired('perspective', perspective, at)
    c.optionalEnum(perspective, at, 'author_structural_pov', AUTHOR_STRUCTURAL_POV)
    c.extension('perspective', 'throughline', at, perspective['throughline'])
  })

  c.uniqueIds(players, `${path}.subtext.players`)
  players.forEach((raw, index) => {
    const at = `${path}.subtext.players[${index}]`
    if (typeof raw !== 'object' || raw === null) {
      c.error(at, 'wrong_type', 'A player must be an object.', { received: raw })
      return
    }
    const player = raw as Record<string, unknown>
    c.requireString(player, at, 'id')
    c.requireString(player, at, 'name')
    c.canonicalRequired('player', player, at)
    if (!c.opts.requireCanonicalFields && (typeof player['role'] !== 'string' || player['role'].length === 0)) {
      c.warn(`${at}.role`, 'missing_recommended', '`role` is empty: the canonical schema requires it.')
    }
    c.extension('player', 'motivations', at, player['motivations'])
    validatePerspectiveRefs(player['perspectives'], at, perspectiveIds, c)
  })

  c.uniqueIds(dynamics, `${path}.subtext.dynamics`)
  dynamics.forEach((raw, index) => {
    const at = `${path}.subtext.dynamics[${index}]`
    if (typeof raw !== 'object' || raw === null) {
      c.error(at, 'wrong_type', 'A dynamic must be an object.', { received: raw })
      return
    }
    const dynamic = raw as Record<string, unknown>
    c.requireString(dynamic, at, 'id')
    c.canonicalRequired('dynamic', dynamic, at)
    for (const [field, allowed, hatch] of [
      ['dynamic', DYNAMIC_KINDS, 'custom_dynamic'],
      ['vector', DYNAMIC_VECTORS, 'custom_vector'],
    ] as const) {
      const value = dynamic[field]
      if (value === undefined || value === '') {
        const declared = typeof dynamic[hatch] === 'string' && (dynamic[hatch] as string).length > 0
        const message = declared
          ? `\`${field}\` is unset; \`${hatch}\` names what the source called it.`
          : `\`${field}\` is unset and no \`${hatch}\` declares what the source called it.`
        if (c.opts.requireCanonicalFields && !declared) c.error(`${at}.${field}`, 'missing_field', message)
        else c.warn(`${at}.${field}`, 'missing_recommended', message)
        continue
      }
      c.optionalEnum(dynamic, at, field, allowed, { element: 'dynamic', field: hatch })
    }
    c.extension('dynamic', 'custom_dynamic', at, dynamic['custom_dynamic'])
    c.extension('dynamic', 'custom_vector', at, dynamic['custom_vector'])
  })

  c.uniqueIds(storypoints, `${path}.subtext.storypoints`)
  storypoints.forEach((raw, index) => {
    const at = `${path}.subtext.storypoints[${index}]`
    if (typeof raw !== 'object' || raw === null) {
      c.error(at, 'wrong_type', 'A storypoint must be an object.', { received: raw })
      return
    }
    const storypoint = raw as Record<string, unknown>
    c.requireString(storypoint, at, 'id')
    c.canonicalRequired('storypoint', storypoint, at)
    c.optionalEnum(storypoint, at, 'appreciation', STORYPOINT_APPRECIATIONS, {
      element: 'storypoint',
      field: 'custom_appreciation',
    })
    c.optionalEnum(storypoint, at, 'narrative_function', STORYPOINT_NARRATIVE_FUNCTIONS, {
      element: 'storypoint',
      field: 'custom_narrative_function',
    })
    c.extension('storypoint', 'custom_appreciation', at, storypoint['custom_appreciation'])
    c.extension('storypoint', 'custom_narrative_function', at, storypoint['custom_narrative_function'])
    validatePerspectiveRefs(storypoint['perspectives'], at, perspectiveIds, c)
  })

  const beatIds = c.uniqueIds(storybeats, `${path}.subtext.storybeats`)
  // Beat sequence numbers a series, not a narrative: each throughline carries
  // its own signposts 1..4 and its own progressions 1..n. Uniqueness is checked
  // per perspective scope and per appreciation, which is what a series is.
  const sequencesByScope = new Map<string, number[]>()
  // Which beats hold each sequence in each series, so a clash can name them.
  const beatIdsByScopeSequence = new Map<string, string[]>()
  storybeats.forEach((raw, index) => {
    const at = `${path}.subtext.storybeats[${index}]`
    if (typeof raw !== 'object' || raw === null) {
      c.error(at, 'wrong_type', 'A storybeat must be an object.', { received: raw })
      return
    }
    const beat = raw as Record<string, unknown>
    c.requireString(beat, at, 'id')
    c.canonicalRequired('storybeat', beat, at)
    c.optionalEnum(beat, at, 'appreciation', STORYBEAT_APPRECIATIONS)
    c.optionalEnum(beat, at, 'narrative_function', STORYBEAT_NARRATIVE_FUNCTIONS, {
      element: 'storybeat',
      field: 'custom_narrative_function',
    })
    c.extension('storybeat', 'custom_narrative_function', at, beat['custom_narrative_function'])

    const sequence = beat['sequence']
    const minimum = typeof SEQUENCE_CONSTRAINTS.minimum === 'number' ? SEQUENCE_CONSTRAINTS.minimum : 1
    if (typeof sequence !== 'number' || !Number.isInteger(sequence) || sequence < minimum) {
      c.error(
        `${at}.sequence`,
        sequence === undefined ? 'missing_field' : 'wrong_type',
        `\`sequence\` must be an integer of ${minimum} or more.`,
        { received: sequence },
      )
    } else {
      // Each appreciation has its own maximum in the canonical schema
      // (signposts 1-4, progressions 1-16, events 1-64). Real exports do exceed
      // them, so this is a note by default and an error under strict checking.
      const appreciationValue = typeof beat['appreciation'] === 'string' ? (beat['appreciation'] as string) : ''
      const range = (SEQUENCE_CONSTRAINTS.ranges as Record<string, { minimum: number | null; maximum: number | null }>)[
        appreciationValue
      ]
      if (range?.maximum != null && sequence > range.maximum) {
        const message = `\`sequence\` ${sequence} is past the canonical maximum of ${range.maximum} for a \`${appreciationValue}\`.`
        if (c.opts.requireCanonicalFields) c.error(`${at}.sequence`, 'sequence_out_of_range', message)
        else c.warn(`${at}.sequence`, 'sequence_out_of_range', message)
      }

      // `perspectives` is checked for shape below; here it may still be
      // anything, and a wrong type must not crash the whole validation.
      const refs = beat['perspectives']
      const scope = Array.isArray(refs)
        ? refs
            .map((ref) => (typeof ref === 'object' && ref !== null ? String((ref as Record<string, unknown>)['perspective_id'] ?? '') : ''))
            .filter((id) => id.length > 0)
            .sort()
            .join('+')
        : ''
      const series = typeof beat['appreciation'] === 'string' ? (beat['appreciation'] as string) : 'unknown'
      const key = `${series}@${scope.length > 0 ? scope : 'unscoped'}`
      const list = sequencesByScope.get(key) ?? []
      list.push(sequence)
      sequencesByScope.set(key, list)
      if (typeof beat['id'] === 'string') {
        const holders = beatIdsByScopeSequence.get(`${key}#${sequence}`) ?? []
        holders.push(beat['id'] as string)
        beatIdsByScopeSequence.set(`${key}#${sequence}`, holders)
      }
    }

    const tones = beat['tones']
    if (tones === undefined || tones === null) {
      const message = 'No tone object: the beat carries no abstraction/spatial/temporal signature.'
      if (c.opts.requireTones) c.error(`${at}.tones`, 'missing_recommended', message)
      else c.warn(`${at}.tones`, 'missing_recommended', message)
    } else if (typeof tones !== 'object') {
      c.error(`${at}.tones`, 'wrong_type', '`tones` must be an object.', { received: tones })
    } else {
      const toneHolder = tones as Record<string, unknown>
      for (const [field, allowed] of [
        ['abstraction', TONE_ABSTRACTION],
        ['spatial', TONE_SPATIAL],
        ['temporal', TONE_TEMPORAL],
      ] as const) {
        if (toneHolder[field] === undefined) {
          c.error(`${at}.tones.${field}`, 'missing_field', `\`tones.${field}\` is required when tones are present.`)
        } else {
          c.optionalEnum(toneHolder, `${at}.tones`, field, allowed)
        }
      }
    }

    validatePerspectiveRefs(beat['perspectives'], at, perspectiveIds, c)
  })

  for (const [scope, sequences] of sequencesByScope) {
    const seen = new Set<number>()
    const [series = 'unknown', perspectiveScope = 'unscoped'] = scope.split('@')
    const scopeLabel =
      perspectiveScope === 'unscoped'
        ? `the \`${series}\` series with no perspective`
        : `the \`${series}\` series of perspective \`${perspectiveScope}\``
    const reported = new Set<number>()
    for (const sequence of sequences) {
      if (seen.has(sequence) && !reported.has(sequence)) {
        reported.add(sequence)
        const holders = beatIdsByScopeSequence.get(`${scope}#${sequence}`) ?? []
        c.error(
          `${path}.subtext.storybeats`,
          'duplicate_sequence',
          holders.length > 2
            ? `Sequence ${sequence} is used ${holders.length} times within ${scopeLabel}; beat order is ambiguous there.`
            : `Sequence ${sequence} is used twice within ${scopeLabel}; beat order is ambiguous there.`,
          holders.length > 0 ? { elementIds: holders } : undefined,
        )
      }
      seen.add(sequence)
    }
    if (c.opts.checkSequenceContiguity && seen.size > 0) {
      const sorted = [...seen].sort((a, b) => a - b)
      const first = sorted[0] as number
      const last = sorted[sorted.length - 1] as number
      if (last - first + 1 !== sorted.length) {
        c.warn(
          `${path}.subtext.storybeats`,
          'sequence_not_contiguous',
          `Sequences run ${first}–${last} with ${sorted.length} beats in ${scopeLabel}, so the run has holes.`,
        )
      }
    }
  }

  const storytellingRaw = narrative['storytelling']
  if (typeof storytellingRaw !== 'object' || storytellingRaw === null) {
    c.error(`${path}.storytelling`, 'missing_field', '`storytelling` is required and must be an object.')
    return
  }
  const storytelling = storytellingRaw as Record<string, unknown>
  const overviews = asArray(storytelling, `${path}.storytelling`, 'overviews', c)
  const moments = asArray(storytelling, `${path}.storytelling`, 'moments', c)
  c.counts.overviews += overviews.length
  c.counts.moments += moments.length

  c.uniqueIds(moments, `${path}.storytelling.moments`)
  moments.forEach((raw, index) => {
    const at = `${path}.storytelling.moments[${index}]`
    if (typeof raw !== 'object' || raw === null) {
      c.error(at, 'wrong_type', 'A moment must be an object.', { received: raw })
      return
    }
    const moment = raw as Record<string, unknown>
    c.requireString(moment, at, 'id')
    c.canonicalRequired('moment', moment, at)
    c.optionalEnum(moment, at, 'audience_experiential_pov', AUDIENCE_EXPERIENTIAL_POV)

    const fabric = moment['fabric']
    if (Array.isArray(fabric)) {
      fabric.forEach((entry, fabricIndex) => {
        const fabricAt = `${at}.fabric[${fabricIndex}]`
        if (typeof entry !== 'object' || entry === null) {
          c.error(fabricAt, 'wrong_type', 'A fabric entry must be an object.', { received: entry })
          return
        }
        const holder = entry as Record<string, unknown>
        c.optionalEnum(holder, fabricAt, 'type', MOMENT_FABRIC_TYPES)
        if (holder['limit'] !== undefined && typeof holder['limit'] !== 'number') {
          c.error(`${fabricAt}.limit`, 'wrong_type', '`limit` must be a number.', { received: holder['limit'] })
        }
      })
    } else if (fabric !== undefined && fabric !== null) {
      c.error(`${at}.fabric`, 'wrong_type', '`fabric` must be an array.', { received: fabric })
    }

    const refs = moment['storybeats']
    if (Array.isArray(refs)) {
      refs.forEach((entry, refIndex) => {
        const refAt = `${at}.storybeats[${refIndex}]`
        if (typeof entry !== 'object' || entry === null) {
          c.error(refAt, 'wrong_type', 'A storybeat reference must be an object.', { received: entry })
          return
        }
        const holder = entry as Record<string, unknown>
        const beatId = holder['storybeat_id']
        if (typeof beatId !== 'string' || beatId.length === 0) {
          c.error(`${refAt}.storybeat_id`, 'missing_field', '`storybeat_id` is required.')
          return
        }
        if (!beatIds.has(beatId)) {
          c.error(`${refAt}.storybeat_id`, 'dangling_reference', `No storybeat with id \`${beatId}\` in this narrative.`)
        }
      })
    } else if (refs !== undefined && refs !== null) {
      c.error(`${at}.storybeats`, 'wrong_type', '`storybeats` must be an array.', { received: refs })
    }
  })
}

function validatePerspectiveRefs(
  refs: unknown,
  path: string,
  perspectiveIds: ReadonlySet<string>,
  c: Collector,
): void {
  if (refs === undefined || refs === null) return
  if (!Array.isArray(refs)) {
    c.error(`${path}.perspectives`, 'wrong_type', '`perspectives` must be an array of references.', { received: refs })
    return
  }
  refs.forEach((entry, index) => {
    const at = `${path}.perspectives[${index}]`
    if (typeof entry !== 'object' || entry === null) {
      c.error(at, 'wrong_type', 'A perspective reference must be an object.', { received: entry })
      return
    }
    const id = (entry as Record<string, unknown>)['perspective_id']
    if (typeof id !== 'string' || id.length === 0) {
      c.error(`${at}.perspective_id`, 'missing_field', '`perspective_id` is required.')
      return
    }
    if (!perspectiveIds.has(id)) {
      c.error(`${at}.perspective_id`, 'dangling_reference', `No perspective with id \`${id}\` in this narrative.`)
    }
  })
}

function finish(c: Collector): ValidationResult {
  const errors = c.issues.filter((issue) => issue.severity === 'error')
  const warnings = c.issues.filter((issue) => issue.severity === 'warning')
  return {
    valid: errors.length === 0,
    issues: c.issues,
    errors,
    warnings,
    counts: c.counts,
    extensions_used: [...c.extensions].sort(),
  }
}

function resolveOptions(options: ValidateOptions | undefined): Required<ValidateOptions> {
  return {
    allowExtensions: options?.allowExtensions ?? true,
    requireTones: options?.requireTones ?? false,
    checkSequenceContiguity: options?.checkSequenceContiguity ?? true,
    requireCanonicalFields: options?.requireCanonicalFields ?? false,
  }
}

/** Validate a whole `{ schema_version, story }` document. */
export function validateNcpDocument(input: unknown, options?: ValidateOptions): ValidationResult {
  const c = new Collector(resolveOptions(options))
  if (typeof input !== 'object' || input === null) {
    c.error('$', 'wrong_type', 'An NCP document must be an object.', { received: input })
    return finish(c)
  }
  const document = input as Record<string, unknown>
  c.requireString(document, '$', 'schema_version')
  const story = document['story']
  if (typeof story !== 'object' || story === null) {
    c.error('$.story', 'missing_field', '`story` is required and must be an object.')
    return finish(c)
  }
  validateStoryInto(story, '$.story', c)
  return finish(c)
}

/** Validate a bare story object (no `schema_version` wrapper). */
export function validateStory(story: unknown, options?: ValidateOptions): ValidationResult {
  const c = new Collector(resolveOptions(options))
  validateStoryInto(story, '$.story', c)
  return finish(c)
}

function validateStoryInto(raw: unknown, path: string, c: Collector): void {
  if (typeof raw !== 'object' || raw === null) {
    c.error(path, 'wrong_type', 'A story must be an object.', { received: raw })
    return
  }
  const story = raw as Record<string, unknown>
  c.requireString(story, path, 'id')
  c.requireString(story, path, 'title')
  c.canonicalRequired('story', story, path)
  const narratives = asArray(story, path, 'narratives', c)
  c.counts.narratives += narratives.length
  if (narratives.length === 0) {
    c.error(`${path}.narratives`, 'empty_collection', 'A story needs at least one narrative.')
  }
  narratives.forEach((narrative, index) => validateNarrative(narrative, `${path}.narratives[${index}]`, c))
}

/** Narrow an unknown value to an `NcpDocument` when it validates clean. */
export function isNcpDocument(input: unknown): input is NcpDocument {
  return validateNcpDocument(input).valid
}
