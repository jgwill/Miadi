// What the crossing could not carry.
//
// The report is the point of this package, not its error log. Two models that
// cut narrative differently cannot round-trip without loss, and a bridge that
// hid the loss would have quietly collapsed one model into the other. Every
// `project` and every `read` returns one, and an empty report would be the
// surprising result.

export type CrossingDirection = 'narrative_to_belt' | 'belt_to_narrative'

export type CrossingKind =
  /** The receiving model has nowhere to put this at all. */
  | 'no_counterpart'
  /** A closed vocabulary met an open registry, or the reverse. */
  | 'closed_met_open'
  /** Several readings were kept, with none promoted to the true one. */
  | 'plurality_preserved'
  /** Sequence became position: an order is now offered rather than imposed. */
  | 'order_relaxed'
  /** Something that cannot be derived and has to be written by a person. */
  | 'authoring_required'

export interface CrossingNote {
  kind: CrossingKind
  /** The thing the note is about, in the source model's own terms. */
  subject: string
  /** How many of them, where counting means something. */
  count?: number
  message: string
}

export interface CrossingReport {
  direction: CrossingDirection
  notes: CrossingNote[]
}

/** Notes of one kind, for a surface that groups them. */
export function notesOfKind(report: CrossingReport, kind: CrossingKind): CrossingNote[] {
  return report.notes.filter((note) => note.kind === kind)
}

/**
 * Whether the crossing needs a person before the result means anything.
 *
 * A belt whose notation and category were both defaulted is structurally valid
 * and says nothing yet. This is the difference between "it worked" and "it is
 * finished", and a consumer that does not draw it will present blank ground as
 * though it were a weave.
 */
export function needsAuthoring(report: CrossingReport): boolean {
  return report.notes.some((note) => note.kind === 'authoring_required')
}
