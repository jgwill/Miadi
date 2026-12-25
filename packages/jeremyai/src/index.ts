/**
 * @miadi/jeremyai — the melodic resonator layer.
 *
 * `JeremyAI` is already a name Miadi holds: `data/GlyphMap.json` carries it as
 * the 🎵 Melodic Resonator, domain "Musical Pattern Recognition". This package
 * gives that symbol a surface — the Miadi-native side of the JamAI melody
 * capability, borrowing `@miadi/voice`'s discipline of re-homing behavior rather
 * than vendoring a standalone app.
 *
 * WHAT IT OWNS, AND WHAT IT REFUSES TO OWN AGAIN.
 * `@miadi/ava8@0.3.1` already publishes the `Melody` record, three `MelodyStore`
 * implementations, `melodyFileName`, and ABC→MIDI / ABC→score in-process. This
 * package extends that record rather than minting a second one, and adds only
 * what exists nowhere in orpheus: lineage, consent, renditions, and a publish verb.
 *
 * ON THE CONTESTED VOCABULARY. This package does not decide whether `Melody` is
 * an artefact KIND or a LABEL — that is miadisabelle/gmtermux#46, and William and
 * Jerry rule it. It reuses the `Melody` record orpheus already publishes rather than
 * forking the spelling, so whichever way #46 lands there is one name to move.
 *
 * NOT BROWSER-SAFE, ON PURPOSE. As of 0.2.0 this entry point reaches
 * `node:child_process` and `node:fs` through `./adapter` and `./toolchain`,
 * because the seat it fills IS the process boundary. `@miadi/orpheus-core` stays
 * pure and is tested for it; this package is the opposite half and says so.
 * The contract alone — types, capability edges, the measured diff — remains
 * importable with no node builtin at all through the `./render` subpath.
 */

import type { RenditionFormat } from "./render.js";

export * from "./render.js";
export * from "./errors.js";
export * from "./binaries.js";
export * from "./run.js";
export * from "./soundfont.js";
export * from "./toolchain.js";
export * from "./adapter.js";

/**
 * `@miadi/ava8@0.3.1`'s published melody record, mirrored here STRUCTURALLY —
 * not forked.
 *
 * The real declaration is `@miadi/orpheus/server`'s `Melody` (`packages/orpheus/src/
 * server/store.ts:21`), and `@miadi/orpheus` is a declared dependency of this
 * package for exactly that reason. It is mirrored rather than imported only
 * because orpheus's `dist/` is not built in this tree, and a stub that cannot
 * type-check teaches nothing.
 *
 * THE SWAP, when orpheus is built:
 *   import type { Melody } from "@miadi/orpheus/server";
 * and delete this block. The shape below must stay byte-compatible until then —
 * `MELODY_MIRRORS` records what it is mirroring so the divergence is loud if it
 * ever happens.
 */
export interface Melody {
  name: string;
  abc: string;
  /** ISO-8601. Set on save when the caller does not supply one. */
  updatedAt?: string;
}

/** What `Melody` above is a copy of, and the version it was copied from. */
export const MELODY_MIRRORS = "@miadi/ava8@0.3.1#server.Melody" as const;

/** The env seam. Legacy names are READ, never written, during transition. */
export const ENV_ARTIFACT_DIR = "MIADI_JEREMYAI_DIR" as const;
export const ENV_ARTIFACT_DIR_LEGACY = "JAMAI_MELODY_DIR" as const;
export const ENV_PUBLIC_BASE = "MIADI_JEREMYAI_PUBLIC_BASE" as const;
export const ENV_PUBLIC_BASE_LEGACY = "JAMAI_PUBLIC_BASE" as const;

/**
 * The transition form's catalog filename.
 *
 * NOTE THE DIVERGENCE, rather than discovering it later: `@miadi/orpheus`'s
 * `fileStore` persists one JSON file per melody via `melodyFileName()`, while
 * `Gerico1007/jamai-melody` keeps a single `melodies.json`. Two container-of-record
 * shapes. This constant names the transition form's; which one survives is a
 * migration question the rispec holds, not a fact this file settles.
 */
export const CATALOG_FILENAME = "melodies.json" as const;

