import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { useCaptureLifecycle } from '../dist/index.js'
import { deferred, makeFakeClient, methodsOf } from './helpers/fake-client.mjs'
import { renderHook } from './helpers/react.mjs'

test('the lifecycle mirrors the core: idle → recording ⇄ paused → idle, asking the client in order', async () => {
  const client = makeFakeClient()
  const harness = await renderHook(() => useCaptureLifecycle({ client }))

  assert.equal(harness.result.current.state, 'idle')
  assert.equal(harness.result.current.filename, null)

  await harness.run(() => harness.result.current.start())
  assert.equal(harness.result.current.state, 'recording')
  assert.equal(harness.result.current.filename, 'take-001.m4a')
  assert.equal(harness.result.current.startedAt, '2026-08-11T10:00:00.000Z')

  await harness.run(() => harness.result.current.pause())
  assert.equal(harness.result.current.state, 'paused')

  await harness.run(() => harness.result.current.resume())
  assert.equal(harness.result.current.state, 'recording')

  await harness.run(() => harness.result.current.stop())
  assert.equal(harness.result.current.state, 'idle')
  assert.equal(harness.result.current.filename, null, 'no take in flight after stop')

  assert.deepEqual(methodsOf(client), ['start', 'pause', 'resume', 'stop'])
  await harness.unmount()
})

test('nothing carried anywhere → the stop yields an inbox take, whole and complete', async () => {
  const client = makeFakeClient()
  const stops = []
  const harness = await renderHook(() =>
    useCaptureLifecycle({ client, onStop: (take) => stops.push(take) }),
  )

  await harness.run(() => harness.result.current.start())
  let stopped
  await harness.run(async () => {
    stopped = await harness.result.current.stop()
  })

  assert.deepEqual(stopped.belonging, {}, 'no belonging was ever demanded')
  assert.equal(stopped.inbox, true, 'neither declared = the inbox state')
  assert.equal(stopped.filename, 'take-001.m4a')
  assert.equal(stopped.durationSeconds, 12, 'the service-reported duration wins')
  assert.deepEqual(harness.result.current.lastTake, stopped)
  assert.deepEqual(stops, [stopped], 'onStop handed the host the same take')

  await harness.unmount()
})

test('a belonging frozen at start travels to the stop untouched', async () => {
  const client = makeFakeClient()
  const harness = await renderHook(() => useCaptureLifecycle({ client }))

  await harness.run(() =>
    harness.result.current.start({ episode_path: 'episodes/2026-08-11-episode-320' }),
  )
  let stopped
  await harness.run(async () => {
    stopped = await harness.result.current.stop()
  })

  assert.deepEqual(stopped.belonging, {
    episode_path: 'episodes/2026-08-11-episode-320',
  })
  assert.equal(stopped.inbox, false)
  await harness.unmount()
})

test('stop-declared fields win over frozen ones, and carrying both belongings is legal', async () => {
  const client = makeFakeClient()
  const harness = await renderHook(() => useCaptureLifecycle({ client }))

  await harness.run(() =>
    harness.result.current.start({
      episode_path: 'episodes/first-guess',
      composition: 'song-bird',
    }),
  )
  let stopped
  await harness.run(async () => {
    stopped = await harness.result.current.stop({
      episode_path: 'episodes/the-real-one',
    })
  })

  assert.deepEqual(
    stopped.belonging,
    { episode_path: 'episodes/the-real-one', composition: 'song-bird' },
    'stop wins field-wise; the frozen composition holds — 0/1/2, never xor',
  )
  assert.equal(stopped.inbox, false)

  // And the next take starts clean: the frozen belonging did not leak.
  await harness.run(() => harness.result.current.start())
  let next
  await harness.run(async () => {
    next = await harness.result.current.stop()
  })
  assert.equal(next.inbox, true, 'the previous freeze was cleared at stop')

  await harness.unmount()
})

test("a refused start surfaces the service's words and stays idle; the next success clears them", async () => {
  const client = makeFakeClient({ start: { ok: false, error: 'mic held elsewhere' } })
  const harness = await renderHook(() => useCaptureLifecycle({ client }))

  let result
  await harness.run(async () => {
    result = await harness.result.current.start()
  })
  assert.deepEqual(result, { ok: false, error: 'mic held elsewhere' })
  assert.equal(harness.result.current.state, 'idle')
  assert.equal(harness.result.current.error, 'mic held elsewhere')

  client.answers.start = { ok: true, filename: 'take-002.m4a' }
  await harness.run(() => harness.result.current.start())
  assert.equal(harness.result.current.state, 'recording')
  assert.equal(harness.result.current.error, null, 'success clears the error surface')

  await harness.unmount()
})

