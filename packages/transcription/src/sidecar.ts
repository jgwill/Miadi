/**
 * The transcription sidecar — the record that sits beside a take.
 *
 * Per `rispecs/transcription.spec.md`: a sidecar holds the source filename, the
 * instant of transcription, the spoken-language text, and the English text. The
 * library thereafter reports that take as carrying words; **a take with no
 * sidecar simply has no words yet — an absence, not an error.**
 *
 * On disk the recorder writes `{ filename, timestamp, french, english }` — the
 * spoken language is hard-named `french` because that is what the recorder
 * captures today. This module reads that shape faithfully while presenting a
 * language-neutral view (`spoken` + `spokenLang`), so a Spanish take tomorrow
 * costs a writer change and no reader change.
 *
 * Reads only. Nothing here writes a sidecar, edits audio, or rewrites a
 * transcription — the spoken original is sovereign.
 */

import { readFile } from "node:fs/promises"

import type { SemanticCorrection } from "./corrections.js"

export interface TranscriptionSidecar {
  /** The take this transcribes. */
  filename: string
  /** ISO instant the transcription was made. */
  timestamp: string
  /** The rendering in the language actually spoken. */
  spoken: string
  /** The English rendering — requested from the audio, never translated from `spoken`. */
  english: string
  /** Language tag of `spoken`. `"fr"` for every sidecar the recorder writes today. */
  spokenLang: string
  /** Additive advisory; absence means "nothing flagged," never "invalid." */
  corrections?: SemanticCorrection[]
  /** The record exactly as found on disk, so nothing is lost in translation. */
  raw: Record<string, unknown>
}

/**
 * Where a take's sidecar lives: the take path with its extension replaced by
 * `.json`. This mirrors the recorder's own rule.
 */
export function sidecarPathFor(takePath: string): string {
  return takePath.replace(/\.[^.\/\\]+$/, "") + ".json"
}

/**
 * Read the words beside a take.
 *
 * Returns `undefined` when there is no sidecar or it cannot be parsed — both are
 * "no words yet", not failures. A caller that needs to tell the two apart should
 * use {@link parseSidecar} on bytes it read itself.
 */
export async function readSidecar(takePath: string): Promise<TranscriptionSidecar | undefined> {
  let raw: string
  try {
    raw = await readFile(sidecarPathFor(takePath), "utf8")
  } catch {
    return undefined
  }

  try {
    return parseSidecar(JSON.parse(raw) as unknown)
  } catch {
    return undefined
  }
}

/** Whether a take already carries words — the library's "has-words" signal. */
export async function hasWords(takePath: string): Promise<boolean> {
  return (await readSidecar(takePath)) !== undefined
}

/**
 * Read a parsed sidecar value into the neutral shape.
 *
 * Three writers exist and this accepts all of them, because a reader that
 * understands only its own generation is how the same words go missing twice:
 *
 *   - the recorder's `{ french, english }` — every sidecar in the live corpus
 *   - `@miadi/capture-service`'s `{ language, transcription, translation }`,
 *     which writes `french` only when the language *is* French, so a Spanish
 *     or English take read through the ancestor keys alone comes back empty
 *   - the forward-looking `{ spoken, spokenLang, english }`
 *
 * Precedence is neutral-first, then the service's, then the ancestor's — a
 * writer that states the language explicitly is believed over the key whose
 * name assumes it.
 */
export function parseSidecar(value: unknown): TranscriptionSidecar {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Transcription sidecar must be a JSON object.")
  }

  const record = value as Record<string, unknown>
  const spokenLang =
    asString(record.spokenLang) ?? asString(record.lang) ?? asString(record.language) ?? "fr"

  return {
    filename: asString(record.filename) ?? "",
    timestamp: asString(record.timestamp) ?? "",
    spoken:
      asString(record.spoken) ?? asString(record.transcription) ?? asString(record.french) ?? "",
    english: asString(record.english) ?? asString(record.translation) ?? "",
    spokenLang,
    corrections: asCorrections(record.corrections),
    raw: record,
  }
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

/**
 * The advisory is optional and additive; a malformed one is dropped rather than
 * allowed to fail the read of an otherwise good transcription.
 */
function asCorrections(value: unknown): SemanticCorrection[] | undefined {
  if (!Array.isArray(value)) return undefined

  const corrections = value.flatMap((entry): SemanticCorrection[] => {
    if (entry === null || typeof entry !== "object") return []
    const record = entry as Record<string, unknown>
    const term = asString(record.term)
    const suggestion = asString(record.suggestion)
    if (term === undefined || suggestion === undefined) return []
    return [{
      term,
      suggestion,
      lang: asString(record.lang) ?? "*",
      note: asString(record.note),
      at: typeof record.at === "number" ? record.at : undefined,
      confidence: typeof record.confidence === "number" ? record.confidence : 0.5,
    }]
  })

  return corrections.length > 0 ? corrections : undefined
}
