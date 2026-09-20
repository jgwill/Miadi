import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blankNotation, setCell } from '@miadi/wampum-narrative-engine'
import {
  DEFAULT_COLUMNS,
  beltLayout,
  needsAuthoring,
  notesOfKind,
  projectNarrative,
  readBelt,
} from '../dist/index.js'

const beat = (id, sequence) => ({
  id,
  appreciation: 'event',
  sequence,
  narrative_function: 'evaluation',
  summary: `summary ${sequence}`,
  tones: { abstraction: 'action', spatial: 'power', temporal: 'expression' },
})

function narrative(beatCount, extra = {}) {
  const storybeats = Array.from({ length: beatCount }, (_, index) => beat(`b${index + 1}`, index + 1))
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
  assert.deepEqual(
    belt.anchors.at(-1) && [belt.anchors.at(-1).row, belt.anchors.at(-1).col],
    [4, 17],
  )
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

test('a blank field and a defaulted category both ask for a weaver', () => {
  const { crossing, belt } = projectNarrative(narrative(3))
  const authoring = notesOfKind(crossing, 'authoring_required').map((n) => n.subject)
  assert.deepEqual(authoring.sort(), ['category', 'notation'])
  assert.equal(needsAuthoring(crossing), true)
  assert.equal(belt.category, 'memory', 'the placeholder is named in the report, not hidden')
})

test('an authored weave and an authored category ask for nothing', () => {
  const woven = setCell(blankNotation(1, 3), 0, 1, 'P')
  const { crossing } = projectNarrative(narrative(3), {
    columns: 3,
    notation: woven,
    category: 'treaty',
  })
  assert.deepEqual(notesOfKind(crossing, 'authoring_required'), [])
  assert.equal(needsAuthoring(crossing), false)
})

test('the storytelling half is reported as having nothing to receive it', () => {
  const { crossing } = projectNarrative(
    narrative(3, { moments: ids(23), overviews: ids(5) }),
  )
  const note = crossing.notes.find((n) => n.subject === 'storytelling')
  assert.equal(note.kind, 'no_counterpart')
  assert.equal(note.count, 28)
  assert.match(note.message, /23 moments and 5 overviews/)
})

test('a narrative with no storytelling reports no storytelling loss', () => {
  const { crossing } = projectNarrative(narrative(3))
  assert.equal(crossing.notes.some((n) => n.subject === 'storytelling'), false)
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
  assert.equal(crossing.notes.some((n) => n.subject === 'commitment'), true)
  assert.equal(crossing.direction, 'narrative_to_belt')
})

test('reading back assigns an order and admits the order is invented', () => {
  const { belt } = projectNarrative(narrative(5), { columns: 3 })
  const { beats, crossing } = readBelt(belt)
  assert.deepEqual(beats.map((b) => b.id), ['b1', 'b2', 'b3', 'b4', 'b5'])
  assert.deepEqual(beats.map((b) => b.sequence), [1, 2, 3, 4, 5])
  assert.equal(crossing.direction, 'belt_to_narrative')
  assert.match(
    crossing.notes.find((n) => n.kind === 'order_relaxed').message,
    /this bridge's invention/,
  )
})

test('readings come back as alternates with none promoted', () => {
  const { belt } = projectNarrative(narrative(2), { columns: 2 })
  belt.anchors[0].readings = { HOST: 'h', GUEST: 'g' }
  const { beats, crossing } = readBelt(belt)
  assert.equal(beats[0].readings.length, 2)
  assert.equal(beats[0].summary, 'summary 1', 'no reading was promoted into the summary')
  const note = notesOfKind(crossing, 'plurality_preserved')[0]
  assert.equal(note.count, 2)
})

test('a belt with no readings reports no plurality', () => {
  const { belt } = projectNarrative(narrative(2), { columns: 2 })
  assert.deepEqual(notesOfKind(readBelt(belt).crossing, 'plurality_preserved'), [])
})

test('the notation and a commitment log are named as dropped on the way back', () => {
  const { belt } = projectNarrative(narrative(2), { columns: 2 })
  belt.commitment = { signatories: ['a', 'b'], status: 'renewed_bond' }
  const subjects = readBelt(belt).crossing.notes.map((n) => n.subject)
  assert.ok(subjects.includes('notation'))
  assert.ok(subjects.includes('commitment'))
})

test('the layout hands its nodes back in ascending x', () => {
  // Row-major placement resets x on every row. The studio binary-searches this
  // array, so unsorted nodes would scroll to the wrong beat without throwing.
  const story = narrative(9)
  const { belt } = projectNarrative(story, { columns: 3 })
  const layout = beltLayout(story, belt)
  const xs = layout.nodes.map((n) => n.x)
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
  assert.ok(node.ringColors.abstraction, 'tone colours survive the move')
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

test('an anchor with no beat behind it is skipped rather than drawn empty', () => {
  const story = narrative(3)
  const { belt } = projectNarrative(story, { columns: 3 })
  belt.anchors.push({ id: 'not-a-beat', row: 0, col: 2, title: 'ghost' })
  const layout = beltLayout(story, belt)
  assert.equal(layout.nodes.length, 3)
  assert.equal(layout.nodes.some((n) => n.id === 'not-a-beat'), false)
})
