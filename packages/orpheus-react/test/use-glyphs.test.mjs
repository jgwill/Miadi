import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { ava8Config, glyphIds, loadMusicData, resetMusicData } from '@miadi/orpheus-core'

import { useGlyphs } from '../dist/index.js'
import { renderHook } from './helpers/react.mjs'

/**
 * A cosmology that is emphatically not Ava8's: three glyphs, none of them
 * spiral/puzzle/feather/crystal. If the hook were reading a hard-coded list —
 * the way `lib/gesture-utils.ts:42-53` did — none of this would be reachable.
 */
const tideCosmology = {
  glyphs: {
    ebb: {
      id: 'ebb',
      name: 'The Ebb',
      emoji: '🌊',
      color: '#123456',
      description: 'water leaving',
      notes: ['D4', 'A3'],
      abcNotation: 'X:1\nT:The Ebb\nM:4/4\nL:1/8\nK:Dm\nD2A,4|',
    },
    slack: {
      id: 'slack',
      name: 'The Slack',
      emoji: '🪸',
      color: '#654321',
      description: 'water still',
      notes: ['F4'],
      abcNotation: 'X:1\nT:The Slack\nM:4/4\nL:1/8\nK:F\nF8|',
    },
    flood: {
      id: 'flood',
      name: 'The Flood',
      emoji: '🌀',
      color: '#0f0f0f',
      description: 'water returning',
      notes: ['A3', 'D4'],
      abcNotation: 'X:1\nT:The Flood\nM:4/4\nL:1/8\nK:Dm\nA,2D4|',
    },
  },
  instruments: {
    reed: {
      id: 'reed',
      name: 'Reed',
      icon: '🎺',
      description: 'a reed',
      oscillatorType: 'square',
      envelope: { attack: 0.1, decay: 0.1, sustain: 0.5, release: 0.2 },
    },
  },
  glyphInstrumentSettings: { ebb: { oscillatorType: 'triangle' } },
}

test('useGlyphs starts on the configured glyph and reports the loaded ids', async () => {
  const harness = await renderHook(() => useGlyphs())

  assert.equal(harness.result.current.glyphId, ava8Config.defaults.startingGlyph)
  assert.equal(harness.result.current.glyphId, 'spiral')
  assert.equal(harness.result.current.glyph.name, 'The Spiral Awakens')
  assert.equal(harness.result.current.glyph.abcNotation.includes('T:The Spiral Awakens'), true)
  assert.deepEqual(harness.result.current.ids, ['spiral', 'puzzle', 'feather', 'crystal'])

  await harness.unmount()
})

test('an explicit initial glyph wins', async () => {
  const harness = await renderHook(() => useGlyphs('feather'))
  assert.equal(harness.result.current.glyphId, 'feather')
  assert.equal(harness.result.current.glyph.name, 'The Feather Flies')
  await harness.unmount()
})

test('next() advances and wraps; prev() retreats and wraps', async () => {
  const harness = await renderHook(() => useGlyphs())
  const seen = [harness.result.current.glyphId]

  for (let i = 0; i < 4; i += 1) {
    await harness.run(() => harness.result.current.next())
    seen.push(harness.result.current.glyphId)
  }

  assert.deepEqual(
    seen,
    ['spiral', 'puzzle', 'feather', 'crystal', 'spiral'],
    'a right-to-left swipe advances, and the fourth wraps to the first',
  )

  const backwards = [harness.result.current.glyphId]
  for (let i = 0; i < 4; i += 1) {
    await harness.run(() => harness.result.current.prev())
    backwards.push(harness.result.current.glyphId)
  }

  assert.deepEqual(
    backwards,
    ['spiral', 'crystal', 'feather', 'puzzle', 'spiral'],
    'and a left-to-right swipe walks back through the same ring',
  )

  await harness.unmount()
})

test('setGlyph jumps straight to a glyph, and the melody follows', async () => {
  const harness = await renderHook(() => useGlyphs())

  await harness.run(() => harness.result.current.setGlyph('crystal'))
  assert.equal(harness.result.current.glyphId, 'crystal')
  assert.equal(harness.result.current.glyph.name, 'The Crystal Preserves')
  assert.deepEqual(harness.result.current.glyph.notes.length > 0, true)

  await harness.unmount()
})

test('useGlyphs follows a loadMusicData() swap to a cosmology with no Ava8 glyph in it', async () => {
  const harness = await renderHook(() => useGlyphs())
  try {
    assert.equal(harness.result.current.glyphId, 'spiral')

    loadMusicData(tideCosmology)
    assert.deepEqual(glyphIds(), ['ebb', 'slack', 'flood'], 'core swapped')

    // The hook re-reads through core's accessors, so the next render sees it.
    await harness.rerender()

    assert.deepEqual(harness.result.current.ids, ['ebb', 'slack', 'flood'])
    assert.equal(
      harness.result.current.glyphId,
      'ebb',
      'the vanished glyph resolves to the first of the new cosmology',
    )
    assert.equal(harness.result.current.glyph.name, 'The Ebb')
    assert.equal(harness.result.current.glyph.emoji, '🌊')

    // The ring is the new one: three glyphs, wrapping at three.
    const ring = [harness.result.current.glyphId]
    for (let i = 0; i < 3; i += 1) {
      await harness.run(() => harness.result.current.next())
      ring.push(harness.result.current.glyphId)
    }
    assert.deepEqual(ring, ['ebb', 'slack', 'flood', 'ebb'])

    await harness.run(() => harness.result.current.prev())
    assert.equal(harness.result.current.glyphId, 'flood', 'and it wraps backwards at three too')
    assert.equal(harness.result.current.glyph.name, 'The Flood')

    // Swap back: the hook follows that too.
    resetMusicData()
    await harness.rerender()
    assert.deepEqual(harness.result.current.ids, ['spiral', 'puzzle', 'feather', 'crystal'])
    assert.equal(harness.result.current.glyphId, 'spiral')
    assert.equal(harness.result.current.glyph.name, 'The Spiral Awakens')
  } finally {
    resetMusicData()
    await harness.unmount()
  }
})

test('the ids array keeps its identity while the cosmology does not change', async () => {
  const harness = await renderHook(() => useGlyphs())
  const first = harness.result.current.ids

  await harness.rerender()
  assert.equal(harness.result.current.ids, first, 'safe to put in a dependency array')

  try {
    loadMusicData(tideCosmology)
    await harness.rerender()
    assert.notEqual(harness.result.current.ids, first, 'and it does change when the cosmology does')
  } finally {
    resetMusicData()
    await harness.unmount()
  }
})
