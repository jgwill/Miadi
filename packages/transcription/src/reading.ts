/**
 * Reading a `texts[]` entry as the unit of decomposition.
 *
 * This is the surface the `transcription-decomposer` partner consumes. Given one
 * entry from a composition's `texts` collection, it produces the whole reading:
 * what form the transcription takes, what its label declares, how it divides
 * into addressable segments, what looks misheard, and which decomposition
 * approach the form calls for.
 *
 * Two rules run through all of it, from the suite spec:
 *
 *   - **additive & opportunistic** — `format`, `corrections`, and `intent` are
 *     optional fields a composition may or may not carry. Absence means
 *     *infer*, never *invalid*, and a present field is authoritative over
 *     inference.
 *   - **read, never rewrite** — nothing here mutates the entry it is given.
 */

import { adviseCorrections, type SemanticCorrection } from "./corrections.js"
import { classifyFormat, type FormatAssessment, type TranscriptionFormat } from "./format.js"
import { parseIntentLabel, type TranscriptionIntent } from "./intent.js"
import { segmentTranscription, type SegmentOptions, type TranscriptionSegment } from "./segment.js"

/**
 * One entry of a composition's `texts` collection.
 *
 * Every field is optional because the real corpus is heterogeneous: ~30% of
 * labels are empty, `generatedBy` appears only on recorder-written entries, and
 * `format`/`corrections`/`intent` are future fields no composition carries yet.
 */
export interface TranscriptionTextEntry {
  filename?: string
  lang?: string
  label?: string
  /** The take this came from — a soft foreign key into `clips[].filename`. */
  source?: string
  content?: string
  addedAt?: string
  generatedBy?: string
  /** Additive (planned): the author's own naming of the form. */
  format?: string
  /** Additive (planned): the advisory carried from `transcription`. */
  corrections?: SemanticCorrection[]
  /** Additive (planned): a parsed mirror of `label`. */
  intent?: unknown
}

/** How a form wants to be decomposed. Vocabulary-neutral by design. */
export type DecompositionApproach =
  /** One pass. The text already states what it wants. */
  | "direct"
  /** Coarse then refined. Long thinking-out-loud needs a second look. */
  | "layered"
  /** Several readings reconciled. More than one voice, or contested meaning. */
  | "multi-voice"
  /** Nothing substantive to decompose. */
  | "none"

export interface DecompositionRoute {
  approach: DecompositionApproach
  /** Why this approach — stated so a human can disagree with it. */
  reason: string
  /**
   * The matching `miaco --strategy` name. A *hint*, not a coupling: this package
   * knows nothing about miaco and a consumer is free to map `approach` itself.
   */
  suggestedStrategy: string
  confidence: number
}

export interface TranscriptionReading {
  filename?: string
  lang?: string
  /** The label exactly as typed. Never normalized. */
  label?: string
  source?: string
  addedAt?: string
  format: FormatAssessment
  intent: TranscriptionIntent
  segments: TranscriptionSegment[]
  /** Carried from the entry when present, inferred otherwise. */
  corrections: SemanticCorrection[]
  /** True when `corrections` came from the composition rather than this read. */
  correctionsFromEntry: boolean
  route: DecompositionRoute
  stats: {
    charCount: number
    wordCount: number
    segmentCount: number
    /** How many segments carry each move — the shape of the thinking. */
    moves: Record<string, number>
  }
  /** Always false. Stated, not implied — mirrors `@miadi/composition`. */
  mutated: false
}

export interface ReadTranscriptionOptions {
  segment?: SegmentOptions
  /** Skip the correction advisory. Default false. */
  advise?: boolean
}

/**
 * Read one `texts[]` entry into a routed decomposition unit.
 *
 * Never throws on a malformed entry: a missing `content` yields an `empty`
 * format, no segments, and a `none` route — which is a truthful reading of an
 * entry that has nothing in it, not an error.
 */
