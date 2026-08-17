/**
 * Projecting an observed composition into episode provenance.
 *
 * @miadi/episodic-memory-schema stops at observation on purpose: promoting a
 * reading into an authored record is a decision, not a reading. This module is
 * where that decision is made explicit — and it is made honestly. Everything it
 * produces is marked `canonical: false`, because a machine-derived projection
 * is a proposal to the chronicle, not a ruling over it.
 *
 * What it will not do: invent an episode number. A composition slug carrying
 * `ep250-` is evidence about the recording, not authorization to claim episode
 * 250. The number is offered as a candidate and must be confirmed by a caller.
 */

import type { EpisodeObservation } from "@miadi/episodic-memory-schema"

import type { CompositionAssessment } from "./classify.js"
import { MANIFEST_FILENAME, type CompositionSource } from "./manifest.js"
import { studioRelative } from "./studio.js"

/** The artifact-reference contract already in use across chronicle projections. */
export const PROJECTION_CONTRACT = "miadi.artifact-ref.v1"

export interface SourceCompositionBlock {
  path: string
  /**
   * The portable address — `aureon/ava002` — resolvable against whatever
   * `$MIADI_STUDIO_DIR` says on the host doing the reading. `path` alone is true
   * on exactly one machine, and three episodes already carry one that names a
   * phone's internal storage.
   */
  ref?: string
  /** The same address stated as a studio-relative path, absent when outside a studio. */
  studio_relative?: string
  role: "provenance-and-requirements"
  manifest: string
  source_manifest_sha256?: string
  source_manifest_bytes?: number
  classification: CompositionAssessment["classification"]
  observed_at: string
}

export interface LineageBlock {
  branch_of?: { slug: string; relation: string }
  relates_to?: { slug: string; relation: string }[]
}

export interface EpisodeOverlay {
  source_composition: SourceCompositionBlock
  lineage?: LineageBlock
  musical?: Record<string, unknown>
  artifacts: string[]
  projection: {
    contract: string
    episode_id?: string
    /** A machine-derived projection never claims to be the canonical record. */
    canonical: false
  }
}

export interface ProjectEpisodeOverlayOptions {
  source: CompositionSource
  assessment: CompositionAssessment
  /** Chronicle directory name, once an episode is known. */
  episodeName?: string
  /**
   * The studio this composition is addressed within. Given it, the projection
   * records a portable ref beside the absolute path; without it, only the path —
   * which is the pre-studio behaviour, kept so a caller outside a studio still works.
   */
  studioRoot?: string
  now?: () => Date
}

export function projectEpisodeOverlay(
  options: ProjectEpisodeOverlayOptions,
): EpisodeOverlay {
  const { source, assessment } = options
  const now = options.now ?? (() => new Date())

  const overlay: EpisodeOverlay = {
    source_composition: {
      path: source.dir,
      role: "provenance-and-requirements",
      manifest: MANIFEST_FILENAME,
      classification: assessment.classification,
      observed_at: now().toISOString(),
    },
    artifacts: source.observation.artifacts.map((artifact) => artifact.relativePath),
    projection: {
      contract: PROJECTION_CONTRACT,
      canonical: false,
    },
  }

  if (options.studioRoot !== undefined) {
    const rel = studioRelative(source.dir, options.studioRoot)
    if (rel !== undefined) {
      overlay.source_composition.ref = rel
      overlay.source_composition.studio_relative = rel
    }
  }

  if (source.manifestSha256 !== undefined) {
    overlay.source_composition.source_manifest_sha256 = source.manifestSha256
  }
  if (source.manifestBytes !== undefined) {
    overlay.source_composition.source_manifest_bytes = source.manifestBytes
  }
  if (options.episodeName !== undefined) {
    overlay.projection.episode_id = `chronicle:${options.episodeName}`
  }

  const lineage = projectLineage(source.observation)
  if (lineage !== undefined) overlay.lineage = lineage

  if (source.observation.musical !== undefined) {
    overlay.musical = summarizeMusical(source.observation.musical)
  }

  return overlay
}

/**
 * `branchOf` and `relatedEpisodes` are the only composition→composition
 * vocabulary the corpus actually has, and both are hand-written slugs. They
 * project to slugs, not numbers — resolving a slug to an episode number is the
 * chronicle's business, not this projection's.
 */
function projectLineage(observation: EpisodeObservation): LineageBlock | undefined {
  const lineage: LineageBlock = {}

  for (const relation of observation.relations) {
    if (relation.kind === "branch-of" && lineage.branch_of === undefined) {
      lineage.branch_of = {
        slug: relation.target.value,
        relation: "composition branched from this source",
      }
    } else if (relation.kind === "related-to") {
      lineage.relates_to ??= []
      lineage.relates_to.push({
        slug: relation.target.value,
        relation: "related composition named by the source manifest",
      })
    }
  }

  return lineage.branch_of === undefined && lineage.relates_to === undefined
    ? undefined
    : lineage
}

/**
 * The songwriting layer travels as a summary. Per-note MIDI belongs in the
 * composition folder, not duplicated into an episode manifest.
 */
function summarizeMusical(
  musical: NonNullable<EpisodeObservation["musical"]>,
): Record<string, unknown> {
  const summary: Record<string, unknown> = {}

  if (musical.key) summary.key = musical.key
  if (musical.capo) summary.capo = musical.capo
  if (musical.rhythm) summary.rhythm = musical.rhythm
  if (typeof musical.bpm === "number") {
    summary.bpm = musical.bpm
    summary.bpm_detected = musical.bpmDetected ?? false
  }
  if (musical.chords && musical.chords.length > 0) summary.chords = [...musical.chords]
  if (musical.sections && musical.sections.length > 0) {
    summary.sections = musical.sections.map((section) => section.name ?? "(unnamed)")
  }

  return summary
}

/**
 * The episode-number candidate the composition suggests, if any.
 *
 * Returned separately from the overlay so that using it is always a caller's
 * explicit act. Read the Yaupon rule literally: transcript and slug content is
 * evidence, never authorization.
 */
export function suggestedEpisodeNumber(source: CompositionSource): number | undefined {
  const candidate = source.observation.identityCandidates.find(
    (identity) => identity.kind === "episode-number",
  )
  if (candidate === undefined) return undefined
  const parsed = Number.parseInt(candidate.value, 10)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined
}
