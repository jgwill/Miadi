import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement, useRef } from 'react'

import { getGlyph } from '@miadi/orpheus-core'

import { AbcScore, useAbcScore } from '../dist/index.js'
import { withFake } from './helpers/fake-abcjs.mjs'
import { mount, renderHook } from './helpers/react.mjs'

const spiral = getGlyph('spiral').abcNotation // 7 noteheads
const crystal = getGlyph('crystal').abcNotation // 8 noteheads

test('AbcScore engraves into its container — real DOM, not a spy', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcScore, { abc: spiral, source }))

  const container = harness.container.querySelector('[data-ava8-score]')
  assert.ok(container, 'the score container is in the tree')
  assert.equal(container.getAttribute('data-ava8-status'), 'ready')

  const svg = container.querySelector('svg')
  assert.ok(svg, 'abcjs painted an <svg> into the container')
  assert.equal(svg.querySelector('title').textContent, 'The Spiral Awakens')
  assert.equal(
    svg.querySelectorAll('path.abcjs-notehead').length,
    7,
    'C2E2G2c2|G2E2C4| is seven noteheads',
  )
  assert.deepEqual(
    [...svg.querySelectorAll('path.abcjs-notehead')].map((p) => p.getAttribute('data-note')),
    ['C', 'E', 'G', 'c', 'G', 'E', 'C'],
  )

  // The tune reached abcjs as itself, and the reconciled render params came with it.
  const render = fake.find('renderAbc')[0]
  assert.equal(render.abc, spiral)
  assert.equal(render.params.responsive, 'resize')
  assert.equal(render.params.add_classes, true)
  assert.equal(typeof render.params.clickListener, 'function')

  await harness.unmount()
})

test('AbcScore ships no CSS: the container carries only what the consumer passes', async () => {
  const { source } = withFake()

  const bare = await mount(createElement(AbcScore, { abc: spiral, source }))
  const bareEl = bare.container.querySelector('[data-ava8-score]')
  assert.equal(bareEl.getAttribute('class'), null, 'no default class names — not even a container')
  assert.equal(bareEl.getAttribute('style'), null)
  await bare.unmount()

  const dressed = await mount(
    createElement(AbcScore, {
      abc: spiral,
      source,
      className: 'host-owns-this',
      style: { padding: '4px' },
    }),
  )
  const dressedEl = dressed.container.querySelector('[data-ava8-score]')
  assert.equal(dressedEl.getAttribute('class'), 'host-owns-this')
  assert.equal(dressedEl.style.padding, '4px')
  await dressed.unmount()
})

test('changing the abc prop re-engraves and leaves nothing of the previous tune', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcScore, { abc: spiral, source }))
  const container = harness.container.querySelector('[data-ava8-score]')

  assert.equal(container.querySelectorAll('path.abcjs-notehead').length, 7)

  await harness.update(createElement(AbcScore, { abc: crystal, source }))

  assert.equal(container.querySelectorAll('svg').length, 1, 'exactly one score, never two')
  assert.equal(
    container.querySelector('title').textContent,
    'The Crystal Preserves',
    'the previous title is gone',
  )
  assert.equal(
    container.querySelectorAll('path.abcjs-notehead').length,
    8,
    'D2F2A2d2|F2d2A2F2| is eight noteheads',
  )
  assert.equal(container.textContent.includes('The Spiral Awakens'), false)
  assert.equal(fake.find('renderAbc').length, 2, 'one engraving per tune, not one per render')

  await harness.unmount()
})

test('a stable abc prop does not re-engrave on unrelated re-renders', async () => {
  const { fake } = withFake()

  // Fresh object literals every render — the identity a JSX consumer really
  // writes. Same meaning, new objects.
  const props = () =>
    createElement(AbcScore, {
      abc: spiral,
      source: { strategy: 'inject', abcjs: fake },
      padding: { top: 0, left: 0 },
      clickListener: () => {},
      style: { width: '100%' },
    })

  const harness = await mount(props())
  await harness.update(props())
  await harness.update(props())

  assert.equal(fake.find('renderAbc').length, 1, 'options compared by meaning, not identity')
  assert.equal(harness.container.querySelectorAll('path.abcjs-notehead').length, 7)

  // A change of meaning still re-engraves.
  await harness.update(
    createElement(AbcScore, {
      abc: spiral,
      source: { strategy: 'inject', abcjs: fake },
      padding: { top: 12, left: 0 },
      clickListener: () => {},
      style: { width: '100%' },
    }),
  )
  assert.equal(fake.find('renderAbc').length, 2)
  assert.equal(fake.find('renderAbc')[1].params.paddingtop, 12)

  await harness.unmount()
})

test('a render failure reaches onError instead of throwing into the React tree', async () => {
  const { fake, source } = withFake({ throwOnRender: true })
  const seen = []

  const harness = await mount(
    createElement(AbcScore, { abc: spiral, source, onError: (message) => seen.push(message) }),
  )

  assert.deepEqual(seen, ['abcjs could not parse this tune'])

  const container = harness.container.querySelector('[data-ava8-score]')
  assert.ok(container, 'the tree survived the failure')
  assert.equal(container.getAttribute('data-ava8-status'), 'error')
  assert.equal(container.querySelector('svg'), null)
  assert.equal(fake.find('renderAbc:threw').length, 1)

  // And it recovers: a healthy source on the next render engraves normally.
  const healthy = withFake()
  await harness.update(createElement(AbcScore, { abc: spiral, source: healthy.source }))
  assert.equal(container.getAttribute('data-ava8-status'), 'ready')
  assert.equal(container.querySelectorAll('path.abcjs-notehead').length, 7)
  assert.deepEqual(seen, ['abcjs could not parse this tune'], 'no second error')

  await harness.unmount()
})

