import type {
  ArtifactKind,
  ArtifactReference,
  CompatibilityDiagnostic,
  CompositionMusicalMetadata,
  CompositionSection,
  EpisodeIdentityCandidate,
  EpisodeObservation,
  EpisodeRelation,
  EpisodeSourceMetadata,
  ObserveCompositionManifestOptions,
} from "../observation.js"
import {
  cloneRecordExcept,
  cloneValue,
  extractEpisodeNumber,
  inferArtifactKind,
  isRecord,
  observationId,
  resolveSiblingPath,
  validateRelativePath,
} from "./common.js"
import type { JsonRecord } from "./common.js"

const STRUCTURALLY_PROJECTED_TOP_LEVEL_FIELDS = new Set([
  "clips",
  "texts",
  "images",
  "midi",
  "relatedEpisodes",
  "branchOf",
  "chords",
  "sections",
  "rhythm",
  "bpm",
  "bpmDetected",
  "key",
  "capo",
])

const SECTION_PROJECTED_FIELDS = ["name", "chords", "bpm", "lyrics", "strum", "midi"] as const

const STRING_METADATA_FIELDS = ["title", "slug", "created", "updated", "notes"] as const

/**
 * Observe a composition manifest without rewriting it or forcing it into the
 * strict EpisodicMemory authored shape.
 */
export function observeCompositionManifest(
  input: unknown,
  options: ObserveCompositionManifestOptions,
): EpisodeObservation {
  const relativePath = validateRelativePath(options.relativePath)
  const id = observationId("composition-json", relativePath)
  const base: EpisodeObservation = {
    id,
    zone: options.zone ?? "composition-intake",
    sourceDocuments: [{ format: "composition-json", relativePath }],
    identityCandidates: [{ kind: "path", value: relativePath }],
    sourceMetadata: {},
    artifacts: [],
    relations: [],
    diagnostics: [],
    unmappedFields: {},
  }

  if (!isRecord(input)) {
    base.diagnostics.push({
      level: "error",
      code: "composition.invalid-object",
      message: "A composition manifest must be a non-array object.",
      path: relativePath,
    })
    return base
  }

  base.identityCandidates = observeIdentity(input, relativePath)
  base.sourceMetadata = observeSourceMetadata(input, base.diagnostics)
  base.artifacts.push(
    ...observeArtifacts(input, "clips", "audio", relativePath, base.diagnostics),
    ...observeArtifacts(input, "texts", "transcript", relativePath, base.diagnostics),
    ...observeArtifacts(input, "images", "image", relativePath, base.diagnostics),
    ...observeTopLevelMidi(input, relativePath, base.diagnostics),
  )
  base.relations.push(...observeRelations(input, base.diagnostics))

  const musical = observeMusicalMetadata(input, base.diagnostics)
  if (musical !== undefined) base.musical = musical

  base.unmappedFields = preserveUnmappedFields(input, base.sourceMetadata)

  return base
}

function observeIdentity(
  input: JsonRecord,
  relativePath: string,
): EpisodeIdentityCandidate[] {
  const candidates: EpisodeIdentityCandidate[] = []

  if (typeof input.title === "string" && input.title.length > 0) {
    candidates.push({ kind: "title", value: input.title })
  }
  if (typeof input.slug === "string" && input.slug.length > 0) {
    candidates.push({ kind: "slug", value: input.slug })
  }

  const episodeNumber = extractEpisodeNumber(
    [input.slug, input.title, relativePath]
      .filter((value): value is string => typeof value === "string")
      .join(" "),
  )
  if (episodeNumber !== undefined) {
    candidates.push({ kind: "episode-number", value: episodeNumber })
  }

  candidates.push({ kind: "path", value: relativePath })
  return candidates
}

function observeSourceMetadata(
  input: JsonRecord,
  diagnostics: CompatibilityDiagnostic[],
): EpisodeSourceMetadata {
  const metadata: EpisodeSourceMetadata = {}

  for (const field of STRING_METADATA_FIELDS) {
    const value = input[field]
    if (value === undefined) continue
    if (typeof value === "string") {
      metadata[field] = value
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-metadata",
        message: `Composition field '${field}' must be a string when present.`,
        path: field,
      })
    }
  }

  if (input.skillSeeds !== undefined) {
    if (
      Array.isArray(input.skillSeeds) &&
      input.skillSeeds.every((value): value is string => typeof value === "string")
    ) {
      metadata.skillSeeds = [...input.skillSeeds]
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-metadata",
        message: "Composition field 'skillSeeds' must be an array of strings when present.",
        path: "skillSeeds",
      })
    }
  }

  return metadata
}

