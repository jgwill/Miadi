// Ported from miadisabelle/gmtermux tests/songbird-chain.test.js (#52, #56):
// the chain end to end with fetch mocked, over the default transport that
// speaks gmtermux's routes. The import route's own naming test stays with
// gmtermux's route.
import test from "node:test"
import assert from "node:assert/strict"

import { read } from "@miadi/orpheus-measure/midi"
import { acceptReplacement, attachTake, httpSongbirdTransport, runTakeChain } from "../dist/index.js"

const PHRASE = [
  { midi: 57, start: 0.03, duration: 0.4, hzMean: 220, noteName: "A3" },
  { midi: 60, start: 0.52, duration: 0.4, hzMean: 261.6, noteName: "C4" },
  { midi: 64, start: 1.01, duration: 0.4, hzMean: 329.6, noteName: "E4" },
]

function mockFetch(overrides) {
  const calls = []
  let imports = 0
  const fetch = async (url, opts) => {
    const body = opts && typeof opts.body === "string" ? JSON.parse(opts.body) : null
    const form = opts && opts.body && typeof opts.body.get === "function" ? { takeBase: opts.body.get("takeBase"), file: opts.body.get("audioFile") } : null
    calls.push({ url, body, form, headers: opts?.headers })
    const reply = (obj, ok = true) => ({ ok, json: async () => obj })
    if (overrides && overrides[url]) return reply(...overrides[url])
    if (url === "/import") {
      imports++
      const filename = imports === 1 ? "260808120000.m4a" : `${form.takeBase}.mid`
      return reply({ success: true, filename, size: 1, originalName: "x" })
    }
    if (url === "/api/nyro/analyze") return reply({ notes: PHRASE, frames: [], meta: { duration: 1.5 } })
    if (url.endsWith("/midi")) return reply({ success: true })
    if (url.endsWith("/clips")) return reply({ success: true })
    throw new Error(`unexpected fetch ${url}`)
  }
  globalThis.fetch = fetch
  return calls
}

test("deferred chain: raw notes kept, key confident, nothing attached", async () => {
  const calls = mockFetch()
  const statuses = []
  const take = await runTakeChain(
    [new Blob(["x"])],
    "audio/mp4",
    { ext: ".m4a", target: "", deferAttach: true, targetLabel: "", bpm: 120, align: true, key: "", liveNotes: 0, seconds: 2 },
    (msg, kind) => statuses.push({ msg, kind }),
  )
  assert.equal(take.voice, "260808120000.m4a")
  assert.equal(take.mid, "260808120000.mid")
  const imports = calls.filter((c) => c.url === "/import")
  assert.equal(imports[1].form.takeBase, "260808120000")
  assert.equal(take.rawNotes.length, 3)
  assert.equal(take.rawNotes[0].start, 0.03) // the sung position survives
  assert.equal(take.notes[0].start, 0) // the aligned copy snapped
  assert.ok(take.key, "key detected from the transcription")
  assert.ok(take.keyConfidence > 0, "and it says how sure it is")
  assert.equal(take.attachedTo, "")
  assert.match(statuses[statuses.length - 1].msg, /review it below/)
  assert.ok(!calls.some((c) => c.url.includes("/api/compositions/")), "no attach calls were made")
})

test("the .mid the chain writes reads back as the sung notes", async () => {
  const calls = mockFetch()
  await runTakeChain([new Blob(["x"])], "audio/mp4", { ext: ".m4a", deferAttach: true })
  const file = calls.filter((c) => c.url === "/import")[1].form.file
  assert.equal(file.type, "audio/midi")
  const midi = read(new Uint8Array(await file.arrayBuffer()))
  assert.equal(midi.unclosed, 0)
  assert.deepEqual(midi.notes.map((n) => n.pitch), [57, 60, 64])
})

