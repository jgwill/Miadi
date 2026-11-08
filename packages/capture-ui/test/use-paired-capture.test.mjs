import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { usePairedCapture } from '../dist/index.js'
import { renderHook } from './helpers/react.mjs'

function adapters(log, { failMovementStart = false } = {}) {
  return {
    sound: {
      start: async () => log.push('sound:start'),
      stop: async () => (log.push('sound:stop'), { voice: 'v.m4a', mid: 'v.mid' }),
      isComplete: (take) => Boolean(take?.voice && take?.mid),
      members: (take) => ({ voice: take.voice, songbirdMidi: take.mid }),
    },
    movement: {
      start: async () => {
        log.push('movement:start')
        if (failMovementStart) throw new Error('no sensors')
      },
      stop: async () => (log.push('movement:stop'), { attached: true, movement: 'm.jsonl' }),
      isComplete: (result) => result?.attached === true,
      members: (result) => ({ movement: result.movement }),
    },
  }
}

test('a paired capture starts both, stops both, and settles complete with every member', async () => {
  const log = []
  const settled = []
  const harness = await renderHook(() =>
    usePairedCapture({ ...adapters(log), createId: () => 'pair-1', onSettled: (state) => settled.push(state.state) }),
  )
  assert.equal(harness.result.current.state.state, 'idle')
  assert.equal(harness.result.current.active, false)

  await harness.run(() => harness.result.current.start({ composition: 'song' }))
  assert.equal(harness.result.current.state.state, 'recording')
  assert.equal(harness.result.current.state.id, 'pair-1')
  assert.equal(harness.result.current.active, true)

  await harness.run(() => harness.result.current.stop())
  const done = harness.result.current.state
  assert.equal(done.state, 'complete')
  assert.deepEqual(done.members, { voice: 'v.m4a', songbirdMidi: 'v.mid', movement: 'm.jsonl' })
  assert.equal(harness.result.current.active, false)
  assert.equal(harness.result.current.error, null)
  assert.deepEqual(settled, ['complete'])
  assert.deepEqual(log.sort(), ['movement:start', 'movement:stop', 'sound:start', 'sound:stop'])
  await harness.unmount()
})

test('one channel that cannot start leaves the other recording, and the pair settles partial', async () => {
  const log = []
  const harness = await renderHook(() => usePairedCapture(adapters(log, { failMovementStart: true })))
  await harness.run(() => harness.result.current.start())
  assert.equal(harness.result.current.state.state, 'recording')
  assert.equal(harness.result.current.state.channels.movement.error, 'no sensors')
  await harness.run(() => harness.result.current.stop())
  assert.equal(harness.result.current.state.state, 'partial')
  assert.ok(!log.includes('movement:stop'), 'a channel that never started is not stopped')
  await harness.unmount()
})

test('a refused start or stop is an error in words, never a throw into the page', async () => {
  const harness = await renderHook(() => usePairedCapture(adapters([])))
  let answer
  await harness.run(async () => {
    answer = await harness.result.current.stop()
  })
  assert.equal(answer, null)
  assert.equal(harness.result.current.error, 'No paired capture is active')
  await harness.unmount()
})

test('the latest adapters are the ones called, even when the page re-renders mid-capture', async () => {
  const calls = []
  let version = 'first'
  const make = () => ({
    sound: { start: async () => calls.push(`sound:start:${version}`), stop: async () => (calls.push(`sound:stop:${version}`), {}) },
    movement: { start: async () => {}, stop: async () => ({}) },
  })
  const harness = await renderHook(() => usePairedCapture(make()))
  await harness.run(() => harness.result.current.start())
  version = 'second'
  await harness.rerender()
  await harness.run(() => harness.result.current.stop())
  assert.deepEqual(calls, ['sound:start:first', 'sound:stop:second'])
  await harness.unmount()
})
