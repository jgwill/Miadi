import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"

import { summaryPathFor } from "@miadi/movement-conductor"
import {
  CompositionStore,
  movementSummaryName,
  movementTlid,
  normalizeCaptureBundle,
  normalizeSongbirdTake,
  slugifyTitle,
  transcriptionTextFilename,
} from "../dist/index.js"

const NOW = new Date("2026-10-10T14:00:00.000Z")

function stage(options = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "musical-composition-"))
  const root = path.join(home, "compositions")
  const recordingsDir = path.join(home, "recordings")
  fs.mkdirSync(root)
  fs.mkdirSync(recordingsDir)
  const store = new CompositionStore({
    root,
    recordingsDir,
    now: () => NOW,
    probeAudio: (file) => fs.existsSync(file) && fs.statSync(file).size > 0,
    waitForAudio: (file) => fs.existsSync(file),
    ...options,
  })
  const manifest = (slug) => JSON.parse(fs.readFileSync(path.join(root, slug, "composition.json"), "utf8"))
  const write = (slug, data) => {
    fs.mkdirSync(path.join(root, slug), { recursive: true })
    fs.writeFileSync(path.join(root, slug, "composition.json"), JSON.stringify(data, null, 2))
  }
  return { home, root, recordingsDir, store, manifest, write, cleanup: () => fs.rmSync(home, { recursive: true, force: true }) }
}

