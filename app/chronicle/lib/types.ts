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
}
