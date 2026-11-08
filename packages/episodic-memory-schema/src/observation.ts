/**
 * Compatibility-first observations of heterogeneous episode sources.
 *
 * An observation describes source material without requiring it to satisfy the
 * authored EpisodicMemory schema. Consumers can inspect the diagnostics and
 * decide whether a later, explicit projection is appropriate.
 */

export type EpisodeSourceZone =
  | "composition-intake"
  | "chronicle"
  | "runtime-projection"

export type EpisodeSourceFormat =
  | "composition-json"
  | "episode-yaml"
  | "directory-inferred"
  | "episodic-memory"
  /** `capture.json` — one capture bundle inside an episode vessel. */
  | "episode-capture"

export interface SourceDocumentRef {
  format: EpisodeSourceFormat
  relativePath: string
}

export interface EpisodeIdentityCandidate {
  kind: "episode-number" | "slug" | "title" | "path"
  value: string
}

/**
 * The kinds, as a value rather than only as a type.
 *
 * A TypeScript union vanishes at compile time. The device side of this contract
 * — `gmtermux`'s recorder — is plain JavaScript, so a union it cannot import is
 * a contract it cannot check: a misspelled `"capture"` reaches the manifest and
 * is indistinguishable from an absence. Every axis below is therefore published
 * as a frozen array with its type derived FROM the array, so the value and the
 * type cannot drift apart the way two hand-kept copies would.
 */
export const ARTIFACT_KINDS = Object.freeze([
  "audio",
  "transcript",
  "image",
  "text",
  "midi",
  "video",
  "other",
] as const)

export type ArtifactKind = (typeof ARTIFACT_KINDS)[number]

/** Narrows an unvalidated string to {@link ArtifactKind}. */
export function isArtifactKind(value: unknown): value is ArtifactKind {
  return typeof value === "string" && (ARTIFACT_KINDS as readonly string[]).includes(value)
}

/**
 * How an artifact came to exist — the axis that says what you must never lose.
 *
 * `captured` is unrepeatable: a device, an instant, one chance. A take that is
 * deleted is gone, because the moment it recorded will not happen twice.
 * `derived` is regenerable from something else that is still held — a
 * transcript, a rendered mix, a thumbnail. `authored` was WRITTEN rather than
 * captured or generated — composed here by a person or an agent, or written
 * elsewhere and brought in: an `.abc` melody, a downloaded deep-search markdown,
 * an imported doc.
 *
 * The "brought in" half used to be the whole definition, and that was too narrow
 * in the direction that mattered most. Composing a melody in this repository
 * produces a file that is not `captured` (no device, no instant) and not
 * `derived` (made from no other artifact) — so under the old wording the very
 * thing this platform exists to make had no origin it could honestly claim.
 * Found 2026-07-31 by writing one.
 *
 * Flattening these three loses the only property that distinguishes an
 * irreplaceable recording from a file that can be rebuilt on demand.
 */
export const ARTIFACT_ORIGINS = Object.freeze(["captured", "derived", "authored"] as const)

export type ArtifactOrigin = (typeof ARTIFACT_ORIGINS)[number]

/**
 * Narrows an unvalidated string to {@link ArtifactOrigin}.
 *
 * This is the guard that matters most: `origin` is the only field saying what
 * must never be lost, and a value that fails this check must be treated as
 * unknown — never defaulted to `"derived"`, which would mark an unrepeatable
 * take as regenerable.
 */
export function isArtifactOrigin(value: unknown): value is ArtifactOrigin {
  return typeof value === "string" && (ARTIFACT_ORIGINS as readonly string[]).includes(value)
}

/**
 * What a capture records about itself, per `gmtermux/rispecs/composition-recorder/recording.spec.md`:
 * "the filename, the instants it started and stopped, its duration in seconds,
 * its size, and the device that made it."
 *
 * An audio take is the sharpest case of this shape, not its only one — a camera
 * roll, a film take, and a live MIDI performance are all a device, an instant,
 * and one chance. Nothing here is specific to audio.
 *
 * Every field is optional because provenance is observed, not demanded. A take
 * whose device is unknown is still a take; an absent field is an absence, not
 * an error, and must not be filled in with a guess.
 */