/** A Standard MIDI File, format 0, TPQ 480, 120 BPM: the notes as [pitch, startMs, durMs]. */
function midiFile(notes) {
  const varLen = (value) => {
    const bytes = [value & 0x7f]
    while ((value >>= 7) > 0) bytes.unshift((value & 0x7f) | 0x80)
    return bytes
  }
  const events = notes
    .flatMap(([pitch, start, dur]) => [
      { tick: Math.round(start / (500 / 480)), bytes: [0x90, pitch, 100] },
      { tick: Math.round((start + dur) / (500 / 480)), bytes: [0x80, pitch, 0] },
    ])
    .sort((a, b) => a.tick - b.tick)
  const track = [0, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20]
  let last = 0
  for (const event of events) {
    track.push(...varLen(event.tick - last), ...event.bytes)
    last = event.tick
  }
  track.push(0, 0xff, 0x2f, 0x00)
  const u32 = (n) => [(n >> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
  return Buffer.from([0x4d, 0x54, 0x68, 0x64, ...u32(6), 0, 0, 0, 1, 0x01, 0xe0, 0x4d, 0x54, 0x72, 0x6b, ...u32(track.length), ...track])
}

// ── discovery ───────────────────────────────────────────────────────────────

test("a folder made by hand is a composition, discovered without writing to it", async () => {
  const s = stage()
  try {
    const slug = "ep127-plan-insight-agent-lifecycle-integration"
    fs.mkdirSync(path.join(s.root, slug))
    fs.writeFileSync(path.join(s.root, slug, "existing-note.md"), "keep me")
    fs.mkdirSync(path.join(s.root, ".miette"))
    fs.mkdirSync(path.join(s.root, "plans-inbox"))

    const list = await s.store.list()
    assert.deepEqual(list.map((c) => c.slug), [slug])
    assert.equal(list[0].title, slug)
    assert.equal(list[0].clipCount, 0)
    assert.equal(fs.existsSync(path.join(s.root, slug, "composition.json")), false)

    const virtual = await s.store.get(slug)
    assert.equal(virtual.slug, slug)
    assert.deepEqual(virtual.clips, [])
    assert.deepEqual(virtual.texts, [])
    assert.match(virtual.created, /^\d{4}-\d{2}-\d{2}T/)
    assert.equal(fs.existsSync(path.join(s.root, slug, "composition.json")), false)

    const added = await s.store.addText(slug, "Lifecycle insight", "en", "Plan insight", "260713194400.m4a")
    assert.equal(added.success, true)
    const written = s.manifest(slug)
    assert.equal(written.slug, slug)
    assert.equal(written.texts[0].source, "260713194400.m4a")
    assert.equal(fs.readFileSync(path.join(s.root, slug, written.texts[0].filename), "utf8"), "Lifecycle insight")
    assert.equal(fs.readFileSync(path.join(s.root, slug, "existing-note.md"), "utf8"), "keep me")
  } finally {
    s.cleanup()
  }
})

test("reading keeps a manifest's own fields, and a corrupt manifest is never written over", async () => {
  const s = stage()
  try {
    s.write("existing", { title: "Existing title", slug: "existing", updated: "2026-07-02T00:00:00.000Z", clips: [], customField: "preserve" })
    const before = fs.readFileSync(path.join(s.root, "existing", "composition.json"), "utf8")
    assert.equal((await s.store.list())[0].title, "Existing title")
    assert.equal((await s.store.get("existing")).customField, "preserve")
    assert.equal(fs.readFileSync(path.join(s.root, "existing", "composition.json"), "utf8"), before)

    const updated = await s.store.update("existing", { key: "E minor", customField: "not through update" })
    assert.equal(updated.composition.key, "E minor")
    assert.equal(s.manifest("existing").customField, "preserve")

    fs.mkdirSync(path.join(s.root, "broken"))
    fs.writeFileSync(path.join(s.root, "broken", "composition.json"), "{")
    assert.equal(await s.store.get("broken"), null)
    assert.equal((await s.store.update("broken", { key: "A" })).success, false)
    assert.equal(fs.readFileSync(path.join(s.root, "broken", "composition.json"), "utf8"), "{")
  } finally {
    s.cleanup()
  }
})

test("a composition is created from its title, and the list shows the latest change first", async () => {
  const s = stage()
  try {
    assert.equal(slugifyTitle("Chanson d'été — Rive-Sud!"), "chanson-d-ete-rive-sud")
    const created = await s.store.create("Chanson d'été")
    assert.equal(created.success, true)
    assert.equal(created.composition.slug, "chanson-d-ete")
    assert.equal(s.manifest("chanson-d-ete").title, "Chanson d'été")
    assert.equal((await s.store.create("Chanson d'ÉTÉ")).error, "Composition already exists")
    assert.equal((await s.store.create("!!!")).error, "Invalid title")

    s.write("older", { title: "Older", slug: "older", updated: "2026-01-01T00:00:00.000Z" })
    assert.deepEqual((await s.store.list()).map((c) => c.slug), ["chanson-d-ete", "older"])
  } finally {
    s.cleanup()
  }
})

// ── what the gmtermux writer did not do ────────────────────────────────────

test("every write of composition.json replaces the file whole, through a rename", async () => {
  const s = stage()
  try {
    s.write("song", { title: "Song", slug: "song", clips: [{ filename: "a.m4a" }], images: [{ filename: "img.png" }], texts: [{ filename: "t.txt" }] })
    const file = path.join(s.root, "song", "composition.json")
    for (const change of [
      () => s.store.update("song", { key: "A" }),
      () => s.store.removeClip("song", "a.m4a"),
      () => s.store.removeImage("song", "img.png"),
      () => s.store.removeText("song", 0),
    ]) {
      const before = fs.statSync(file).ino
      assert.equal((await change()).success, true)
      assert.notEqual(fs.statSync(file).ino, before, "a new file was renamed into place")
    }
    assert.deepEqual(fs.readdirSync(path.join(s.root, "song")), ["composition.json"], "no temporary file is left")
  } finally {
    s.cleanup()
  }
})

test("changes to one composition are made one at a time, so none is lost", async () => {
  const s = stage()
  try {
    await s.store.create("Busy")
    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => s.store.addText("busy", `words ${i}`, "en")))
    assert.ok(results.every((r) => r.success))
    assert.equal(s.manifest("busy").texts.length, 12)
    assert.equal(new Set(s.manifest("busy").texts.map((t) => t.filename)).size, 12, "each text has its own file")
  } finally {
    s.cleanup()
  }
})

