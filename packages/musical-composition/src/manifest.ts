/**
 * Reading a composition off disk.
 *
 * @miadi/episodic-memory-schema is deliberately filesystem-free — it observes a
 * parsed value and refuses to own a loader policy. This module is that loader,
 * and it is the only place in the package that touches a composition folder.
 *
 * It reads. It never writes. A composition belongs to the musician who recorded
 * it; nothing here repairs, normalizes, or rewrites their manifest.
 */

import { createHash } from "node:crypto"
import { readFile, stat } from "node:fs/promises"
import { basename, join, resolve } from "node:path"

import {
  observeCompositionManifest,
  type EpisodeObservation,
} from "@miadi/episodic-memory-schema"

export const MANIFEST_FILENAME = "composition.json"

/**
 * A composition folder is the identity; the manifest materializes lazily on the
 * first edit. A folder with no manifest is a valid composition, not an error.
 */
export type CompositionState = "virtual" | "materialized"

export interface CompositionSource {
  /** Absolute path to the composition folder. */
  dir: string
  /** Folder basename — the composition's own name for itself. */
  slug: string
  state: CompositionState
  manifestPath: string
  /** Parsed manifest, absent when the composition is still virtual. */
  manifest?: Record<string, unknown>
  /** Content hash of the manifest bytes — the provenance primitive. */
  manifestSha256?: string
  manifestBytes?: number
  /** Compatibility-first reading of the manifest, always present. */
  observation: EpisodeObservation
}

export class CompositionReadError extends Error {}

/**
 * Read a composition folder into an observation.
 *
 * `relativePath` given to the observer is always `<slug>/composition.json` so
 * observation ids stay stable no matter where the folder is mounted — the same
 * composition read from a phone and from a workstation observes identically.
 */
export async function readComposition(dir: string): Promise<CompositionSource> {
  const absolute = resolve(dir)
  const slug = basename(absolute)

  let folder
  try {
    folder = await stat(absolute)
  } catch {
    throw new CompositionReadError(`Composition folder not found: ${absolute}`)
  }
  if (!folder.isDirectory()) {
    throw new CompositionReadError(`Not a composition folder: ${absolute}`)
  }

  const manifestPath = join(absolute, MANIFEST_FILENAME)
  const relativePath = `${slug}/${MANIFEST_FILENAME}`

  let raw: string
  try {
    raw = await readFile(manifestPath, "utf8")
  } catch {
    return {
      dir: absolute,
      slug,
      state: "virtual",
      manifestPath,
      observation: observeVirtual(slug, relativePath),
    }
  }

  let manifest: unknown
  try {
    manifest = JSON.parse(raw)
  } catch (error) {
    throw new CompositionReadError(
      `Composition manifest is not valid JSON: ${manifestPath} (${(error as Error).message})`,
    )
  }

  const observation = observeCompositionManifest(manifest, { relativePath })

  return {
    dir: absolute,
    slug,
    state: "materialized",
    manifestPath,
    manifest: manifest as Record<string, unknown>,
    manifestSha256: createHash("sha256").update(raw, "utf8").digest("hex"),
    manifestBytes: Buffer.byteLength(raw, "utf8"),
    observation,
  }
}

/**
 * A virtual composition still has an identity — the folder name. Observing the
 * empty shape keeps every downstream consumer on one code path.
 */
function observeVirtual(slug: string, relativePath: string): EpisodeObservation {
  const observation = observeCompositionManifest({ slug }, { relativePath })
  observation.diagnostics.push({
    level: "info",
    code: "composition.virtual",
    message:
      "Composition folder carries no composition.json; identity comes from the folder name alone.",
    path: relativePath,
  })
  return observation
}
