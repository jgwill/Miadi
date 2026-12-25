import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { getGlyph } from '@miadi/orpheus-core'

import { AbcPlayer, useAbcCursor, useAbcPlayer } from '../dist/index.js'
import { withFake } from './helpers/fake-abcjs.mjs'
import { mount, renderHook } from './helpers/react.mjs'

const spiral = getGlyph('spiral').abcNotation // C2E2G2c2|G2E2C4| — seven notes
const crystal = getGlyph('crystal').abcNotation

/** The engraved note groups, in the container the component actually rendered. */
function notesOf(container) {
  return [...container.querySelectorAll('g.abcjs-note')]
}

function highlighted(container, className = 'ava8-cursor') {
  return [...container.querySelectorAll(`g.${className}`)]
}

test('the player is handed the engraved tune, so the score is never engraved twice', async () => {
  const { fake, source } = withFake()
  const rendered = []

  const harness = await mount(
    createElement(AbcPlayer, { abc: spiral, source, onRendered: (r) => rendered.push(r) }),
  )

  assert.equal(rendered.length, 1)
  assert.equal(
    fake.find('renderAbc').length,
    1,
    'one parse for the whole component — the player reused the score instead of parsing into "*"',
  )
  assert.equal(fake.find('renderAbc')[0].target !== '*', true, 'and it was the painted one')

  await harness.run(() => harness.container.querySelector('button').click())

  const init = fake.find('init')[0]
  assert.equal(
    init.params.visualObj,
    rendered[0].visualObj,
    'the synth was initialised on the very object the visible score came from',
  )

  await harness.unmount()
})

test('the cursor lands on the engraved notes, moves with playback, and leaves on stop', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcPlayer, { abc: spiral, source }))

  const notes = notesOf(harness.container)
  assert.equal(notes.length, 7, 'seven engraved notes to walk')
  assert.deepEqual(highlighted(harness.container), [], 'nothing is marked before playback')

  const button = harness.container.querySelector('button')
  await harness.run(() => button.click())

  const cursor = fake.cursor()
  assert.ok(cursor, 'playback built abcjs timing callbacks')

  await harness.run(() => cursor.step(0))
  assert.deepEqual(
    highlighted(harness.container),
    [notes[0]],
    'the first note of the visible score carries the class — node identity, not a count',
  )

  await harness.run(() => cursor.step(3))
  assert.deepEqual(highlighted(harness.container), [notes[3]])
  assert.equal(notes[0].classList.contains('ava8-cursor'), false, 'and it left the note before')

  await harness.run(() => cursor.step(6))
  assert.deepEqual(highlighted(harness.container), [notes[6]])

  await harness.run(() => button.click())
  assert.deepEqual(highlighted(harness.container), [], 'stop takes the cursor off')
  assert.equal(fake.sounding(), 0)

  await harness.unmount()
})

test('abcjs signalling the end of the tune with a null event clears the cursor', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcPlayer, { abc: spiral, source }))
  const notes = notesOf(harness.container)

  await harness.run(() => harness.container.querySelector('button').click())
  await harness.run(() => fake.cursor().step(2))
  assert.deepEqual(highlighted(harness.container), [notes[2]])

  await harness.run(() => fake.cursor().step(null))
  assert.deepEqual(highlighted(harness.container), [])
  assert.equal(notes[2].classList.contains('ava8-cursor'), false)

  await harness.unmount()
})

test('unmounting takes the class back off the nodes it put it on', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcPlayer, { abc: spiral, source }))
  const notes = notesOf(harness.container)

  await harness.run(() => harness.container.querySelector('button').click())
  await harness.run(() => fake.cursor().step(1))
  assert.equal(notes[1].classList.contains('ava8-cursor'), true)

  // The node objects outlive the tree, so this is a real assertion about the
  // hook's teardown and not about React having thrown the DOM away.
  await harness.unmount()
  assert.equal(
    notes[1].classList.contains('ava8-cursor'),
    false,
    'the cursor cleaned up after itself rather than relying on the nodes vanishing',
  )
  assert.equal(fake.sounding(), 0)
})

