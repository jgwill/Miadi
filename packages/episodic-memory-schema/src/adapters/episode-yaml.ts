import type {
  ArtifactReference,
  CompatibilityDiagnostic,
  EpisodeIdentityCandidate,
  EpisodeObservation,
  EpisodeRelation,
  EpisodeRelationKind,
  EpisodeSourceMetadata,
  ObserveEpisodeYamlManifestOptions,
} from "../observation.js"
import {
  cloneRecordExcept,
  cloneValue,
  extractEpisodeNumber,
  inferArtifactKind,
  isRecord,
  observationId,
  resolveSiblingPath,
  tryValidateRelativePath,
  validateRelativePath,
} from "./common.js"
import type { JsonRecord } from "./common.js"

const STRING_METADATA_FIELDS = [
  ["title", "title"],
  ["slug", "slug"],
  ["status", "status"],
  ["session_title", "sessionTitle"],
  ["primary_issue", "primaryIssue"],
  ["created", "created"],
  ["updated", "updated"],
  ["notes", "notes"],
] as const

interface MetadataProjection {
  metadata: EpisodeSourceMetadata
  consumedFields: Set<string>
}

interface RelationProjection {
  relations: EpisodeRelation[]
  unmappedLineage: Record<string, unknown>
  consumed: boolean
}

/**
 * Observe an already-parsed episode.yaml manifest.
 *
 * YAML parsing remains the caller's responsibility so this schema package does
 * not impose a parser, loader policy, or filesystem dependency.
 */
export function observeEpisodeYamlManifest(
  input: unknown,
  options: ObserveEpisodeYamlManifestOptions,
): EpisodeObservation {
  const relativePath = validateRelativePath(options.relativePath)
  const base: EpisodeObservation = {
    id: observationId("episode-yaml", relativePath),
    zone: options.zone ?? "chronicle",
    sourceDocuments: [{ format: "episode-yaml", relativePath }],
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
      code: "episode-yaml.invalid-object",
      message: "A parsed episode.yaml manifest must be a non-array object.",
      path: relativePath,
    })
    return base
  }

  const metadataProjection = observeMetadata(input, base.diagnostics)
  base.sourceMetadata = metadataProjection.metadata
  base.identityCandidates = observeIdentity(input, relativePath, base.diagnostics)
  base.artifacts = observeArtifactMap(input.artifacts, relativePath, base.diagnostics)

  const relationProjection = observeLineage(input.lineage, base.diagnostics)
  base.relations = relationProjection.relations
  base.unmappedFields = preserveUnmappedFields(
    input,
    metadataProjection.consumedFields,
    relationProjection,
  )

  return base
}

function observeMetadata(
  input: JsonRecord,
  diagnostics: CompatibilityDiagnostic[],
): MetadataProjection {
  const metadata: EpisodeSourceMetadata = {}
  const consumedFields = new Set<string>()

  for (const [sourceField, targetField] of STRING_METADATA_FIELDS) {
    const value = input[sourceField]
    if (value === undefined) continue
    if (typeof value === "string") {
      metadata[targetField] = value
      consumedFields.add(sourceField)
    } else {
      diagnostics.push({
        level: "warning",
        code: "episode-yaml.invalid-metadata",
        message: `Manifest field '${sourceField}' must be a string when present.`,
        path: sourceField,
      })
    }
  }

  if (input.date !== undefined) {
    if (typeof input.date === "string") {
      metadata.date = input.date
      consumedFields.add("date")
    } else if (input.date instanceof Date && !Number.isNaN(input.date.getTime())) {
      metadata.date = input.date.toISOString()
      consumedFields.add("date")
    } else {
      diagnostics.push({
        level: "warning",
        code: "episode-yaml.invalid-metadata",
        message: "Manifest field 'date' must be a string or valid parsed Date.",
        path: "date",
      })
    }
  }

  if (input.skillSeeds !== undefined) {
    if (
      Array.isArray(input.skillSeeds) &&
      input.skillSeeds.every((value): value is string => typeof value === "string")
    ) {
      metadata.skillSeeds = [...input.skillSeeds]
      consumedFields.add("skillSeeds")
    } else {
      diagnostics.push({
        level: "warning",
        code: "episode-yaml.invalid-metadata",
        message: "Manifest field 'skillSeeds' must be an array of strings when present.",
        path: "skillSeeds",
      })
    }
  }

  return { metadata, consumedFields }
}

