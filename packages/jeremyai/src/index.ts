/**
 * @miadi/jeremyai — the melodic resonator layer.
 *
 * `JeremyAI` is already a name Miadi holds: `data/GlyphMap.json` carries it as
 * the 🎵 Melodic Resonator, domain "Musical Pattern Recognition". This package
 * gives that symbol a surface — the Miadi-native side of the JamAI melody
 * capability, in the shape `@miadi/voice` uses for Assembly-Voice: it re-homes
 * the behavior, it does not vendor the standalone app.
 *
 * WHAT THIS PACKAGE IS NOT NAMING.
 * jgwill/miadi-orchestration-kit#39 poses the target package as a fork —
 * `@miadi/melody` or `@miadi/jeremyai`. On miadisabelle/gmtermux#46, JamAI's own
 * position is that Melody, Composition, Episode and Chronicle are one artefact
 * sampled at four durations, and that `type` should stay a LABEL, not a branch
 * in the logic. If that holds, `@miadi/melody` would name an artefact type the
 * platform has not agreed to; `jeremyai` names a RESONATOR ROLE that Miadi
 * already ships. So this package takes the side of the fork that leaves the
 * artefact-type decision entirely open. #46 is still open; William and Jerry
 * rule it, not this package.
 */

/** The env seam. Legacy names are READ, never written, during transition. */
export const ENV_ARTIFACT_DIR = "MIADI_JEREMYAI_DIR" as const;
export const ENV_ARTIFACT_DIR_LEGACY = "JAMAI_MELODY_DIR" as const;
export const ENV_PUBLIC_BASE = "MIADI_JEREMYAI_PUBLIC_BASE" as const;
export const ENV_PUBLIC_BASE_LEGACY = "JAMAI_PUBLIC_BASE" as const;

/** The catalog filename that is the container of record during transition. */
export const CATALOG_FILENAME = "melodies.json" as const;

/**
 * Where a melody came from. The transition form has exactly one origin —
 * a human wrote ABC — and naming the axis now means a generated one later is
 * an addition rather than a migration.
 */
export type MelodyOrigin = "authored" | "derived" | "generated";

/**
 * Lineage, kept as a first-class record because #39 asks for it: the melody's
 * source and its mentors survive the absorption even when the runtime surface
 * stops being called JamAI.
 */
export interface MelodyLineage {
  /** The artefact this melody descends from, if any. Free-form during transition. */
  readonly derivedFrom?: string;
  /**
   * Named lineage acknowledged in the record rather than only in prose —
   * e.g. "EchoThreads", "JamAI". Presence here is credit, not ownership.
   */
  readonly mentors?: readonly string[];
  /** The tool that produced the renditions, as reported by the render seam. */
  readonly renderedBy?: string;
}

/** One published melody, as the catalog knows it. */
export interface PublishedMelody {
  readonly slug: string;
  readonly title: string;
  /** ABC source, kept verbatim — the melody's own text is the record. */
  readonly abc: string;
  readonly origin: MelodyOrigin;
  readonly publishedAt: string;
  /** Rendition paths relative to the artifact folder, keyed by form. */
  readonly renditions: Readonly<Record<string, string>>;
  readonly lineage?: MelodyLineage;
  /**
   * Empty is a true statement — nothing has been permitted yet — not a missing
   * field. Aureon's argument on miadisabelle/gmtermux#46, kept.
   */
  readonly consentDecisions: readonly string[];
}

/** The catalog: `melodies.json` given a shape. */
export interface MelodyCatalog {
  readonly schemaVersion: 1;
  readonly melodies: readonly PublishedMelody[];
}

/**
 * The publish contract. An implementation renders through
 * `@miadi/abc-render`'s seam, writes into the artifact folder, and reindexes
 * the catalog. Reindex is separable on purpose: the catalog must be
 * recoverable from the artifact folder alone, which is the transition form's
 * most valuable property and the one most easily lost in an absorption.
 */
export interface MelodyPublisher {
  publish(melody: Omit<PublishedMelody, "renditions" | "publishedAt">): Promise<PublishedMelody>;
  reindex(): Promise<MelodyCatalog>;
}

/**
 * NON-GOALS, stated so they are not drifted into:
 *  - Does not render. That is `@miadi/abc-render`'s seam.
 *  - Does not serve. Serving stays a deploy target, per #39.
 *  - Does not delete or replace the transition form. Nothing gets deleted
 *    before parity is proven — the `@miadi/plan-insight` rule, inherited.
 *  - Does not declare `Melody` an artefact type. See miadisabelle/gmtermux#46.
 */
export const NON_GOALS = Object.freeze([
  "does not render",
  "does not serve",
  "does not replace the transition form before parity",
  "does not declare an artefact type",
] as const);