export interface CaptureProvenance {
  /** The device that made the capture, as it named itself. */
  device?: string
  /** ISO 8601 instant the capture began. */
  startedAt?: string
  /** ISO 8601 instant the capture finished. */
  stoppedAt?: string
  /** Duration of the finished take. Segments joined by a pause are one duration. */
  durationSeconds?: number
  /** Size of the finished file in bytes. */
  bytes?: number
}

/**
 * What may be rebuilt, and what may never be.
 *
 * THREE states, never a boolean, and the third one is the point. `unknown` is
 * what an artifact with no recorded `origin` must report — the *provenance
 * incomplete* state. A boolean forces that case into one bucket or the other,
 * and whichever way it falls it lies: `false` refuses to clean up things that
 * are fine, and `true` marks an unrepeatable take as safe to delete. Absence of
 * evidence is its own answer here and has to survive being read.
 */
export const ARTIFACT_REPLACEABILITY = Object.freeze([
  "irreplaceable",
  "regenerable",
  "unknown",
] as const)

export type ArtifactReplaceability = (typeof ARTIFACT_REPLACEABILITY)[number]

/**
 * Whether one LEAF may be rebuilt. Pure and local — it reads the artifact it is
 * given and performs no walk.
 *
 * - `captured` is irreplaceable, always. A device, an instant, one chance.
 * - `authored` is irreplaceable UNLESS it names a `sourceArtifact` — an authored
 *   file that was brought in from something still held can be brought in again;
 *   one composed here cannot.
 * - `derived` is regenerable, which is the whole meaning of the word.
 * - Absent origin is `unknown`. Never guess it from the file extension.
 *
 * Written 2026-07-31 after composing a melody exposed the hole. The rule this
 * platform had adopted — "a set is unrepeatable exactly when it transitively
 * contains a `captured` leaf" — walks a melody folder, finds an `.abc` and its
 * renders, counts zero captured leaves, and reports the set safe to regenerate.
 * The `.abc` is the only thing in it that cannot be remade. The rule was right
 * about recordings and exactly wrong about the composed work this exists for.
 *
 * ## Why a set is refused here rather than answered
 *
 * 0.6.2 typed the parameter `Pick<ArtifactReference, "origin" | "sourceArtifact">`,
 * which an {@link ArtifactSet} satisfies structurally — a set carries `origin`
 * too. A film folder whose manifest said `origin: "derived"` therefore returned
 * `regenerable` without a single member being looked at, and that answer is what
 * authorises deleting a directory holding the only copy of a melody. A set's
 * answer needs a walk; this function does not walk, so it must not answer.
 *
 * Two layers refuse it, because neither alone is enough:
 *
 * 1. **The type.** `kind` is required and must be an {@link ArtifactKind}, and
 *    `members` is forbidden. `ArtifactSet` declares `kind?: ArtifactSetKind` and
 *    a required `members: string[]`, so it fits neither clause.
 *    **This is partial and must be read as partial:** `"other"` belongs to BOTH
 *    `ARTIFACT_KINDS` and `ARTIFACT_SET_KINDS`, so a hand-written literal of
 *    `{ kind: "other", origin }` carrying no `members` field is indistinguishable
 *    from a leaf and still passes. The overlap is deliberate elsewhere and is not
 *    worth breaking to close this hole.
 * 2. **The runtime.** A TypeScript type vanishes at the compile step, and the
 *    consumer this contract exists for reads plain JavaScript — the whole lesson
 *    of 0.6.1. So a value carrying a `members` array is answered `unknown`:
 *    provenance not established, because no walk happened. `unknown` is the
 *    honest state here for the same reason it exists at all.
 *
 * A caller holding a resolver may compose a set's answer from its members' leaf
 * answers — `irreplaceable` dominates, then `unknown`, and only an all-
 * `regenerable` set is `regenerable`. That walk is deliberately NOT exported:
 * it needs an id-to-artifact resolver this observation-only package cannot
 * supply, and until it can, an exported name would promise more than it does.
 */
