import assert from "node:assert/strict"
import test from "node:test"

import { createPlayer, defaultSoundFontUrl, stopAllAudio } from "../dist/index.js"
import { captureConsoleError, captureConsoleWarnAsync, createFakeAbcjs } from "./helpers/fake-abcjs.mjs"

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
    program: 73, // triangle -> GM Flute, resolved through @miadi/orpheus-core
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

/**
 * The cursor was structurally unreachable.
 *
 * `createPlayer` parsed the ABC a second time into `renderAbc('*')` — a throwaway
 * target — so the player's `visualObj` and the *visible* score's were different
 * objects with detached DOM. A consumer holding the right one from `renderScore`
 * had no way to hand it over.
 */
test("a supplied visualObj is reused, so nothing is parsed a second time", async () => {
  const { fake, source } = withFake()
  const mine = { warnings: [], setTiming() {}, getTotalTime: () => 42 }

  const player = await createPlayer(tune, { source, visualObj: mine })

  assert.deepEqual(fake.find("renderAbc"), [], "the '*' re-render is skipped entirely")
  assert.equal(player.durationSeconds, 42, "and the tune is timed from the object that was handed over")

  await player.play()
  assert.equal(fake.find("init")[0].params.visualObj, mine, "the synth is initialised against the visible tune")

  player.destroy()
})

test("without a visualObj the '*' parse still happens — same audio, detached nodes", async () => {
  const { fake, source } = withFake()
  const player = await createPlayer(tune, { source })
  await player.play()

  const parse = fake.find("renderAbc")[0]
  assert.equal(parse.target, "*", "the prototype's parse-without-painting trick")
  assert.equal(fake.find("init")[0].params.visualObj, parse.result[0])

  player.destroy()
})

test("the cursor is driven by TimingCallbacks, started and stopped with the synth", async () => {
  const { fake, source } = withFake({ withTiming: true })
  const mine = { warnings: [], setTiming() {}, getTotalTime: () => 10 }
  const events = []
  const beats = []

  const player = await createPlayer(tune, {
    source,
    visualObj: mine,
    tempo: 96,
    beatSubdivisions: 2,
    onEvent: (e) => events.push(e),
    onBeat: (...args) => beats.push(args),
  })

  assert.equal(fake.timings.length, 0, "nothing is constructed before play()")
  await player.play()

  assert.deepEqual(
    fake.order().filter((m) => ["start", "new TimingCallbacks", "timing.start"].includes(m)),
    ["start", "new TimingCallbacks", "timing.start"],
    "the cursor starts after the sound, never before it",
  )

  const built = fake.find("new TimingCallbacks")[0]
  assert.equal(built.visualObj, mine, "constructed against the VISIBLE tune, not a private re-parse")
  assert.equal(built.options.qpm, 96)
  assert.equal(built.options.beatSubdivisions, 2)

  // Drive the callbacks the way abcjs's animation loop would.
  const timing = fake.timings[0]
  timing.emitEvent({ milliseconds: 0, type: "event", startChar: 44, endChar: 46 })
  timing.emitBeat(1, 8, 10)
  timing.emitEvent(null) // abcjs's end-of-tune signal

  assert.deepEqual(events, [{ milliseconds: 0, type: "event", startChar: 44, endChar: 46 }, null])
  assert.deepEqual(beats, [[1, 8, 10]], "the two positional extras abcjs adds are not the caller's problem")

  player.stop()
  assert.deepEqual(fake.order().filter((m) => m === "timing.stop"), ["timing.stop"])

  player.destroy()
})

test("no cursor is built when nobody asked for one", async () => {
  const { fake, source } = withFake({ withTiming: true })
  const player = await createPlayer(tune, { source, visualObj: { setTiming() {}, getTotalTime: () => 10 } })
  await player.play()

  assert.deepEqual(fake.find("new TimingCallbacks"), [], "an unwatched rAF loop per player is not free")
  player.destroy()
})

