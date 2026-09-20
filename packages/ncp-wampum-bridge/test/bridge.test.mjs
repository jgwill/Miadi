import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blankNotation, setCell, validateBelt } from '@miadi/wampum-narrative-engine'
import {
  DEFAULT_COLUMNS,
  beltLayout,
  beltLayoutWithReport,
  needsAuthoring,
  notesOfKind,
  projectNarrative,
  readBelt,
} from '../dist/index.js'

const beat = (id, sequence, summary) => ({
  id,
  appreciation: 'event',
  sequence,
  narrative_function: 'evaluation',
  ...(summary === null ? {} : { summary: summary ?? `summary ${sequence}` }),
  tones: { abstraction: 'action', spatial: 'power', temporal: 'expression' },
})

function narrative(beatCount, extra = {}) {
  const storybeats =
    extra.beats ?? Array.from({ length: beatCount }, (_, index) => beat(`b${index + 1}`, index + 1))
  return {
    id: 'n1',
    title: 'Narrative',
    subtext: {
      perspectives: extra.perspectives ?? [],
      players: [],
      dynamics: extra.dynamics ?? [],
      storypoints: extra.storypoints ?? [],
      storybeats,
    },
    storytelling: { overviews: extra.overviews ?? [], moments: extra.moments ?? [] },
  }
}

const ids = (n) => Array.from({ length: n }, (_, i) => ({ id: `x${i}` }))
const subjects = (crossing) => crossing.notes.map((n) => n.subject)

// ---------------------------------------------------------------- projection

test('beats are placed row-major and wrapped at the column count', () => {
  const { belt } = projectNarrative(narrative(5), { columns: 3 })
  assert.deepEqual(
    belt.anchors.map((a) => [a.id, a.row, a.col]),
    [
      ['b1', 0, 0],
      ['b2', 0, 1],
      ['b3', 0, 2],
      ['b4', 1, 0],
      ['b5', 1, 1],
    ],
  )
  assert.equal(belt.notation.rows, 2)
  assert.equal(belt.notation.columns, 3)
})

test('ninety beats at the default width make a five-row field', () => {
  const { belt } = projectNarrative(narrative(90))
  assert.equal(DEFAULT_COLUMNS, 18)
  assert.equal(belt.notation.rows, 5)
  assert.equal(belt.anchors.length, 90)
  assert.deepEqual([belt.anchors.at(-1).row, belt.anchors.at(-1).col], [4, 17])
})

