import type {
  ArtifactKind,
  CaptureProvenance,
  EpisodeSourceFormat,
} from "../observation.js"

export type JsonRecord = Record<string, unknown>

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function cloneValue(value: unknown): unknown {
  if (value instanceof Date) return new Date(value.getTime())
  if (Array.isArray(value)) return value.map(cloneValue)
  if (isRecord(value)) {
    const clone: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value)) clone[key] = cloneValue(child)
    return clone
  }
  return value
}

export function cloneRecordExcept(
  input: JsonRecord,
  excluded: readonly string[],
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (!excluded.includes(key)) result[key] = cloneValue(value)
  }
  return result
}

export function validateRelativePath(value: string): string {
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
    throw new TypeError("relativePath must identify a source")
  }
  return normalized
}

export function tryValidateRelativePath(value: string): string | undefined {
  try {
    return validateRelativePath(value)
  } catch {
    return undefined
  }
}

export function observationId(
  format: EpisodeSourceFormat,
  relativePath: string,
): string {
  return `episode-observation:${format}:${encodeURIComponent(relativePath)}`
}

/**
 * Marks an id derived from the artifact itself rather than from the document
 * that named it. `encodeURIComponent` escapes "@" to "%40", so no path-derived
 * id can ever begin its key segment with this sentinel — the two id namespaces
 * are disjoint by construction, and existing ids keep their exact spelling.
 */
const SELF_DERIVED_KEY_SENTINEL = "@"

export interface StableArtifactIdInput {
  kind: ArtifactKind
  /**
   * A key belonging to the artifact itself — a content hash is ideal. Supplied
   * by the caller because hashing is I/O, and this package does no I/O.
   */
  stableKey?: string
  /** Used when no `stableKey` is given: the device and the instant it began. */
  capture?: CaptureProvenance
}

/**
 * The capture identity of a take: which device, and which instant it began.
 *
 * One device cannot start two recordings in the same second — the recording
 * spec refuses a second start while one is active — so this pair identifies a
 * take without consulting the file. Returns undefined when either half is
 * missing, because half an identity is not a weaker identity, it is none.
 */
export function captureStableKey(capture: CaptureProvenance): string | undefined {
  const device = capture.device?.trim()
  const startedAt = capture.startedAt?.trim()
  if (!device || !startedAt) return undefined
  return `capture:${device}@${startedAt}`
}

function resolveStableKey(input: StableArtifactIdInput): string | undefined {
  const explicit = input.stableKey?.trim()
  if (explicit) return explicit
  if (input.capture) return captureStableKey(input.capture)
  return undefined
}

/**
 * An artifact id derived from the artifact's own properties.
 *
 * Adapters mint ids from the containing document's path, which means an
 * artifact has no identity until some manifest names it — a recording that
 * exists on a device is nameless until it is written into a manifest, and the
 * same take referenced from two manifests becomes two ids. This derivation
 * gives an artifact an identity it carries on its own, before and independent of
 * any document.
 *
 * Throws when no key can be resolved, mirroring `validateRelativePath`; use
 * `tryStableArtifactId` where an absence should be handled rather than raised.
 */
export function stableArtifactId(input: StableArtifactIdInput): string {
  if (typeof input.kind !== "string" || input.kind.length === 0) {
    throw new TypeError("stableArtifactId requires an artifact kind")
  }
  const key = resolveStableKey(input)
  if (key === undefined) {
    throw new TypeError(
      "stableArtifactId requires a stableKey, or a capture carrying both device and startedAt",
    )
  }
  return `artifact:${input.kind}:${SELF_DERIVED_KEY_SENTINEL}${encodeURIComponent(key)}`
}

export function tryStableArtifactId(input: StableArtifactIdInput): string | undefined {
  try {
    return stableArtifactId(input)
  } catch {
    return undefined
  }
}

/** Whether an id was derived from the artifact itself rather than from a document. */
export function isStableArtifactId(id: string): boolean {
  const key = id.split(":").slice(2).join(":")
  return id.startsWith("artifact:") && key.startsWith(SELF_DERIVED_KEY_SENTINEL)
}

export function resolveSiblingPath(
  sourceDocumentPath: string,
  artifactPath: string,
): string | undefined {
  const normalizedArtifact = tryValidateRelativePath(artifactPath)
  if (normalizedArtifact === undefined) return undefined
  const directoryEnd = sourceDocumentPath.lastIndexOf("/")
  const directory = directoryEnd === -1 ? "" : sourceDocumentPath.slice(0, directoryEnd + 1)
  return `${directory}${normalizedArtifact}`
}

export function resolveChildPath(
  directoryPath: string,
  childPath: string,
): string | undefined {
  const normalizedChild = tryValidateRelativePath(childPath)
  if (normalizedChild === undefined) return undefined
  return `${directoryPath}/${normalizedChild}`
}

export function inferArtifactKind(
  filename: string,
  defaultKind: ArtifactKind = "other",
): ArtifactKind {
  const lower = filename.toLowerCase()
  if (/\.(?:mid|midi)$/.test(lower)) return "midi"
  if (/\.(?:mp4|mov|webm|mkv|avi)$/.test(lower)) return "video"
  if (/\.(?:mp3|m4a|wav|ogg|flac|aac|opus|amr)$/.test(lower)) return "audio"
  if (/\.(?:png|jpe?g|gif|webp|bmp|svg)$/.test(lower)) return "image"
  if (/(?:transcript|transcription)/.test(lower)) return "transcript"
  if (/\.(?:md|mdx|txt|text|yaml|yml|json|twee|html?|sh)$/.test(lower)) return "text"
  if (defaultKind === "transcript") return "text"
  return defaultKind
}

export function extractEpisodeNumber(value: string): string | undefined {
  const match = /(?:^|[^a-z0-9])ep(?:isode)?[-_ ]*0*(\d{1,4})(?=$|[^0-9])/i.exec(value)
  return match?.[1]
}

export function pathBasename(relativePath: string): string {
  const end = relativePath.endsWith("/") ? relativePath.length - 1 : relativePath.length
  const start = relativePath.lastIndexOf("/", end - 1)
  return relativePath.slice(start + 1, end)
}
