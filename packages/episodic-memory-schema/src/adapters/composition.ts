import type {
  ArtifactKind,
  ArtifactReference,
  CompatibilityDiagnostic,
  EpisodeIdentityCandidate,
  EpisodeObservation,
  EpisodeRelation,
  EpisodeSourceMetadata,
  ObserveCompositionManifestOptions,
} from "../observation.js"

type JsonRecord = Record<string, unknown>

const STRUCTURALLY_PROJECTED_TOP_LEVEL_FIELDS = new Set([
  "clips",
  "texts",
  "images",
  "relatedEpisodes",
  "branchOf",
])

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
  const id = observationId(relativePath)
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
  )
  base.relations.push(...observeRelations(input, base.diagnostics))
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
    const kind = inferArtifactKind(defaultKind, entry.filename)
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

function validateRelativePath(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError("relativePath must be a non-empty relative path")
  }
  if (value.startsWith("/") || value.startsWith("\\") || /^[A-Za-z]:[\\/]/.test(value)) {
    throw new TypeError("relativePath must not be absolute")
  }
  if (value.includes("\\")) {
    throw new TypeError("relativePath must use forward slashes")
  }
  const segments = value.split("/")
  if (segments.some((segment) => segment === "..")) {
    throw new TypeError("relativePath must not contain '..' traversal")
  }
  const normalized = segments
    .filter((segment) => segment !== "." && segment !== "")
    .join("/")
  if (normalized.length === 0) {
    throw new TypeError("relativePath must identify a source document")
  }
  return normalized
}

function observationId(relativePath: string): string {
  return `episode-observation:composition-json:${encodeURIComponent(relativePath)}`
}

function resolveSiblingPath(
  sourceDocumentPath: string,
  artifactPath: string,
): string | undefined {
  if (
    artifactPath.length === 0 ||
    artifactPath.startsWith("/") ||
    artifactPath.startsWith("\\") ||
    /^[A-Za-z]:[\\/]/.test(artifactPath) ||
    artifactPath.includes("\\") ||
    artifactPath.split("/").some((segment) => segment === "..")
  ) {
    return undefined
  }
  const directoryEnd = sourceDocumentPath.lastIndexOf("/")
  const directory = directoryEnd === -1 ? "" : sourceDocumentPath.slice(0, directoryEnd + 1)
  return `${directory}${artifactPath}`
}

function inferArtifactKind(defaultKind: ArtifactKind, filename: string): ArtifactKind {
  if (defaultKind !== "transcript") return defaultKind
  return /(?:transcript|transcription)/i.test(filename) ? "transcript" : "text"
}

function extractEpisodeNumber(value: string): string | undefined {
  const match = /(?:^|[^a-z0-9])ep(?:isode)?[-_ ]*0*(\d{1,4})(?=$|[^0-9])/i.exec(value)
  return match?.[1]
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function cloneRecordExcept(input: JsonRecord, excluded: string[]): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (!excluded.includes(key)) result[key] = cloneValue(value)
  }
  return result
}

function cloneValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneValue)
  if (isRecord(value)) {
    const clone: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value)) clone[key] = cloneValue(child)
    return clone
  }
  return value
}
