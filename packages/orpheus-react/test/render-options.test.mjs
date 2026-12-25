import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { abcjsRenderParams } from '@miadi/orpheus-abcjs'
import { getGlyph } from '@miadi/orpheus-core'

import { AbcScore } from '../dist/index.js'
import { renderKey, normalizePadding } from '../dist/identity.js'
import { win } from './helpers/dom.mjs'
import { withFake } from './helpers/fake-abcjs.mjs'
import { mount } from './helpers/react.mjs'

const spiral = getGlyph('spiral').abcNotation
const require = createRequire(import.meta.url)

/**
 * Every member of `RenderOptions`, read out of the declarations
 * `@miadi/orpheus-abcjs` actually ships.
 *
 * The point of reading them rather than listing them: the day that interface
 * grows a member, this file learns about it without anyone editing this file.
 */
function renderOptionFields() {
  const declaration = readFileSync(
    require.resolve('@miadi/orpheus-abcjs/package.json').replace(/package\.json$/, 'dist/render.d.ts'),
    'utf8',
  )
  const start = declaration.indexOf('export interface RenderOptions {')
  assert.notEqual(start, -1, 'RenderOptions is declared where this test expects it')
  const body = declaration.slice(start, declaration.indexOf('\n}', start))
  const fields = [...body.matchAll(/^ {4}(\w+)\??:/gm)].map((match) => match[1])
  assert.ok(fields.length >= 15, `expected the whole interface, parsed ${fields.length} members`)
  return fields
}

/** Options routed somewhere other than the key, each for a documented reason. */
const routedElsewhere = new Set(['clickListener', 'source'])

test('every RenderOptions field takes part in the render key — none can be silently dropped', () => {
  const fields = renderOptionFields()
  const base = renderKey({})

  for (const field of fields) {
    if (routedElsewhere.has(field)) continue
    assert.notEqual(
      renderKey({ [field]: '__probe__' }),
      base,
      `${field} does not change the render key: a score would keep the previous engraving forever`,
    )
  }

  // And the two exceptions really are exceptions, on purpose.
  assert.equal(renderKey({ clickListener: () => {} }), base, 'callbacks never re-engrave')
  assert.equal(renderKey({ source: { strategy: 'cdn', url: 'x' } }), base, 'source is sameSource()')
})

test('the render key is about meaning, not about how the options were written', () => {
  assert.equal(
    renderKey({ padding: 8 }),
    renderKey({ padding: { top: 8, right: 8, bottom: 8, left: 8 } }),
    'a bare number and four equal sides are the same engraving',
  )
  assert.deepEqual(normalizePadding(8), { top: 8, right: 8, bottom: 8, left: 8 })
  assert.equal(normalizePadding(undefined), undefined)

  assert.equal(
    renderKey({ responsive: true, scale: 2 }),
    renderKey({ scale: 2, responsive: true }),
    'property order is not meaning',
  )
  assert.equal(
    renderKey({ wrap: { preferredMeasuresPerLine: 4 } }),
    renderKey({ wrap: { preferredMeasuresPerLine: 4 } }),
    'nested option objects compare by value',
  )
  assert.notEqual(
    renderKey({ wrap: { preferredMeasuresPerLine: 4 } }),
    renderKey({ wrap: { preferredMeasuresPerLine: 2 } }),
  )
  assert.notEqual(
    renderKey({ abcjsParams: { jazzchords: true } }),
    renderKey({ abcjsParams: { jazzchords: false } }),
    'the escape hatch is part of the engraving too',
  )
  assert.equal(
    renderKey({ staffWidth: undefined }),
    renderKey({}),
    'an explicit undefined is the same as an absent option',
  )
})

test('AbcScore forwards the whole of RenderOptions to abcjs, not a hand-picked subset', async () => {
  const { fake, source } = withFake()

  const options = {
    responsive: false,
    scale: 0.8,
    staffWidth: 610,
    addClasses: false,
    padding: { top: 1, right: 2, bottom: 3, left: 4 },
    tuneIndex: 0,
    format: { titlefont: 'serif 20' },
    selectionColor: '#00ff88',
    dragColor: '#8800ff',
    wrap: { preferredMeasuresPerLine: 2 },
    tablature: [{ instrument: 'guitar' }],
    visualTranspose: -2,
    ariaLabel: 'The Spiral Awakens, engraved',
    print: true,
    abcjsParams: { jazzchords: true, oneSvgPerLine: true },
  }

  const harness = await mount(createElement(AbcScore, { abc: spiral, source, ...options }))

  const sent = fake.find('renderAbc')[0].params
  // What the layer below would produce for exactly these options. Comparing
  // against it means this test cannot drift from `abcjsRenderParams`.
  const expected = abcjsRenderParams({ ...options, clickListener: () => {} })

  assert.deepEqual(
    Object.keys(sent).sort(),
    Object.keys(expected).sort(),
    'a named option that never reaches abcjs is an option the consumer wrote for nothing',
  )
  for (const [name, value] of Object.entries(expected)) {
    if (typeof value === 'function') continue
    assert.deepEqual(sent[name], value, `${name} arrived unchanged`)
  }

  // Spot-check the translations that used to be missing entirely.
  assert.equal(sent.jazzchords, true)
  assert.equal(sent.visualTranspose, -2)
  assert.equal(sent.selectionColor, '#00ff88')
  assert.deepEqual(sent.wrap, { preferredMeasuresPerLine: 2 })
  assert.equal(sent.staffwidth, 610)
  assert.equal(sent.paddingleft, 4)

  await harness.unmount()
})