function observeArtifacts(
  input: JsonRecord,
  field: "clips" | "texts" | "images",
  defaultKind: ArtifactKind,
  sourceDocumentPath: string,
  diagnostics: CompatibilityDiagnostic[],
): ArtifactReference[] {
  const value = input[field]
  if (value === undefined) {
    diagnostics.push({
      level: "info",
      code: "composition.optional-field-missing",
      message: `Optional composition field '${field}' is absent.`,
      path: field,
    })
    return []
  }
  if (!Array.isArray(value)) {
    diagnostics.push({
      level: "warning",
      code: "composition.invalid-artifact-list",
      message: `Composition field '${field}' must be an array when present.`,
      path: field,
    })
    return []
  }

  const artifacts: ArtifactReference[] = []
  value.forEach((entry, index) => {
    const entryPath = `${field}[${index}]`
    if (!isRecord(entry) || typeof entry.filename !== "string" || entry.filename.length === 0) {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-artifact",
        message: "Artifact entries require a non-empty filename.",
        path: entryPath,
      })
      return
    }

    const relativePath = resolveSiblingPath(sourceDocumentPath, entry.filename)
    if (relativePath === undefined) {
      diagnostics.push({
        level: "warning",
        code: "composition.unsafe-artifact-path",
        message: "Artifact filenames must be relative and must not contain traversal.",
        path: `${entryPath}.filename`,
      })
      return
    }
    const kind = inferArtifactKind(entry.filename, defaultKind)
    const metadata = cloneRecordExcept(entry, ["filename", "label", "source"])
    const artifact: ArtifactReference = {
      id: `artifact:${kind}:${encodeURIComponent(relativePath)}:${index}`,
      kind,
      relativePath,
      metadata,
    }
    if (typeof entry.label === "string") artifact.label = entry.label
    if (typeof entry.source === "string") artifact.sourceArtifact = entry.source
    artifacts.push(artifact)
  })

  return artifacts
}

function observeRelations(
  input: JsonRecord,
  diagnostics: CompatibilityDiagnostic[],
): EpisodeRelation[] {
  const relations: EpisodeRelation[] = []

  if (input.relatedEpisodes === undefined) {
    diagnostics.push({
      level: "info",
      code: "composition.optional-field-missing",
      message: "Optional composition field 'relatedEpisodes' is absent.",
      path: "relatedEpisodes",
    })
  } else if (!Array.isArray(input.relatedEpisodes)) {
    diagnostics.push({
      level: "warning",
      code: "composition.invalid-relation-list",
      message: "Composition field 'relatedEpisodes' must be an array when present.",
      path: "relatedEpisodes",
    })
  } else {
    input.relatedEpisodes.forEach((target, index) => {
      if (typeof target !== "string" || target.length === 0) {
        diagnostics.push({
          level: "warning",
          code: "composition.invalid-relation",
          message: "Related episode entries must be non-empty strings.",
          path: `relatedEpisodes[${index}]`,
        })
        return
      }
      relations.push({
        id: `relation:related-to:${encodeURIComponent(target)}:${index}`,
        kind: "related-to",
        target: { kind: "slug", value: target },
      })
    })
  }

  if (input.branchOf !== undefined) {
    if (typeof input.branchOf === "string" && input.branchOf.length > 0) {
      relations.push({
        id: `relation:branch-of:${encodeURIComponent(input.branchOf)}`,
        kind: "branch-of",
        target: { kind: "slug", value: input.branchOf },
      })
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-branch",
        message: "Composition field 'branchOf' must be a non-empty string when present.",
        path: "branchOf",
      })
    }
  }

  return relations
}

/**
 * Top-level `midi[]` entries name their file with `source`, not `filename`, and
 * carry a per-note array that would balloon an observation — so the notes are
 * summarized and the raw array is left in the artifact's metadata.
 */
function observeTopLevelMidi(
  input: JsonRecord,
  sourceDocumentPath: string,
  diagnostics: CompatibilityDiagnostic[],
): ArtifactReference[] {
  const value = input.midi
  if (value === undefined) return []
  if (!Array.isArray(value)) {
    diagnostics.push({
      level: "warning",
      code: "composition.invalid-artifact-list",
      message: "Composition field 'midi' must be an array when present.",
      path: "midi",
    })
    return []
  }

  const artifacts: ArtifactReference[] = []
  value.forEach((entry, index) => {
    const entryPath = `midi[${index}]`
    if (!isRecord(entry) || typeof entry.source !== "string" || entry.source.length === 0) {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-artifact",
        message: "MIDI entries require a non-empty source filename.",
        path: entryPath,
      })
      return
    }
    const relativePath = resolveSiblingPath(sourceDocumentPath, entry.source)
    if (relativePath === undefined) {
      diagnostics.push({
        level: "warning",
        code: "composition.unsafe-artifact-path",
        message: "MIDI sources must be relative and must not contain traversal.",
        path: `${entryPath}.source`,
      })
      return
    }
    artifacts.push({
      id: `artifact:midi:${encodeURIComponent(relativePath)}:${index}`,
      kind: "midi",
      relativePath,
      metadata: cloneRecordExcept(entry, ["source"]),
    })
  })

  return artifacts
}

