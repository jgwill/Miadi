import { anchorsInFieldOrder } from '@miadi/wampum-narrative-engine'
import type { Belt } from '@miadi/wampum-narrative-engine'
import type { CrossingNote, CrossingReport } from './crossing.js'

/**
 * A beat as it comes back off a belt. Deliberately not a `Storybeat`: the belt
 * has no appreciation, no narrative function and no tones, and returning a
 * `Storybeat` shape would invite a caller to save this over a real one and lose
 * everything the belt never held.
 */
export interface ReadBeat {
  id: string
  /** Assigned from field order. The belt did not carry one. */
  sequence: number
  summary: string
  /** Every reading of the anchor, none promoted. */
  readings: Array<{ perspectiveId: string; reading: string }>
}

export interface ReadResult {
  beats: ReadBeat[]
  crossing: CrossingReport
}

/**
 * Fold a belt back toward the linear model.
 *
 * `sequence` here is manufactured by reading across and down. The belt did not
 * carry an order, so this is the bridge inventing one to satisfy a model that
 * requires it — which is exactly the sort of thing the crossing report exists to
 * confess, and it is reported every time.
 */
export function readBelt(belt: Belt): ReadResult {
  const ordered = anchorsInFieldOrder(belt)
  const notes: CrossingNote[] = []

  const beats: ReadBeat[] = ordered.map((anchor, index) => ({
    id: anchor.id,
    sequence: index + 1,
    summary: anchor.title,
    readings: Object.entries(anchor.readings ?? {}).map(([perspectiveId, reading]) => ({
      perspectiveId,
      reading,
    })),
  }))

  if (beats.length > 0) {
    notes.push({
      kind: 'order_relaxed',
      subject: 'anchors',
      count: beats.length,
      message: `a belt carries no sequence; 1-${beats.length} was assigned by reading across then down, and is this bridge's invention rather than the belt's claim`,
    })
  }

  const readingCount = beats.reduce((total, beat) => total + beat.readings.length, 0)
  if (readingCount > 0) {
    notes.push({
      kind: 'plurality_preserved',
      subject: 'anchor.readings',
      count: readingCount,
      message: `${readingCount} readings across ${beats.length} anchors are kept as alternates; a narrative has one summary per beat and none of these was promoted to it`,
    })
  }

  notes.push({
    kind: 'no_counterpart',
    subject: 'notation',
    message: `the ${belt.notation.rows} x ${belt.notation.columns} field has no home in a narrative and is dropped by this crossing`,
  })

  if (belt.commitment) {
    notes.push({
      kind: 'no_counterpart',
      subject: 'commitment',
      message: `the commitment log (${belt.commitment.status}, ${belt.commitment.signatories.length} signatories) has no narrative counterpart; a record that lapses unless re-affirmed cannot be expressed in a store where everything is true until edited`,
    })
  }

  if (belt.custodianship) {
    notes.push({
      kind: 'no_counterpart',
      subject: 'custodianship',
      message: 'custodianship has no narrative counterpart; it must travel by another route rather than be dropped silently',
    })
  }

  return { beats, crossing: { direction: 'belt_to_narrative', notes } }
}