// Review of d526df7b, F6: an aligned take's file beats at the tempo it was aligned to.
test("an aligned take is written at its tempo, so its notes sit on the file's sixteenths", async () => {
  const calls = mockFetch()
  await runTakeChain([new Blob(["x"])], "audio/mp4", { ext: ".m4a", deferAttach: true, bpm: 92, align: true })
  const midi = read(new Uint8Array(await calls.filter((c) => c.url === "/import")[1].form.file.arrayBuffer()))
  assert.equal(Math.round(midi.tempos[0].bpm), 92)
  const sixteenth = midi.division / 4
  for (const note of midi.notes) assert.equal(note.startTick % sixteenth, 0, `tick ${note.startTick}`)

  const free = mockFetch()
  await runTakeChain([new Blob(["x"])], "audio/mp4", { ext: ".m4a", deferAttach: true, bpm: 92 })
  const unaligned = read(new Uint8Array(await free.filter((c) => c.url === "/import")[1].form.file.arrayBuffer()))
  assert.equal(unaligned.tempos[0].bpm, 120, "a take sung freely keeps the default")
})

test("attachTake carries the written note into both labels", async () => {
  const calls = mockFetch()
  const take = {
    mid: "take.mid",
    voice: "voice.m4a",
    key: "A minor",
    keyConfidence: 78,
    notes: PHRASE,
    rawNotes: PHRASE,
    bpm: 120,
    aligned: true,
    seconds: 2.75,
    attachedTo: "",
  }
  const result = await attachTake(take, "my-song", "My Song", "verse two, softer", () => {})
  const midi = calls.find((c) => c.url === "/api/compositions/my-song/midi")
  const clip = calls.find((c) => c.url === "/api/compositions/my-song/clips")
  assert.equal(midi.body.label, "Songbird take — verse two, softer")
  assert.equal(midi.body.key, "A minor")
  assert.equal(midi.body.voice, "voice.m4a")
  assert.equal(midi.body.songbird.notes.length, PHRASE.length)
  assert.equal(midi.body.songbird.rawNotes.length, PHRASE.length)
  assert.equal(midi.body.songbird.keyConfidence, 78)
  assert.equal(midi.body.songbird.bpm, 120)
  assert.equal(midi.body.songbird.aligned, true)
  assert.equal(midi.body.songbird.seconds, 2.75)
  assert.equal(clip.body.label, "Songbird voice — verse two, softer")
  assert.equal(take.attachedTo, "My Song")
  assert.deepEqual(
    { success: result.success, midiAttached: result.midiAttached, voiceAttached: result.voiceAttached },
    { success: true, midiAttached: true, voiceAttached: true },
  )
})

test("attachTake failure leaves the take safe and says so", async () => {
  mockFetch({ "/api/compositions/my-song/midi": [{ success: false, error: "nope" }] })
  const statuses = []
  const take = { mid: "take.mid", voice: "voice.m4a", key: "", attachedTo: "" }
  const result = await attachTake(take, "my-song", "My Song", "", (msg, kind) => statuses.push({ msg, kind }))
  assert.equal(take.attachedTo, "")
  assert.equal(result.success, false)
  assert.equal(result.midiAttached, false)
  assert.match(statuses[statuses.length - 1].msg, /retry Add to composition/)
  assert.equal(statuses[statuses.length - 1].kind, "warn")
})

test("replacement cannot remove the previous take before its candidate is durable", async () => {
  let removals = 0
  const result = await acceptReplacement({ mid: "old.mid", voice: "old.m4a" }, { mid: "new.mid", voice: "new.m4a", attachedTo: "" }, async () => {
    removals++
    return true
  })
  assert.equal(result.success, false)
  assert.equal(removals, 0)
})

test("an explicitly accepted durable replacement removes only the previous take", async () => {
  const previous = { mid: "old.mid", voice: "old.m4a" }
  const candidate = {
    mid: "new.mid",
    voice: "new.m4a",
    attachedTo: "My Song",
    attachment: { success: true, midiAttached: true, voiceAttached: true },
  }
  const removed = []
  const result = await acceptReplacement(previous, candidate, async (take) => {
    removed.push(take)
    return true
  })
  assert.equal(result.success, true)
  assert.deepEqual(removed, [previous])
  assert.equal(candidate.attachedTo, "My Song")
})