test('an authored field governs the placement, and its width beats the option', () => {
  // The one path this design exists to protect is the one where somebody has
  // woven something. Taking the width from `columns` instead laid anchors past
  // the edge of their field, and only validateBelt noticed.
  const authored = setCell(blankNotation(1, 5), 0, 2, 'P')
  const { belt } = projectNarrative(narrative(5), { columns: 3, notation: authored })
  assert.deepEqual(
    belt.anchors.map((a) => [a.row, a.col]),
    [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  )
  assert.equal(validateBelt(belt).ok, true, 'every anchor lands on the authored field')
})

test('beats that will not fit an authored field are refused, never dropped', () => {
  assert.throws(
    () => projectNarrative(narrative(5), { notation: blankNotation(1, 3) }),
    (error) => error instanceof RangeError && /will not fit a 1 x 3 field/.test(error.message),
  )
  assert.throws(() => projectNarrative(narrative(7), { notation: blankNotation(2, 3) }), RangeError)
})

test('a story that exactly fills an authored field is fine', () => {
  const { belt } = projectNarrative(narrative(6), { notation: blankNotation(2, 3) })
  assert.equal(belt.anchors.length, 6)
  assert.equal(validateBelt(belt).ok, true)
})

test('the sequence survives as annotation, not as structure', () => {
  const { belt } = projectNarrative(narrative(3))
  assert.equal(belt.anchors[0].annotations.sequence, 1)
  assert.equal(belt.anchors[0].annotations.appreciation, 'event')
  assert.equal('sequence' in belt.anchors[0], false, 'an anchor has no sequence field')
})

test('an empty narrative still produces a one-row field rather than a zero-row one', () => {
  const { belt } = projectNarrative(narrative(0))
  assert.equal(belt.notation.rows, 1)
  assert.deepEqual(belt.anchors, [])
})

test('a column count that is not whole and positive is refused', () => {
  assert.throws(() => projectNarrative(narrative(3), { columns: 0 }), RangeError)
  assert.throws(() => projectNarrative(narrative(3), { columns: 2.5 }), RangeError)
})

test('no category is invented, and the report says one is wanted', () => {
  const { belt, crossing } = projectNarrative(narrative(3))
  assert.equal('category' in belt, false, 'a stance nobody took is absent, not plausible')
  assert.equal(
    notesOfKind(crossing, 'authoring_required').map((n) => n.subject).sort().join(),
    'category,notation,notation.shape',
  )
  assert.equal(needsAuthoring(crossing), true)
})

test('an authored weave and an authored category ask for nothing', () => {
  const woven = setCell(blankNotation(1, 3), 0, 1, 'P')
  const { belt, crossing } = projectNarrative(narrative(3), { notation: woven, category: 'treaty' })
  assert.deepEqual(notesOfKind(crossing, 'authoring_required'), [])
  assert.equal(needsAuthoring(crossing), false)
  assert.equal(belt.category, 'treaty')
})

test('an authored but unwoven field wants a weaver, not a shape', () => {
  const { crossing } = projectNarrative(narrative(3), {
    notation: blankNotation(1, 3),
    category: 'memory',
  })
  assert.deepEqual(
    notesOfKind(crossing, 'authoring_required').map((n) => n.subject),
    ['notation'],
    'the shape was chosen by a person even though the weave is not there yet',
  )
})

test('the storytelling half is reported as having nothing to receive it', () => {
  const { crossing } = projectNarrative(narrative(3, { moments: ids(23), overviews: ids(5) }))
  const note = crossing.notes.find((n) => n.subject === 'storytelling')
  assert.equal(note.kind, 'no_counterpart')
  assert.equal(note.count, 28)
  assert.match(note.message, /23 moments and 5 overviews/)
})

test('a narrative with no storytelling reports no storytelling loss', () => {
  assert.equal(subjects(projectNarrative(narrative(3)).crossing).includes('storytelling'), false)
})

test('perspectives are reported as a closed set meeting an open one', () => {
  const { crossing } = projectNarrative(narrative(3, { perspectives: ids(5) }))
  const note = crossing.notes.find((n) => n.subject === 'subtext.perspectives')
  assert.equal(note.kind, 'closed_met_open')
  assert.equal(note.count, 5)
})

test('dynamics and storypoints are carried beside the belt, and said to be', () => {
  const { crossing } = projectNarrative(narrative(3, { dynamics: ids(7), storypoints: ids(13) }))
  assert.equal(crossing.notes.find((n) => n.subject === 'subtext.dynamics').count, 7)
  assert.equal(crossing.notes.find((n) => n.subject === 'subtext.storypoints').count, 13)
})

test('every projection says a commitment log cannot be filled from a story', () => {
  const { crossing } = projectNarrative(narrative(1))
  assert.ok(subjects(crossing).includes('commitment'))
  assert.equal(crossing.direction, 'narrative_to_belt')
})

// ------------------------------------------------------------------ reading

test('a sequence left in the annotations is handed back, not renumbered', () => {
  // Renumbering anchors 1..n while their annotations still read 10, 20, 30
  // gave two different answers to the same question.
  const beats = [beat('b1', 10), beat('b2', 20), beat('b3', 30)]
  const { belt } = projectNarrative(narrative(0, { beats }), { columns: 3 })
  const { beats: read, crossing } = readBelt(belt)
  assert.deepEqual(read.map((b) => b.sequence), [10, 20, 30])
  assert.match(crossing.notes.find((n) => n.kind === 'order_relaxed').message, /from the anchors' annotations/)
})

test('a belt with no carried sequence gets one, and the report confesses it', () => {
  const belt = {
    id: 'b',
    title: 'hand woven',
    notation: blankNotation(2, 2),
    anchors: [
      { id: 'a2', row: 1, col: 0, title: 'second' },
      { id: 'a1', row: 0, col: 1, title: 'first' },
    ],
  }
  const { beats, crossing } = readBelt(belt)
  assert.deepEqual(beats.map((b) => b.id), ['a1', 'a2'], 'field order: across, then down')
  assert.deepEqual(beats.map((b) => b.sequence), [1, 2])
  assert.match(crossing.notes.find((n) => n.kind === 'order_relaxed').message, /this bridge's invention/)
})

test('an anchor title comes back as a title, and never as a summary', () => {
  // A beat with no summary is titled "beat 4" on the way out. Handing that back
  // as a summary would invent one and save it over the real absence.
  const { belt } = projectNarrative(narrative(0, { beats: [beat('b4', 4, null)] }), { columns: 1 })
  assert.equal(belt.anchors[0].title, 'beat 4')
  const { beats, crossing } = readBelt(belt)
  assert.equal(beats[0].title, 'beat 4')
  assert.equal('summary' in beats[0], false)
  assert.ok(subjects(crossing).includes('anchor.title'))
})

test('annotations are handed back rather than quietly dropped', () => {
  const { belt } = projectNarrative(narrative(2), { columns: 2 })
  const { beats } = readBelt(belt)
  assert.equal(beats[0].annotations.appreciation, 'event')
  assert.equal(beats[0].annotations.narrative_function, 'evaluation')
})

test('readings come back as alternates with none promoted', () => {
  const { belt } = projectNarrative(narrative(2), { columns: 2 })
  belt.anchors[0].readings = { HOST: 'h', GUEST: 'g' }
  const { beats, crossing } = readBelt(belt)
  assert.equal(beats[0].readings.length, 2)
  assert.equal(beats[0].title, 'summary 1', 'no reading was promoted into the title')
  assert.equal(notesOfKind(crossing, 'plurality_preserved')[0].count, 2)
})

test('a belt with no readings reports no plurality', () => {
  const { belt } = projectNarrative(narrative(2), { columns: 2 })
  assert.deepEqual(notesOfKind(readBelt(belt).crossing, 'plurality_preserved'), [])
})

test('the notation, category and commitment are all named as dropped', () => {
  const { belt } = projectNarrative(narrative(2), { columns: 2, category: 'alliance' })
  belt.commitment = { signatories: ['a', 'b'], status: 'renewed_bond' }
  belt.custodianship = { held_by: 'somebody' }
  const dropped = subjects(readBelt(belt).crossing)
  for (const subject of ['notation', 'category', 'commitment', 'custodianship']) {
    assert.ok(dropped.includes(subject), `${subject} must be named`)
  }
})

// ------------------------------------------------------------------- layout

test('the layout hands its nodes back in ascending x', () => {
  const story = narrative(9)
  const { belt } = projectNarrative(story, { columns: 3 })
  const xs = beltLayout(story, belt).nodes.map((n) => n.x)
  assert.deepEqual(xs, [...xs].sort((a, b) => a - b))
  assert.equal(new Set(xs).size, 3, 'three columns means three distinct x values')
})

test('the layout draws no connectors, because a belt asserts no order', () => {
  const story = narrative(6)
  const { belt } = projectNarrative(story, { columns: 3 })
  assert.deepEqual(beltLayout(story, belt).links, [])
})

test('the layout keeps every mark the studio already draws', () => {
  const story = narrative(4)
  const { belt } = projectNarrative(story, { columns: 2 })
  const node = beltLayout(story, belt).nodes.find((n) => n.id === 'b1')
  assert.equal(node.sequence, 1)
  assert.equal(node.appreciation, 'event')
  assert.equal(node.hasTones, true)
  assert.ok(node.ringColors.abstraction)
  assert.ok(node.description.includes('summary 1'))
})

test('the canvas is sized from the field, not from the beat count', () => {
  const story = narrative(6)
  const { belt } = projectNarrative(story, { columns: 3 })
  const layout = beltLayout(story, belt, { cellSize: 100, paddingX: 50, paddingY: 40 })
  assert.equal(layout.width, 50 * 2 + 2 * 100)
  assert.equal(layout.height, 40 * 2 + 1 * 100)
  assert.equal(layout.centerY, layout.height / 2)
  assert.equal(layout.nodes[0].x, 50)
  assert.equal(layout.nodes[0].y, 40)
})

test('resolved describes the geometry actually used, not the line it came from', () => {
  const story = narrative(4)
  const { belt } = projectNarrative(story, { columns: 2 })
  const layout = beltLayout(story, belt, { cellSize: 100, paddingX: 50 })
  assert.equal(layout.resolved.beatSpacing, 100)
  assert.equal(layout.resolved.paddingX, 50)
  assert.equal(layout.resolved.height, layout.height)
})

test('a repeated anchor id is drawn once', () => {
  // The studio keys React elements by node id and resolves focus with
  // findIndex, so a second node under the same id can never be reached.
  const story = narrative(3)
  const { belt } = projectNarrative(story, { columns: 3 })
  belt.anchors.push({ id: 'b1', row: 0, col: 2, title: 'again' })
  const report = beltLayoutWithReport(story, belt)
  assert.equal(report.layout.nodes.filter((n) => n.id === 'b1').length, 1)
  assert.deepEqual(report.duplicateAnchorIds, ['b1'])
})

test('an anchor with no beat behind it is skipped, and named', () => {
  const story = narrative(3)
  const { belt } = projectNarrative(story, { columns: 3 })
  belt.anchors.push({ id: 'not-a-beat', row: 1, col: 0, title: 'ghost' })
  const report = beltLayoutWithReport(story, belt)
  assert.equal(report.layout.nodes.length, 3)
  assert.deepEqual(report.unanchoredAnchorIds, ['not-a-beat'])
})

test('beats the belt never placed are named rather than vanishing', () => {
  const story = narrative(3)
  const belt = { id: 'b', title: 't', notation: blankNotation(1, 3), anchors: [
    { id: 'b1', row: 0, col: 0, title: 'only this one' },
  ] }
  const report = beltLayoutWithReport(story, belt)
  assert.equal(report.layout.nodes.length, 1)
  assert.deepEqual(report.undrawnBeatIds, ['b2', 'b3'])
})
