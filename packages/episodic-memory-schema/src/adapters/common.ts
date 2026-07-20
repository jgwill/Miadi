import type { ArtifactKind, EpisodeSourceFormat } from "../observation.js"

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
