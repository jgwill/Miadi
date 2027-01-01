// The parts with no page: which keys are drawn, what a cable says, and a take played back. Invented notes and ports.
import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { startTake } from '@miadi/orpheus-core/played-take'
import { createCable, firstNote, hearTake, keysFrom, octaveFrom, sayNoMidi, whitesIn } from '../dist/index.js'

test('importing the element on a server does nothing', () => assert.equal(globalThis.customElements, undefined))

test('a phone has an octave a finger can play, and a wide page more, with middle C near the middle', () => {
  assert.deepEqual([0, 300, 358, 800, 1180, 4000].map(whitesIn), [7, 7, 8, 18, 26, 29])
  for (const whites of [7, 8, 18, 26, 29]) {
    const keys = keysFrom(firstNote(whites), whites), at = keys.findIndex((key) => key.note === 60) / keys.length
    assert.equal(keys.filter((key) => !key.black).length, whites)
    assert.ok(at >= 0 && at < 0.6, `${whites}: ${at}`)
  }
})

test('the keys are the ones of a piano, and none stands outside', () => {
  assert.deepEqual(keysFrom(60, 8).map(({ note, black, after }) => `${note}${black ? 'b' : ''}@${after}`),
    ['60@0', '61b@1', '62@1', '63b@2', '64@2', '65@3', '66b@4', '67@4', '68b@5', '69@5', '70b@6', '71@6', '72@7'])
  assert.equal(keysFrom(108, 29).at(-1).note, 127)
  let first = 60
  for (let next = first; next !== null; next = octaveFrom(first, 1)) first = next
  assert.equal(first, 108)
  for (let next = first; next !== null; next = octaveFrom(first, -1)) first = next
  assert.equal(first, 12)
})

// ── the cable ──

const port = (id, name, state = 'connected') => ({ id, name, state, onmidimessage: null })
function browser({ ports = [], says = 'yes', allowed = false } = {}) {
  const access = { inputs: new Map(ports.map((one) => [one.id, one])), onstatechange: null }
  const host = {
    asked: 0,
    async requestMIDIAccess() { host.asked += 1; if (says !== 'yes') throw new DOMException('no', says); return access },
    permissions: { query: async () => { if (allowed === 'unknown') throw new TypeError('midi'); return { state: allowed ? 'granted' : 'prompt' } } },
  }
  return { host, access }
}
function cableOf(host) {
  const heard = [], states = []
  const cable = createCable(host, (event, at) => heard.push([event, at]), () => states.push(cable.state))
  return { cable, heard, states }
}

test('a browser with no MIDI says so, and asking it does nothing', async () => {
  const { cable } = cableOf({})
  await cable.connectIfAllowed(); await cable.connect()
  assert.equal(cable.state, 'absent')
})

test('the browser is asked when the person asks, and before that only when it has said yes already', async () => {
  for (const [allowed, asked] of [[false, 0], [true, 1], ['unknown', 0]]) {
    const { host } = browser({ allowed }), { cable } = cableOf(host)
    await cable.connectIfAllowed()
    assert.equal(host.asked, asked, String(allowed))
  }
  const { host } = browser(), { cable, states } = cableOf(host)
  await Promise.all([cable.connect(), cable.connect()])
  assert.deepEqual([host.asked, states], [1, ['asking', 'ready']], 'two touches ask once')
})

test('a refusal is not a machine that fails, and both can be tried again', async () => {
  for (const [says, state] of [['NotAllowedError', 'refused'], ['SecurityError', 'refused'], ['InvalidStateError', 'failed'], ['NotSupportedError', 'failed']]) {
    const { host } = browser({ says }), { cable } = cableOf(host)
    await cable.connect(); await cable.connect()
    assert.deepEqual([cable.state, host.asked], [state, 2], says)
  }
})

