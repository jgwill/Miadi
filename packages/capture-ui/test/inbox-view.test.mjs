import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { InboxView } from '../dist/index.js'
import { makeFakeClient, methodsOf } from './helpers/fake-client.mjs'
import { click, mount, selectValue } from './helpers/react.mjs'

const episodes = [{ path: 'episodes/2026-08-11-episode-320' }]

const takes = [
  {
    id: 'capture:take-030.m4a',
    filename: 'take-030.m4a',
    kind: 'audio',
    uri: 'takes/take-030.m4a',
    device: 'pixel-8',
    startedAt: '2026-08-11T11:00:00.000Z',
    durationSeconds: 7,
  },
  {
    filename: 'take-031.mp4',
    kind: 'video',
  },
  {
    filename: 'take-032.m4a',
    kind: 'audio',
    episode_path: 'episodes/2026-08-09-episode-318',
  },
  {
    filename: 'take-033.mid',
    kind: 'midi',
    composition: 'song-bird',
  },
]

test('the inbox keeps only takes with no declared belonging, each row offering assign', async () => {
  const client = makeFakeClient()
  const harness = await mount(createElement(InboxView, { takes, episodes, client }))

  const rows = [...harness.container.querySelectorAll('li.capture-take')]
  assert.deepEqual(
    rows.map((row) => row.querySelector('.capture-take-filename').textContent),
    ['take-030.m4a', 'take-031.mp4'],
    'the episode-bound and musical-composition-bound takes stay out of the inbox',
  )
  for (const row of rows) {
    assert.equal(row.dataset.inbox, 'true')
    assert.notEqual(row.querySelector('.capture-assign-picker'), null, 'every inbox row can assign')
  }

  await harness.unmount()
})

test('assigning from the inbox upserts with the ORIGINAL id and hands the host take + result + record', async () => {
  const client = makeFakeClient()
  const assigned = []
  const harness = await mount(
    createElement(InboxView, {
      takes,
      episodes,
      client,
      onAssigned: (take, result, registration) =>
        assigned.push({ take, result, registration }),
    }),
  )

  const firstRow = harness.container.querySelector('li.capture-take')
  await harness.run(() =>
    selectValue(firstRow.querySelector('select'), 'episodes/2026-08-11-episode-320'),
  )
  await harness.run(() => click(firstRow.querySelector('.capture-assign-button')))

  assert.deepEqual(methodsOf(client), ['register'])
  const record = client.calls[0].arg
  assert.equal(record.id, 'capture:take-030.m4a', 'the id law holds through composition')
  assert.equal(record.episode_path, 'episodes/2026-08-11-episode-320')

  assert.equal(assigned.length, 1)
  assert.equal(assigned[0].take.filename, 'take-030.m4a')
  assert.equal(assigned[0].registration, record)

  await harness.unmount()
})

test('an empty inbox says every take has a belonging; renderAssign replaces the default picker', async () => {
  const client = makeFakeClient()
  const settled = takes.filter((take) => take.episode_path || take.composition)
  const empty = await mount(
    createElement(InboxView, { takes: settled, episodes, client }),
  )
  assert.equal(
    empty.container.querySelector('.capture-inbox').textContent,
    'Inbox is empty — every take has a belonging.',
  )
  await empty.unmount()

  const custom = await mount(
    createElement(InboxView, {
      takes,
      episodes,
      client,
      renderAssign: (take) =>
        createElement('button', { className: 'host-assign' }, `file ${take.filename}`),
    }),
  )
  assert.deepEqual(
    [...custom.container.querySelectorAll('.host-assign')].map((el) => el.textContent),
    ['file take-030.m4a', 'file take-031.mp4'],
  )
  assert.equal(custom.container.querySelector('.capture-assign-picker'), null)
  await custom.unmount()
})