test("currentMs reads abcjs's timing while a cursor runs, and the playhead otherwise", async () => {
  const { fake, source } = withFake({ withTiming: true })
  const visualObj = { setTiming() {}, getTotalTime: () => 10, getTotalBeats: () => 8 }
  const watched = await createPlayer(tune, { source, visualObj, onEvent: () => {} })
  await watched.play()

  fake.timings[0].ms = 3210
  assert.equal(watched.currentMs, 3210, "the cursor's own clock is the truth when there is one")
  watched.destroy()

  const { source: plain } = withFake()
  const silent = await createPlayer(tune, { source: plain })
  await silent.play()
  silent.pause()
  silent.seek(4, "seconds")
  assert.equal(silent.currentMs, 4000, "with no cursor, seeking still moves the reported position")
  silent.seek(0.5, "percent")
  assert.equal(silent.currentMs, 5000, "percent is abcjs's 0..1, of the tune's ten seconds")
  silent.seek(4, "beats")
  assert.equal(silent.currentMs, 5000, "eight beats over ten seconds puts beat four at the halfway mark")
  silent.destroy()
})

/**
 * `volume` is a regression, not an enhancement: the prototype had a master
 * `GainNode` (`app/page.tsx:86-88`) and a mute toggle, and core's config still
 * carries `defaults.volume: 71` as if something read it.
 *
 * abcjs 6.6 has no volume API — `_kickOffSound` connects every buffer source
 * straight to `context.destination`. That edge is the only place a live level can
 * live, so it is exactly that edge this splices.
 */
test("volume splices a gain node between abcjs's sources and the speakers", async () => {
  const { fake, source } = withFake({ withAudioGraph: true, trackCount: 2 })
  const player = await createPlayer(tune, { source, volume: 0.4 })
  assert.equal(player.volume, 0.4)

  await player.play()

  const synth = fake.synths[0]
  assert.equal(synth.directSource.length, 2)
  assert.deepEqual(
    synth.directSource.map((s) => s.connectedTo),
    ["gain", "gain"],
    "every track was re-routed off the speakers and through the gain",
  )
  assert.deepEqual(
    fake.order().filter((m) => m.startsWith("source.") || m === "createGain" || m === "gain.connect"),
    ["createGain", "source.disconnect", "source.connect", "source.disconnect", "source.connect", "gain.connect"],
    "disconnect before connect, per source, and the gain reaches the speakers last",
  )

  const gain = fake.audioContext.gainNodes[0]
  assert.equal(gain.connectedTo, "destination")
  assert.equal(gain.gain.value, 0.4, "immediate, not ramped — a ramp here would fade in every tune")
  assert.deepEqual(fake.find("gain.setTargetAtTime"), [], "no ramp on the initial attach")

  player.destroy()
})

test("setVolume ramps the live gain, and clamps to 0..1", async () => {
  const { fake, source } = withFake({ withAudioGraph: true, trackCount: 1 })
  const player = await createPlayer(tune, { source, volume: 1 })
  await player.play()

  player.setVolume(0.25)
  const gain = fake.audioContext.gainNodes[0]
  assert.deepEqual(fake.find("gain.setTargetAtTime"), [
    { method: "gain.setTargetAtTime", target: 0.25, startTime: 12.5, timeConstant: 0.01 },
  ], "the prototype's smoothing constant, against the context's own clock")
  assert.equal(gain.gain.value, 0.25)
  assert.equal(player.volume, 0.25)

  player.setVolume(0) // the mute toggle
  assert.equal(gain.gain.value, 0)

  player.setVolume(7)
  assert.equal(player.volume, 1, "out of range is clamped, not passed through")
  player.setVolume(-3)
  assert.equal(player.volume, 0)

  player.stop()
  assert.deepEqual(fake.order().filter((m) => m === "gain.disconnect"), ["gain.disconnect"], "stop() unhooks the gain")

  player.destroy()
})

test("a volume that cannot be applied says so instead of failing silently", async () => {
  const { source } = withFake() // no audio graph: nothing to splice into
  const player = await createPlayer(tune, { source, volume: 0.3 })

  const { lines } = await captureConsoleWarnAsync(() => player.play())

  assert.equal(lines.length, 1)
  assert.match(lines[0], /volume 0\.3 could not be applied/)
  assert.match(lines[0], /no `synth\.directSource`/, "it names what is missing, not just that something is")

  // Once, not once per note: a warning that repeats is a warning nobody reads.
  const again = await captureConsoleWarnAsync(() => player.play())
  assert.deepEqual(again.lines, [])

  player.destroy()
})

test("a player nobody asked a volume of never warns", async () => {
  const { source } = withFake()
  const player = await createPlayer(tune, { source })

  const { lines } = await captureConsoleWarnAsync(() => player.play())
  assert.deepEqual(lines, [], "default playback is silent about a feature it was never asked for")

  player.destroy()
})

