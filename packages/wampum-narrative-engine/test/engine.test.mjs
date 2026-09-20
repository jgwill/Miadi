import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  SEED_PERSPECTIVES,
  anchorAt,
  anchorById,
  anchorsInFieldOrder,
  blankNotation,
  callUnderReview,
  cellAt,
  createRegistry,
  isWoven,
  mayGenerateInto,
  notationRows,
  openCommitment,
  polishTheChain,
  readingsOf,
  restToActive,
  setCell,
  validateBelt,
} from '../dist/index.js'

const belt = (anchors, notation = blankNotation(3, 4)) => ({
  id: 'b1',
  title: 'Belt',
  category: 'memory',
  notation,
  anchors,
})

const anchor = (id, row, col, readings) => ({ id, row, col, title: id, ...(readings ? { readings } : {}) })

test('a blank field is the right size and is not woven', () => {
  const notation = blankNotation(3, 4)
  assert.equal(notation.cells.length, 12)
  assert.equal(isWoven(notation), false)
  assert.equal(notationRows(notation).length, 3)
  assert.equal(notationRows(notation)[0].length, 4)
})

test('a field refuses dimensions that are not whole and positive', () => {
  assert.throws(() => blankNotation(0, 4), RangeError)
  assert.throws(() => blankNotation(3, -1), RangeError)
  assert.throws(() => blankNotation(2.5, 4), RangeError)
})

test('setting a bead copies rather than mutates, and weaving shows', () => {
  const before = blankNotation(2, 2)
  const after = setCell(before, 1, 0, 'P')
  assert.equal(cellAt(before, 1, 0), 'W', 'the original is untouched')
  assert.equal(cellAt(after, 1, 0), 'P')
  assert.equal(isWoven(after), true)
})

test('a position off the field reads as undefined and refuses to be set', () => {
  const notation = blankNotation(2, 2)
  assert.equal(cellAt(notation, 2, 0), undefined)
  assert.equal(cellAt(notation, -1, 0), undefined)
  assert.throws(() => setCell(notation, 5, 5, 'P'), RangeError)
})

test('anchors are found by position and by id', () => {
  const b = belt([anchor('a1', 0, 0), anchor('a2', 2, 3)])
  assert.equal(anchorAt(b, 2, 3)?.id, 'a2')
  assert.equal(anchorAt(b, 1, 1), undefined)
  assert.equal(anchorById(b, 'a1')?.id, 'a1')
})

test('field order reads across then down, and is only an offer', () => {
  const b = belt([anchor('c', 2, 0), anchor('a', 0, 1), anchor('b', 0, 3)])
  assert.deepEqual(anchorsInFieldOrder(b).map((a) => a.id), ['a', 'b', 'c'])
})

test('readings come back as equals, in the order asked for', () => {
  const a = anchor('a1', 0, 0, { GUEST: 'g', HOST: 'h', ELDER: 'e' })
  assert.deepEqual(readingsOf(a, ['HOST', 'GUEST']), [
    { perspectiveId: 'HOST', reading: 'h' },
    { perspectiveId: 'GUEST', reading: 'g' },
  ])
  assert.equal(readingsOf(a).length, 3)
  assert.deepEqual(readingsOf(anchor('a2', 0, 0)), [])
})

test('an unknown perspective asked for is skipped, not invented', () => {
  const a = anchor('a1', 0, 0, { HOST: 'h' })
  assert.deepEqual(readingsOf(a, ['HOST', 'NOBODY']), [{ perspectiveId: 'HOST', reading: 'h' }])
})

test('a bond moves under review, is polished, and settles back to active', () => {
  const opened = openCommitment(['Elara'], ['the circle'])
  assert.equal(opened.status, 'active')

  const challenged = callUnderReview(opened, 'the critique')
  assert.equal(challenged.status, 'under_review')
  assert.equal(challenged.note, 'the critique')
  assert.deepEqual(challenged.signatories, ['Elara'], 'nothing is dropped when a bond is challenged')

  const renewed = polishTheChain(challenged, '2026-09-20T00:00:00.000Z')
  assert.equal(renewed.status, 'renewed_bond')
  assert.equal(renewed.last_affirmed, '2026-09-20T00:00:00.000Z')

  const settled = restToActive(renewed)
  assert.equal(settled.status, 'active', 'a renewed bond is not a terminal state')
  assert.equal(settled.last_affirmed, '2026-09-20T00:00:00.000Z', 'when it was affirmed survives')
})

test('the registry seeds four positions and stays open', () => {
  const registry = createRegistry()
  assert.equal(registry.list().length, 4)
  assert.ok(registry.has('ELDER'))

  registry.register({
    id: 'THE_ONE_WHO_GAVE',
    display: 'The one who gave',
    stance: 'Reads as the party who left the thing behind.',
    register: 'relational',
    consent_required: false,
  })
  assert.equal(registry.list().length, 5)
  assert.equal(registry.get('THE_ONE_WHO_GAVE')?.display, 'The one who gave')
})

