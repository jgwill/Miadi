import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { TakeList } from '../dist/index.js'
import { click, mount } from './helpers/react.mjs'

const fullTake = {
  id: 'capture:episodes/ep-320:take-010.m4a',
  filename: 'take-010.m4a',
  kind: 'audio',
  origin: 'captured',
  durationSeconds: 61,
  episode_path: 'episodes/ep-320',
  composition: 'song-bird',
  hasTranscription: true,
}

const videoInboxTake = {
  filename: 'take-011.mp4',
  kind: 'video',
  durationSeconds: 8,
}

test('a row shows filename, kind, origin, duration, both belongings, and the transcription marker', async () => {
  const harness = await mount(createElement(TakeList, { takes: [fullTake] }))
  const row = harness.container.querySelector('li.capture-take')

  assert.equal(row.querySelector('.capture-take-filename').textContent, 'take-010.m4a')
  assert.equal(row.querySelector('.capture-take-kind').textContent, 'audio')
  assert.equal(row.dataset.takeKind, 'audio')
  assert.equal(row.querySelector('.capture-take-origin').textContent, 'captured')
  assert.equal(row.querySelector('.capture-take-duration').textContent, '1:01')

  const belongings = [...row.querySelectorAll('.capture-take-belonging')]
  assert.deepEqual(
    belongings.map((el) => [el.dataset.belonging, el.textContent]),
    [
      ['episode', 'episodes/ep-320'],
      ['musical-composition', 'song-bird'],
    ],
    'both belongings at once are legal and both are shown',
  )
  assert.equal(row.querySelector('.capture-take-inbox'), null, 'a belonging take is not inbox')
  assert.equal(row.querySelector('.capture-take-transcribed').textContent, 'transcribed')

  await harness.unmount()
})

test('a video take with no declared belonging wears the video badge and the INBOX marker', async () => {
  const harness = await mount(createElement(TakeList, { takes: [videoInboxTake] }))
  const row = harness.container.querySelector('li.capture-take')

  assert.equal(row.dataset.takeKind, 'video')
  assert.equal(row.querySelector('.capture-take-kind').textContent, 'video')
  assert.equal(row.dataset.inbox, 'true')
  assert.equal(row.querySelector('.capture-take-inbox').textContent, 'INBOX')
  assert.equal(row.querySelector('.capture-take-origin'), null, 'unknown origin is not invented')
  assert.equal(row.querySelector('.capture-take-transcribed'), null)

  await harness.unmount()
})

test("an empty list says so, in the host's words when given", async () => {
  const harness = await mount(
    createElement(TakeList, { takes: [], emptyLabel: 'Nothing captured yet.' }),
  )
  const empty = harness.container.querySelector('.capture-take-list')
  assert.equal(empty.dataset.empty, 'true')
  assert.equal(empty.textContent, 'Nothing captured yet.')
  await harness.unmount()
})

test('renderActions fills the per-row slot, and onSelect announces the clicked take', async () => {
  const selected = []
  const harness = await mount(
    createElement(TakeList, {
      takes: [fullTake, videoInboxTake],
      renderActions: (take) =>
        createElement('button', { className: 'host-action' }, `act on ${take.filename}`),
      onSelect: (take) => selected.push(take.filename),
    }),
  )

  const actions = [...harness.container.querySelectorAll('.host-action')]
  assert.deepEqual(
    actions.map((el) => el.textContent),
    ['act on take-010.m4a', 'act on take-011.mp4'],
  )

  const rows = [...harness.container.querySelectorAll('li.capture-take')]
  await harness.run(() => click(rows[1]))
  assert.deepEqual(selected, ['take-011.mp4'])

  await harness.unmount()
})
