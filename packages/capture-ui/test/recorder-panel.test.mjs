import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { RecorderPanel, useCaptureLifecycle } from '../dist/index.js'
import { makeFakeClient } from './helpers/fake-client.mjs'
import { click, mount } from './helpers/react.mjs'

function Host({ client, belonging }) {
  const lifecycle = useCaptureLifecycle({ client })
  return createElement(RecorderPanel, {
    lifecycle,
    ...(belonging !== undefined ? { belonging } : {}),
  })
}

const q = (harness, selector) => harness.container.querySelector(selector)

test('the panel walks the whole lifecycle: state, take in flight, pause/resume, back to idle', async () => {
  const client = makeFakeClient()
  const harness = await mount(createElement(Host, { client }))

  const panel = q(harness, '.capture-recorder-panel')
  assert.equal(panel.dataset.captureState, 'idle')
  assert.equal(q(harness, '.capture-recorder-state').textContent, 'idle')
  assert.equal(q(harness, '.capture-recorder-elapsed').textContent, '0:00')
  assert.equal(q(harness, '.capture-recorder-take'), null, 'no take in flight yet')
  assert.equal(q(harness, '.capture-recorder-pause'), null)
  assert.equal(q(harness, '.capture-recorder-resume'), null)

  await harness.run(() => click(q(harness, '.capture-record-button')))
  assert.equal(panel.dataset.captureState, 'recording')
  assert.equal(q(harness, '.capture-recorder-take').textContent, 'take-001.m4a')
  assert.notEqual(q(harness, '.capture-recorder-pause'), null, 'recording offers pause')

  await harness.run(() => click(q(harness, '.capture-recorder-pause')))
  assert.equal(panel.dataset.captureState, 'paused')
  assert.equal(q(harness, '.capture-recorder-pause'), null)
  assert.notEqual(q(harness, '.capture-recorder-resume'), null, 'paused offers resume')

  await harness.run(() => click(q(harness, '.capture-recorder-resume')))
  assert.equal(panel.dataset.captureState, 'recording')

  await harness.run(() => click(q(harness, '.capture-record-button')))
  assert.equal(panel.dataset.captureState, 'idle')
  assert.equal(q(harness, '.capture-recorder-take'), null)

  await harness.unmount()
})

test("a refusal lands in the error surface as an alert, in the service's own words", async () => {
  const client = makeFakeClient({ pause: { ok: false, error: 'nothing is recording' } })
  const harness = await mount(createElement(Host, { client }))

  await harness.run(() => click(q(harness, '.capture-record-button')))
  await harness.run(() => click(q(harness, '.capture-recorder-pause')))

  const alert = harness.container.querySelector('[role="alert"]')
  assert.notEqual(alert, null)
  assert.equal(alert.textContent, 'nothing is recording')

  await harness.unmount()
})