function observeIdentity(
  input: JsonRecord,
  relativePath: string,
  diagnostics: CompatibilityDiagnostic[],
): EpisodeIdentityCandidate[] {
  const candidates: EpisodeIdentityCandidate[] = []

  if (typeof input.title === "string" && input.title.length > 0) {
    candidates.push({ kind: "title", value: input.title })
  }
  if (typeof input.slug === "string" && input.slug.length > 0) {
    candidates.push({ kind: "slug", value: input.slug })
  }

  const explicitNumber = normalizeEpisodeNumber(input.episode)
  if (explicitNumber !== undefined) {
    candidates.push({ kind: "episode-number", value: explicitNumber })
  } else if (input.episode !== undefined) {
    diagnostics.push({
      level: "warning",
      code: "episode-yaml.invalid-episode-identity",
      message: "Manifest field 'episode' must be a non-negative integer or episode label.",
      path: "episode",
    })
  } else {
    const inferredNumber = extractEpisodeNumber(relativePath)
    if (inferredNumber !== undefined) {
      candidates.push({ kind: "episode-number", value: inferredNumber })
    }
  }

  candidates.push({ kind: "path", value: relativePath })
  return candidates
}

function normalizeEpisodeNumber(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
    return String(value)
  }
  if (typeof value !== "string" || value.length === 0) return undefined
  if (/^\d+$/.test(value)) return String(Number(value))
  return extractEpisodeNumber(value)
}

function observeArtifactMap(
  value: unknown,
  sourceDocumentPath: string,
  diagnostics: CompatibilityDiagnostic[],
): ArtifactReference[] {
  if (value === undefined) {
    diagnostics.push({
      level: "info",
      code: "episode-yaml.optional-field-missing",
      message: "Optional manifest field 'artifacts' is absent.",
      path: "artifacts",
    })
    return []
  }
  if (!isRecord(value)) {
    diagnostics.push({
      level: "warning",
      code: "episode-yaml.invalid-artifact-map",
      message: "Manifest field 'artifacts' must be an object when present.",
      path: "artifacts",
    })
    return []
  }

  const artifacts: ArtifactReference[] = []
  walkArtifactMap(value, [], sourceDocumentPath, diagnostics, artifacts)
  return artifacts
}

function walkArtifactMap(
  value: JsonRecord,
  keys: string[],
  sourceDocumentPath: string,
  diagnostics: CompatibilityDiagnostic[],
  artifacts: ArtifactReference[],
): void {
  for (const key of Object.keys(value).sort()) {
    const child = value[key]
    const childKeys = [...keys, key]
    const manifestPath = `artifacts.${childKeys.join(".")}`

    if (typeof child === "string") {
      const relativePath = resolveSiblingPath(sourceDocumentPath, child)
      if (relativePath === undefined) {
        diagnostics.push({
          level: "warning",
          code: "episode-yaml.unsafe-artifact-path",
          message: "Artifact paths must be relative and must not contain traversal.",
          path: manifestPath,
        })
        continue
      }
      const kind = inferArtifactKind(child)
      artifacts.push({
        id: `artifact:${kind}:${encodeURIComponent(relativePath)}:${encodeURIComponent(manifestPath)}`,
        kind,
        relativePath,
        label: childKeys.join(" / "),
        metadata: { manifestPath },
      })
      continue
    }

    if (isRecord(child)) {
      walkArtifactMap(child, childKeys, sourceDocumentPath, diagnostics, artifacts)
      continue
    }

    diagnostics.push({
      level: "warning",
      code: "episode-yaml.invalid-artifact-entry",
      message: "Artifact map leaves must be relative path strings.",
      path: manifestPath,
    })
  }
}