/**
 * Observe the songwriting layer.
 *
 * Returns undefined when the manifest carries no musical field at all — a
 * hand-authored composition that never had a key is a different thing from one
 * whose musician left the key empty, and that distinction is worth keeping.
 */
function observeMusicalMetadata(
  input: JsonRecord,
  diagnostics: CompatibilityDiagnostic[],
): CompositionMusicalMetadata | undefined {
  const present = ["chords", "sections", "rhythm", "bpm", "bpmDetected", "key", "capo"].some(
    (field) => input[field] !== undefined,
  )
  if (!present) return undefined

  const musical: CompositionMusicalMetadata = {}

  for (const field of ["rhythm", "key", "capo"] as const) {
    const value = input[field]
    if (value === undefined) continue
    if (typeof value === "string") {
      musical[field] = value
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-musical-metadata",
        message: `Composition field '${field}' must be a string when present.`,
        path: field,
      })
    }
  }

  if (input.bpm !== undefined) {
    if (input.bpm === null || typeof input.bpm === "number") {
      musical.bpm = input.bpm as number | null
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-musical-metadata",
        message: "Composition field 'bpm' must be a number or null when present.",
        path: "bpm",
      })
    }
  }

  if (input.bpmDetected !== undefined) {
    if (typeof input.bpmDetected === "boolean") {
      musical.bpmDetected = input.bpmDetected
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-musical-metadata",
        message: "Composition field 'bpmDetected' must be a boolean when present.",
        path: "bpmDetected",
      })
    }
  }

  if (input.chords !== undefined) {
    if (
      Array.isArray(input.chords) &&
      input.chords.every((value): value is string => typeof value === "string")
    ) {
      musical.chords = [...input.chords]
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-musical-metadata",
        message: "Composition field 'chords' must be an array of strings when present.",
        path: "chords",
      })
    }
  }

  if (input.sections !== undefined) {
    if (Array.isArray(input.sections)) {
      musical.sections = observeSections(input.sections, diagnostics)
    } else {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-musical-metadata",
        message: "Composition field 'sections' must be an array when present.",
        path: "sections",
      })
    }
  }

  return musical
}

function observeSections(
  entries: readonly unknown[],
  diagnostics: CompatibilityDiagnostic[],
): CompositionSection[] {
  const sections: CompositionSection[] = []

  entries.forEach((entry, index) => {
    const entryPath = `sections[${index}]`
    if (!isRecord(entry)) {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-section",
        message: "Section entries must be objects.",
        path: entryPath,
      })
      return
    }

    const section: CompositionSection = {
      unmappedFields: cloneRecordExcept(entry, SECTION_PROJECTED_FIELDS),
    }

    if (typeof entry.name === "string") section.name = entry.name
    if (typeof entry.bpm === "number") section.bpm = entry.bpm
    if (typeof entry.lyrics === "string") section.lyrics = entry.lyrics
    if (typeof entry.strum === "string") section.strum = entry.strum

    // Both shapes are real: the editor writes string[], legacy writes "D, Am, G".
    if (typeof entry.chords === "string") {
      section.chords = entry.chords
    } else if (
      Array.isArray(entry.chords) &&
      entry.chords.every((value): value is string => typeof value === "string")
    ) {
      section.chords = [...entry.chords]
    } else if (entry.chords !== undefined) {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-section",
        message: "Section 'chords' must be a string or an array of strings.",
        path: `${entryPath}.chords`,
      })
    }

    if (isRecord(entry.midi)) {
      const midi: NonNullable<CompositionSection["midi"]> = {}
      if (typeof entry.midi.source === "string") midi.source = entry.midi.source
      if (typeof entry.midi.duration === "number") midi.duration = entry.midi.duration
      if (typeof entry.midi.noteCount === "number") {
        midi.noteCount = entry.midi.noteCount
      } else if (Array.isArray(entry.midi.notes)) {
        midi.noteCount = entry.midi.notes.length
      }
      section.midi = midi
      // The per-note array is preserved rather than inlined into the summary.
      section.unmappedFields.midi = cloneValue(entry.midi)
    } else if (entry.midi !== undefined) {
      diagnostics.push({
        level: "warning",
        code: "composition.invalid-section",
        message: "Section 'midi' must be an object when present.",
        path: `${entryPath}.midi`,
      })
    }

    sections.push(section)
  })

  return sections
}

function preserveUnmappedFields(
  input: JsonRecord,
  metadata: EpisodeSourceMetadata,
): Record<string, unknown> {
  const mappedMetadataFields = new Set(Object.keys(metadata))
  const unmapped: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (
      !STRUCTURALLY_PROJECTED_TOP_LEVEL_FIELDS.has(key) &&
      !mappedMetadataFields.has(key)
    ) {
      unmapped[key] = cloneValue(value)
    }
  }
  return unmapped
}