test('a client that throws surfaces the message; a failed stop does not pretend the recorder stopped', async () => {
  const client = makeFakeClient({
    stop: () => {
      throw new Error('network down')
    },
  })
  const harness = await renderHook(() => useCaptureLifecycle({ client }))

  await harness.run(() => harness.result.current.start())
  let stopped
  await harness.run(async () => {
    stopped = await harness.result.current.stop()
  })

  assert.equal(stopped, null)
  assert.equal(harness.result.current.error, 'network down')
  assert.equal(
    harness.result.current.state,
    'recording',
    'the recorder may still be running; the hook does not invent an idle',
  )
  assert.equal(harness.result.current.lastTake, null)

  await harness.unmount()
})

test('elapsed time counts recording seconds, holds through pause, and measures the take when the wire is silent', async () => {
  let t = 0
  const client = makeFakeClient({ stop: { ok: true, filename: 'take-003.m4a' } })
  const harness = await renderHook(() =>
    useCaptureLifecycle({ client, now: () => t, tickMs: 1 }),
  )

  await harness.run(() => harness.result.current.start())
  assert.equal(harness.result.current.elapsedSeconds, 0)

  t = 3000
  await harness.run(() => new Promise((resolve) => setTimeout(resolve, 10)))
  assert.equal(harness.result.current.elapsedSeconds, 3)

  await harness.run(() => harness.result.current.pause())
  t = 60_000
  await harness.run(() => new Promise((resolve) => setTimeout(resolve, 10)))
  assert.equal(harness.result.current.elapsedSeconds, 3, 'paused time does not count')

  await harness.run(() => harness.result.current.resume())
  t = 62_000
  await harness.run(() => new Promise((resolve) => setTimeout(resolve, 10)))
  assert.equal(harness.result.current.elapsedSeconds, 5, '3s banked + 2s since resume')

  let stopped
  await harness.run(async () => {
    stopped = await harness.result.current.stop()
  })
  assert.equal(
    stopped.durationSeconds,
    5,
    "the hook's own measure serves when the service reports no duration",
  )
  assert.equal(harness.result.current.elapsedSeconds, 5, 'the final elapsed holds after stop')

  await harness.unmount()
})

test("refresh adopts the service's truth in both directions", async () => {
  const client = makeFakeClient({
    status: {
      state: 'recording',
      filename: 'already-rolling.m4a',
      startedAt: '2026-08-11T09:59:00.000Z',
      segments: 2,
    },
  })
  const harness = await renderHook(() => useCaptureLifecycle({ client }))

  assert.equal(harness.result.current.state, 'idle', 'no fetch happens on mount')
  await harness.run(() => harness.result.current.refresh())
  assert.equal(harness.result.current.state, 'recording')
  assert.equal(harness.result.current.filename, 'already-rolling.m4a')

  client.answers.status = { state: 'idle', filename: null, startedAt: null, segments: 0 }
  await harness.run(() => harness.result.current.refresh())
  assert.equal(harness.result.current.state, 'idle')
  assert.equal(harness.result.current.filename, null)

  assert.deepEqual(methodsOf(client), ['status', 'status'])
  await harness.unmount()
})

test('re-entrant actions are refused while one is in flight', async () => {
  const gate = deferred()
  const client = makeFakeClient({ start: () => gate.promise })
  const harness = await renderHook(() => useCaptureLifecycle({ client }))

  let first
  await harness.run(() => {
    first = harness.result.current.start()
  })
  assert.equal(harness.result.current.pending, true)

  let second
  await harness.run(async () => {
    second = await harness.result.current.start()
  })
  assert.deepEqual(second, { ok: false, error: 'an action is already in flight' })

  await harness.run(async () => {
    gate.resolve({ ok: true, filename: 'take-004.m4a' })
    await first
  })
  assert.equal(harness.result.current.state, 'recording')
  assert.equal(harness.result.current.pending, false)
  assert.deepEqual(methodsOf(client), ['start'], 'the client was only asked once')

  await harness.unmount()
})