test("a slug or file name that is a path is refused before a path is built", async () => {
  const s = stage()
  try {
    await s.store.create("Song")
    fs.writeFileSync(path.join(s.home, "outside.m4a"), "x")
    assert.equal(await s.store.get("../compositions"), null)
    assert.equal((await s.store.addText("../song", "x", "en")).success, false)
    assert.equal((await s.store.removeClip("song", "../outside.m4a")).error, "Invalid recording filename")
    assert.equal((await s.store.addClip("song", "../outside.m4a")).error, "Invalid recording filename")
    assert.equal((await s.store.addClip("song", "composition.json")).error, "Invalid recording filename")
    assert.equal((await s.store.addImage("song", Buffer.from("<svg/>"), "x.svg")).success, false)
    assert.equal((await s.store.addText("song", "x", "../en")).error, "Invalid language")
    assert.equal((await s.store.delete("..")).success, false)
    assert.equal(fs.existsSync(path.join(s.home, "outside.m4a")), true)
  } finally {
    s.cleanup()
  }
})

// ── clips, texts and images ────────────────────────────────────────────────

test("a recording joins as a clip once it is finished, and the copy is checked", async () => {
  const s = stage()
  try {
    await s.store.create("Song")
    fs.writeFileSync(path.join(s.recordingsDir, "260714120000.m4a"), "audio")
    const added = await s.store.addClip("song", "260714120000.m4a", "take one")
    assert.equal(added.success, true)
    assert.deepEqual(s.manifest("song").clips, [{ filename: "260714120000.m4a", label: "take one", addedAt: NOW.toISOString() }])
    assert.equal(fs.readFileSync(path.join(s.root, "song", "260714120000.m4a"), "utf8"), "audio")

    const again = await s.store.addClip("song", "260714120000.m4a")
    assert.equal(again.composition.clips.length, 1, "a clip is listed once")
    assert.equal((await s.store.addClip("song", "missing.m4a")).error, "Recording not found")
    assert.equal((await s.store.addClip("song", "notes.txt")).error, "Invalid recording filename")

    const unfinished = stage({ waitForAudio: () => false })
    await unfinished.store.create("Song")
    fs.writeFileSync(path.join(unfinished.recordingsDir, "a.m4a"), "partial")
    assert.match((await unfinished.store.addClip("song", "a.m4a")).error, /not finished/)
    assert.equal(fs.existsSync(path.join(unfinished.root, "song", "a.m4a")), false)
    unfinished.cleanup()

    const noFolder = new CompositionStore({ root: s.root })
    assert.equal((await noFolder.addClip("song", "260714120000.m4a")).error, "No recordings folder is configured")
  } finally {
    s.cleanup()
  }
})

test("a stale copy of the same size is repaired from the recording", async () => {
  const finalized = Buffer.from("finalized-media-payload")
  const probeAudio = (file) => fs.existsSync(file) && fs.readFileSync(file).equals(finalized)
  const s = stage({ probeAudio, waitForAudio: probeAudio })
  try {
    s.write("stale", { title: "Stale", slug: "stale", clips: [{ filename: "260715073235.m4a" }] })
    fs.writeFileSync(path.join(s.root, "stale", "260715073235.m4a"), Buffer.alloc(finalized.length))
    fs.writeFileSync(path.join(s.recordingsDir, "260715073235.m4a"), finalized)
    const result = await s.store.ensureClipCurrent("stale", "260715073235.m4a")
    assert.deepEqual(result, { success: true, sourceDir: s.recordingsDir, repaired: true })
    assert.deepEqual(fs.readFileSync(path.join(s.root, "stale", "260715073235.m4a")), finalized)
    assert.equal((await s.store.ensureClipCurrent("stale", "other.m4a")).error, "Recording is not a clip in this composition")
  } finally {
    s.cleanup()
  }
})