test('onRendered hands back the RenderResult with the live <svg>', async () => {
  const { source } = withFake()
  const results = []

  const harness = await mount(
    createElement(AbcScore, { abc: spiral, source, onRendered: (result) => results.push(result) }),
  )

  assert.equal(results.length, 1)
  const [result] = results
  assert.ok(result.visualObj)
  assert.ok(result.svg, 'the result carries the rendered <svg> element')
  assert.equal(result.svg, harness.container.querySelector('svg'))
  assert.deepEqual(result.warnings, [])

  await harness.unmount()
})

test('renderError replaces the blank box, and can tell an invalid tune from a missing abcjs', async () => {
  // abcjs itself is broken; the ABC is perfectly good.
  const broken = withFake({ throwOnRender: true })
  const shown = []
  const harness = await mount(
    createElement(AbcScore, {
      abc: spiral,
      source: broken.source,
      renderError: (message, validation) => {
        shown.push({ message, validation })
        return createElement(
          'p',
          { 'data-score-error': validation.valid ? 'engine' : 'tune' },
          message,
        )
      },
    }),
  )

  const shownEl = harness.container.querySelector('[data-score-error]')
  assert.ok(shownEl, 'the failure is something a reader can see, not just a data attribute')
  assert.equal(shownEl.textContent, 'abcjs could not parse this tune')
  assert.equal(
    shownEl.getAttribute('data-score-error'),
    'engine',
    'the tune validates, so this is not the tune’s fault',
  )
  assert.equal(shown[shown.length - 1].validation.valid, true)
  assert.deepEqual(shown[shown.length - 1].validation.errors, [])

  // And the other way round: a healthy abcjs, a tune that is not a tune.
  const healthy = withFake()
  await harness.update(
    createElement(AbcScore, {
      abc: 'not an abc file at all',
      source: healthy.source,
      strict: true,
      renderError: (message, validation) =>
        createElement(
          'p',
          { 'data-score-error': validation.valid ? 'engine' : 'tune' },
          validation.errors.join('; '),
        ),
    }),
  )

  const second = harness.container.querySelector('[data-score-error]')
  assert.equal(second.getAttribute('data-score-error'), 'tune')
  assert.match(second.textContent, /X:|K:/, 'and it says what is missing')

  await harness.unmount()
})

test('warnings and validation are separate: "no title" is not "invalid tune"', async () => {
  const { source } = withFake()
  const untitled = 'X:1\nM:4/4\nL:1/8\nK:C\nCDEF|'

  const harness = await renderHook((props) => {
    const ref = useRef(null)
    ref.current = props.host
    return useAbcScore(ref, props.abc, { source })
  }, { abc: untitled, host: document.body.appendChild(document.createElement('div')) })

  const state = harness.result.current
  assert.equal(state.ready, true, 'an untitled tune still engraves')
  assert.equal(state.error, null)
  assert.equal(state.validation.valid, true, 'and it is a valid tune')
  assert.ok(
    state.validation.warnings.some((w) => /T:/.test(w)),
    'the missing title is a warning, where a consumer can find it',
  )
  assert.deepEqual(state.validation.errors, [])
  assert.deepEqual(state.warnings, [], 'abcjs itself had nothing to complain about')

  await harness.unmount()
})

test('validation is available before the first engraving lands', async () => {
  const { source } = withFake()
  const seen = []

  await renderHook((props) => {
    const ref = useRef(null)
    ref.current = props.host
    const state = useAbcScore(ref, props.abc, { source })
    seen.push({ ready: state.ready, valid: state.validation.valid })
    return state
  }, { abc: spiral, host: document.body.appendChild(document.createElement('div')) }).then(
    (harness) => harness.unmount(),
  )

  assert.equal(seen[0].ready, false, 'the first render has nothing engraved yet')
  assert.equal(seen[0].valid, true, 'and already knows the tune is sound')
})

test('useAbcScore engraves into a ref the caller owns', async () => {
  const { fake, source } = withFake()

  // A container this test owns outright — proof the hook needs no component of
  // ours around it.
  const host = document.createElement('section')
  document.body.appendChild(host)

  function useProbe() {
    const ref = useRef(null)
    ref.current = host
    return useAbcScore(ref, spiral, { source })
  }

  const harness = await renderHook(useProbe)

  assert.equal(harness.result.current.ready, true)
  assert.equal(harness.result.current.error, null)
  assert.equal(host.querySelectorAll('path.abcjs-notehead').length, 7)
  assert.equal(harness.result.current.result.svg, host.querySelector('svg'))
  assert.equal(fake.find('renderAbc').length, 1)

  await harness.unmount()
  assert.equal(host.innerHTML, '', 'unmount clears what it engraved')
  host.remove()
})
