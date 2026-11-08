import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { RecordButton, useCaptureLifecycle } from '../dist/index.js'
import { deferred, makeFakeClient, methodsOf } from './helpers/fake-client.mjs'
import { click, mount } from './helpers/react.mjs'

/** The button over its own lifecycle — the shape every host reproduces. */
function Host({ client, belonging, onStop, labels }) {
  const lifecycle = useCaptureLifecycle({ client, ...(onStop ? { onStop } : {}) })
  return createElement(RecordButton, {
    lifecycle,
    ...(belonging !== undefined ? { belonging } : {}),
    ...(labels !== undefined ? { labels } : {}),
  })
}

test('one button, both verbs: Record starts, Stop stops, state rides on data-capture-state', async () => {
  const client = makeFakeClient()
  const harness = await mount(createElement(Host, { client }))
  const button = harness.container.querySelector('button')

  assert.equal(button.textContent, 'Record')
  assert.equal(button.dataset.captureState, 'idle')
  assert.equal(button.getAttribute('aria-pressed'), 'false')

  await harness.run(() => click(button))
  assert.equal(button.textContent, 'Stop')
  assert.equal(button.dataset.captureState, 'recording')
  assert.equal(button.getAttribute('aria-pressed'), 'true')

  await harness.run(() => click(button))
  assert.equal(button.textContent, 'Record')
  assert.equal(button.dataset.captureState, 'idle')

  assert.deepEqual(methodsOf(client), ['start', 'stop'])
  await harness.unmount()
})

test('a belonging prop is frozen at start and declared at stop; omitting it records to the inbox', async () => {
  const client = makeFakeClient()
  const stops = []
  const belonging = { episode_path: 'episodes/2026-08-11-episode-320' }
  const harness = await mount(
    createElement(Host, { client, belonging, onStop: (take) => stops.push(take) }),
  )
  const button = harness.container.querySelector('button')

  await harness.run(() => click(button))
  await harness.run(() => click(button))

  assert.equal(stops.length, 1)
  assert.deepEqual(stops[0].belonging, belonging)
  assert.equal(stops[0].inbox, false)

  // The same button with no belonging: the take lands in the inbox.
  const bare = await mount(
    createElement(Host, { client: makeFakeClient(), onStop: (take) => stops.push(take) }),
  )
  const bareButton = bare.container.querySelector('button')
  await bare.run(() => click(bareButton))
  await bare.run(() => click(bareButton))
  assert.equal(stops[1].inbox, true, 'belonging is optional at every point')

  await harness.unmount()
  await bare.unmount()
})

test("the button disables while an action is in flight, and labels are the host's to choose", async () => {
  const gate = deferred()
  const client = makeFakeClient({ start: () => gate.promise })
  const harness = await mount(
    createElement(Host, { client, labels: { record: 'Roll take', stop: 'Cut' } }),
  )
  const button = harness.container.querySelector('button')

  assert.equal(button.textContent, 'Roll take')
  await harness.run(() => click(button))
  assert.equal(button.disabled, true, 'no double-start while the service is answering')

  await harness.run(() => gate.resolve({ ok: true, filename: 'take-005.m4a' }))
  assert.equal(button.disabled, false)
  assert.equal(button.textContent, 'Cut')

  await harness.unmount()
})
