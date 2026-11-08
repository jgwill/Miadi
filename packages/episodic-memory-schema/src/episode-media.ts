/**
 * The record beside a picture (later a sound or a film) kept in an episode: what it is,
 * where it came from, who made it and who chose it.
 *
 * File: `<media path>.yaml` beside the media file, e.g. `images/still.webp.yaml`. One record
 * per file, so two seats adding at once never edit the same file (D2 of the episode images
 * proposal, jgwill/Miadi#743). Guillaume, 2026-10-07: images say where they came from and who
 * chose them; a generated image says so in a discreet credit at its bottom.
 *
 * The `role` separates what a picture is for. A cover is the episode's face. A map explains
 * the episode as a whole, such as Deep Diver's infographic of the screenwalk lifecycle. A still
 * is a frame of a screenwalk.
 *
 * Shape (YAML, keys in this order):
 *
 *   media: screenwalk-lifecycle-261007.png
 *   role: map
 *   alt: Infographic of the screenwalk lifecycle, from Capture and Witnessing to Final Archival
 *   caption: The Screenwalk Lifecycle
 *   origin:
 *     kind: generated
 *     tool: Gemini Notebook infographic
 *     notebook: 0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea
 *     source: captures/notebook-0ae51b4c-…/Screenwalk-Lifecycle-Process-Diagram-20261007T000621.png
 *   made_by: T6 Deep Diver seat
 *   chosen_by: Guillaume
 *   added_by: Guillaume
 *   added_at: 2026-10-07T07:10:00Z
 *   sha256: …
 *   original: { name: …, type: image/png, bytes: 3962783, sha256: …, width: …, height: … }
 *   public_uses: [https://…]
 *   boundary: Illustrative, not evidence that …
 *
 * Pure: no fs, no YAML. Reading and writing the file is the host's.
 */

/** What a picture is for in its episode. */
export const EPISODE_MEDIA_ROLES = ["cover", "map", "still", "illustration", "photo", "screenshot", "other"] as const
export type EpisodeMediaRole = (typeof EPISODE_MEDIA_ROLES)[number]

/** How it came to exist. */
export const EPISODE_MEDIA_ORIGIN_KINDS = ["generated", "photo", "screenshot", "frame", "drawn", "imported"] as const
export type EpisodeMediaOriginKind = (typeof EPISODE_MEDIA_ORIGIN_KINDS)[number]

export interface EpisodeMediaOrigin {
  kind: EpisodeMediaOriginKind
  /** The model or tool, e.g. `xai/grok-imagine-image-2.0`, `Gemini Notebook infographic`. */
  tool?: string
  /** The prompt file beside it, or the prompt text. */
  prompt?: string
  /** An image the generation was guided by. */
  reference?: string
  /** A Deep Diver / Gemini Notebook id. */
  notebook?: string
  /** For a frame: `miadi-screenwalk:<id>` and where in the video. */
  screenwalk?: string
  at?: string
  /** The device that took a photo or a screenshot. */
  device?: string
  /** The file this one was made from, when the episode keeps it too. */
  source?: string
}

/** The file as it was received, when it was stored in another form. */
export interface EpisodeMediaOriginal {
  name?: string
  type?: string
  bytes?: number
  sha256?: string
  width?: number
  height?: number
}

export interface EpisodeMediaRecord {
  /** The media file's name, as a check that the record sits beside the right file. */
  media: string
  role?: EpisodeMediaRole
  alt?: string
  caption?: string
  origin?: EpisodeMediaOrigin
  /** The person or agent who made it. */
  made_by?: string
  /** The person who chose it for the episode. */
  chosen_by?: string
  added_by?: string
  added_at?: string
  /** Digest of the stored file. */
  sha256?: string
  original?: EpisodeMediaOriginal
  /** Where it was published outside the chronicle. */
  public_uses?: string[]
  /** What it does not prove. */
  boundary?: string
}

/** The record's keys in the order the file writes them. */
export const EPISODE_MEDIA_RECORD_KEYS = [
  "media",
  "role",
  "alt",
  "caption",
  "origin",
  "made_by",
  "chosen_by",
  "added_by",
  "added_at",
  "sha256",
  "original",
  "public_uses",
  "boundary",
] as const

const ORIGIN_KEYS = ["kind", "tool", "prompt", "reference", "notebook", "screenwalk", "at", "device", "source"] as const
const ORIGINAL_TEXT_KEYS = ["name", "type", "sha256"] as const
const ORIGINAL_NUMBER_KEYS = ["bytes", "width", "height"] as const

