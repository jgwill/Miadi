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
  | "work"

/** How a scholarly work outside the chronicle is named: by its persistent identifier, a DOI or an ISBN. */
export type WorkScheme = "doi" | "isbn"

export interface ParsedCitation {
  kind: CitationKind
  /** The canonical spelling of the address, as the parser gives it. */
  canonical: string
  /** For a tracing address: its domain (ceremony, creative, eng, …). */
  tracingDomain?: string
  /** For a work: the identifier it is cited by (`10.1080/…`, `9781552662816`). */
  work?: { scheme: WorkScheme; id: string }
}

function isbnHolds(digits: string): boolean {
  if (/^\d{9}[\dX]$/.test(digits)) {
    const sum = [...digits].reduce((acc, c, i) => acc + (c === "X" ? 10 : Number(c)) * (10 - i), 0)
    return sum % 11 === 0
  }
  if (/^97[89]\d{10}$/.test(digits)) {
    const sum = [...digits].reduce((acc, c, i) => acc + Number(c) * (i % 2 === 0 ? 1 : 3), 0)
    return sum % 10 === 0
  }
  return false
}

/**
 * A scholarly work outside the chronicle, cited by its persistent identifier
 * (academic writing at the desk, Episode 560 PT4): `doi:10.…` (or its
 * https://doi.org/ link) or `isbn:` with a valid check digit. Any other URL
 * stays refused, as the three builds' review decided (a Codex build cited
 * https links). Like every citation it is an address: the work's words are
 * never copied onto the desk.
 */
export function parseWorkIdentifier(address: string): ParsedCitation | null {
  const doi = /^doi:(10\.\d{4,9}\/\S+)$/i.exec(address) ?? /^https:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/\S+)$/i.exec(address)
  if (doi) return { kind: "work", canonical: `doi:${doi[1]}`, work: { scheme: "doi", id: doi[1]! } }
  const isbn = /^isbn:\s*([0-9Xx-]{10,17})$/i.exec(address)
  if (isbn) {
    const digits = isbn[1]!.replace(/-/g, "").toUpperCase()
    return isbnHolds(digits) ? { kind: "work", canonical: `isbn:${digits}`, work: { scheme: "isbn", id: digits } } : null
  }
  return null
}

/** Parse a citation address, or null when it is not one (an https URL other than a DOI link, a bare id, free text). */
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
  return parseWorkIdentifier(address)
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
