/**
 * Episode images on the Miadi side: how an added image is stored, and how the
 * record beside it is read and written (jgwill/Miadi#743).
 *
 * The vessel (@miadi/episode-vessel) holds no YAML and no image codec, so a host
 * that serves people does both here.
 *
 * Storage (D7, decided 2026-10-07 at Guillaume's comment "we don't want to be
 * cheap… ensure that we have something acceptable and optimal"): every image is
 * stored as WebP at quality 90, at most 3200 px on its long edge, turned upright
 * and stripped of its metadata, so a phone photo never publishes where it was
 * taken. Measured on Deep Diver's 2752×1536 infographic: 3,962,783 bytes as PNG,
 * 260,930 as WebP 90, text still sharp. An animated image stays animated (WebP).
 * A GIF is the one format kept as received: it carries no EXIF. The record keeps
 * the original's name, type, size, digest and dimensions.
 *
 * Decoding is bounded at 80 megapixels (a 48 MP phone photo passes) and only
 * after the bytes were checked to be the image their name says.
 */

import crypto from "node:crypto"
import path from "node:path"
import { dump, load, JSON_SCHEMA } from "js-yaml"
import {
  episodeMediaCredit,
  episodeMediaRecordPath,
  toEpisodeMediaRecord,
  type EpisodeMediaRecord,
} from "@miadi/episodic-memory-schema"
import { EpisodePathError, fileKind, readEpisodeText, type VesselOptions } from "@miadi/episode-vessel"

export const STORED_LONG_EDGE = 3200
export const STORED_WEBP_QUALITY = 90

export interface PreparedImage {
  /** Vessel-relative path the image is stored at; `.webp` when it was re-encoded. */
  file: string
  bytes: Uint8Array
  /** Set when the stored bytes are not the received ones. */
  original?: NonNullable<EpisodeMediaRecord["original"]>
}

function sha256(bytes: Uint8Array): string {
  return crypto.createHash("sha256").update(bytes).digest("hex")
}

const TYPE_OF: Record<string, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  heif: "image/avif",
  avif: "image/avif",
}

/**
 * Store an image well. Never throws for a codec problem: bytes sharp cannot read
 * are handed to the vessel as received, and its signature check decides.
 */
export const MAX_INPUT_PIXELS = 80_000_000

/**
 * Store an image well: WebP 90, upright, at most 3200 px, no metadata. The
 * caller has already checked the bytes' signature against the file's name.
 * Bytes that cannot be decoded throw `EpisodePathError("NOT_AN_IMAGE")`.
 */
export async function prepareEpisodeImage(file: string, bytes: Uint8Array): Promise<PreparedImage> {
  if (/\.gif$/i.test(file)) return { file, bytes }
  const sharp = (await import("sharp")).default
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>
  let output: Buffer
  try {
    meta = await sharp(bytes, { animated: true, failOn: "error", limitInputPixels: MAX_INPUT_PIXELS }).metadata()
    const animated = (meta.pages ?? 1) > 1
    output = await sharp(bytes, { animated, failOn: "error", limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ width: STORED_LONG_EDGE, height: STORED_LONG_EDGE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: STORED_WEBP_QUALITY, effort: 5 })
      .toBuffer()
  } catch (error) {
    throw new EpisodePathError(
      `The image could not be read: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`,
      "NOT_AN_IMAGE",
    )
  }
  const webpFile = file.replace(/\.[^./]+$/, "") + ".webp"
  return {
    file: webpFile,
    bytes: new Uint8Array(output),
    original: {
      name: path.posix.basename(file),
      ...(meta.format && TYPE_OF[meta.format] ? { type: TYPE_OF[meta.format] } : {}),
      bytes: bytes.length,
      sha256: sha256(bytes),
      ...(meta.width ? { width: meta.width } : {}),
      ...(meta.pageHeight && (meta.pages ?? 1) > 1 ? { height: meta.pageHeight } : meta.height ? { height: meta.height } : {}),
    },
  }
}

/** `images/a.webp`, then `images/a-2.webp`, `images/a-3.webp`… for a name the conversion chose. */
export function storedNameCandidates(file: string, count = 50): string[] {
  const match = /^(.*?)(\.[^./]+)$/.exec(file)
  const stem = match ? match[1] : file
  const extension = match ? match[2] : ""
  return Array.from({ length: count }, (_, i) => (i === 0 ? file : `${stem}-${i + 1}${extension}`))
}

/** The YAML text of a record, keys in the schema's order. */
export function dumpMediaRecord(record: EpisodeMediaRecord): string {
  return dump(record, { lineWidth: 100, noRefs: true, sortKeys: false })
}

/** Build the record an upload writes, from the request's query and the caller. */
export function recordForUpload(
  stored: PreparedImage,
  query: URLSearchParams,
  addedBy: string | undefined,
): EpisodeMediaRecord {
  const origin: Record<string, string> = {}
  for (const key of ["tool", "prompt", "reference", "notebook", "screenwalk", "at", "device", "source"]) {
    const value = query.get(key)
    if (value) origin[key] = value
  }
  const kind = query.get("origin")
  return toEpisodeMediaRecord(
    {
      media: path.posix.basename(stored.file),
      role: query.get("role") ?? undefined,
      alt: query.get("alt") ?? undefined,
      caption: query.get("caption") ?? undefined,
      origin: kind ? { kind, ...origin } : undefined,
      made_by: query.get("made_by") ?? undefined,
      chosen_by: query.get("chosen_by") ?? addedBy,
      added_by: addedBy,
      added_at: new Date().toISOString(),
      sha256: sha256(stored.bytes),
      original: stored.original,
    },
    { media: path.posix.basename(stored.file) },
  )!
}

/** Fields the server writes when an image is added; an edit never changes them. */
export const SERVER_RECORD_KEYS = ["added_by", "added_at", "sha256", "original"] as const

/** The record an edit saves: the editor's fields over the current record, the server's own fields kept. */
export function mergeRecordEdit(
  current: EpisodeMediaRecord | null,
  edit: Record<string, unknown>,
  media: string,
): EpisodeMediaRecord | null {
  const next: Record<string, unknown> = { ...edit, media }
  for (const key of SERVER_RECORD_KEYS) {
    if (current?.[key] !== undefined) next[key] = current[key]
    else delete next[key]
  }
  return toEpisodeMediaRecord(next, { media })
}

export interface MediaRecordView {
  record: EpisodeMediaRecord | null
  /** sha256 of the record file as read, for a guarded save; null when there is none yet. */
  revision: string | null
  credit: string | null
}

/** Read the record beside a media file, or `{ record: null }` when there is none or it does not parse. */
export function readMediaRecord(episode: string, mediaFile: string, options: VesselOptions): MediaRecordView {
  const media = path.posix.basename(mediaFile)
  try {
    const text = readEpisodeText(episode, episodeMediaRecordPath(mediaFile), options)
    let parsed: unknown = null
    try {
      parsed = load(text.content, { schema: JSON_SCHEMA })
    } catch {
      parsed = null
    }
    const record = toEpisodeMediaRecord(parsed, { media })
    return { record, revision: text.revision.sha256, credit: episodeMediaCredit(record) }
  } catch {
    return { record: null, revision: null, credit: null }
  }
}

/** True for a vessel path that names an image (the record and cover verbs take only these). */
export function isImagePath(relativePath: string): boolean {
  return fileKind(relativePath) === "image"
}
