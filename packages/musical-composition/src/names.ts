/**
 * What may be a composition, and what may be a file in one.
 *
 * A folder is a composition. Its name is its slug, and its slug is its
 * identity: a folder someone made by hand from a shell is a composition before
 * anything is written into it.
 */

import path from "node:path"

/** A composition folder's name: letters, digits, `.`, `_`, `-`, not starting with a dot. */
export const COMPOSITION_SLUG_RE = /^[a-z0-9][a-z0-9._-]*$/i

/** Folders a workspace keeps for its own machinery, never compositions. */
export const RESERVED_COMPOSITION_DIRS: ReadonlySet<string> = new Set(["plans-inbox"])

export const MANIFEST_FILENAME = "composition.json"

/**
 * `.mp3` since 0.1.4: twelve clips across the studio's compositions are `.mp3`
 * (rendered mixes, jamai/op004), and a host reading this table showed them as
 * neither audio nor video.
 */
export const AUDIO_EXTENSIONS: readonly string[] = [".m4a", ".opus", ".aac", ".wav", ".amr", ".mp3"]
export const VIDEO_EXTENSIONS: readonly string[] = [".mp4", ".webm", ".mov"]
/**
 * What a Songbird voice may be: audio, or the `.webm` a browser records when it
 * cannot record mp4 (`@miadi/songbird` `pickRecorderFormat`, Chrome on Android).
 * A `.webm` is listed as video elsewhere, because a file with that name may hold
 * a picture; a voice the Songbird chain saved does not.
 */
export const VOICE_EXTENSIONS: readonly string[] = [...AUDIO_EXTENSIONS, ".webm"]
export const MIDI_EXTENSIONS: readonly string[] = [".mid"]
export const IMAGE_EXTENSIONS: readonly string[] = [".jpg", ".jpeg", ".png", ".webp"]
export const MEDIA_EXTENSIONS: readonly string[] = [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS, ...MIDI_EXTENSIONS]

export function isCompositionSlug(name: unknown): name is string {
  return typeof name === "string" && COMPOSITION_SLUG_RE.test(name) && !RESERVED_COMPOSITION_DIRS.has(name)
}

/** A title as a slug: lowercase, accents dropped, every other run of characters one `-`. */
export function slugifyTitle(title: string): string {
  return String(title ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

/** A file name with no folder in it, not hidden, not the manifest. */
export function isPlainFilename(name: unknown): name is string {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= 255 &&
    path.basename(name) === name &&
    !name.includes("\\") &&
    !name.includes("\0") &&
    !name.startsWith(".") &&
    name !== MANIFEST_FILENAME
  )
}

export const extensionOf = (name: string) => path.extname(name).toLowerCase()
export const isAudioName = (name: string) => AUDIO_EXTENSIONS.includes(extensionOf(name))
export const isMediaName = (name: string) => MEDIA_EXTENSIONS.includes(extensionOf(name))
export const isMidiName = (name: string) => MIDI_EXTENSIONS.includes(extensionOf(name))
export const isVoiceName = (name: string) => VOICE_EXTENSIONS.includes(extensionOf(name))

export type MediaKind = "audio" | "video" | "midi" | "image"

/** What a file is by its name, by these tables; null for anything else. Hosts choose a player by it. */
export function mediaKindOf(name: string): MediaKind | null {
  const extension = extensionOf(name)
  if (AUDIO_EXTENSIONS.includes(extension)) return "audio"
  if (VIDEO_EXTENSIONS.includes(extension)) return "video"
  if (MIDI_EXTENSIONS.includes(extension)) return "midi"
  if (IMAGE_EXTENSIONS.includes(extension)) return "image"
  return null
}

/** `2026-10-10T13:51:22.000Z` → `20261010135122`, the stamp gmtermux names images and texts by. */
export function fileStamp(date: Date): string {
  return date.toISOString().replace(/[-:T]/g, "").slice(0, 14)
}