/** `pause`, `resume` and `seek` already exist on abcjs's MidiBuffer; this is a mapping. */
test("pause and resume map onto the MidiBuffer, and the end timer covers only the time left", async (t) => {
  const { fake, source } = withFake({ baseDuration: 10, withTiming: true })
  const ended = []
  const player = await createPlayer(tune, {
    source,
    visualObj: { setTiming() {}, getTotalTime: () => 10 },
    onEnded: () => ended.push("ended"),
    onEvent: () => {},
  })

  t.mock.timers.enable({ apis: ["setTimeout", "Date"] })
  t.after(() => t.mock.timers.reset())

  await player.play()
  t.mock.timers.tick(4000)

  player.pause()
  assert.equal(player.isPlaying, false)
  assert.deepEqual(
    fake.order().filter((m) => ["synth.pause", "timing.pause"].includes(m)),
    ["synth.pause", "timing.pause"],
  )
  assert.equal(player.currentMs, 0, "the cursor's clock is authoritative and the fake left it at zero")

  // Pausing for an hour must not shorten the tune.
  t.mock.timers.tick(3_600_000)
  assert.deepEqual(ended, [], "a paused tune does not end on its own")

  player.resume()
  assert.equal(player.isPlaying, true)
  assert.deepEqual(
    fake.order().filter((m) => ["synth.resume", "timing.start"].includes(m)),
    ["timing.start", "synth.resume", "timing.start"],
    "the cursor starts with the sound on play, and again on resume",
  )

  t.mock.timers.tick(5999)
  assert.deepEqual(ended, [], "six seconds were left, not ten and not zero")
  t.mock.timers.tick(2)
  assert.deepEqual(ended, ["ended"])

  player.destroy()
})

test("seek carries its position and units through to abcjs, on both the sound and the cursor", async () => {
  const { fake, source } = withFake({ baseDuration: 10, withTiming: true })
  const player = await createPlayer(tune, {
    source,
    visualObj: { setTiming() {}, getTotalTime: () => 10, getTotalBeats: () => 8 },
    onBeat: () => {},
  })
  await player.play()

  player.seek(0.25, "percent")
  assert.deepEqual(fake.find("synth.seek"), [{ method: "synth.seek", position: 0.25, units: "percent" }])
  assert.deepEqual(fake.find("timing.setProgress"), [
    { method: "timing.setProgress", position: 0.25, units: "percent" },
  ])

  player.seek(3)
  assert.deepEqual(fake.find("synth.seek")[1], { method: "synth.seek", position: 3, units: "seconds" },
    "seconds is the default unit")

  player.destroy()
})

test("an abcjs build with no transport methods degrades quietly rather than throwing", async () => {
  const { fake, source } = withFake()
  delete fake.synth.CreateSynth.prototype.pause
  delete fake.synth.CreateSynth.prototype.resume
  delete fake.synth.CreateSynth.prototype.seek

  const player = await createPlayer(tune, { source })
  await player.play()

  player.pause()
  assert.equal(player.isPlaying, false)
  player.resume()
  assert.equal(player.isPlaying, true)
  player.seek(2)

  player.destroy()
})

/**
 * The whole point of `visualObj`: with the tune the reader is looking at, the
 * timing events name nodes that are actually on the page. This drives real abcjs
 * end to end rather than a fake.
 */
test("timing events from a rendered tune address the nodes in the visible svg", async () => {
  const { JSDOM } = await import("jsdom")
  const { getGlyph } = await import("@miadi/orpheus-core")
  const { renderScore } = await import("../dist/index.js")

  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const el = dom.window.document.createElement("div")
  dom.window.document.body.appendChild(el)

  const { visualObj, svg } = await renderScore(el, getGlyph("spiral").abcNotation)
  visualObj.setTiming(0, 0)

  const events = visualObj.noteTimings.filter((e) => e.type === "event" && e.elements?.length)
  assert.equal(events.length, 7, "seven notes, seven cursor positions")

  for (const event of events) {
    const node = event.elements[0][0]
    assert.equal(node.tagName, "g")
    assert.match(node.getAttribute("class"), /\babcjs-note\b/)
    assert.equal(node.isConnected, true, "a detached re-parse would fail exactly here")
    assert.equal(svg.contains(node), true, "and the node is inside the svg the reader can see")
  }

  assert.equal(events[0].startChar, 44, "char offsets are what make click-to-edit and highlight-while-playing possible")
  assert.equal(events[0].endChar, 46)
})
