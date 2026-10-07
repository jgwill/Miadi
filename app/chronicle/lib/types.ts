/**
 * Serializable view models for the Chronicle surface (jgwill/Miadi#506).
 *
 * The catalog is read on the server (`buildChronicleCatalog`), enriched with
 * view-layer inference, and handed to client components as plain objects — no
 * functions cross the boundary, so every field here is JSON-serializable.
 */

import type { DirectionKey, ArcKey } from "./theme"

/** One resolved lineage edge, already pointed at a real folder route when known. */
export interface ChronicleRelationView {
  kind: string
  /** Human label for the edge, e.g. "continues from". */
  label: string
  /** The raw target descriptor (episode number / slug / title / path). */
  targetValue: string
  /** Folder name of the target when resolvable in the catalog, else undefined. */
  targetName?: string
  /** Target episode title when resolvable. */
  targetTitle?: string
  /** Why the two episodes are related, as `episode.yaml` records it (`relation:`). jgwill/Miadi#702. */
  text?: string
}

/** One published book form of an episode, as the surface links it. */
export interface BookFormView {
  /** Stable manifest id, `story:<name>`. */
  storyId: string
  /** Route-safe id — what a URL carries. Never a path. */
  slug: string
  /** The shelf basename, shown as provenance only. */
  name: string
  title: string
  kind: "html" | "directory" | "other"
  episodeNumber?: number
  /** Where a reader enters. Absent for a companion (a directory is not a page). */
  href?: string
}

/** An episode's book forms, with multiplicity already resolved. */
export interface EpisodeBooksView {
  /** The one entry a reader enters. Absent when the episode carries only companions. */
  primary?: BookFormView
  /** Every other enterable spelling — shown, never hidden. */
  alternates: BookFormView[]
  /** Directory / non-page entries that travel with the book. */
  companions: BookFormView[]
  /** How many entries are enterable. */
  count: number
}

/** An enriched catalog entry — the unit every view renders. */
export interface ChronicleEntryView {
  name: string
  nodeId: string
  number?: number
  numStr: string
  slug?: string
  date?: string
  dateShort: string
  title: string
  status?: string
  type?: string
  structured: boolean
  hasAudioHint: boolean
  direction: DirectionKey
  theme: string
  arc: ArcKey
  relations: ChronicleRelationView[]
  /**
   * The episode's published book form(s), attached by `linkStoryForms` and
   * resolved by `selectBookForms`. Absent when the shelf holds nothing for this
   * episode — an episode without a book shows nothing new.
   */
  books?: EpisodeBooksView
  /** The cover's address, when `episode.yaml` names one (jgwill/Miadi#743). */
  cover?: string
}
