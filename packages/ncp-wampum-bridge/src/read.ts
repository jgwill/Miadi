import { anchorsInFieldOrder } from '@miadi/wampum-narrative-engine'
import type { Belt } from '@miadi/wampum-narrative-engine'
import type { CrossingNote, CrossingReport } from './crossing.js'

/**
 * A beat as it comes back off a belt.
 *
 * Deliberately not a `Storybeat`. The belt holds no appreciation, no narrative
 * function and no tones, and returning that shape would invite a caller to save
 * this over a real beat and lose everything the belt never carried.
 *
 * The field is `title`, not `summary`, for the same reason: an anchor's title
 * is a true thing about the anchor, where calling it a summary would quietly
 * promote it into a field it was never written for.
 */
export interface ReadBeat {
  id: string
  /** Carried from the anchor's annotations where present, otherwise assigned. */
  sequence: number
  title: string
  /** Whatever the anchor carried, handed back untouched. */
  annotations?: Record<string, string | number>
  /** Every reading of the anchor, none promoted. */
  readings: Array<{ perspectiveId: string; reading: string }>
}

export interface ReadResult {
  beats: ReadBeat[]
  crossing: CrossingReport
}

function carriedSequence(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/**
 * Fold a belt back toward the linear model.
 *
 * Where the anchors carry a sequence in their annotations — which they do when
 * the belt came from `projectNarrative` — that sequence is handed back rather
 * than replaced. Renumbering a belt's anchors 1..n while their annotations
 * still said 10, 20, 30 produced two different answers to the same question.
 *
 * Where they do not, an order is assigned by reading across and down. That is
 * this bridge inventing something to satisfy a model that requires it, and it
 * is confessed in the report rather than presented as the belt's own claim.
 */
export function readBelt(belt: Belt): ReadResult {
  const ordered = anchorsInFieldOrder(belt)
  const notes: CrossingNote[] = []

  const carried = ordered.map((anchor) => carriedSequence(anchor.annotations?.['sequence']))
  const allCarried = carried.length > 0 && carried.every((value) => value !== undefined)

  const beats: ReadBeat[] = ordered.map((anchor, index) => ({
    id: anchor.id,
    sequence: allCarried ? (carried[index] as number) : index + 1,
    title: anchor.title,
    ...(anchor.annotations === undefined ? {} : { annotations: { ...anchor.annotations } }),
    readings: Object.entries(anchor.readings ?? {}).map(([perspectiveId, reading]) => ({
      perspectiveId,
      reading,
    })),
  }))

  if (beats.length > 0) {
    notes.push(
      allCarried
        ? {
            kind: 'order_relaxed',
            subject: 'anchors',
            count: beats.length,
            message: `a belt carries no order of its own; the sequence handed back was read from the anchors' annotations, where a previous projection had left it`,
          }
        : {
            kind: 'order_relaxed',
            subject: 'anchors',
            count: beats.length,
            message: `a belt carries no order of its own; 1-${beats.length} was assigned by reading across then down, and is this bridge's invention rather than the belt's claim`,
          },
    )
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
    subject: 'anchor.title',
    message: "an anchor's title is handed back as a title; a narrative's summary is a different claim, and nothing here writes one",
  })

  notes.push({
    kind: 'no_counterpart',
    subject: 'notation',
    message: `the ${belt.notation.rows} x ${belt.notation.columns} field has no home in a narrative and is dropped by this crossing`,
  })

  if (belt.category !== undefined) {
    notes.push({
      kind: 'no_counterpart',
      subject: 'category',
      message: `the belt's category (${belt.category}) is a relational stance with no narrative counterpart`,
    })
  }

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