test("a recording's transcription lands under fixed names, and a retry replaces the words", async () => {
  const s = stage()
  try {
    s.write("recorded", { title: "Recorded", slug: "recorded", clips: [{ filename: "260714120000.m4a" }], texts: [] })
    assert.equal(transcriptionTextFilename("260714120000.m4a", "fr"), "transcription_260714120000_FR.txt")
    const first = await s.store.attachTranscription("recorded", { filename: "260714120000.m4a", french: "Première", english: "First" })
    assert.deepEqual(first.languages, ["fr", "en"])
    assert.equal(fs.readFileSync(path.join(s.root, "recorded", "transcription_260714120000_FR.txt"), "utf8"), "Première")
    const retry = await s.store.attachTranscription("recorded", { filename: "260714120000.m4a", french: "Corrigée", english: "Corrected" })
    assert.deepEqual(retry.composition.texts.map((t) => t.content), ["Corrigée", "Corrected"])

    const english = await s.store.attachTranscription("recorded", { filename: "260714120000.m4a", french: "x", english: "Only English" }, ["en"])
    assert.deepEqual(english.languages, ["en"])
    assert.match((await s.store.attachTranscription("recorded", { filename: "missing.m4a", english: "x" })).error, /not a clip/)
  } finally {
    s.cleanup()
  }
})

test("an image is stored under a fresh name, never over another", async () => {
  const s = stage()
  try {
    await s.store.create("Song")
    const first = await s.store.addImage("song", Buffer.from("png-1"), "Photo.PNG", "cover")
    const second = await s.store.addImage("song", Buffer.from("png-2"), "photo.png")
    assert.equal(first.filename, "img_20261010140000.png")
    assert.equal(second.filename, "img_20261010140000-2.png")
    assert.equal(fs.readFileSync(path.join(s.root, "song", first.filename), "utf8"), "png-1")
    const removed = await s.store.removeImage("song", first.filename)
    assert.deepEqual(removed.composition.images.map((i) => i.filename), [second.filename])
    assert.equal(fs.existsSync(path.join(s.root, "song", first.filename)), false)
  } finally {
    s.cleanup()
  }
})

test("each recording knows the compositions that hold it, as a clip, a text's source, or both", async () => {
  const s = stage()
  try {
    s.write("one", { title: "One", slug: "one", clips: [{ filename: "a.m4a" }], texts: [{ source: "a.m4a" }, { source: "b.m4a" }] })
    s.write("two", { title: "Two", slug: "two", clips: [{ filename: "b.m4a" }] })
    assert.deepEqual(await s.store.recordingMap(), {
      "a.m4a": [{ slug: "one", title: "One", via: "both" }],
      "b.m4a": [
        { slug: "one", title: "One", via: "text" },
        { slug: "two", title: "Two", via: "clip" },
      ],
    })
  } finally {
    s.cleanup()
  }
})

// ── MIDI and Songbird ───────────────────────────────────────────────────────

test("a MIDI take's notes are stored in seconds, as a clip or into a section that has no chords yet", async () => {
  const s = stage()
  try {
    s.write("song", { title: "Song", slug: "song", sections: [{ name: "Verse" }, { name: "Chorus", chords: ["G"] }] })
    fs.writeFileSync(path.join(s.recordingsDir, "260808120000.mid"), midiFile([[69, 0, 500], [72, 500, 250]]))
    const meta = { key: " A minor ", voice: "260808120000.m4a", chords: ["Am", " C ", ""], source: "songbird", songbird: { notes: [{ midi: 69, start: 0, duration: 0.5 }] } }

    const clip = await s.store.attachMidiTake("song", "260808120000.mid", { label: "take", meta })
    assert.equal(clip.success, true)
    assert.equal(clip.noteCount, 2)
    assert.equal(clip.duration, 0.75)
    const take = s.manifest("song").midi[0]
    assert.deepEqual(take.notes, [
      { note: "A4", midi: 69, hz: 440, vel: 100, start: 0, dur: 0.5 },
      { note: "C5", midi: 72, hz: 523.25, vel: 100, start: 0.5, dur: 0.25 },
    ])
    assert.equal(take.key, "A minor")
    assert.deepEqual(take.chords, ["Am", "C"])
    assert.equal(take.capturedFrom, "songbird")
    assert.equal(take.songbird.notes.length, 1)
    assert.equal(fs.existsSync(path.join(s.root, "song", "260808120000.mid")), true)

    await s.store.attachMidiTake("song", "260808120000.mid", { sectionIndex: 0, meta })
    await s.store.attachMidiTake("song", "260808120000.mid", { sectionIndex: 1, meta })
    const sections = s.manifest("song").sections
    assert.deepEqual(sections[0].chords, ["Am", "C"], "an empty section is seeded")
    assert.deepEqual(sections[1].chords, ["G"], "hand-entered chords are kept")
    assert.equal(sections[1].midi.noteCount, 2)

    fs.writeFileSync(path.join(s.recordingsDir, "bad.mid"), "not midi")
    assert.match((await s.store.attachMidiTake("song", "bad.mid")).error, /Not a readable MIDI file/)
  } finally {
    s.cleanup()
  }
})

