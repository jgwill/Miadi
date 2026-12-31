/**
 * A reference to a skill: name, resolved version and digest. The version says which one, the digest
 * proves it is unchanged. A label is never a reference: it moves.
 */

import type { SkillReference } from "@miadi/tracing"
import { packageDigest, PROVENANCE_FILE, type SkillFile } from "./package.js"
import { parseProvenance, type SkillProvenance } from "./lifecycle.js"

export type { SkillReference }

/** A reference with its digest, as the commons gives one. */
export interface PinnedSkill {
  name: string
  version: number
  digest: { algorithm: "sha256"; value: string }
}

export const pinned = (name: string, version: number, digest: string): PinnedSkill => ({ name, version, digest: { algorithm: "sha256", value: digest } })

/**
 * A published version checked against what it says of itself: its provenance is there and whole, and
 * the digest its provenance (its last revision, when it has one) names is the digest of the files.
 */
export function verifyVersion(files: readonly SkillFile[]): { ok: true; provenance: SkillProvenance; digest: string } | { ok: false; reason: string } {
  const file = files.find((f) => f.path === PROVENANCE_FILE)
  if (!file) return { ok: false, reason: "it carries no provenance" }
  const provenance = parseProvenance(file.content)
  if (!provenance) return { ok: false, reason: "its provenance is not one this factory writes" }
  const digest = packageDigest(files)
  if (provenance.digest !== digest) return { ok: false, reason: "its files do not match the digest its provenance names" }
  return { ok: true, provenance, digest }
}
