import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { getGlyph } from '@miadi/orpheus-core'

import { AbcPlayer, useAbcPlayer } from '../dist/index.js'
import { withFake } from './helpers/fake-abcjs.mjs'
import { click, mount, renderHook } from './helpers/react.mjs'

const spiral = getGlyph('spiral').abcNotation
const crystal = getGlyph('crystal').abcNotation

test('toggle() starts the tune and stop() silences it — synth state, not a call count', async () => {
  const { fake, source } = withFake()
  const harness = await renderHook((props) => useAbcPlayer(props.abc, props.opts), {
    abc: spiral,
    opts: { source, instrumentId: 'triangle', tempo: 96 },
  })

  assert.equal(harness.result.current.ready, true)
  assert.equal(harness.result.current.isPlaying, false)
  assert.equal(fake.sounding(), 0)

  await harness.run(() => harness.result.current.toggle())

  assert.equal(harness.result.current.isPlaying, true)
  assert.equal(harness.result.current.error, null)
  assert.equal(
    harness.result.current.durationSeconds,
    4,
    'durationSeconds comes from the tune, via the synth — same name as Ava8Player.durationSeconds',
  )
  assert.equal(fake.sounding(), 1, 'one synth is actually running')

  // The whole abcjs lifecycle ran, in the only order abcjs accepts.
  assert.deepEqual(
    fake.order().filter((m) => ['new CreateSynth', 'init', 'prime', 'start'].includes(m)),
    ['new CreateSynth', 'init', 'prime', 'start'],
  )
  // Instrument resolved through @miadi/orpheus-core: triangle -> GM Flute.
  assert.equal(fake.find('init')[0].params.options.program, 73)
  assert.equal(fake.find('init')[0].params.options.qpm, 96)

  await harness.run(() => harness.result.current.toggle())

  assert.equal(harness.result.current.isPlaying, false)
  assert.equal(fake.sounding(), 0, 'nothing is left sounding')

  await harness.run(() => harness.result.current.stop())
  assert.equal(harness.result.current.isPlaying, false)

  await harness.unmount()
})

test('play() then stop() returns isPlaying to false', async () => {
  const { fake, source } = withFake()
  const harness = await renderHook((props) => useAbcPlayer(props.abc, props.opts), {
    abc: spiral,
    opts: { source },
  })

  await harness.run(() => harness.result.current.play())
  assert.equal(harness.result.current.isPlaying, true)
  assert.equal(fake.synths[0].running, true)

  await harness.run(() => harness.result.current.stop())
  assert.equal(harness.result.current.isPlaying, false)
  assert.equal(fake.synths[0].running, false)

  await harness.unmount()
})

test('unmount destroys the player — the synth stops, and stays stopped', async () => {
  const { fake, source } = withFake()
  const harness = await renderHook((props) => useAbcPlayer(props.abc, props.opts), {
    abc: spiral,
    opts: { source },
  })

  await harness.run(() => harness.result.current.play())
  assert.equal(fake.sounding(), 1)

  await harness.unmount()

  assert.equal(fake.sounding(), 0, 'unmount left nothing running')
  assert.equal(fake.synths.length, 1)
  assert.equal(fake.synths[0].running, false)

  const order = fake.order()
  assert.ok(order.indexOf('start') < order.indexOf('stop'), 'stop came after start')
  assert.ok(order.includes('midiBuffer.stop'), 'the defensive midiBuffer teardown ran')
  assert.ok(order.includes('stopAll'), 'ABCJS.synth.stopAll ran')
  assert.ok(
    order.lastIndexOf('stopAll') > order.indexOf('start'),
    'the teardown belongs to this playback, not to a previous one',
  )
})

test('changing abc mid-playback destroys the old player BEFORE building the new one', async () => {
  const { fake, source } = withFake()
  const harness = await renderHook((props) => useAbcPlayer(props.abc, props.opts), {
    abc: spiral,
    opts: { source },
  })

  await harness.run(() => harness.result.current.play())
  assert.equal(fake.sounding(), 1)
  assert.equal(fake.find('renderAbc')[0].abc, spiral)

  await harness.rerender({ abc: crystal, opts: { source } })

  const teardown = fake.indexOf('stop', 0)
  const rebuilt = fake.indexOf('renderAbc', 1)
  assert.notEqual(teardown, -1, 'the old synth was stopped')
  assert.notEqual(rebuilt, -1, 'the new tune was parsed')
  assert.ok(
    teardown < rebuilt,
    `ordering: the old player must be destroyed (${teardown}) before the new one is created (${rebuilt})`,
  )
  assert.ok(fake.indexOf('stopAll', 0) < rebuilt, 'the full teardown precedes the rebuild')

  // Observable outcome, not just ordering: nothing is sounding, the old synth is
  // dead, and the new player is a genuinely different one.
  assert.equal(fake.sounding(), 0)
  assert.equal(fake.synths.length, 1, 'no synth is built until the new tune is played')
  assert.equal(harness.result.current.isPlaying, false)
  assert.equal(harness.result.current.ready, true)
  assert.equal(fake.find('renderAbc')[1].abc, crystal)

  await harness.run(() => harness.result.current.play())
  assert.equal(fake.synths.length, 2, 'the second tune got its own synth')
  assert.equal(fake.synths[0].running, false, 'the first synth was never revived')
  assert.equal(fake.synths[1].running, true)
  assert.equal(fake.sounding(), 1)

  await harness.unmount()
  assert.equal(fake.sounding(), 0)
})

