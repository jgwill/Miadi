// keyOf is Songbird's detectKey (gmtermux web/lib/songbird-capture.js, b9a8a4a); these answers are
// what detectKey gives for the same histograms. It agreed on 2,000 random histograms when ported.
import test from 'node:test'
import assert from 'node:assert/strict'
import { keyOf } from '../dist/voice.js'

test('a pitch-class histogram reads as the best-correlated major or minor key', () => {
  assert.deepEqual(keyOf([10, 0, 4, 0, 6, 3, 0, 8, 0, 2, 0, 1]), { key: 'C major', tonic: 'C', mode: 'major', confidence: 97 })
  assert.deepEqual(keyOf([0, 0, 9, 0, 3, 5, 0, 0, 4, 7, 0, 6]), { key: 'D minor', tonic: 'D', mode: 'minor', confidence: 64 })
  assert.deepEqual(keyOf([0, 6, 0, 3, 0, 0, 7, 0, 4, 0, 9, 0]), { key: 'F# major', tonic: 'F#', mode: 'major', confidence: 81 })
})

test('fewer than five observations is no key, and a flat histogram is C major at no confidence', () => {
  assert.equal(keyOf([1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0]), null)
  assert.equal(keyOf([]), null)
  assert.deepEqual(keyOf(Array(12).fill(2)), { key: 'C major', tonic: 'C', mode: 'major', confidence: 0 })
})

test('counts that are not counts are read as none', () => {
  assert.deepEqual(keyOf([10, -5, 4, Number.NaN, 6, 3, 'x', 8, 0, 2, 0, 1]), keyOf([10, 0, 4, 0, 6, 3, 0, 8, 0, 2, 0, 1]))
})
