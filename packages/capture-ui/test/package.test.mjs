import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import {
  AssignToEpisodePicker,
  defaultRegistrationOf,
  formatSeconds,
  InboxView,
  isInbox,
  isInboxTake,
  mergeBelonging,
  RecordButton,
  RecorderPanel,
  TakeList,
  useCaptureLifecycle,
} from '../dist/index.js'

test('the package exports one hook, five components, and the belonging helpers', () => {
  for (const [name, exported] of Object.entries({
    useCaptureLifecycle,
    RecordButton,
    RecorderPanel,
    TakeList,
    InboxView,
    AssignToEpisodePicker,
    isInbox,
    isInboxTake,
    mergeBelonging,
    defaultRegistrationOf,
    formatSeconds,
  })) {
    assert.equal(typeof exported, 'function', `${name} is exported`)
  }
})

test('the belonging algebra is 0/1/2, never xor', () => {
  assert.equal(isInbox(undefined), true)
  assert.equal(isInbox({}), true)
  assert.equal(isInbox({ episode_path: 'episodes/ep-320' }), false)
  assert.equal(isInbox({ composition: 'song-bird' }), false)
  assert.equal(isInbox({ episode_path: 'episodes/ep-320', composition: 'song-bird' }), false)

  assert.deepEqual(mergeBelonging(undefined, undefined), {}, 'nothing anywhere = inbox')
  assert.deepEqual(
    mergeBelonging({ episode_path: 'frozen' }, undefined),
    { episode_path: 'frozen' },
    'a start-frozen field holds when stop is silent',
  )
  assert.deepEqual(
    mergeBelonging({ episode_path: 'frozen', composition: 'song-bird' }, { episode_path: 'declared' }),
    { episode_path: 'declared', composition: 'song-bird' },
    'stop wins field-wise; both belongings ride together',
  )
})

test('defaultRegistrationOf carries the original id and never invents one', () => {
  const withId = defaultRegistrationOf(
    { id: 'capture:take-040.m4a', filename: 'take-040.m4a', kind: 'audio' },
    { episode_path: 'episodes/ep-320' },
  )
  assert.equal(withId.id, 'capture:take-040.m4a')
  assert.equal(withId.episode_path, 'episodes/ep-320')
  assert.equal(withId.uri, 'take-040.m4a', 'uri falls back to the filename')
  assert.equal(withId.origin, 'captured')

  const withoutId = defaultRegistrationOf(
    { filename: 'take-041.mp4', kind: 'video', origin: 'derived' },
    {},
  )
  assert.equal('id' in withoutId, false, 'no id in, no id out')
  assert.equal('episode_path' in withoutId, false)
  assert.equal('composition' in withoutId, false)
  assert.equal(withoutId.origin, 'derived')
})

test('formatSeconds reads as a clock', () => {
  assert.equal(formatSeconds(0), '0:00')
  assert.equal(formatSeconds(7), '0:07')
  assert.equal(formatSeconds(61), '1:01')
  assert.equal(formatSeconds(3600), '1:00:00')
  assert.equal(formatSeconds(3725), '1:02:05')
})