test("a voice attachment failure reports the partial landing for safe retry", async () => {
  mockFetch({ "/api/compositions/my-song/clips": [{ success: false, error: "voice copy failed" }, false] })
  const statuses = []
  const take = { mid: "take.mid", voice: "voice.m4a", key: "", attachedTo: "" }
  const result = await attachTake(take, "my-song", "My Song", "", (msg, kind) => statuses.push({ msg, kind }))
  assert.equal(result.success, false)
  assert.equal(result.midiAttached, true)
  assert.equal(result.voiceAttached, false)
  assert.equal(result.error, "voice copy failed")
  assert.equal(take.attachedTo, "")
  assert.equal(statuses[statuses.length - 1].kind, "warn")
})

test("each failing step keeps what was saved and says what is missing", async () => {
  const run = (overrides) => {
    mockFetch(overrides)
    const statuses = []
    return runTakeChain([new Blob(["x"])], "audio/mp4", { ext: ".m4a" }, (msg, kind) => statuses.push({ msg, kind })).then((take) => ({ take, last: statuses.at(-1) }))
  }
  assert.equal(await runTakeChain([], "audio/mp4", { ext: ".m4a" }), null)

  const unsaved = await run({ "/import": [{ success: false, error: "disk full" }, false] })
  assert.equal(unsaved.take.voice, "")
  assert.equal(unsaved.last.kind, "error")
  assert.match(unsaved.last.msg, /disk full/)

  const untranscribed = await run({ "/api/nyro/analyze": [{ error: "no ffmpeg" }, false] })
  assert.equal(untranscribed.take.voice, "260808120000.m4a")
  assert.equal(untranscribed.take.mid, "")
  assert.match(untranscribed.last.msg, /retry later\.\nno ffmpeg/)

  const silent = await run({ "/api/nyro/analyze": [{ notes: [] }] })
  assert.match(silent.last.msg, /No notes were heard/)
  assert.equal(silent.take.mid, "")
})

test("a host names its own routes and token; a plain transport needs no fetch", async () => {
  const calls = mockFetch()
  const transport = httpSongbirdTransport({
    import: "/import",
    analyze: "/api/nyro/analyze",
    attachMidi: (slug) => `/api/compositions/${slug}/midi`,
    headers: { authorization: "Bearer t" },
  })
  await runTakeChain([new Blob(["x"])], "audio/webm", { ext: ".webm", target: "song", targetLabel: "Song" }, undefined, { transport })
  assert.ok(calls.every((c) => c.headers.authorization === "Bearer t"))
  assert.ok(calls.some((c) => c.url === "/api/compositions/song/midi"))

  const seen = []
  const take = await runTakeChain(
    [new Blob(["x"])],
    "audio/webm",
    { ext: ".webm", target: "song", targetLabel: "Song", key: "E minor" },
    undefined,
    {
      transport: {
        importFile: async (file, name, type, takeBase) => (seen.push(["import", name, type, takeBase]), { filename: takeBase ? `${takeBase}.mid` : "v.webm" }),
        analyze: async (filename) => (seen.push(["analyze", filename]), { notes: PHRASE }),
        attachMidi: async (target, body) => seen.push(["midi", target, body.filename, body.key]),
        attachVoice: async (target, body) => seen.push(["voice", target, body.filename]),
      },
    },
  )
  assert.equal(take.attachedTo, "Song")
  assert.equal(take.key, "E minor", "a key heard live is kept")
  assert.deepEqual(seen, [
    ["import", "songbird-voice.webm", "audio/webm", undefined],
    ["analyze", "v.webm"],
    ["import", "songbird-take.mid", "audio/midi", "v"],
    ["midi", "song", "v.mid", "E minor"],
    ["voice", "song", "v.webm"],
  ])
})