test('changing a previously-ignored option re-engraves', async () => {
  const { fake, source } = withFake()
  const props = (visualTranspose) =>
    createElement(AbcScore, { abc: spiral, source, visualTranspose })

  const harness = await mount(props(0))
  assert.equal(fake.find('renderAbc').length, 1)

  await harness.update(props(0))
  assert.equal(fake.find('renderAbc').length, 1, 'same meaning, no rebuild')

  await harness.update(props(5))
  assert.equal(fake.find('renderAbc').length, 2)
  assert.equal(fake.find('renderAbc')[1].params.visualTranspose, 5)

  await harness.unmount()
})

test('strict rejects an invalid tune instead of painting it, and says which errors', async () => {
  const { source } = withFake()
  const seen = []
  const shown = []

  const harness = await mount(
    createElement(AbcScore, {
      abc: 'T:no headers at all\nCDEF|',
      source,
      strict: true,
      onError: (message) => seen.push(message),
      renderError: (message, validation) => {
        shown.push({ message, validation })
        return null
      },
    }),
  )

  assert.equal(seen.length, 1)
  assert.match(seen[0], /does not validate/)
  assert.equal(shown[shown.length - 1].validation.valid, false)
  assert.ok(shown[shown.length - 1].validation.errors.length > 0, 'and it names them')

  await harness.unmount()
})

class FakeResizeObserver {
  static instances = []

  constructor(callback) {
    this.callback = callback
    this.targets = []
    this.disconnected = false
    FakeResizeObserver.instances.push(this)
  }

  observe(el) {
    this.targets.push(el)
  }

  disconnect() {
    this.disconnected = true
    this.targets = []
  }

  /** What a layout change would have delivered. */
  emit(width) {
    this.callback(
      this.targets.map((target) => ({ target, contentRect: { width, height: 100 } })),
      this,
    )
  }
}

function withResizeObserver(fn) {
  FakeResizeObserver.instances = []
  const original = win.ResizeObserver
  win.ResizeObserver = FakeResizeObserver
  return Promise.resolve(fn()).finally(() => {
    if (original === undefined) delete win.ResizeObserver
    else win.ResizeObserver = original
  })
}

test('reflowOnResize re-engraves at the container width, which is the only real responsive path', async () => {
  await withResizeObserver(async () => {
    const { fake, source } = withFake()
    const harness = await mount(
      createElement(AbcScore, { abc: spiral, source, reflowOnResize: true, wrap: {} }),
    )

    assert.equal(FakeResizeObserver.instances.length, 1, 'one observer, on the abcjs container')
    const observer = FakeResizeObserver.instances[0]
    assert.equal(
      observer.targets[0],
      harness.container.querySelector('[data-ava8-canvas]'),
      'it measures the element abcjs lays the staff out inside',
    )
    assert.equal(fake.find('renderAbc').length, 1)

    await harness.run(() => observer.emit(320))
    assert.equal(fake.find('renderAbc').length, 2, 'a phone-width container re-engraves')
    assert.equal(
      fake.find('renderAbc')[1].params.staffwidth,
      320,
      'abcjs lays the tune out again for the width it has — it does not shrink one layout',
    )

    await harness.run(() => observer.emit(320))
    assert.equal(fake.find('renderAbc').length, 2, 'the same width is not a layout change')

    await harness.run(() => observer.emit(0))
    assert.equal(fake.find('renderAbc').length, 2, 'a detached or hidden container is not a width')

    await harness.run(() => observer.emit(1024))
    assert.equal(fake.find('renderAbc').length, 3)
    assert.equal(fake.find('renderAbc')[2].params.staffwidth, 1024)

    await harness.unmount()
    assert.equal(observer.disconnected, true, 'and the observer is disconnected on unmount')
  })
})

test('without reflowOnResize no observer is installed at all', async () => {
  await withResizeObserver(async () => {
    const { fake, source } = withFake()
    const harness = await mount(
      createElement(AbcScore, { abc: spiral, source, staffWidth: 500 }),
    )

    assert.deepEqual(FakeResizeObserver.instances, [])
    assert.equal(fake.find('renderAbc')[0].params.staffwidth, 500, 'the given width stands')

    await harness.unmount()
  })
})

test('a runtime with no ResizeObserver engraves once and does not throw', async () => {
  const original = win.ResizeObserver
  const globalOriginal = globalThis.ResizeObserver
  delete win.ResizeObserver
  delete globalThis.ResizeObserver
  try {
    const { fake, source } = withFake()
    const harness = await mount(
      createElement(AbcScore, { abc: spiral, source, reflowOnResize: true }),
    )
    assert.equal(fake.find('renderAbc').length, 1)
    assert.equal(
      harness.container.querySelectorAll('path.abcjs-notehead').length,
      7,
      'the score is on screen regardless',
    )
    await harness.unmount()
  } finally {
    if (original !== undefined) win.ResizeObserver = original
    if (globalOriginal !== undefined) globalThis.ResizeObserver = globalOriginal
  }
})