/** The record's path for a media file: `images/still.webp` → `images/still.webp.yaml`. */
export function episodeMediaRecordPath(mediaPath: string): string {
  return `${mediaPath}.yaml`
}

/** The media path a record path belongs to, or null when the path is not a record's. */
export function episodeMediaPathOfRecord(recordPath: string): string | null {
  return /\.(?:png|jpe?g|webp|gif|avif|m4a|mp3|wav|mp4|webm|mov)\.yaml$/i.test(recordPath) ? recordPath.slice(0, -5) : null
}

export function isEpisodeMediaRole(value: unknown): value is EpisodeMediaRole {
  return typeof value === "string" && (EPISODE_MEDIA_ROLES as readonly string[]).includes(value)
}

function text(value: unknown, max = 2000): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) value = String(value)
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, max) : undefined
}

function obj(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined
}

function count(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

/**
 * Tolerant reader: keeps what it recognises, in file order, and drops the rest. `media` falls
 * back to `options.media` (the file the record sits beside). Null when neither names a file.
 */
export function toEpisodeMediaRecord(raw: unknown, options: { media?: string } = {}): EpisodeMediaRecord | null {
  const r = obj(raw) ?? {}
  const media = text(r.media, 300) ?? text(options.media, 300)
  if (!media) return null
  const record: Record<string, unknown> = { media }
  if (isEpisodeMediaRole(r.role)) record.role = r.role
  for (const key of ["alt", "caption", "made_by", "chosen_by", "added_by", "added_at", "boundary"] as const) {
    const value = text(r[key], key === "alt" || key === "boundary" ? 1000 : 300)
    if (value) record[key] = value
  }
  const sha = text(r.sha256, 64)
  if (sha && /^[0-9a-f]{64}$/i.test(sha)) record.sha256 = sha.toLowerCase()

  const o = obj(r.origin)
  const kind = o && (EPISODE_MEDIA_ORIGIN_KINDS as readonly string[]).includes(o.kind as string) ? (o.kind as EpisodeMediaOriginKind) : undefined
  if (o && kind) {
    const origin: Record<string, unknown> = {}
    for (const key of ORIGIN_KEYS) {
      const value = key === "kind" ? kind : text(o[key], 600)
      if (value) origin[key] = value
    }
    record.origin = origin
  }

  const g = obj(r.original)
  if (g) {
    const original: Record<string, unknown> = {}
    for (const key of ORIGINAL_TEXT_KEYS) {
      const value = text(g[key], 300)
      if (value) original[key] = value
    }
    for (const key of ORIGINAL_NUMBER_KEYS) {
      const value = count(g[key])
      if (value !== undefined) original[key] = value
    }
    if (Object.keys(original).length) record.original = original
  }

  const uses = (Array.isArray(r.public_uses) ? r.public_uses : []).map((u) => text(u, 600)).filter((u): u is string => u !== undefined)
  if (uses.length) record.public_uses = uses

  const ordered: Record<string, unknown> = {}
  for (const key of EPISODE_MEDIA_RECORD_KEYS) if (record[key] !== undefined) ordered[key] = record[key]
  return ordered as unknown as EpisodeMediaRecord
}

/**
 * The credit a surface shows at the bottom of a picture, or null when the record names no one
 * and no tool. "Generated with Gemini Notebook infographic · made by T6 Deep Diver seat · chosen
 * by Guillaume".
 */
export function episodeMediaCredit(record: EpisodeMediaRecord | null | undefined): string | null {
  if (!record) return null
  const parts: string[] = []
  const origin = record.origin
  if (origin?.kind === "generated") parts.push(origin.tool ? `Generated with ${origin.tool}` : "Generated")
  else if (origin?.kind === "frame") parts.push(origin.at ? `Frame at ${origin.at}` : "Frame")
  else if (origin?.kind === "photo") parts.push(origin.device ? `Photo, ${origin.device}` : "Photo")
  else if (origin?.kind === "screenshot") parts.push("Screenshot")
  else if (origin?.kind === "drawn") parts.push(origin.tool ? `Drawn with ${origin.tool}` : "Drawn")
  if (record.made_by) parts.push(`made by ${record.made_by}`)
  if (record.chosen_by && record.chosen_by !== record.made_by) parts.push(`chosen by ${record.chosen_by}`)
  if (!parts.length) return null
  const line = parts.join(" · ")
  return line.charAt(0).toUpperCase() + line.slice(1)
}