function observeLineage(
  value: unknown,
  diagnostics: CompatibilityDiagnostic[],
): RelationProjection {
  if (value === undefined) {
    return { relations: [], unmappedLineage: {}, consumed: false }
  }
  if (!isRecord(value)) {
    diagnostics.push({
      level: "warning",
      code: "episode-yaml.invalid-lineage",
      message: "Manifest field 'lineage' must be an object when present.",
      path: "lineage",
    })
    return { relations: [], unmappedLineage: {}, consumed: false }
  }

  const relations: EpisodeRelation[] = []
  const unmappedLineage: Record<string, unknown> = {}
  const mappings: Array<[string, EpisodeRelationKind]> = [
    ["continues_from", "continues-from"],
    ["relates_to", "related-to"],
  ]

  for (const [field, kind] of mappings) {
    const entries = value[field]
    if (entries === undefined) continue
    if (!Array.isArray(entries)) {
      diagnostics.push({
        level: "warning",
        code: "episode-yaml.invalid-lineage-list",
        message: `Lineage field '${field}' must be an array when present.`,
        path: `lineage.${field}`,
      })
      unmappedLineage[field] = cloneValue(entries)
      continue
    }

    const rejectedEntries: unknown[] = []
    entries.forEach((entry, index) => {
      const relation = observeRelationEntry(entry, kind, field, index, diagnostics)
      if (relation !== undefined) relations.push(relation)
      else rejectedEntries.push(cloneValue(entry))
    })
    if (rejectedEntries.length > 0) unmappedLineage[field] = rejectedEntries
  }

  for (const [key, child] of Object.entries(value)) {
    if (!mappings.some(([field]) => field === key)) {
      unmappedLineage[key] = cloneValue(child)
    }
  }

  return { relations, unmappedLineage, consumed: true }
}

function observeRelationEntry(
  entry: unknown,
  kind: EpisodeRelationKind,
  field: string,
  index: number,
  diagnostics: CompatibilityDiagnostic[],
): EpisodeRelation | undefined {
  const path = `lineage.${field}[${index}]`
  let target: EpisodeIdentityCandidate | undefined
  let metadata: Record<string, unknown> | undefined

  if (typeof entry === "number" || typeof entry === "string") {
    const episodeNumber = normalizeEpisodeNumber(entry)
    if (episodeNumber !== undefined) {
      target = { kind: "episode-number", value: episodeNumber }
    }
  } else if (isRecord(entry)) {
    const episodeNumber = normalizeEpisodeNumber(entry.episode)
    if (episodeNumber !== undefined) {
      target = { kind: "episode-number", value: episodeNumber }
      const remainder = cloneRecordExcept(entry, ["episode"])
      if (Object.keys(remainder).length > 0) metadata = remainder
    } else if (typeof entry.path === "string" && entry.path.length > 0) {
      const relativeTargetPath = tryValidateRelativePath(entry.path)
      if (relativeTargetPath === undefined) {
        diagnostics.push({
          level: "warning",
          code: "episode-yaml.unsafe-lineage-path",
          message: "Path-only lineage targets must be relative and must not contain traversal.",
          path: `${path}.path`,
        })
        return undefined
      }
      target = { kind: "path", value: relativeTargetPath }
      const remainder = cloneRecordExcept(entry, ["path"])
      if (Object.keys(remainder).length > 0) metadata = remainder
    }
  }

  if (target === undefined) {
    diagnostics.push({
      level: "warning",
      code: "episode-yaml.invalid-lineage-entry",
      message: "Lineage entries require an episode number or path.",
      path,
    })
    return undefined
  }

  const relation: EpisodeRelation = {
    id: `relation:${kind}:${target.kind}:${encodeURIComponent(target.value)}:${index}`,
    kind,
    target,
  }
  if (metadata !== undefined) relation.metadata = metadata
  return relation
}

function preserveUnmappedFields(
  input: JsonRecord,
  consumedMetadataFields: Set<string>,
  lineage: RelationProjection,
): Record<string, unknown> {
  const unmapped: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(input)) {
    if (consumedMetadataFields.has(key)) continue
    if (key === "episode" && normalizeEpisodeNumber(value) !== undefined) continue
    if (key === "artifacts" && isRecord(value)) continue
    if (key === "lineage" && lineage.consumed) continue
    unmapped[key] = cloneValue(value)
  }

  if (Object.keys(lineage.unmappedLineage).length > 0) {
    unmapped.lineage = lineage.unmappedLineage
  }

  return unmapped
}
