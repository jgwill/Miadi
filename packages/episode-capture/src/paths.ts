/**
 * Where a bundle lives inside an episode, and the gate that keeps it there.
 *
 * One law: a capture bundle is `captures/<tlid>/` under the episode
 * directory, and nothing it writes may land outside that folder. gmtermux
 * checks containment twice — once for `captures/`, once for the bundle — and
 * that is not paranoia: the tlid comes from a filename, and a filename is
 * input.
 *
 * Every path this module produces is **relative to the episode directory**.
 * Three episodes already carry `/data/data/com.termux/files/home/...` as
 * recorded provenance — true on the device that wrote it, resolvable on no
 * other host (jgwill/Miadi#622). A descriptor that cannot express an absolute
 * path cannot reintroduce that defect.
 */

import { resolve, sep } from "node:path"

/** The folder every bundle sits under, inside an episode. */
export const CAPTURES_FOLDER = "captures"

/** A tlid is one path segment: digits, and nothing that can traverse. */
const TLID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

/** A take filename is one path segment too. Same gate, different subject. */
const FILENAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export class BundlePathError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "BundlePathError"
  }
}

/** The stem a bundle is named by: the take's filename without its extension. */
export function bundleStem(filename: string): string {
  assertSafeFilename(filename)
  const dot = filename.lastIndexOf(".")
  const stem = dot <= 0 ? filename : filename.slice(0, dot)
  if (!TLID_RE.test(stem)) {
    throw new BundlePathError(`Take filename yields an unusable bundle name: '${filename}'`)
  }
  return stem
}

export function assertSafeFilename(filename: string): void {
  if (typeof filename !== "string" || filename.length === 0) {
    throw new BundlePathError("A take filename is required.")
  }
  if (!FILENAME_RE.test(filename)) {
    throw new BundlePathError(
      `Unsafe take filename '${filename}' — one path segment, no separators, no leading dot.`,
    )
  }
}

/** Paths for one bundle, both as absolutes and as episode-relative strings. */
export interface BundlePaths {
  episodeDir: string
  stem: string
  /** Absolute path to `captures/<stem>/`. */
  bundleDir: string
  /** Absolute path to the descriptor. */
  descriptorPath: string
  /** `captures/<stem>` — relative, for the descriptor to record. */
  bundleRelative: string
}

export function bundlePathsFor(episodeDir: string, filename: string): BundlePaths {
  const absoluteEpisode = resolve(episodeDir)
  const stem = bundleStem(filename)
  const bundleRelative = `${CAPTURES_FOLDER}/${stem}`
  const bundleDir = resolve(absoluteEpisode, CAPTURES_FOLDER, stem)

  assertContained(absoluteEpisode, bundleDir)

  return {
    episodeDir: absoluteEpisode,
    stem,
    bundleDir,
    descriptorPath: resolve(bundleDir, "capture.json"),
    bundleRelative,
  }
}

/** A file inside the bundle, as the descriptor must record it. */
export function insideBundle(paths: BundlePaths, filename: string): string {
  assertSafeFilename(filename)
  return `${paths.bundleRelative}/${filename}`
}

/**
 * Refuse a target that escapes its root.
 *
 * Compared on resolved absolutes with a trailing separator, so `/ep/captures2`
 * is not mistaken for a child of `/ep/captures`.
 */
export function assertContained(root: string, target: string): void {
  const base = resolve(root)
  const child = resolve(target)
  if (child === base) return
  if (!child.startsWith(base.endsWith(sep) ? base : base + sep)) {
    throw new BundlePathError(`Path escapes the episode: ${child}`)
  }
}

/** The name a language's transcript file takes, matching the recorder's rule. */
export function outputFilenameFor(stem: string, language: string): string {
  const tag = language.replace(/[^A-Za-z0-9-]/g, "").toUpperCase()
  if (tag.length === 0) {
    throw new BundlePathError(`Unusable language tag: '${language}'`)
  }
  return `transcription_${stem}_${tag}.txt`
}