export function artifactReplaceability(
  artifact: Pick<ArtifactReference, "kind" | "origin" | "sourceArtifact"> & {
    members?: never
  },
): ArtifactReplaceability {
  // The type is gone by now. A JavaScript caller can still hand us a set, and
  // the leaf answer for a set is the one that gets a folder deleted.
  if (Array.isArray((artifact as { members?: unknown }).members)) return "unknown"

  switch (artifact.origin) {
    case "captured":
      return "irreplaceable"
    case "derived":
      return "regenerable"
    case "authored":
      return artifact.sourceArtifact ? "regenerable" : "irreplaceable"
    default:
      return "unknown"
  }
}

export interface ArtifactReference {
  id: string
  kind: ArtifactKind
  relativePath: string
  label?: string
  /**
   * The derived-from pointer: the artifact this one was made from. This is the
   * `origin: "derived"` lineage edge — a transcript points at the audio it was
   * transcribed from, a mixdown at its session. Absent on a `captured` artifact,
   * which was made from a moment rather than from another artifact.
   */
  sourceArtifact?: string
  /**
   * How this artifact came to exist. Absent means unknown — an absence, not an
   * error. Sources predating this field say nothing about origin, and a reader
   * must not infer one from the file extension.
   */
  origin?: ArtifactOrigin
  /**
   * Capture provenance, meaningful when `origin` is `"captured"`. Absent on a
   * derived or authored artifact, and absent on a capture whose source document
   * never recorded it.
   */
  capture?: CaptureProvenance
  metadata: Record<string, unknown>
}

/**
 * What a set gathers.
 *
 * Composition, Episode, Melody, Scene and Film are siblings at the same level —
 * none is an extension of another, and none is a special case of a recording.
 * `inquiry` is the IAIP folder. Absent means the gathering was observed without
 * being classified — an absence, not an error — and `other` is a set whose
 * source named a kind this list does not carry yet.
 *
 * `scene` was added 2026-07-31 from William's own sentence: *"Inside of one of
 * my film, there are scenes. And inside of a scene, there is a musical
 * composition. And inside of musical composition, there are multiple melodies.
 * And all of that could be related to an artifact that we captured on the land,
 * or can come from that."* Scene sits between `film` and `composition` in that
 * hierarchy — a film gathers scenes, a scene gathers compositions.
 *
 * The ORDER of this array carries none of that. It is accretion order, and the
 * hierarchy lives in the membership edges (`ArtifactRelation`) where it can
 * differ per film. Reading containment out of this array's index would be
 * reading a fact that was never written.
 */
export const ARTIFACT_SET_KINDS = Object.freeze([
  "inquiry",
  "composition",
  "scene",
  "episode",
  "melody",
  "film",
  "other",
] as const)

export type ArtifactSetKind = (typeof ARTIFACT_SET_KINDS)[number]

/** Narrows an unvalidated string to {@link ArtifactSetKind}. */
export function isArtifactSetKind(value: unknown): value is ArtifactSetKind {
  return typeof value === "string" && (ARTIFACT_SET_KINDS as readonly string[]).includes(value)
}

/**
 * A directory that gathers artifacts and carries its own identity.
 *
 * A set is the same concept as a leaf artifact at a larger scale: an IAIP
 * inquiry folder (`ep<NNN>-<slug>-<YYMMDD>-<uuid>`), a composition folder, a
 * melody, and a film are all sets — things you can point at, relate, and lose.
 * Nothing here is shaped around audio; a film set is not a recording with extra
 * fields, it is a peer.
 *
 * Members are held as artifact ids rather than inlined references, so a set can
 * name an artifact that a different document observed — and so a set can hold
 * another set, ids being uniform across both scales.
 *
 * Observation only: nothing here scans a filesystem to discover members.
 */