export const CATALOG_SCHEMA_VERSION = 1 as const;

/**
 * Who made the notes. Descent is `Lineage.derivedFrom`, not an origin —
 * two members, so this stays a description of authorship rather than a
 * closed taxonomy of artefact kinds.
 */
export type AuthorshipOrigin = "authored" | "generated";

/**
 * Lineage, kept as a first-class record because
 * jgwill/miadi-orchestration-kit#39 asks for it: a melody's source and its
 * mentors survive the absorption even when the runtime surface stops being
 * called JamAI.
 */
export interface Lineage {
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

/**
 * One consent decision.
 *
 * Shaped rather than left as `string[]`, because an under-typed consent record
 * is worse than an absent one: it invites writes that cannot be interpreted
 * later. Sibling of MINO.md §9 — an identifier that cannot distinguish is worse
 * than none. The shape is a proposal; the people it concerns rule it.
 */
export interface ConsentDecision {
  /** Who granted or refused. `owner/repo#n`, a person, or a circle. */
  readonly by: string;
  /** What was permitted — publication, derivation, inclusion in a film. */
  readonly scope: string;
  readonly granted: boolean;
  /** ISO-8601, UTC. */
  readonly at: string;
  /** Where the decision is recorded, e.g. `miadisabelle/gmtermux#46`. */
  readonly recordedAt?: string;
}

/**
 * One entry in the resonator's catalog — `@miadi/orpheus`'s published `Melody`
 * (`name`, `abc`, `updatedAt?`) plus what only this layer carries.
 *
 * `name` is the display title, exactly as orpheus means it. `slug` is derived from
 * it via orpheus's own `melodyFileName()` rather than invented here.
 */
export interface CatalogEntry extends Melody {
  readonly slug: string;
  readonly origin: AuthorshipOrigin;
  /** ISO-8601, UTC. Set by the publisher, never by the caller. */
  readonly publishedAt: string;
  /** Rendition paths relative to the artifact folder, keyed by form. */
  readonly renditions: Readonly<Partial<Record<RenditionFormat, string>>>;
  readonly lineage?: Lineage;
  /**
   * Empty is a true statement — nothing has been permitted yet — not a missing
   * field. Aureon's argument on miadisabelle/gmtermux#46, kept.
   */
  readonly consentDecisions: readonly ConsentDecision[];
}

/** The catalog: the transition form's `melodies.json` given a shape. */
export interface ResonatorCatalog {
  /** Compare against `CATALOG_SCHEMA_VERSION`; a reader may meet a later one. */
  readonly schemaVersion: number;
  readonly melodies: readonly CatalogEntry[];
}

/** What a caller supplies. The publisher fills in renditions and the timestamp. */
export interface CatalogDraft {
  /** Display title. Becomes `Melody.name`. */
  readonly name: string;
  readonly abc: string;
  readonly origin: AuthorshipOrigin;
  readonly lineage?: Lineage;
  /** Omit to publish with none permitted yet — the publisher writes `[]`. */
  readonly consentDecisions?: readonly ConsentDecision[];
}

/**
 * The publish contract. An implementation renders ABC through `@miadi/orpheus`,
 * seams out to `AudioRenderer` for sound, writes into the artifact folder, and
 * reindexes the catalog.
 *
 * Reindex is separable on purpose: the catalog must be recoverable from the
 * artifact folder alone, which is the transition form's most valuable property
 * and the one most easily lost in an absorption.
 */
export interface Resonator {
  publish(draft: CatalogDraft): Promise<CatalogEntry>;
  reindex(): Promise<ResonatorCatalog>;
}

/**
 * NON-GOALS, stated so they are not drifted into:
 *  - Does not render ABC. `@miadi/orpheus-abcjs` already does, in-process.
 *  - Does not serve. Serving stays a deploy target, per #39.
 *  - Does not replace the transition form before parity — the
 *    `@miadi/plan-insight` rule, inherited.
 *  - Does not decide whether `Melody` is an artefact kind or a label.
 */
export const NON_GOALS = Object.freeze([
  "does not render ABC — @miadi/orpheus-abcjs does",
  "does not serve",
  "does not replace the transition form before parity",
  "does not decide the artefact-type question",
] as const);
