import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { getGlyph, glyphIds } from '@miadi/orpheus-core'

import { AbcPlayer, AbcScore, Ava8Provider, useAva8, useGlyphs } from '../dist/index.js'
import { withFake } from './helpers/fake-abcjs.mjs'
import { mount, renderHook } from './helpers/react.mjs'

const spiral = getGlyph('spiral').abcNotation

const soloCosmology = {
  glyphs: {
    knot: {
      id: 'knot',
      name: 'The Knot',
      emoji: '🪢',
      color: '#abcdef',
      description: 'one glyph, no Ava8',
      notes: ['E4'],
      abcNotation: 'X:1\nT:The Knot\nM:4/4\nL:1/8\nK:Em\nE8|',
    },
  },
  instruments: {},
  glyphInstrumentSettings: {},
}

test('useAva8 outside a provider is empty, not a throw', async () => {
  const harness = await renderHook(() => useAva8())
  assert.deepEqual(harness.result.current, {})
  assert.equal(harness.result.current.source, undefined)
  assert.equal(harness.result.current.soundFontUrl, undefined)
  await harness.unmount()
})

test('Ava8Provider supplies the abcjs source to a descendant score', async () => {
  const { fake, source } = withFake()

  const harness = await mount(
    createElement(Ava8Provider, { source }, createElement(AbcScore, { abc: spiral })),
  )

  // No `source` prop anywhere on AbcScore — it came from context, and it worked.
  assert.equal(fake.find('renderAbc').length, 1)
  assert.equal(harness.container.querySelectorAll('path.abcjs-notehead').length, 7)
  assert.equal(
    harness.container.querySelector('[data-ava8-score]').getAttribute('data-ava8-status'),
    'ready',
  )

  await harness.unmount()
})

test('Ava8Provider supplies the soundfont URL to a descendant player', async () => {
  const { fake, source } = withFake()
  const soundFontUrl = 'https://sf.example.test/banks/'

  const harness = await mount(
    createElement(
      Ava8Provider,
      { source, soundFontUrl },
      createElement(AbcPlayer, { abc: spiral, autoPlay: true, showScore: false }),
    ),
  )

  assert.equal(fake.sounding(), 1)
  assert.equal(fake.find('init')[0].params.options.soundFontUrl, soundFontUrl)

  await harness.unmount()
  assert.equal(fake.sounding(), 0)
})

test('a prop beats the provider default', async () => {
  const { fake: contextFake, source: contextSource } = withFake()
  const { fake: propFake, source: propSource } = withFake()

  const harness = await mount(
    createElement(
      Ava8Provider,
      { source: contextSource },
      createElement(AbcScore, { abc: spiral, source: propSource }),
    ),
  )

  assert.equal(propFake.find('renderAbc').length, 1)
  assert.equal(contextFake.find('renderAbc').length, 0)

  await harness.unmount()
})

test('Ava8Provider loads a cosmology before its children render, and restores it on unmount', async () => {
  assert.deepEqual(glyphIds(), ['spiral', 'puzzle', 'feather', 'crystal'])

  const firstRender = []
  function Probe() {
    const { glyphId, glyph, ids } = useGlyphs()
    firstRender.push({ glyphId, name: glyph.name, ids })
    return createElement('span', { 'data-glyph': glyphId }, glyph.name)
  }

  const harness = await mount(
    createElement(Ava8Provider, { musicData: soloCosmology }, createElement(Probe)),
  )

  assert.equal(
    firstRender[0].glyphId,
    'knot',
    'the child never saw the built-in cosmology, not even for one render',
  )
  assert.deepEqual(firstRender[0].ids, ['knot'])
  assert.equal(harness.container.querySelector('[data-glyph]').textContent, 'The Knot')
  assert.deepEqual(glyphIds(), ['knot'])

  await harness.unmount()

  assert.deepEqual(
    glyphIds(),
    ['spiral', 'puzzle', 'feather', 'crystal'],
    'unmount put the shipped cosmology back',
  )
})
