/**
 * Non-destructive classification.
 *
 * The composition corpus is deliberately heterogeneous: hand-authored folders
 * sit beside editor-written ones, and both are legitimate. A boolean valid/
 * invalid would declare half the corpus broken, so this classifies instead —
 * and never mutates what it classifies.
 *
 * Mirrors the classification vocabulary of the Yaupon composition-intake
 * contract so a folder reads the same on the device and in the chronicle.
 */

import type { CompatibilityDiagnostic } from "@miadi/episodic-memory-schema"

import type { CompositionSource } from "./manifest.js"

export type CompositionClassification =
  /** Written by the current editor; every collection the UI expects is present. */
  | "current-ui-ready"
  /** Readable and whole, but predating collections the current editor writes. */
  | "compatible-legacy"
  /** Readable, with defects a human could resolve without inventing content. */
  | "repairable"
  /** Cannot be read as a composition, or its identity cannot be trusted. */
  | "unsafe-or-ambiguous"

export interface CompositionAssessment {
  classification: CompositionClassification
  slug: string
  state: CompositionSource["state"]
  manifestSha256?: string
  /** Collections the current editor writes that this manifest lacks. */
  missingCollections: string[]
  artifactCounts: Record<string, number>
  /** Human-readable reasons, in the order they were found. */
  reasons: string[]
  errors: CompatibilityDiagnostic[]
  warnings: CompatibilityDiagnostic[]
  /** Always false. Stated, not implied. */
  mutated: false
}

const CURRENT_UI_COLLECTIONS = ["clips", "texts", "images"] as const

export function classifyComposition(source: CompositionSource): CompositionAssessment {
  const { observation } = source
  const errors = observation.diagnostics.filter((d) => d.level === "error")
  const warnings = observation.diagnostics.filter((d) => d.level === "warning")

  const artifactCounts: Record<string, number> = {}
  for (const artifact of observation.artifacts) {
    artifactCounts[artifact.kind] = (artifactCounts[artifact.kind] ?? 0) + 1
  }

  const manifest = source.manifest ?? {}
  const missingCollections = CURRENT_UI_COLLECTIONS.filter(
    (field) => manifest[field] === undefined,
  )

  const reasons: string[] = []
  let classification: CompositionClassification

  if (source.state === "virtual") {
    classification = "compatible-legacy"
    reasons.push("Composition folder has no manifest yet; identity is the folder name.")
  } else if (errors.length > 0) {
    classification = "unsafe-or-ambiguous"
    reasons.push(...errors.map((error) => error.message))
  } else if (typeof manifest.slug !== "string" || manifest.slug.length === 0) {
    classification = "repairable"
    reasons.push("Manifest carries no slug; identity rests on the folder name alone.")
  } else if (manifest.slug !== source.slug) {
    classification = "repairable"
    reasons.push(
      `Manifest slug '${String(manifest.slug)}' disagrees with folder name '${source.slug}'.`,
    )
  } else if (warnings.length > 0) {
    classification = "repairable"
    reasons.push(...warnings.map((warning) => warning.message))
  } else if (missingCollections.length > 0) {
    classification = "compatible-legacy"
    reasons.push(
      `Manifest predates the collections the current editor writes: ${missingCollections.join(", ")}.`,
    )
  } else {
    classification = "current-ui-ready"
    reasons.push("Manifest carries every collection the current editor writes.")
  }

  for (const orphan of findOrphanedTranscripts(source)) {
    reasons.push(orphan)
    if (classification === "current-ui-ready" || classification === "compatible-legacy") {
      classification = "repairable"
    }
  }

  return {
    classification,
    slug: source.slug,
    state: source.state,
    manifestSha256: source.manifestSha256,
    missingCollections,
    artifactCounts,
    reasons,
    errors,
    warnings,
    mutated: false,
  }
}

/**
 * `texts[].source` is a soft foreign key into `clips[].filename` — the recorder
 * path enforces it, the manual path does not. A dangling reference is a thing a
 * human can fix, not a reason to reject the composition.
 */
function findOrphanedTranscripts(source: CompositionSource): string[] {
  const clips = new Set(
    source.observation.artifacts
      .filter((artifact) => artifact.kind !== "transcript")
      .map((artifact) => artifact.relativePath.split("/").pop()),
  )

  return source.observation.artifacts
    .filter(
      (artifact) =>
        artifact.kind === "transcript" &&
        artifact.sourceArtifact !== undefined &&
        artifact.sourceArtifact.length > 0 &&
        !clips.has(artifact.sourceArtifact),
    )
    .map(
      (artifact) =>
        `Transcript '${artifact.relativePath}' names source '${artifact.sourceArtifact}', which is not a clip in this composition.`,
    )
}
