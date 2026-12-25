import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement, useRef } from 'react'

import { getGlyph } from '@miadi/orpheus-core'

import { AbcScore, useAbcScore } from '../dist/index.js'
import { ABCJS_CONTAINER_CLASS, withFake } from './helpers/fake-abcjs.mjs'
import { mount, renderHook } from './helpers/react.mjs'

const spiral = getGlyph('spiral').abcNotation
const crystal = getGlyph('crystal').abcNotation

const outerOf = (container) => container.querySelector('[data-ava8-score]')
const canvasOf = (container) => container.querySelector('[data-ava8-canvas]')

test('abcjs owns an inner div; React owns the outer one, byte for byte', async () => {
  const { source } = withFake()
  const harness = await mount(
    createElement(AbcScore, {
      abc: spiral,
      source,
      className: 'host-owns-this',
      style: { padding: '4px' },
    }),
  )

  const outer = outerOf(harness.container)
  const canvas = canvasOf(harness.container)

  // The premise: abcjs really did write on the element it was handed, exactly
  // the way it does in a browser. Without this the rest proves nothing.
  assert.ok(
    canvas.getAttribute('class').includes(ABCJS_CONTAINER_CLASS),
    'abcjs appended its container class to the inner div',
  )
  assert.match(canvas.getAttribute('style'), /padding-bottom:\s*24\.5%/)
  assert.ok(canvas.querySelector('svg'), 'and painted into it')

  // And the element React believes it owns is untouched.
  assert.equal(outer.getAttribute('class'), 'host-owns-this')
  assert.equal(outer.getAttribute('style'), 'padding: 4px;')

  const beforeClass = outer.getAttribute('class')
  const beforeStyle = outer.getAttribute('style')

  // A full render/teardown cycle: the tune changes, so the previous engraving is
  // released and a new one painted.
  await harness.update(
    createElement(AbcScore, {
      abc: crystal,
      source,
      className: 'host-owns-this',
      style: { padding: '4px' },
    }),
  )

  assert.equal(outerOf(harness.container).getAttribute('class'), beforeClass)
  assert.equal(outerOf(harness.container).getAttribute('style'), beforeStyle)
  assert.equal(
    canvasOf(harness.container).querySelectorAll('path.abcjs-notehead').length,
    8,
    'and the new tune is the one on screen',
  )

  await harness.unmount()
})

test('React never renders a child into the element abcjs paints', async () => {
  const { source } = withFake({ throwOnRender: true })
  const harness = await mount(
    createElement(AbcScore, {
      abc: spiral,
      source,
      renderError: (message) => createElement('p', { 'data-oops': '' }, message),
    }),
  )

  const outer = outerOf(harness.container)
  const canvas = canvasOf(harness.container)
  const message = outer.querySelector('[data-oops]')

  assert.ok(message, 'the error node rendered')
  assert.equal(message.parentElement, outer, 'as a sibling of the canvas')
  assert.equal(canvas.contains(message), false, 'never inside it — abcjs would fight React for it')

  await harness.unmount()
})

test('releaseScoreContainer puts back the class and style abcjs overwrote', async () => {
  const { source } = withFake()

  const host = document.createElement('figure')
  host.setAttribute('class', 'mine')
  host.setAttribute('style', 'margin: 0px;')
  document.body.appendChild(host)

  const pristineClass = host.getAttribute('class')
  const pristineStyle = host.getAttribute('style')

  function useProbe() {
    const ref = useRef(null)
    ref.current = host
    return useAbcScore(ref, spiral, { source })
  }

  const harness = await renderHook(useProbe)

  assert.equal(harness.result.current.ready, true)
  assert.notEqual(host.getAttribute('class'), pristineClass, 'abcjs did mutate it')
  assert.ok(host.getAttribute('style').includes('padding-bottom'))

  await harness.unmount()

  assert.equal(host.innerHTML, '', 'unmount clears what it engraved')
  assert.equal(
    host.getAttribute('class'),
    pristineClass,
    'and clearing children is not enough — the class came back too',
  )
  assert.equal(host.getAttribute('style'), pristineStyle)

  host.remove()
})

test('a superseded engraving does not leave abcjs attributes on the container', async () => {
  const { fake, source } = withFake()
  const harness = await mount(createElement(AbcScore, { abc: spiral, source }))

  const canvas = canvasOf(harness.container)
  const outer = outerOf(harness.container)

  await harness.update(createElement(AbcScore, { abc: crystal, source }))
  await harness.update(createElement(AbcScore, { abc: spiral, source }))

  assert.equal(fake.find('renderAbc').length, 3)
  assert.equal(canvas.querySelectorAll('svg').length, 1, 'exactly one engraving, never stacked')
  assert.equal(
    canvas.getAttribute('class'),
    ABCJS_CONTAINER_CLASS,
    'the class was restored between renders, so it never accumulated',
  )
  assert.equal(outer.getAttribute('class'), null, 'and the outer div stayed bare throughout')

  await harness.unmount()
})
