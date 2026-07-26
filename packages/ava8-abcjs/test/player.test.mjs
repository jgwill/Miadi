import assert from "node:assert/strict"
import test from "node:test"

import { createPlayer, defaultSoundFontUrl, stopAllAudio } from "../dist/index.js"
import { captureConsoleError, createFakeAbcjs } from "./helpers/fake-abcjs.mjs"

const tune = "X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|"

function withFake(options = {}) {
  const fake = createFakeAbcjs(options)
  return { fake, source: { strategy: "inject", abcjs: fake } }
}

test("the lifecycle is init -> prime -> start, with the resolved program, qpm and soundfont", async () => {
  const { fake, source } = withFake()
  const player = await createPlayer(tune, { source, instrumentId: "triangle", tempo: 96 })

  assert.equal(player.isPlaying, false)
  await player.play()
  assert.equal(player.isPlaying, true)

  assert.deepEqual(
    fake.order().filter((m) => ["new CreateSynth", "init", "prime", "start"].includes(m)),
    ["new CreateSynth", "init", "prime", "start"],
    "abcjs demands exactly this order",
  )

  const init = fake.find("init")
  assert.equal(init.length, 1)
  assert.deepEqual(init[0].params.options, {
    soundFontUrl: defaultSoundFontUrl,
    program: 73, // triangle -> GM Flute, resolved through @miadi/ava8-core
    qpm: 96,
  })
  assert.equal(defaultSoundFontUrl, "https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/")

  const parse = fake.find("renderAbc")[0]
  assert.equal(parse.target, "*", "the tune is parsed without painting — the prototype's '*' target")
  assert.equal(parse.abc, tune)
  assert.equal(init[0].params.visualObj, parse.result[0], "the parsed tune is handed to the synth, not the raw string")

  player.destroy()
})

test("instrumentId maps to a MIDI program through core, for every shipped instrument", async () => {
  const expected = { sine: 10, triangle: 73, square: 46, sawtooth: 48, custom: 11, "no-such-instrument": 0 }

  for (const [instrumentId, program] of Object.entries(expected)) {
    const { fake, source } = withFake()
    const player = await createPlayer(tune, { source, instrumentId })
    await player.play()
    assert.equal(fake.find("init")[0].params.options.program, program, `${instrumentId} -> ${program}`)
    player.destroy()
  }
})

test("an explicit program wins over instrumentId, and no tempo means the tune's own Q:", async () => {
  const { fake, source } = withFake()
  const player = await createPlayer(tune, { source, instrumentId: "triangle", program: 4 })
  await player.play()
  assert.equal(fake.find("init")[0].params.options.program, 4)
  assert.equal("qpm" in fake.find("init")[0].params.options, false, "no Q: in the tune and no tempo given -> abcjs decides")
  player.destroy()

  const withQ = withFake()
  const tempoTune = tune.replace("K:Cmin", "Q:1/4=132\nK:Cmin")
  const second = await createPlayer(tempoTune, { source: withQ.source })
  await second.play()
  assert.equal(withQ.fake.find("init")[0].params.options.qpm, 132, "the tune's own Q: is honoured")
  second.destroy()
})

test("a tempo outside the Ava8 range is clamped by core before it reaches abcjs", async () => {
  const { fake, source } = withFake()
  const player = await createPlayer(tune, { source, tempo: 9999 })
  await player.play()
  assert.equal(fake.find("init")[0].params.options.qpm, 240)
  player.destroy()
})

test("stop() clears the end timer — a replay is never cut short by the previous run", async (t) => {
  const { fake, source } = withFake({ baseDuration: 10 })
  const ended = []
  const player = await createPlayer(tune, { source, onEnded: () => ended.push(Date.now()) })

  t.mock.timers.enable({ apis: ["setTimeout"] })
  t.after(() => t.mock.timers.reset())

  await player.play()
  assert.equal(player.isPlaying, true)
  assert.equal(player.durationSeconds, 10)

  // Three seconds in, the listener stops and immediately restarts the tune.
  t.mock.timers.tick(3000)
  player.stop()
  assert.equal(player.isPlaying, false)
  await player.play()
  assert.equal(player.isPlaying, true)

  // The FIRST run's timer would fire here. In the prototype it did, and flipped
  // `isPlaying` false in the middle of the second run.
  t.mock.timers.tick(7500)
  assert.equal(player.isPlaying, true, "a stale end timer from the stopped run must not end the current one")
  assert.deepEqual(ended, [], "and it must not report the tune as ended")

  // The second run's own timer still works.
  t.mock.timers.tick(3000)
  assert.equal(player.isPlaying, false)
  assert.equal(ended.length, 1, "exactly one end, from the run that was actually playing")

  player.destroy()
})

