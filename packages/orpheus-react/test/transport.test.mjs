import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement, useRef } from 'react'

import { getGlyph } from '@miadi/orpheus-core'

import { AbcPlayer, useAbcExport, useAbcScore } from '../dist/index.js'
import { withFake } from './helpers/fake-abcjs.mjs'
import { mount, renderHook } from './helpers/react.mjs'

const spiral = getGlyph('spiral').abcNotation

/** Mount an `<AbcPlayer>` whose render prop records every state it is handed. */
async function transport(props = {}) {
  const { fake, source } = withFake()
  const states = []
  const harness = await mount(
    createElement(AbcPlayer, { abc: spiral, source, ...props }, (state) => {
      states.push(state)
      return null
    }),
  )
  return { fake, harness, states, latest: () => states[states.length - 1] }
}

test('pause holds the tune and resume carries it on — synth state, not a call count', async () => {
  const { fake, harness, latest } = await transport()

  await harness.run(() => latest().play())
  assert.equal(fake.sounding(), 1)
  assert.equal(latest().isPlaying, true)
  assert.equal(latest().isPaused, false)

  await harness.run(() => latest().pause())
  assert.equal(fake.synths[0].running, false, 'the synth really stopped sounding')
  assert.equal(latest().isPlaying, false)
  assert.equal(latest().isPaused, true)
  assert.equal(fake.synths.length, 1, 'and nothing was rebuilt to do it')

  await harness.run(() => latest().resume())
  assert.equal(fake.synths[0].running, true, 'the same synth resumed')
  assert.equal(fake.synths.length, 1)
  assert.equal(latest().isPlaying, true)
  assert.equal(latest().isPaused, false)

  await harness.run(() => latest().stop())
  assert.equal(latest().isPaused, false, 'stop is not a pause')
  assert.equal(fake.sounding(), 0)

  await harness.unmount()
})

test('pause on a silent player changes nothing', async () => {
  const { fake, harness, latest } = await transport()

  await harness.run(() => latest().pause())
  assert.equal(latest().isPlaying, false)
  assert.equal(latest().isPaused, false)
  assert.equal(fake.find('synth.pause').length, 0)

  await harness.unmount()
})

test('seek moves the playhead through the synth and the cursor timing alike', async () => {
  const { fake, harness, latest } = await transport()

  await harness.run(() => latest().play())
  await harness.run(() => latest().seek(2, 'seconds'))

  const sought = fake.find('synth.seek')
  assert.equal(sought.length, 1)
  assert.equal(sought[0].position, 2)
  assert.equal(sought[0].units, 'seconds')

  const progressed = fake.find('timing.setProgress')
  assert.equal(progressed.length, 1, 'the cursor was moved with the audio, not left behind')
  assert.equal(progressed[0].position, 2)

  assert.equal(latest().currentMs, 2000, 'and the playhead reads where it was sent')

  await harness.run(() => latest().seek(0.5, 'percent'))
  assert.equal(fake.find('synth.seek')[1].units, 'percent')

  await harness.unmount()
})

test('currentMs is a live getter: sixty animation frames cost zero renders', async () => {
  const { fake, harness, states, latest } = await transport()

  await harness.run(() => latest().play())
  const rendersBefore = states.length

  // Exactly what an animation frame does — abcjs's timing firing per note.
  await harness.run(() => {
    fake.cursor().step(1)
    fake.cursor().step(2)
    fake.cursor().step(3)
  })

  assert.equal(
    states.length,
    rendersBefore,
    'three timing events, no re-render — this is why currentMs is a getter',
  )
  assert.equal(latest().currentMs, 1500, 'and it still reads the truth: note 3 is at 1500ms')

  await harness.unmount()
})

test('volume moves the live gain and never rebuilds the synth', async () => {
  const { fake, harness, latest } = await transport()

  await harness.run(() => latest().play())
  assert.equal(fake.gains.length, 1, 'a gain node was spliced in front of the speakers')
  assert.equal(fake.gains[0].gain.value, 1, 'at full level to start')
  assert.equal(latest().volume, 1)

  await harness.run(() => latest().setVolume(0.25))
  assert.equal(fake.gains[0].gain.value, 0.25, 'the audio graph really moved')
  assert.equal(latest().volume, 0.25)
  assert.equal(fake.synths.length, 1, 'mid-tune, on the synth that is already playing')
  assert.equal(fake.sounding(), 1, 'and it never stopped sounding')

  await harness.run(() => latest().setVolume(9))
  assert.equal(latest().volume, 1, 'clamped, and reported as what it will actually be')
  await harness.run(() => latest().setVolume(-3))
  assert.equal(latest().volume, 0)

  await harness.unmount()
})

