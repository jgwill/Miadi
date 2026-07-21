import type {
  ArtifactReference,
  CompatibilityDiagnostic,
  EpisodeIdentityCandidate,
  EpisodeObservation,
  ObserveEpisodeDirectoryOptions,
} from "../observation.js"
import {
  cloneRecordExcept,
  extractEpisodeNumber,
  inferArtifactKind,
  isRecord,
  observationId,
  pathBasename,
  resolveChildPath,
  validateRelativePath,
} from "./common.js"

interface DirectoryInputProjection {
  entries: unknown[]
  unmappedFields: Record<string, unknown>
}

interface NormalizedDirectoryEntry {
  relativePath: string
  type: "file" | "directory"
  metadata: Record<string, unknown>
  originalIndex: number
}

/**
 * Observe a caller-supplied directory snapshot without reading the filesystem.
 * This provides a conservative fallback for descriptor-light Chronicle folders.
 */
export function observeEpisodeDirectory(
  input: unknown,
  options: ObserveEpisodeDirectoryOptions,
): EpisodeObservation {
  const relativePath = validateRelativePath(options.relativePath)
  const base: EpisodeObservation = {
    id: observationId("directory-inferred", relativePath),
    zone: options.zone ?? "chronicle",
    sourceDocuments: [{ format: "directory-inferred", relativePath }],
    identityCandidates: observeDirectoryIdentity(relativePath),
    sourceMetadata: {},
    artifacts: [],
    relations: [],
    diagnostics: [],
    unmappedFields: {},
  }

  const projected = projectDirectoryInput(input, relativePath, base.diagnostics)
  if (projected === undefined) return base

  base.unmappedFields = projected.unmappedFields
  const entries = normalizeEntries(projected.entries, relativePath, base.diagnostics)
  base.artifacts = observeDirectoryArtifacts(entries, relativePath, base.diagnostics)
  observeDescriptorState(entries, base.diagnostics)
  return base
}

function observeDirectoryIdentity(relativePath: string): EpisodeIdentityCandidate[] {
  const basename = pathBasename(relativePath)
  const candidates: EpisodeIdentityCandidate[] = []
  if (basename.length > 0) candidates.push({ kind: "slug", value: basename })
  const episodeNumber = extractEpisodeNumber(relativePath)
  if (episodeNumber !== undefined) {
    candidates.push({ kind: "episode-number", value: episodeNumber })
  }
  candidates.push({ kind: "path", value: relativePath })
  return candidates
}

function projectDirectoryInput(
  input: unknown,
  relativePath: string,
  diagnostics: CompatibilityDiagnostic[],
): DirectoryInputProjection | undefined {
  if (Array.isArray(input)) {
    return { entries: input, unmappedFields: {} }
  }
  if (!isRecord(input)) {
    diagnostics.push({
      level: "error",
      code: "directory.invalid-snapshot",
      message: "A directory snapshot must be an entry array or an object containing entries.",
      path: relativePath,
    })
    return undefined
  }
  if (!Array.isArray(input.entries)) {
    diagnostics.push({
      level: "error",
      code: "directory.invalid-entries",
      message: "Directory snapshot field 'entries' must be an array.",
      path: "entries",
    })
    return undefined
  }

  return {
    entries: input.entries,
    unmappedFields: cloneRecordExcept(input, ["entries"]),
  }
}

function normalizeEntries(
  entries: unknown[],
  directoryPath: string,
  diagnostics: CompatibilityDiagnostic[],
): NormalizedDirectoryEntry[] {
  const normalized: NormalizedDirectoryEntry[] = []

  entries.forEach((entry, index) => {
    const entryPath = `entries[${index}]`
    if (typeof entry === "string") {
      const relativePath = validateEntryPath(entry, entryPath, diagnostics)
      if (relativePath !== undefined) {
        normalized.push({ relativePath, type: "file", metadata: {}, originalIndex: index })
      }
      return
    }

    if (!isRecord(entry) || typeof entry.relativePath !== "string") {
      diagnostics.push({
        level: "warning",
        code: "directory.invalid-entry",
        message: "Directory entries must be path strings or objects with relativePath.",
        path: entryPath,
      })
      return
    }

    const relativePath = validateEntryPath(entry.relativePath, entryPath, diagnostics)
    if (relativePath === undefined) return
    if (entry.type !== undefined && entry.type !== "file" && entry.type !== "directory") {
      diagnostics.push({
        level: "warning",
        code: "directory.invalid-entry-type",
        message: "Directory entry type must be 'file' or 'directory' when present.",
        path: `${entryPath}.type`,
      })
      return
    }

    normalized.push({
      relativePath,
      type: entry.type ?? "file",
      metadata: cloneRecordExcept(entry, ["relativePath", "type"]),
      originalIndex: index,
    })
  })

  normalized.sort((left, right) => {
    if (left.relativePath < right.relativePath) return -1
    if (left.relativePath > right.relativePath) return 1
    return left.originalIndex - right.originalIndex
  })
  return normalized
}

function validateEntryPath(
  value: string,
  diagnosticPath: string,
  diagnostics: CompatibilityDiagnostic[],
): string | undefined {
  try {
    return validateRelativePath(value)
  } catch {
    diagnostics.push({
      level: "warning",
      code: "directory.unsafe-entry-path",
      message: "Directory entry paths must be relative and must not contain traversal.",
      path: diagnosticPath,
    })
    return undefined
  }
}

function observeDirectoryArtifacts(
  entries: NormalizedDirectoryEntry[],
  directoryPath: string,
  diagnostics: CompatibilityDiagnostic[],
): ArtifactReference[] {
  const artifacts: ArtifactReference[] = []
  const seen = new Set<string>()

  for (const entry of entries) {
    if (entry.type === "directory") continue
    if (seen.has(entry.relativePath)) {
      diagnostics.push({
        level: "warning",
        code: "directory.duplicate-entry",
        message: "Duplicate directory entries are observed only once.",
        path: entry.relativePath,
      })
      continue
    }
    seen.add(entry.relativePath)

    const relativePath = resolveChildPath(directoryPath, entry.relativePath)
    if (relativePath === undefined) continue
    const kind = inferArtifactKind(entry.relativePath)
    artifacts.push({
      id: `artifact:${kind}:${encodeURIComponent(relativePath)}`,
      kind,
      relativePath,
      label: entry.relativePath,
      metadata: entry.metadata,
    })
  }

  return artifacts
}

function observeDescriptorState(
  entries: NormalizedDirectoryEntry[],
  diagnostics: CompatibilityDiagnostic[],
): void {
  const fileNames = new Set(
    entries
      .filter(({ type }) => type === "file")
      .map(({ relativePath }) => relativePath.toLowerCase()),
  )
  const hasDescriptor =
    fileNames.has("episode.yaml") ||
    fileNames.has("episode.yml") ||
    fileNames.has("readme.md") ||
    fileNames.has("readme.txt")

  if (!hasDescriptor) {
    diagnostics.push({
      level: "info",
      code: "directory.descriptor-light",
      message: "No episode.yaml or README descriptor was present; identity is path-derived.",
    })
  }
}