test("Songbird's view of a take keeps what the musician sees, and malformed detail is dropped", () => {
  const detail = normalizeSongbirdTake({
    notes: [{ midi: 69, start: 0, duration: 0.5, hzMean: 440, noteName: "A4" }],
    rawNotes: [{ midi: 69, start: 0.03, duration: 0.42, hzMean: 438, noteName: "A4" }],
    keyConfidence: 178,
    bpm: 120,
    seconds: 0.75,
    aligned: true,
  })
  assert.equal(detail.notes[0].hzMean, 440)
  assert.equal(detail.rawNotes[0].start, 0.03)
  assert.equal(detail.keyConfidence, 100)
  assert.equal(detail.aligned, true)
  assert.equal(normalizeSongbirdTake({ notes: [null, {}], rawNotes: [undefined] }), null)
  assert.equal(normalizeSongbirdTake("x"), null)
})

test("a renamed Songbird take is relinked into the latest metadata, keeping order and other fields", async () => {
  const s = stage()
  try {
    s.write("relink", {
      title: "Relink", slug: "relink",
      clips: [{ filename: "before.m4a" }, { filename: "260808120042.mid" }, { filename: "260808120000.m4a" }, { filename: "after.m4a" }],
      midi: [{ source: "260808120042.mid", voice: "260808120000.m4a", noteCount: 4 }],
      sections: [{ name: "Verse", midi: { source: "260808120042.mid" } }],
      operatorNote: "preserve",
    })
    fs.writeFileSync(path.join(s.root, "relink", "260808120000.mid"), "midi")
    const result = await s.store.relinkSongbirdTake("relink", "260808120042.mid", "260808120000.mid", "260808120000.m4a")
    assert.equal(result.success, true)
    const data = s.manifest("relink")
    assert.equal(data.operatorNote, "preserve")
    assert.deepEqual(data.clips.map((c) => c.filename), ["before.m4a", "260808120000.mid", "260808120000.m4a", "after.m4a"])
    assert.equal(data.midi[0].source, "260808120000.mid")
    assert.equal(data.sections[0].midi.source, "260808120000.mid")
    assert.match((await s.store.relinkSongbirdTake("relink", "260808120000.mid", "260808120000.mid", "other.m4a")).error, /pairing/)
  } finally {
    s.cleanup()
  }
})

test("discarding a Songbird take removes it from the composition and from the recordings", async () => {
  const s = stage()
  try {
    const mid = "260808143700.mid"
    const voice = "260808143657.m4a"
    s.write("take", { title: "Take", slug: "take", clips: [{ filename: mid }, { filename: voice }], midi: [{ source: mid, voice }], sections: [{ name: "Verse", midi: { source: mid } }] })
    for (const file of [path.join(s.root, "take", mid), path.join(s.root, "take", voice), path.join(s.recordingsDir, mid), path.join(s.recordingsDir, voice), path.join(s.recordingsDir, `${voice}.nyro.json`)]) {
      fs.writeFileSync(file, "x")
    }
    const result = await s.store.removeSongbirdTake("take", mid, voice)
    assert.equal(result.success, true)
    const data = s.manifest("take")
    assert.deepEqual(data.clips, [])
    assert.deepEqual(data.midi, [])
    assert.equal(data.sections[0].midi, undefined)
    assert.deepEqual(fs.readdirSync(s.recordingsDir), [])
    assert.deepEqual(fs.readdirSync(path.join(s.root, "take")), ["composition.json"])
    assert.equal((await s.store.removeSongbirdTake("take", "../x.mid", voice)).error, "Invalid Songbird take filenames")
  } finally {
    s.cleanup()
  }
})