test("destroy() clears the end timer too, and refuses to play again", async (t) => {
  const { source } = withFake({ baseDuration: 10 })
  const ended = []
  const player = await createPlayer(tune, { source, onEnded: () => ended.push("ended") })

  t.mock.timers.enable({ apis: ["setTimeout"] })
  t.after(() => t.mock.timers.reset())

  await player.play()
  player.destroy()
  assert.equal(player.isPlaying, false)

  t.mock.timers.tick(60_000)
  assert.deepEqual(ended, [], "a destroyed player has no timer left to fire")

  await assert.rejects(() => player.play(), /destroyed/)
})

test("each teardown call is isolated — one throwing does not silence the others", async () => {
  const { fake, source } = withFake({ throwOn: ["stop", "midiBuffer.stop"] })
  const player = await createPlayer(tune, { source })
  await player.play()

  const mark = fake.calls.length
  const logged = captureConsoleError(() => player.stop())

  assert.deepEqual(
    fake.order().slice(mark),
    ["stop", "midiBuffer.stop", "stopAll"],
    "synth.stop threw, and midiBuffer.stop and ABCJS.synth.stopAll still ran — this is f75b0e1's residue",
  )
  assert.equal(logged.length, 2)
  assert.ok(logged[0].includes("synth.stop"))
  assert.ok(logged[1].includes("synth.midiBuffer.stop"))
  assert.equal(player.isPlaying, false)

  player.destroy()
})

test("an abcjs build without stopAll or midiBuffer still tears down cleanly", async () => {
  const { fake, source } = withFake({ withStopAll: false, withMidiBuffer: false })
  const player = await createPlayer(tune, { source })
  await player.play()

  const logged = captureConsoleError(() => player.stop())
  assert.deepEqual(logged, [], "the guards the prototype wrote are what make abcjs 6.6 work at all")
  assert.deepEqual(fake.order().filter((m) => m === "stop"), ["stop"])
  assert.equal(player.isPlaying, false)

  player.destroy()
})

test("play() restarts cleanly: the previous synth is stopped before a new one is built", async () => {
  const { fake, source } = withFake()
  const player = await createPlayer(tune, { source })

  await player.play()
  await player.play()

  assert.deepEqual(
    fake.order().filter((m) => ["new CreateSynth", "stop", "start"].includes(m)),
    ["new CreateSynth", "start", "stop", "new CreateSynth", "start"],
  )
  assert.equal(fake.synths.length, 2)

  player.destroy()
})

test("a failure reports through onError and leaves the player stopped", async () => {
  const errors = []
  const { fake, source } = withFake({ failAt: "prime" })
  const player = await createPlayer(tune, { source, onError: (err) => errors.push(err) })

  await player.play() // resolves: onError is the error channel

  assert.equal(errors.length, 1)
  assert.equal(errors[0].message, "prime exploded")
  assert.equal(player.isPlaying, false)
  assert.deepEqual(fake.order().filter((m) => m === "start"), [], "start is never reached after prime fails")

  player.destroy()
})

test("without an onError handler the same failure rejects instead of vanishing", async () => {
  const { source } = withFake({ failAt: "init" })
  const player = await createPlayer(tune, { source })

  await assert.rejects(() => player.play(), /init exploded/)
  assert.equal(player.isPlaying, false)

  player.destroy()
})

test("setTempo re-times the tune and takes effect on the next play", async () => {
  const { fake, source } = withFake({ baseDuration: 10 })
  const player = await createPlayer(tune, { source })
  assert.equal(player.durationSeconds, 10)

  player.setTempo(90) // half of abcjs's 180 default -> twice as long
  assert.equal(player.durationSeconds, 20)

  player.setTempo(9999) // clamped by core to 240
  assert.equal(player.durationSeconds, 7.5)

  await player.play()
  assert.equal(fake.find("init")[0].params.options.qpm, 240)

  player.destroy()
})

test("stopAllAudio() silences every live player and every loaded abcjs", async () => {
  const { fake: fakeA, source: sourceA } = withFake()
  const { fake: fakeB, source: sourceB } = withFake()

  const a = await createPlayer(tune, { source: sourceA })
  const b = await createPlayer(tune, { source: sourceB })
  await a.play()
  await b.play()
  assert.equal(a.isPlaying, true)
  assert.equal(b.isPlaying, true)

  stopAllAudio()

  assert.equal(a.isPlaying, false)
  assert.equal(b.isPlaying, false)
  assert.deepEqual(fakeA.order().filter((m) => m === "stop"), ["stop"])
  assert.deepEqual(fakeB.order().filter((m) => m === "stop"), ["stop"])

  a.destroy()
  b.destroy()
})

test("a destroyed player is no longer reachable from stopAllAudio", async () => {
  const { fake, source } = withFake()
  const player = await createPlayer(tune, { source })
  await player.play()
  player.destroy()

  const before = fake.order().filter((m) => m === "stop").length
  stopAllAudio()
  assert.equal(fake.order().filter((m) => m === "stop").length, before, "destroy() removed it from the registry")
})