test('a registry can start empty for a story that registers only its own', () => {
  const registry = createRegistry([])
  assert.deepEqual(registry.list(), [])
  assert.equal(registry.has('ELDER'), false)
})

test('the seeded set cannot be edited through the registry', () => {
  const registry = createRegistry()
  registry.register({ ...SEED_PERSPECTIVES[1], display: 'changed' })
  assert.equal(SEED_PERSPECTIVES[1].display, 'Host', 'the seed is frozen')
  assert.equal(createRegistry().get('HOST')?.display, 'Host', 'a fresh registry is unaffected')
})

test('the sacred register is refused to any generator', () => {
  const elder = SEED_PERSPECTIVES.find((p) => p.id === 'ELDER')
  const observer = SEED_PERSPECTIVES.find((p) => p.id === 'OBSERVER')
  assert.equal(mayGenerateInto(elder), false)
  assert.equal(mayGenerateInto(observer), true)
})

test('a belt validates when every anchor is on the field', () => {
  assert.equal(validateBelt(belt([anchor('a1', 0, 0), anchor('a2', 2, 3)])).ok, true)
})

test('an anchor off the field is reported with its coordinates', () => {
  const result = validateBelt(belt([anchor('a1', 9, 9)]))
  assert.equal(result.ok, false)
  assert.match(result.problems[0].message, /\(9,9\), which is not a position on a 3 x 4 field/)
})

test('duplicate ids and doubly occupied positions are both reported', () => {
  const dupes = validateBelt(belt([anchor('a1', 0, 0), anchor('a1', 1, 1)]))
  assert.equal(dupes.ok, false)
  assert.match(dupes.problems[0].message, /duplicate anchor id/)

  const stacked = validateBelt(belt([anchor('a1', 0, 0), anchor('a2', 0, 0)]))
  assert.equal(stacked.ok, false)
  assert.match(stacked.problems[0].message, /both sit at \(0,0\)/)
})

test('a field that lies about its own size is reported', () => {
  const notation = { rows: 3, columns: 4, cells: ['W', 'W'] }
  const result = validateBelt(belt([], notation))
  assert.equal(result.ok, false)
  assert.match(result.problems[0].message, /12 beads.*carries 2/)
})

test('a fractional coordinate is off the field, not near it', () => {
  // Without the whole-number check the index arithmetic lands somewhere real:
  // (1.5,0) on a four-column field reads (1,2), and every caller inherits it.
  const notation = blankNotation(3, 4)
  assert.equal(cellAt(notation, 1.5, 0), undefined)
  assert.throws(() => setCell(notation, 1.5, 0, 'P'), RangeError)

  const result = validateBelt(belt([anchor('a1', 1.5, 0)], notation))
  assert.equal(result.ok, false)
  assert.match(result.problems[0].message, /not a position on/)
})

test('a field with impossible dimensions is refused', () => {
  // -2 x -3 is 6, so a cell-count check alone called this well formed.
  const negative = validateBelt(belt([], { rows: -2, columns: -3, cells: new Array(6).fill('W') }))
  assert.equal(negative.ok, false)
  assert.match(negative.problems[0].message, /whole positive dimensions/)

  assert.equal(validateBelt(belt([], { rows: 0, columns: 0, cells: [] })).ok, false)
  assert.equal(validateBelt(belt([], { rows: 1.5, columns: 2, cells: ['W', 'W', 'W'] })).ok, false)
})

test('a bead that is not a bead is refused, on the field and at the setter', () => {
  const result = validateBelt(belt([], { rows: 1, columns: 2, cells: ['X', 'purple'] }))
  assert.equal(result.ok, false)
  assert.match(result.problems[0].message, /a bead is "W" or "P"/)
  assert.throws(() => setCell(blankNotation(2, 2), 0, 0, 'purple'), TypeError)
})

test('a note does not outlive the status it explained', () => {
  const challenged = callUnderReview(openCommitment(['Elara']), 'the 2026 dispute')
  const renewed = polishTheChain(challenged, '2026-09-20T00:00:00.000Z')
  assert.equal(renewed.note, undefined, 'a renewed bond does not still carry the dispute')
  assert.equal(restToActive(renewed).note, undefined)

  const again = callUnderReview(renewed)
  assert.equal(again.note, undefined, 'a fresh challenge with no reason states no reason')
})

test('a repeated position in the order list is read once', () => {
  const a = anchor('a1', 0, 0, { HOST: 'h', GUEST: 'g' })
  assert.deepEqual(readingsOf(a, ['HOST', 'HOST', 'GUEST']), [
    { perspectiveId: 'HOST', reading: 'h' },
    { perspectiveId: 'GUEST', reading: 'g' },
  ])
})

test('a belt with no category is valid, because nobody has chosen one', () => {
  const { category, ...noCategory } = belt([anchor('a1', 0, 0)])
  void category
  assert.equal(validateBelt(noCategory).ok, true)
})