// ── movement and paired captures ────────────────────────────────────────────

test("a movement take gets one tlid whichever surface attaches it", async () => {
  const s = stage()
  try {
    assert.equal(movementTlid("261010120000_movement.jsonl"), "261010120000")
    assert.equal(movementTlid("261010120000.jsonl"), "261010120000")
    assert.equal(movementTlid("x_movement.jsonl", "261010120000"), "261010120000")
    for (const name of ["261010120000_movement.jsonl", "/takes/a.jsonl", "b"]) {
      assert.equal(movementSummaryName(name), summaryPathFor(name), "the same rule as @miadi/movement-conductor")
    }

    await s.store.create("Dance")
    const fromStudio = await s.store.attachMovementTake("dance", {
      filename: "261010120000_movement.jsonl",
      summary: { packets: 600, observed_signal_duration_seconds: 60.2, rate_hz_between_first_last: 9.97 },
    })
    assert.deepEqual(fromStudio.movement, {
      tlid: "261010120000",
      filename: "261010120000_movement.jsonl",
      summary: "261010120000_movement.summary.json",
      packets: 600,
      duration: 60.2,
      rate: 9.97,
      source: "movement-studio",
      addedAt: NOW.toISOString(),
    })
    const fromRoute = await s.store.attachMovementTake("dance", { filename: "261010120000_movement.jsonl", packets: "600" })
    assert.equal(fromRoute.movement.tlid, "261010120000")
    assert.equal(s.manifest("dance").movement.length, 1, "once per file")
    assert.equal((await s.store.attachMovementTake("dance", { filename: "notes.md" })).error, "Invalid movement take")
  } finally {
    s.cleanup()
  }
})

function snapshot(state = "complete") {
  return {
    id: "embodied-261010140000-test",
    mode: "songbird-movement",
    state,
    startedAt: "2026-10-10T13:57:00.000Z",
    stoppedAt: state === "complete" ? "2026-10-10T14:00:00.000Z" : "",
    channels: { sound: { started: true, complete: state === "complete" }, movement: { started: true, complete: state === "complete" } },
    members: {
      voice: "261010135700.m4a",
      songbirdMidi: "261010135700.mid",
      movement: "261010135701_movement.jsonl",
      movementSummary: "261010135701_movement.summary.json",
      ignored: "../outside",
    },
    errors: [],
  }
}

test("a paired capture is kept as one bundle, held to its files when it says complete", async () => {
  const s = stage()
  try {
    const transient = normalizeCaptureBundle(snapshot("processing"), NOW)
    assert.equal(transient.state, "recording")
    assert.equal(transient.phase, "processing")
    assert.equal("ignored" in transient.members, false)
    assert.throws(() => normalizeCaptureBundle({ id: "../x" }), /invalid/)

    s.write("paired", { title: "Paired", slug: "paired", custom: "preserve", captureBundles: [{ id: "older-bundle", state: "complete" }, snapshot("recording")] })
    const missing = await s.store.upsertCaptureBundle("paired", snapshot())
    assert.equal(missing.bundle.state, "partial")
    assert.match(missing.bundle.errors.at(-1).message, /Missing finalized member/)

    for (const name of Object.values(snapshot().members).slice(0, 4)) fs.writeFileSync(path.join(s.root, "paired", name), "x")
    const complete = await s.store.upsertCaptureBundle("paired", snapshot())
    assert.equal(complete.bundle.state, "complete")
    const data = s.manifest("paired")
    assert.equal(data.custom, "preserve")
    assert.deepEqual(data.captureBundles.map((b) => b.id), ["older-bundle", "embodied-261010140000-test"])
    assert.equal((await s.store.upsertCaptureBundle("paired", { id: "" })).error, "Capture bundle id is invalid")
  } finally {
    s.cleanup()
  }
})