test('the volume prop reaches a playing tune without a rebuild', async () => {
  const { fake, source } = withFake()
  const states = []
  const view = (volume) =>
    createElement(AbcPlayer, { abc: spiral, source, volume, autoPlay: true }, (state) => {
      states.push(state)
      return null
    })

  const harness = await mount(view(0.8))
  const latest = () => states[states.length - 1]

  assert.equal(fake.sounding(), 1)
  assert.equal(fake.gains[0].gain.value, 0.8, 'the requested level was in place before the first note')
  assert.equal(latest().volume, 0.8)

  await harness.update(view(0.2))
  assert.equal(fake.gains[0].gain.value, 0.2)
  assert.equal(latest().volume, 0.2)
  assert.equal(fake.synths.length, 1, 'moving a slider is not a reason to rebuild a synth')
  assert.equal(fake.sounding(), 1)

  await harness.unmount()
})

test('useAbcExport turns the engraved score into a standalone SVG without touching it', async () => {
  const { source } = withFake()
  const host = document.createElement('div')
  document.body.appendChild(host)

  const harness = await renderHook((props) => {
    const ref = useRef(null)
    ref.current = host
    const score = useAbcScore(ref, props.abc, { source: props.source })
    return { score, exporter: useAbcExport(score.result) }
  }, { abc: spiral, source })

  const live = host.querySelector('svg')
  assert.ok(live)

  const markup = harness.result.current.exporter.toSvgString()
  assert.match(markup, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, 'a document an <img> will accept')
  assert.match(markup, /width="740"/, 'dimensions recovered from the viewBox')
  assert.match(markup, /height="181"/)
  assert.equal(/position\s*:\s*absolute/.test(markup), false, 'no positioning left over')
  assert.match(markup, /The Spiral Awakens/)
  assert.equal((markup.match(/abcjs-notehead/g) ?? []).length, 7, 'every note came along')

  // The score on screen is untouched: the export works on a clone.
  assert.equal(live.getAttribute('width'), null)
  assert.match(live.getAttribute('style'), /position:absolute/)
  assert.equal(host.querySelectorAll('svg').length, 1)

  await harness.unmount()
  host.remove()
})

test('useAbcExport hands back a blob and prints into a frame of its own', async () => {
  const { source } = withFake()
  const host = document.createElement('div')
  document.body.appendChild(host)

  const harness = await renderHook((props) => {
    const ref = useRef(null)
    ref.current = host
    const score = useAbcScore(ref, props.abc, { source: props.source })
    return useAbcExport(score.result)
  }, { abc: spiral, source })

  const blob = harness.result.current.toSvgBlob()
  assert.ok(blob)
  assert.equal(blob.type, 'image/svg+xml;charset=utf-8')
  assert.match(await blob.text(), /The Spiral Awakens/)

  harness.result.current.print()

  const frame = document.querySelector('iframe[data-ava8-print]')
  assert.ok(frame, 'an off-screen frame, not a popup a blocker would eat')
  assert.match(frame.getAttribute('style'), /position:fixed/)
  assert.equal(frame.contentDocument.title, 'The Spiral Awakens', 'named for the tune')
  assert.ok(frame.contentDocument.querySelector('svg'), 'and holding the score by itself')
  assert.equal(
    frame.contentDocument.querySelectorAll('path.abcjs-notehead').length,
    7,
    'all of it, not a placeholder',
  )

  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(document.querySelector('iframe[data-ava8-print]'), null, 'and it cleans up after')

  await harness.unmount()
  host.remove()
})

test('useAbcExport with nothing engraved reports nothing and throws nothing', async () => {
  const harness = await renderHook(() => useAbcExport(null))

  assert.equal(harness.result.current.toSvgString(), null)
  assert.equal(harness.result.current.toSvgBlob(), null)
  harness.result.current.print()
  assert.equal(document.querySelector('iframe[data-ava8-print]'), null)

  await harness.unmount()
})