test('every input is heard, and the one that is no keyboard is not named', async () => {
  const through = port('0', 'Midi Through Port-0'), keys = port('1', 'Invented Keys 25'), { host } = browser({ ports: [through, keys] }), { cable, heard } = cableOf(host)
  assert.deepEqual(cable.names, [])
  await cable.connect()
  assert.deepEqual(cable.names, ['Invented Keys 25'])
  keys.onmidimessage({ data: Uint8Array.of(0x90, 60, 80), timeStamp: 1234 })
  keys.onmidimessage({ data: Uint8Array.of(0xf8), timeStamp: 1235 })
  through.onmidimessage({ data: Uint8Array.of(0x80, 60, 0), timeStamp: 1300 })
  assert.deepEqual(heard, [[{ type: 'noteOn', note: 60, velocity: 80 }, 1234], [{ type: 'noteOff', note: 60 }, 1300]])
})

test('a keyboard plugged in later is heard, and one pulled out leaves no note and no pedal down', async () => {
  const { host, access } = browser(), { cable, heard } = cableOf(host), keys = port('1', 'Invented Keys 25')
  await cable.connect()
  access.inputs.set('1', keys); access.onstatechange()
  assert.deepEqual(cable.names, ['Invented Keys 25'])
  for (const data of [[0xb0, 64, 127], [0x90, 60, 80], [0x90, 64, 80], [0x80, 64, 0]]) keys.onmidimessage({ data: Uint8Array.from(data), timeStamp: 1 })
  keys.state = 'disconnected'; access.onstatechange()
  assert.deepEqual(heard.slice(4).map(([event]) => event), [{ type: 'noteOff', note: 60 }, { type: 'pedal', value: 0 }])
  assert.deepEqual([cable.names, keys.onmidimessage], [[], null])
})

test('closed, it hears nothing, and it is opened again with no second question', async () => {
  const keys = port('1', 'Invented Keys 25'), { host } = browser({ ports: [keys] }), { cable } = cableOf(host)
  await cable.connect(); cable.close()
  assert.equal(keys.onmidimessage, null)
  await cable.connectIfAllowed()
  assert.equal(typeof keys.onmidimessage, 'function')
  assert.equal(host.asked, 1)
})

test('each sentence for a browser without MIDI says that the keys on the screen play', () => {
  const said = [sayNoMidi(true, true), sayNoMidi(false, false), sayNoMidi(false, true)]
  for (const one of said) assert.match(one, /The keys on the screen play\.$/)
  assert.match(said[0], /iPhone or an iPad/); assert.match(said[1], /https/); assert.match(said[2], /Chrome does/)
})

// ── hearing a take ──

test('a take is played back with its times and its pedal, and its end is said once', () => {
  mock.timers.enable({ apis: ['setInterval'] })
  try {
    const take = startTake()
    for (const [event, at] of [[{ type: 'noteOn', note: 60, velocity: 70 }, 0], [{ type: 'pedal', value: 127 }, 100], [{ type: 'noteOff', note: 60 }, 200], [{ type: 'pedal', value: 0 }, 900],
      [{ type: 'noteOn', note: 62, velocity: 90 }, 3000], [{ type: 'noteOff', note: 62 }, 3500]]) take.add(event, at)
    let now = 10, ended = 0
    const did = [], note = (what) => (pitch, ...rest) => did.push([what, pitch, +(rest.at(-1) - 10.08).toFixed(3)])
    const hearing = hearTake(take.end(4000), { start: note('on'), stop: note('off'), silence: () => did.push('silence') }, () => now, () => { ended += 1 })
    assert.deepEqual(did, [['on', 60, 0], ['off', 60, 0.9]], 'the released note goes on until the pedal is raised, and the far ones wait')
    for (; now < 15; now += 0.2) mock.timers.tick(200)
    assert.deepEqual(did.slice(2), [['on', 62, 3], ['off', 62, 3.5]])
    assert.deepEqual([ended, hearing.at()], [1, 3500])
    hearing.stop()
    assert.deepEqual([ended, did.includes('silence')], [1, false], 'stopped after its end, it changes nothing')
  } finally { mock.timers.reset() }
})