export interface ArtifactSet {
  id: string
  /** Directory name as it appears on disk — the inquiry vessel's own name. */
  name: string
  /** Short stable name when the directory name is not itself one. */
  slug?: string
  /** Path to the directory, relative to the observed root. */
  relativePath: string
  kind?: ArtifactSetKind
  /** How the gathering came to exist; same axis and same absence rule as a leaf. */
  origin?: ArtifactOrigin
  /**
   * The came-from pointer for the SET, same name and same semantics as on
   * {@link ArtifactReference}: the artifact this gathering was made from.
   *
   * This is what lets a scene say it came from a take captured on the land, and
   * a melody set say it came from the recording someone sang into a phone —
   * William's *"can come from that"*. Without it the origin of a gathering could
   * only be inferred by guessing at its members, which is exactly the guess this
   * package refuses to make.
   *
   * It describes how the SET came to be, and never its members — the same rule
   * `origin` already follows here, where a set's `origin` describes its own
   * manifest and says nothing about what is inside it. A scene derived from a
   * take may hold members that were authored, and neither field contradicts the
   * other. Anything that needs the members' answer must walk them.
   */
  sourceArtifact?: string
  label?: string
  /**
   * Artifact ids gathered here. An empty array is meaningful: `scaffoldVessel`
   * creates a named, empty inquiry directory on purpose, and that emptiness is
   * the state of the inquiry, not missing data.
   *
   * Order carries no guarantee. Nothing may read sequence, priority or time out
   * of this array's index — `observeEpisodeDirectory` re-sorts entries lexically,
   * so a document's own order does not survive the round trip. Where order is
   * meant, it is stated: `SegmentDescriptor` carries an explicit `order: number`
   * precisely so it does not depend on position.
   */
  members: string[]
  metadata: Record<string, unknown>
}

export type EpisodeRelationKind = "related-to" | "branch-of" | "continues-from"

export interface EpisodeRelation {
  id: string
  kind: EpisodeRelationKind
  target: EpisodeIdentityCandidate
  metadata?: Record<string, unknown>
}

/**
 * Membership direction. Both are carried because a source document states one
 * or the other, and observation does not invent the inverse it did not read.
 */
export const ARTIFACT_RELATION_KINDS = Object.freeze(["member-of", "gathers"] as const)

export type ArtifactRelationKind = (typeof ARTIFACT_RELATION_KINDS)[number]

/** Narrows an unvalidated string to {@link ArtifactRelationKind}. */
export function isArtifactRelationKind(value: unknown): value is ArtifactRelationKind {
  return typeof value === "string" && (ARTIFACT_RELATION_KINDS as readonly string[]).includes(value)
}

/**
 * What can sit on the container end of a membership edge. Composition, Episode,
 * Melody, Scene and Film are named at the same level because they are peers
 * under one root; `artifact-set` covers a gathering whose kind is unclassified,
 * and `artifact` lets a set be a member of another set.
 *
 * `scene` is named here for the same reason the others are: without it, the edge
 * that puts a composition inside a scene degrades to `artifact-set`, and a
 * reader can no longer tell a scene from any other unclassified gathering — the
 * one relation in William's hierarchy that would have been lost silently.
 */
export const ARTIFACT_RELATION_TARGET_KINDS = Object.freeze([
  "episode",
  "composition",
  "scene",
  "melody",
  "film",
  "artifact-set",
  "artifact",
] as const)

export type ArtifactRelationTargetKind = (typeof ARTIFACT_RELATION_TARGET_KINDS)[number]

/** Narrows an unvalidated string to {@link ArtifactRelationTargetKind}. */
export function isArtifactRelationTargetKind(
  value: unknown,
): value is ArtifactRelationTargetKind {
  return (
    typeof value === "string" &&
    (ARTIFACT_RELATION_TARGET_KINDS as readonly string[]).includes(value)
  )
}

/**
 * The other end of a membership edge.
 *
 * `id` is present when the target is already an observed artifact, set, or node;
 * `identity` carries an unresolved episode candidate instead. Both may be
 * absent-but-one: a target naming neither identifies nothing, which callers
 * should diagnose rather than store.
 */
