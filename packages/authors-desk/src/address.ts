/**
 * The address layer the desk cites with. Parsing belongs to
 * `@miadi/inquiry-weave/references` (pure: no fs, no fetch), so a citation the
 * desk accepts is one the chronicle's open door resolves. This file only
 * chooses among those parsers and reads a compaction checkpoint layer.
 */

import {
  parseArtefactUri,
  parseFoundationUri,
  parseMiadiChronicleUri,
  parseRiseUri,
  parseWheelRefUri,
} from "@miadi/inquiry-weave/references"

export type CitationKind =
  | "chronicle"
  | "review"
  | "tracing"
  | "notebook"
  | "prototype"
  | "pde"
  | "ceremony"
  | "circle"
  | "foundation"
  | "rise"

export interface ParsedCitation {
  kind: CitationKind
  /** The canonical spelling of the address, as the parser gives it. */
  canonical: string
  /** For a tracing address: its domain (ceremony, creative, eng, …). */
  tracingDomain?: string
}

/** Parse a Backstage address, or null when it is not one (an https URL, a bare id, free text). */
export function parseCitationAddress(address: string): ParsedCitation | null {
  if (typeof address !== "string" || address.trim() !== address || address === "") return null
  const chronicle = parseMiadiChronicleUri(address)
  if (chronicle) return { kind: "chronicle", canonical: chronicle.canonical }
  const artefact = parseArtefactUri(address)
  if (artefact) {
    const parsed: ParsedCitation = { kind: artefact.kind, canonical: artefact.canonical }
    if (artefact.tracing) parsed.tracingDomain = artefact.tracing.domain
    return parsed
  }
  const wheel = parseWheelRefUri(address)
  if (wheel) return { kind: wheel.kind, canonical: wheel.canonical }
  const foundation = parseFoundationUri(address)
  if (foundation) return { kind: "foundation", canonical: foundation.canonical }
  const rise = parseRiseUri(address)
  if (rise) return { kind: "rise", canonical: rise.canonical }
  return null
}

/** The three layers a compaction checkpoint writes (Episode 558's protocol, miadisabelle/Etuaptmumk-RSM#272). */
export const CHECKPOINT_LAYERS = {
  "human-abstract.md": "human-abstract",
  "terminology-ledger.md": "terminology-ledger",
  "machine-handoff.yaml": "machine-handoff",
} as const

export type CheckpointLayer = (typeof CHECKPOINT_LAYERS)[keyof typeof CHECKPOINT_LAYERS]

export interface CheckpointPointer {
  /** The episode segment as written (`557`). */
  episode: string
  /** The checkpoint folder (`checkpoint-261015-01`). A checkpoint is never overwritten; the next one gets a new id. */
  checkpoint: string
  /** The layer file, or null when the address names the checkpoint folder or a file that is not one of the three layers. */
  layer: CheckpointLayer | null
  /** The file segment when it is not a known layer. */
  file?: string
  /** A claim id, term or heading inside the layer (`#story-level`). */
  anchor?: string
}

/**
 * Read a `miadi-chronicle:<episode>/compaction/<checkpoint>[/<layer>][#anchor]`
 * address. Null when the address does not point into a compaction checkpoint.
 */
export function checkpointPointer(address: string): CheckpointPointer | null {
  const parsed = parseMiadiChronicleUri(address)
  if (!parsed) return null
  // Since inquiry-weave 0.17.8, `compaction` is a reserved artifact segment
  // (SPEC §12) and the parser names the checkpoint and layer itself.
  if (parsed.artifact !== "compaction" || !parsed.artifactName) return null
  const [checkpoint, file] = parsed.artifactName.split("/")
  const pointer: CheckpointPointer = { episode: parsed.episodeSegments.join("/"), checkpoint: checkpoint!, layer: null }
  if (file !== undefined) {
    const layer = (CHECKPOINT_LAYERS as Record<string, CheckpointLayer>)[file]
    if (layer) pointer.layer = layer
    else pointer.file = file
  }
  if (parsed.fragment) pointer.anchor = parsed.fragment
  return pointer
}