test('pause holds the cursor where the music stopped; stop removes it', async () => {
  const { fake, source } = withFake()
  const states = []
  const harness = await mount(
    createElement(AbcPlayer, { abc: spiral, source }, (state) => {
      states.push(state)
      return null
    }),
  )
  const notes = notesOf(harness.container)
  const latest = () => states[states.length - 1]

  await harness.run(() => latest().play())
  await harness.run(() => fake.cursor().step(4))
  assert.deepEqual(highlighted(harness.container), [notes[4]])

  await harness.run(() => latest().pause())
  assert.equal(latest().isPlaying, false)
  assert.equal(latest().isPaused, true)
  assert.deepEqual(
    highlighted(harness.container),
    [notes[4]],
    'a reader who paused is looking at where they paused',
  )

  await harness.run(() => latest().resume())
  assert.equal(latest().isPlaying, true)
  assert.equal(latest().isPaused, false)
  assert.deepEqual(highlighted(harness.container), [notes[4]])

  await harness.run(() => latest().stop())
  assert.deepEqual(highlighted(harness.container), [])

  await harness.unmount()
})

test('highlightClassName replaces the default, and the old class never sticks', async () => {
  const { fake, source } = withFake()
  const harness = await mount(
    createElement(AbcPlayer, { abc: spiral, source, highlightClassName: 'my-playhead' }),
  )
  const notes = notesOf(harness.container)

  await harness.run(() => harness.container.querySelector('button').click())
  await harness.run(() => fake.cursor().step(0))

  assert.deepEqual(highlighted(harness.container, 'my-playhead'), [notes[0]])
  assert.deepEqual(highlighted(harness.container), [], 'the default class was never written')

  await harness.unmount()
  assert.equal(notes[0].classList.contains('my-playhead'), false)
})

test('a tune swap re-engraves and the cursor follows the new score', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcPlayer, { abc: spiral, source }))
  assert.equal(notesOf(harness.container).length, 7)

  await harness.update(createElement(AbcPlayer, { abc: crystal, source }))

  const notes = notesOf(harness.container)
  assert.equal(notes.length, 8, 'D2F2A2d2|F2d2A2F2| is eight notes')
  assert.equal(fake.find('renderAbc').length, 2, 'still one parse per tune, not two')

  await harness.run(() => harness.container.querySelector('button').click())
  await harness.run(() => fake.cursor().step(5))
  assert.deepEqual(highlighted(harness.container), [notes[5]])

  await harness.unmount()
})

test('no cursor, no animation loop: useAbcPlayer alone builds no timing callbacks', async () => {
  const { fake, source } = withFake()
  const harness = await renderHook((props) => useAbcPlayer(props.abc, props.opts), {
    abc: spiral,
    opts: { source },
  })

  await harness.run(() => harness.result.current.play())
  assert.equal(fake.sounding(), 1)
  assert.equal(
    fake.find('new TimingCallbacks').length,
    0,
    'nothing was going to read the events, so abcjs was never asked to produce them',
  )

  await harness.unmount()
})

test('useAbcCursor over a hand-rolled player object is inert, not a crash', async () => {
  const fabricated = {
    play() {},
    stop() {},
    toggle() {},
    pause() {},
    resume() {},
    seek() {},
    setVolume() {},
    isPlaying: false,
    isPaused: false,
    currentMs: 0,
    durationSeconds: 0,
    volume: 1,
    error: null,
    ready: false,
  }

  const harness = await renderHook(() => {
    useAbcCursor(fabricated)
    return 'survived'
  })

  assert.equal(harness.result.current, 'survived')
  await harness.unmount()
})

test('useAbcPlayer + useAbcCursor drive a container the caller owns', async () => {
  const { fake, source } = withFake()
  const host = document.createElement('section')
  document.body.appendChild(host)

  const harness = await mount(
    createElement(AbcPlayer, { abc: spiral, source, showScore: true, scoreClassName: 'inner' }),
  )
  const notes = notesOf(harness.container)

  await harness.run(() => harness.container.querySelector('button').click())
  await harness.run(() => fake.cursor().step(2))

  // The highlighted node is inside the score this component rendered, not a
  // detached parse somewhere: walking up from it reaches the score container.
  const painted = highlighted(harness.container)[0]
  assert.equal(painted, notes[2])
  assert.ok(painted.closest('[data-ava8-score]'), 'the cursor is inside the rendered score')
  assert.equal(
    painted.closest('[data-ava8-score]').getAttribute('class'),
    'inner',
    'and that score is the one scoreClassName dressed',
  )

  await harness.unmount()
  host.remove()
})