export function readTranscriptionEntry(
  entry: TranscriptionTextEntry,
  options: ReadTranscriptionOptions = {},
): TranscriptionReading {
  const content = typeof entry.content === "string" ? entry.content : ""

  const intent = parseIntentLabel(entry.label)
  const format = classifyFormat(content, {
    declaredFormat: entry.format,
    lang: entry.lang,
    intent,
  })
  const segments = segmentTranscription(content, options.segment)

  // A carried advisory is the author's; only infer one when none was carried.
  const carried = Array.isArray(entry.corrections) ? entry.corrections : undefined
  const corrections = carried ?? (
    options.advise === false ? [] : adviseCorrections(content, { lang: entry.lang })
  )

  const moves: Record<string, number> = {}
  for (const segment of segments) {
    moves[segment.move] = (moves[segment.move] ?? 0) + 1
  }

  return {
    filename: entry.filename,
    lang: entry.lang,
    label: entry.label,
    source: entry.source,
    addedAt: entry.addedAt,
    format,
    intent,
    segments,
    corrections,
    correctionsFromEntry: carried !== undefined,
    route: routeFor(format, intent, segments),
    stats: {
      charCount: content.length,
      wordCount: format.wordCount,
      segmentCount: segments.length,
      moves,
    },
    mutated: false,
  }
}

/**
 * Match a decomposition approach to the form.
 *
 * The mapping is deliberately shallow and legible — a form, a reason, a
 * strategy. Anything cleverer would be guessing on the reader's behalf.
 */
export function routeFor(
  format: FormatAssessment,
  intent: TranscriptionIntent,
  segments: TranscriptionSegment[],
): DecompositionRoute {
  const form: TranscriptionFormat = format.format
  const asks = segments.filter((segment) => segment.move === "ask").length

  if (form === "empty" || segments.length === 0) {
    return {
      approach: "none",
      reason: "The entry carries no content to decompose.",
      suggestedStrategy: "standard",
      confidence: 1,
    }
  }

  // A directed act is checked before dialogue. "RequestToJerryFromWilliam"
  // names two people precisely *because* it has a sender and a receiver — that
  // is direction, not turn-taking, and routing it as a conversation would ask
  // three agents to reconcile a message with exactly one author.
  const directed =
    intent.to !== undefined ||
    intent.from !== undefined ||
    intent.by !== undefined ||
    intent.readyFor !== undefined

  if (form === "request" || intent.genre === "request" || intent.genre === "handoff") {
    return {
      approach: "direct",
      reason: `The transcription asks for something${asks > 0 ? ` (${asks} asking segment${asks === 1 ? "" : "s"})` : ""}; the intent is stated, not buried.`,
      suggestedStrategy: "standard",
      confidence: 0.8,
    }
  }

  if (form === "dialogue" || (intent.participants.length >= 2 && !directed)) {
    return {
      approach: "multi-voice",
      reason:
        intent.participants.length >= 2
          ? `More than one voice is present (${intent.participants.join(", ")}); readings should be reconciled rather than merged.`
          : "The content carries more than one voice; readings should be reconciled rather than merged.",
      suggestedStrategy: "adversarial-consensus",
      confidence: 0.75,
    }
  }

  if (form === "plan") {
    return {
      approach: "direct",
      reason: "The transcription already sequences its own steps.",
      suggestedStrategy: "standard",
      confidence: 0.75,
    }
  }

  if (form === "monologue" || form === "journal") {
    return {
      approach: "layered",
      reason: `${format.wordCount} words of ${form === "journal" ? "reflective" : "continuous"} speech across ${segments.length} segments; a single pass would flatten the thinking.`,
      suggestedStrategy: "iterative-refinement",
      confidence: 0.7,
    }
  }

  if (form === "document" || form === "list") {
    return {
      approach: "direct",
      reason: "Authored and already structured; its own divisions are the units.",
      suggestedStrategy: "standard",
      confidence: 0.7,
    }
  }

  return {
    approach: "direct",
    reason: `Short entry (${format.wordCount} words); one pass is proportionate.`,
    suggestedStrategy: "standard",
    confidence: 0.6,
  }
}

/**
 * Read every `texts[]` entry of a composition manifest.
 *
 * Takes a parsed manifest rather than a path — this package stays
 * filesystem-light, and the loader that owns composition folders is
 * `@miadi/composition`.
 */
export function readCompositionTexts(
  manifest: Record<string, unknown> | undefined,
  options: ReadTranscriptionOptions = {},
): TranscriptionReading[] {
  const texts = manifest?.texts
  if (!Array.isArray(texts)) return []

  return texts
    .filter((entry): entry is TranscriptionTextEntry =>
      entry !== null && typeof entry === "object" && !Array.isArray(entry))
    .map((entry) => readTranscriptionEntry(entry, options))
}
