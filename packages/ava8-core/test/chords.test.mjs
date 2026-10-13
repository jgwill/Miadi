import test from 'node:test'
import assert from 'node:assert/strict'
import { CHORD_QUALITIES, chordToAbc, parseChordSymbol } from '../dist/index.js'

// The parse is gmtermux web/lib/chord-preview.js parseChordName, voiced around octave 4.

test('a chord symbol becomes its pitches from the root in octave 4', () => {
  assert.deepEqual(parseChordSymbol('C'), { notes: [60, 64, 67], bass: null })
  assert.deepEqual(parseChordSymbol('Am7'), { notes: [69, 72, 76, 79], bass: null })
  assert.deepEqual(parseChordSymbol('F#m7b5'), { notes: [66, 69, 72, 76], bass: null })
  assert.deepEqual(parseChordSymbol('Bbmaj9'), { notes: [70, 74, 77, 81, 84], bass: null })
  assert.deepEqual(parseChordSymbol('E5'), { notes: [64, 71], bass: null }, 'a power chord')
  assert.deepEqual(parseChordSymbol('  Dsus4 '), { notes: [62, 67, 69], bass: null })
})

test('a slash chord puts its bass an octave below the root octave', () => {
  assert.deepEqual(parseChordSymbol('G/B'), { notes: [67, 71, 74], bass: 59 })
  assert.deepEqual(parseChordSymbol('C/E'), { notes: [60, 64, 67], bass: 52 })
  assert.deepEqual(parseChordSymbol('C/H'), { notes: [60, 64, 67], bass: null }, 'a bass it does not read is dropped')
})

test('a symbol it does not read is null', () => {
  for (const symbol of ['', '   ', 'H', 'Cxyz', 'c', 'C13', 'toString', 'constructor', null, undefined]) {
    assert.equal(parseChordSymbol(symbol), null, String(symbol))
  }
})

test('every quality the chord charts use is there, and each starts on the root', () => {
  assert.equal(Object.keys(CHORD_QUALITIES).length, 30)
  for (const [quality, intervals] of Object.entries(CHORD_QUALITIES)) assert.equal(intervals[0], 0, quality)
})

test('a chord becomes a one-bar ABC tune with the bass first and systematic naturals', () => {
  assert.equal(chordToAbc('G/B'), 'X:1\nT:G/B\nM:none\nL:1/4\nQ:1/4=120\nK:C\n[=B,=G=B=d]3|\n')
  assert.equal(chordToAbc('F#m', { beats: 1, bpm: 90, title: 'verse' }), 'X:1\nT:verse\nM:none\nL:1/4\nQ:1/4=90\nK:C\n[^F=A^c]|\n')
  assert.equal(chordToAbc('C', { beats: 99, bpm: -5, title: 'a\nb' }), 'X:1\nT:a b\nM:none\nL:1/4\nQ:1/4=120\nK:C\n[=C=E=G]3|\n')
  assert.equal(chordToAbc('nope'), null)
})

// Review of c7fb2a38, F6: a tempo that rounds to nothing is the default.
test('a bpm that rounds to 0 writes the default tempo', () => {
  assert.match(chordToAbc('C', { bpm: 0.3 }), /\nQ:1\/4=120\n/)
  assert.match(chordToAbc('C', { bpm: 0.6 }), /\nQ:1\/4=1\n/)
})