test('a synth that cannot start reports through error and onError, and never claims to play', async () => {
  const { fake, source } = withFake({ failAt: 'init' })
  const seen = []

  const harness = await renderHook((props) => useAbcPlayer(props.abc, props.opts), {
    abc: spiral,
    opts: { source, onError: (err) => seen.push(err.message) },
  })

  await harness.run(() => harness.result.current.play())

  assert.equal(harness.result.current.isPlaying, false)
  assert.equal(harness.result.current.error, 'init exploded')
  assert.deepEqual(seen, ['init exploded'])
  assert.equal(fake.sounding(), 0)

  await harness.unmount()
})

test('AbcPlayer renders a bare semantic button when given no children', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcPlayer, { abc: spiral, source }))

  const button = harness.container.querySelector('button')
  assert.ok(button)
  assert.equal(button.getAttribute('class'), null, 'no class names — the host styles it')
  assert.equal(button.getAttribute('type'), 'button')
  assert.equal(button.disabled, false)
  assert.equal(button.textContent, 'Play')

  // The score came along, engraved, in the same component.
  assert.equal(harness.container.querySelectorAll('path.abcjs-notehead').length, 7)

  await harness.run(() => click(button))
  assert.equal(button.textContent, 'Stop')
  assert.equal(button.getAttribute('aria-pressed'), 'true')
  assert.equal(fake.sounding(), 1)

  await harness.run(() => click(button))
  assert.equal(button.textContent, 'Play')
  assert.equal(fake.sounding(), 0)

  await harness.unmount()
})

test('AbcPlayer children is a render prop over the whole player state', async () => {
  const { fake, source } = withFake()
  const states = []

  const harness = await mount(
    createElement(AbcPlayer, { abc: spiral, source, showScore: false }, (state) => {
      states.push(state)
      return createElement(
        'output',
        { 'data-transport': '' },
        `${state.isPlaying ? 'sounding' : 'silent'} ${state.durationSeconds}s`,
      )
    }),
  )

  assert.equal(harness.container.querySelector('button'), null, 'the default button stepped aside')
  assert.equal(harness.container.querySelector('svg'), null, 'showScore: false engraved nothing')

  const output = harness.container.querySelector('[data-transport]')
  assert.equal(output.textContent, 'silent 4s')

  const latest = states[states.length - 1]
  assert.deepEqual(Object.keys(latest).sort(), [
    'currentMs',
    'durationSeconds',
    'error',
    'isPaused',
    'isPlaying',
    'pause',
    'play',
    'ready',
    'resume',
    'seek',
    'setVolume',
    'stop',
    'toggle',
    'volume',
  ])
  // The cursor channel travels beside the result, not on it: nothing internal
  // leaks into the state a consumer destructures.
  assert.equal(Object.getOwnPropertySymbols(latest).length, 0)

  await harness.run(() => latest.play())
  assert.equal(harness.container.querySelector('[data-transport]').textContent, 'sounding 4s')
  assert.equal(fake.sounding(), 1)

  await harness.unmount()
  assert.equal(fake.sounding(), 0)
})

test('the wrapper and the nested score are dressed separately', async () => {
  const { source } = withFake()
  const harness = await mount(
    createElement(AbcPlayer, {
      abc: spiral,
      source,
      className: 'transport',
      style: { gap: '8px' },
      scoreClassName: 'staff',
      scoreStyle: { overflowX: 'auto' },
    }),
  )

  const wrapper = harness.container.querySelector('[data-ava8-player]')
  const score = harness.container.querySelector('[data-ava8-score]')

  assert.equal(wrapper.getAttribute('class'), 'transport')
  assert.equal(wrapper.style.gap, '8px')
  assert.equal(
    score.getAttribute('class'),
    'staff',
    'the score inside a player was unstylable before 0.2.0',
  )
  assert.equal(score.style.overflowX, 'auto')
  assert.equal(score.style.gap, '', 'and the two sets of styles do not bleed into each other')
  assert.ok(wrapper.contains(score))

  await harness.unmount()
})

test('autoPlay starts on mount and follows the tune when abc changes', async () => {
  const { fake, source } = withFake()
  const harness = await mount(
    createElement(AbcPlayer, { abc: spiral, source, autoPlay: true, showScore: false }),
  )

  assert.equal(fake.sounding(), 1)
  assert.equal(fake.find('renderAbc')[0].abc, spiral)

  await harness.update(
    createElement(AbcPlayer, { abc: crystal, source, autoPlay: true, showScore: false }),
  )

  assert.equal(fake.synths.length, 2, 'the new tune plays on its own synth')
  assert.equal(fake.synths[0].running, false)
  assert.equal(fake.sounding(), 1)

  await harness.unmount()
  assert.equal(fake.sounding(), 0)
})

test('a tempo change rebuilds the synth; an unrelated re-render does not', async () => {
  const { fake, source } = withFake()
  const harness = await renderHook((props) => useAbcPlayer(props.abc, props.opts), {
    abc: spiral,
    opts: { source, tempo: 84 },
  })

  await harness.rerender({ abc: spiral, opts: { source: { ...source }, tempo: 84 } })
  assert.equal(fake.find('renderAbc').length, 1, 'same meaning, no rebuild')

  await harness.rerender({ abc: spiral, opts: { source, tempo: 120 } })
  assert.equal(fake.find('renderAbc').length, 2, 'a new tempo needs a new synth')

  await harness.run(() => harness.result.current.play())
  assert.equal(fake.find('init')[0].params.options.qpm, 120)

  await harness.unmount()
})