export interface ArtifactRelationTarget {
  kind: ArtifactRelationTargetKind
  id?: string
  identity?: EpisodeIdentityCandidate
}

/**
 * An artifact ↔ container edge, which `EpisodeRelation` cannot express: that
 * relation targets an episode identity from an episode, so it has no way to say
 * "this recording belongs to that composition".
 *
 * A pure observation concern — reading an edge a source stated. No I/O.
 */
export interface ArtifactRelation {
  id: string
  kind: ArtifactRelationKind
  /** The artifact or artifact-set this edge starts from, by id. */
  artifactId: string
  target: ArtifactRelationTarget
  metadata?: Record<string, unknown>
}

export interface CompatibilityDiagnostic {
  level: "info" | "warning" | "error"
  code: string
  message: string
  path?: string
}

export interface EpisodeSourceMetadata {
  title?: string
  slug?: string
  created?: string
  updated?: string
  notes?: string
  skillSeeds?: string[]
  date?: string
  status?: string
  sessionTitle?: string
  primaryIssue?: string
}

/**
 * One movement of a composition — the song-form unit a musician edits.
 *
 * `chords` is deliberately typed as a union: the current editor writes an
 * array, older manifests and the documented schema write a delimited string.
 * Both are real in the corpus, so neither is normalized away here.
 */
export interface CompositionSection {
  name?: string
  chords?: string[] | string
  bpm?: number
  lyrics?: string
  strum?: string
  /** Per-note MIDI arrays are summarized; the raw array stays in unmappedFields. */
  midi?: { source?: string; noteCount?: number; duration?: number }
  unmappedFields: Record<string, unknown>
}

/**
 * The songwriting layer of a composition manifest.
 *
 * Present only when the source carried musical fields. Absent is meaningful —
 * it distinguishes a hand-authored manifest that never had them from one whose
 * musician left them at defaults.
 */
export interface CompositionMusicalMetadata {
  /** Derived by the writer as the flat union of every section's chords. */
  chords?: string[]
  sections?: CompositionSection[]
  rhythm?: string
  bpm?: number | null
  bpmDetected?: boolean
  key?: string
  capo?: string
}

export interface EpisodeObservation {
  id: string
  zone: EpisodeSourceZone
  sourceDocuments: SourceDocumentRef[]
  identityCandidates: EpisodeIdentityCandidate[]
  sourceMetadata: EpisodeSourceMetadata
  artifacts: ArtifactReference[]
  relations: EpisodeRelation[]
  /**
   * Sets observed in the source. Absent means the source named no gathering —
   * an absence, not an empty result. The adapters in this package do not infer
   * sets from directory shape, so today only callers supply these.
   */
  artifactSets?: ArtifactSet[]
  /**
   * Membership edges the source stated. Absent means none were stated; it is
   * never a claim that an artifact belongs nowhere.
   */
  artifactRelations?: ArtifactRelation[]
  diagnostics: CompatibilityDiagnostic[]
  /** Present only for sources carrying musical metadata. */
  musical?: CompositionMusicalMetadata
  /** Source fields that were preserved but not structurally projected. */
  unmappedFields: Record<string, unknown>
}

export interface ObserveCompositionManifestOptions {
  relativePath: string
  zone?: "composition-intake"
}

export interface ObserveEpisodeCaptureOptions {
  /** Path to the `capture.json`, relative to the episode directory. */
  relativePath: string
  zone?: "chronicle"
}

export interface ObserveEpisodeYamlManifestOptions {
  relativePath: string
  zone?: "chronicle"
}

export interface EpisodeDirectoryEntry {
  relativePath: string
  type?: "file" | "directory"
  size?: number
  modifiedAt?: string
}

export interface EpisodeDirectorySnapshot {
  entries: readonly (string | EpisodeDirectoryEntry)[]
}

export interface ObserveEpisodeDirectoryOptions {
  relativePath: string
  zone?: "chronicle"
}
