import { orderedBeats } from '@miadi/ncp-story-studio/schema'
import type { Narrative } from '@miadi/ncp-story-studio/schema'
import { blankNotation, isWoven, notationCapacity } from '@miadi/wampum-narrative-engine'
import type { Belt, BeltCategory, NarrativeAnchor, Notation } from '@miadi/wampum-narrative-engine'
import type { CrossingNote, CrossingReport } from './crossing.js'

/** Columns before the placement wraps, when no authored field says otherwise. */
export const DEFAULT_COLUMNS = 18

export interface ProjectOptions {
  /** Ignored when `notation` is given: an authored field states its own width. */
  columns?: number
  id?: string
  title?: string
  /**
   * The belt's relational stance. **Not derivable** from a narrative. Left out,
   * the belt simply has no category — which is truthful, where a plausible
   * value written into the field by a tool that could not know would not be.
   */
  category?: BeltCategory
  /**
   * An authored weave. Left out, the field is blank at whatever size holds the
   * beats — a real state, not a placeholder, and the report names it as wanting
   * a weaver.
   */
  notation?: Notation
}

export interface ProjectResult {
  belt: Belt
  crossing: CrossingReport
}

function anchorTitle(summary: string | undefined, fallback: string): string {
  const text = summary?.trim()
  return text && text.length > 0 ? text : fallback
}

/**
 * Lay a narrative's beats out as anchors on a belt.
 *
 * Placement is row-major by sequence, wrapped at the field's width. That is a
 * starting arrangement and nothing more: it puts every beat somewhere so the
 * field can be looked at, and it claims nothing about what those positions
 * mean. Meaning comes from a weave, and a weave is authored.
 *
 * **An authored `notation` governs the placement.** Its width is the width and
 * its capacity is the limit, because the one path this design exists to protect
 * is the one where a person has woven something — and a projection that laid
 * beats past the edge of their field would break exactly there.
 */
export function projectNarrative(narrative: Narrative, options: ProjectOptions = {}): ProjectResult {
  const beats = orderedBeats(narrative)
  const authored = options.notation

  const columns = authored?.columns ?? options.columns ?? DEFAULT_COLUMNS
  if (!Number.isInteger(columns) || columns < 1) {
    throw new RangeError(`columns must be a whole positive number, got ${String(columns)}`)
  }

  const notation = authored ?? blankNotation(Math.max(1, Math.ceil(beats.length / columns)), columns)

  if (beats.length > notationCapacity(notation)) {
    throw new RangeError(
      `${beats.length} beats will not fit a ${notation.rows} x ${notation.columns} field ` +
        `(${notationCapacity(notation)} positions). Weave a larger field, or project fewer beats — ` +
        'dropping the remainder silently would lose them.',
    )
  }

  const anchors: NarrativeAnchor[] = beats.map((beat, index) => ({
    id: beat.id,
    row: Math.floor(index / columns),
    col: index % columns,
    title: anchorTitle(beat.summary, `beat ${beat.sequence}`),
    annotations: {
      sequence: beat.sequence,
      appreciation: beat.appreciation,
      narrative_function: beat.custom_narrative_function ?? beat.narrative_function,
    },
  }))

  const notes: CrossingNote[] = []

  if (beats.length > 0) {
    notes.push({
      kind: 'order_relaxed',
      subject: 'subtext.storybeats',
      count: beats.length,
      message: `sequence 1-${beats.length} became position on a ${notation.rows} x ${notation.columns} field; coordinate order is offered, not imposed, and the original sequence is kept as annotation`,
    })
  }

  if (!isWoven(notation)) {
    notes.push({
      kind: 'authoring_required',
      subject: 'notation',
      message: 'a notation cannot be derived from a narrative; the field is unwoven until somebody weaves it',
    })
  }

  if (!authored) {
    notes.push({
      kind: 'authoring_required',
      subject: 'notation.shape',
      message: `the field was sized ${notation.rows} x ${notation.columns} to hold the beats, which is an arrangement of convenience rather than a shape anybody chose`,
    })
  }

  if (options.category === undefined) {
    notes.push({
      kind: 'authoring_required',
      subject: 'category',
      message: "a belt's category is a relational stance and was not derived; this belt has none until somebody chooses one",
    })
  }

  const moments = narrative.storytelling?.moments?.length ?? 0
  const overviews = narrative.storytelling?.overviews?.length ?? 0
  if (moments + overviews > 0) {
    notes.push({
      kind: 'no_counterpart',
      subject: 'storytelling',
      count: moments + overviews,
      message: `${moments} moments and ${overviews} overviews have nothing to receive them: a belt has no storytelling half, the weave is subtext and telling at once`,
    })
  }

  const perspectives = narrative.subtext.perspectives.length
  if (perspectives > 0) {
    notes.push({
      kind: 'closed_met_open',
      subject: 'subtext.perspectives',
      count: perspectives,
      message: `${perspectives} perspectives name oppositions between poles; a relational position is a place somebody stands, so these are carried as annotation rather than forced into the registry`,
    })
  }

  const dynamics = narrative.subtext.dynamics.length
  if (dynamics > 0) {
    notes.push({
      kind: 'no_counterpart',
      subject: 'subtext.dynamics',
      count: dynamics,
      message: `${dynamics} dynamics are binary tensions; they are recorded beside the belt, never woven into it`,
    })
  }

  const storypoints = narrative.subtext.storypoints.length
  if (storypoints > 0) {
    notes.push({
      kind: 'no_counterpart',
      subject: 'subtext.storypoints',
      count: storypoints,
      message: `${storypoints} storypoints have no belt counterpart and are carried as annotation`,
    })
  }

  notes.push({
    kind: 'no_counterpart',
    subject: 'commitment',
    message: 'nothing in a narrative populates a commitment log; a belt gains one only when somebody names its signatories',
  })

  const belt: Belt = {
    id: options.id ?? `${narrative.id}-belt`,
    title: options.title ?? narrative.title,
    notation,
    anchors,
    ...(options.category === undefined ? {} : { category: options.category }),
  }

  return { belt, crossing: { direction: 'narrative_to_belt', notes } }
}
