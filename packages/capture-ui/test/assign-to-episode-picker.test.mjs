import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { AssignToEpisodePicker } from '../dist/index.js'
import { makeFakeClient, methodsOf } from './helpers/fake-client.mjs'
import { click, mount, selectValue } from './helpers/react.mjs'

const episodes = [
  { path: 'episodes/2026-08-09-episode-318', label: 'A folder is a composition' },
  { path: 'episodes/2026-08-11-episode-320' },
]

const inboxTake = {
  id: 'capture:take-020.m4a',
  filename: 'take-020.m4a',
  kind: 'audio',
  origin: 'captured',
  durationSeconds: 42,
  startedAt: '2026-08-11T10:00:00.000Z',
  uri: 'takes/take-020.m4a',
  device: 'pixel-8',
}

test('assignment is an upsert carrying the ORIGINAL take id — the id law, asserted on the wire record', async () => {
  const client = makeFakeClient()
  const assigned = []
  const harness = await mount(
    createElement(AssignToEpisodePicker, {
      take: inboxTake,
      episodes,
      client,
      onAssigned: (result, registration) => assigned.push({ result, registration }),
    }),
  )

  const select = harness.container.querySelector('select')
  const button = harness.container.querySelector('.capture-assign-button')

  assert.deepEqual(
    [...select.querySelectorAll('option')].map((option) => option.textContent),
    ['Choose an episode…', 'A folder is a composition', 'episodes/2026-08-11-episode-320'],
    'the episode list is exactly what the host passed — never fetched',
  )
  assert.equal(button.disabled, true, 'no assignment without a chosen episode')

  await harness.run(() => selectValue(select, 'episodes/2026-08-11-episode-320'))
  assert.equal(button.disabled, false)
  await harness.run(() => click(button))

  assert.deepEqual(methodsOf(client), ['register'], 'register, and nothing else, was called')
  const record = client.calls[0].arg
  assert.equal(record.id, 'capture:take-020.m4a', 'the original id travels — never a new name')
  assert.equal(record.episode_path, 'episodes/2026-08-11-episode-320')
  assert.equal(record.filename, 'take-020.m4a')
  assert.equal(record.kind, 'audio')
  assert.equal(record.origin, 'captured')
  assert.equal(record.uri, 'takes/take-020.m4a')
  assert.equal(record.device, 'pixel-8')
  assert.equal(record.duration_seconds, 42)

  assert.equal(assigned.length, 1)
  assert.equal(assigned[0].result.ok, true)
  assert.equal(assigned[0].registration, record)

  await harness.unmount()
})

test('a take that never had an id sends none, and the registry may then derive one', async () => {
  const client = makeFakeClient()
  const { id, ...neverRegistered } = inboxTake
  const harness = await mount(
    createElement(AssignToEpisodePicker, { take: neverRegistered, episodes, client }),
  )

  await harness.run(() =>
    selectValue(harness.container.querySelector('select'), episodes[0].path),
  )
  await harness.run(() => click(harness.container.querySelector('.capture-assign-button')))

  const record = client.calls[0].arg
  assert.equal('id' in record, false, 'no id is invented client-side')
  assert.equal(record.episode_path, episodes[0].path)

  await harness.unmount()
})

test("a refused assignment surfaces the registry's words and tells the host", async () => {
  const client = makeFakeClient({
    register: { ok: false, error: 'registry unreachable' },
  })
  const errors = []
  const harness = await mount(
    createElement(AssignToEpisodePicker, {
      take: inboxTake,
      episodes,
      client,
      onError: (message) => errors.push(message),
    }),
  )

  await harness.run(() =>
    selectValue(harness.container.querySelector('select'), episodes[0].path),
  )
  await harness.run(() => click(harness.container.querySelector('.capture-assign-button')))

  const alert = harness.container.querySelector('[role="alert"]')
  assert.equal(alert.textContent, 'registry unreachable')
  assert.deepEqual(errors, ['registry unreachable'])

  await harness.unmount()
})

test('a host with a fuller record than the view overrides the upsert via toRegistration', async () => {
  const client = makeFakeClient()
  const harness = await mount(
    createElement(AssignToEpisodePicker, {
      take: inboxTake,
      episodes,
      client,
      toRegistration: (take, belonging) => ({
        filename: take.filename,
        kind: take.kind,
        origin: 'captured',
        uri: `content://media/${take.filename}`,
        device: 'pixel-8-pro',
        started_at: take.startedAt,
        duration_seconds: take.durationSeconds,
        id: take.id,
        ...belonging,
      }),
    }),
  )

  await harness.run(() =>
    selectValue(harness.container.querySelector('select'), episodes[1].path),
  )
  await harness.run(() => click(harness.container.querySelector('.capture-assign-button')))

  const record = client.calls[0].arg
  assert.equal(record.uri, 'content://media/take-020.m4a')
  assert.equal(record.device, 'pixel-8-pro')
  assert.equal(record.id, 'capture:take-020.m4a', 'the id law binds custom builders too')

  await harness.unmount()
})
