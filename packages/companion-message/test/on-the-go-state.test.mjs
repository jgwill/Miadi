// The On-the-go mode without a browser: its states, what each place holds, and what is said (rispecs/companion-page/
// on-the-go.spec.md in jgwill/miadi-orchestration-kit, rules G1 to G14).
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { EMPTY_PAGE, firstState, langOf, nextState, ON_THE_GO, placesFor, saysOn, SENTENCES, soundFile, soundFiles, stripFor } from "../dist/on-the-go-state.js"

const page = (more = {}) => ({ ...EMPTY_PAGE, recorder: "idle", last: true, ...more })
const about = { lang: "en", name: "Mia" }
/** Plays events and keeps what was said, each with the state it was said in. */
function play(first = page()) {
  let state = firstState(first)
  const said = []
  const go = (event) => { const before = state; state = nextState(before, event); const sounds = saysOn(before, state); if (sounds.length) said.push({ at: state.at, sounds, page: state.page }); return self }
  const self = {
    said, get state() { return state }, get at() { return state.at }, words: () => said.flatMap((one) => one.sounds),
    tell: (more) => go({ type: "page", page: page(more) }), go: (type, more = {}) => go({ type, ...more }),
    wait: (seconds, step = 0.25) => { for (let gone = 0; gone < seconds - 1e-9; gone += step) go({ type: "tick", seconds: step }); return self },
    acts: () => { const { big, left, right } = placesFor(state, about); return [big.act ?? "", left.act ?? "", right.act ?? ""] },
    shows: () => { const { big, left, right } = placesFor(state, about); return [big, left, right].map((one) => [one.words, one.small].filter(Boolean).join(", ")) },
    strip: (lang = "en") => { const { title, line } = stripFor(state, { ...about, lang }); return [title, line] },
  }
  return self
}

// Every row of the table "The states and the buttons".
const ROWS = {
  "nothing recorded": [() => play(), "rest", ["Ready", "You speak with Mia."], ["record", "", "hear"], ["Record", "Pause", "Hear Mia"]],
  "nothing to hear yet": [() => play(page({ last: false })), "rest", ["Ready", "You speak with Mia."], ["record", "", ""], ["Record", "Pause", "Hear Mia"]],
  recording: [() => play().tell({ recorder: "recording", seconds: 42 }), "recording", ["Recording", ""], ["stop", "hold", ""], ["Stop and send", "Pause", "Hear Mia"]],
  "paused by the person": [() => play().tell({ recorder: "recording" }).tell({ recorder: "paused" }), "paused", ["Paused", "Nothing is recorded now."], ["stop", "go-on", ""], ["Stop and send", "Go on", "Hear Mia"]],
  "about to leave": [() => play().tell({ recorder: "recording" }).go("stop").tell({ recorder: "paused" }), "leaving", ["Sending in 5", "You can still go on."], ["go-on", "hold", ""], ["Go on recording", "Pause", "Hear Mia"]],
  sending: [() => play().tell({ recorder: "sending", seconds: 42 }), "sending", ["Sending", ""], ["", "", ""], ["Sending", "Pause", "Hear Mia"]],
  sent: [() => play().tell({ rec: "a", way: "sent" }), "sent", ["Sent", "It arrived whole."], ["record", "", "hear"], ["Record", "Pause", "Hear Mia"]],
  "sent, then waiting": [() => play().tell({ rec: "a", way: "sent", answering: "answering" }).wait(3), "rest", ["Sent", "Mia is answering."], ["record", "", "hear"], ["Record", "Pause", "Hear Mia"]],
  "an answer arrived": [() => play().tell({ unheard: 1, brings: "drawing" }), "arrived", ["Mia answered", "A drawing waits in the whole page."], ["record", "", "hear"], ["Record", "Pause", "Hear Mia, 1 new"]],
  "the answer plays": [() => play().tell({ voice: { playing: true, at: 35, total: 160 } }), "playing", ["Mia speaks", "2:40 long."], ["record", "hold-voice", "back"], ["Record", "Pause", "Back 10\u00a0s"]],
  "the answer is paused": [() => play().tell({ voice: { playing: false, at: 35, total: 0 } }), "held", ["Voice paused", ""], ["record", "go-on-voice", "again"], ["Record", "Go on", "From the start"]],
  "no sound from the start": [() => play().tell({ nothing: "empty" }), "nosound", ["No sound", "Nothing was recorded."], ["record", "", "hear"], ["Record again", "Pause", "Hear Mia"]],
  "and perhaps a call": [() => play().tell({ nothing: "empty", taken: true }), "nosound", ["Mic is taken", "Nothing was recorded."], ["record", "", "hear"], ["Record again", "Pause", "Hear Mia"]],
  "the phone refused the microphone": [() => play().tell({ nothing: "refused" }), "nosound", ["No microphone", "This phone did not give it. Perhaps a call took it."], ["record", "", "hear"], ["Record again", "Pause", "Hear Mia"]],
  "words wait with it": [() => play().tell({ nothing: "empty", words: true, pictures: 1 }), "nosound", ["No sound", "Your words and 1 picture wait. Send them alone?"], ["record", "words", "hear"], ["Record again", "Send my words", "Hear Mia"]],
  "a recording without sound": [() => play().tell({ nothing: "silent" }), "nosound", ["No sound", "The recording is kept."], ["record", "", "hear"], ["Record again", "Pause", "Hear Mia"]],
  "for a companion who hears sound": [() => play().tell({ nothing: "silent", asIs: true }), "nosound", ["No sound", "The recording is kept."], ["record", "as-is", "hear"], ["Record again", "Send it as it is", "Hear Mia"]],
  "the sound stopped": [() => play().tell({ recorder: "recording" }).tell({ recorder: "paused", mic: "silent" }), "paused", ["No sound", "No voice reaches this phone. The recording is kept."], ["stop", "go-on", ""], ["Stop and send", "Go on", "Hear Mia"]],
  "in a call": [() => play().tell({ recorder: "recording" }).tell({ recorder: "paused", mic: "muted" }), "paused", ["Mic is taken", "Perhaps a call took it. What you said is kept."], ["stop", "go-on", ""], ["Stop and send", "Go on", "Hear Mia"]],
  "the recorder stopped by itself": [() => play().tell({ recorder: "recording" }).tell({ recorder: "paused", mic: "stopped" }), "paused", ["It stopped", "The recorder stopped. What you said is kept."], ["stop", "", ""], ["Stop and send", "Go on", "Hear Mia"]],
  "no network, recording": [() => play().tell({ recorder: "recording", network: false }), "recording", ["Recording", "No network. Kept on this phone."], ["stop", "hold", ""], ["Stop and send", "Pause", "Hear Mia"]],
  "no network, after Stop": [() => play().tell({ rec: "a", way: "kept" }), "kept", ["Kept on this phone", "No network. It leaves by itself."], ["record", "", "hear"], ["Record", "Pause", "Hear Mia"]],
  "and the phone keeps no copy": [() => play().tell({ rec: "a", way: "fragile" }), "kept", ["Not sent yet", "No network. Keep this page open."], ["record", "", "hear"], ["Record", "Pause", "Hear Mia"]],
  "the host refuses it": [() => play().tell({ rec: "a", way: "refused" }), "kept", ["Not sent", "It is kept. The whole page says why."], ["record", "", "hear"], ["Record", "Pause", "Hear Mia"]],
  "nobody can record here": [() => play(page({ recorder: "closed" })), "closed", ["Not here", "The whole page says why."], ["", "", ""], ["Record", "Pause", "Hear Mia"]],
}
for (const [name, [arrive, at, strip, acts, shows]] of Object.entries(ROWS)) {
  test(`${name}: what the strip and the three places say`, () => {
    const mode = arrive()
    assert.deepEqual([mode.at, mode.strip(), mode.acts(), mode.shows()], [at, strip, acts, shows])
  })
}

test("G1 and G13: three places in every state, each with its subject, and the same acts for every companion", () => {
  const subject = { big: ["record", "stop", "go-on"], left: ["hold", "go-on", "words", "as-is", "hold-voice", "go-on-voice"], right: ["hear", "back", "again"] }
  for (const [name, [arrive]] of Object.entries(ROWS)) {
    const { state } = arrive(), mia = placesFor(state, about)
    assert.deepEqual(Object.keys(mia), ["big", "left", "right"], name)
    for (const [spot, acts] of Object.entries(subject)) assert.ok(!mia[spot].act || acts.includes(mia[spot].act), `${name}: ${mia[spot].act} at ${spot}`)
    for (const other of [{ lang: "en", name: "Orpheus" }, { lang: "fr", name: "Mia" }, {}]) {
      const theirs = placesFor(state, other)
      for (const spot of Object.keys(mia)) assert.deepEqual([theirs[spot].act, theirs[spot].sign, theirs[spot].tone], [mia[spot].act, mia[spot].sign, mia[spot].tone], `${name}, ${spot}`)
    }
  }
})

test("G5: Stop closes nothing for five seconds, the same place goes on, and the end of them sends", () => {
  const mode = play().tell({ recorder: "recording", seconds: 42 }).go("stop").tell({ recorder: "paused", seconds: 42 })
  mode.wait(4.75)
  assert.equal(mode.at, "leaving")
  assert.equal(mode.strip()[0], "Sending in 1")
  assert.equal(mode.acts()[0], "go-on")
  mode.go("begin").tell({ recorder: "paused", seconds: 42 })
  assert.equal(mode.at, "starting", "nothing leaves while the note is heard")
  mode.tell({ recorder: "recording", seconds: 42 }).wait(10)
  assert.equal(mode.at, "recording")
  mode.go("stop").tell({ recorder: "paused" }).wait(5)
  assert.equal(mode.at, "sending")
  assert.equal(play().tell({ recorder: "recording" }).go("stop").tell({ recorder: "paused" }).go("leave").at, "sending", "and at once when the page is hidden")
  assert.equal(play().tell({ recorder: "recording" }).go("stop", { wait: 8 }).tell({ recorder: "paused" }).wait(7).at, "leaving", "five is one value that can change")
  assert.equal(ON_THE_GO.waitSeconds, 5)
  assert.equal(ON_THE_GO.placeMm, 20)
})

test("a pause during the five seconds holds the recording, for as long as it takes", () => {
  const mode = play().tell({ recorder: "recording" }).go("stop").tell({ recorder: "paused" }).wait(2).go("hold").tell({ recorder: "paused" }).wait(60)
  assert.equal(mode.at, "paused")
  assert.deepEqual(mode.words(), ["down", "sending-first", "down", "paused", "still-paused", "still-paused"])
})

test("G6: no place discards, and a pause is said again every 30 seconds", () => {
  for (const [, [arrive]] of Object.entries(ROWS)) assert.ok(arrive().acts().every((act) => !/discard|delete|cancel/.test(act)))
  const mode = play().tell({ recorder: "recording" }).tell({ recorder: "paused" })
  mode.wait(29.75)
  assert.deepEqual(mode.words(), ["down", "paused"])
  mode.wait(31)
  assert.deepEqual(mode.words(), ["down", "paused", "still-paused", "still-paused"])
  const held = play().tell({ recorder: "recording" }).tell({ recorder: "paused", mic: "muted" }).wait(30)
  assert.deepEqual(held.words(), ["down", "no-sound", "still-no-sound"])
})

test("G7: nothing is said while the recorder runs, and what arrived then is told once the recording is sent", () => {
  const mode = play().tell({ recorder: "starting" }).tell({ recorder: "recording" }).wait(20)
  mode.tell({ recorder: "recording", unheard: 1, brings: "film" }).wait(20)
  assert.deepEqual(mode.said, [])
  assert.deepEqual(mode.shows()[2], "Hear Mia, 1 waits")
  mode.go("stop").tell({ recorder: "paused", unheard: 1 }).wait(5).tell({ recorder: "sending", unheard: 1 })
  mode.tell({ rec: "a", way: "sent", unheard: 1, brings: "film" }).wait(4)
  assert.deepEqual(mode.words(), ["down", "sending-first", "sent", "answered-film"])
  assert.ok(mode.said.every((one) => !["recording", "starting"].includes(one.at)))
})

test("the first Stop of a visit is explained, and the next ones are not", () => {
  const mode = play()
  for (let n = 0; n < 2; n += 1) mode.tell({ recorder: "recording" }).go("stop").tell({ recorder: "paused" }).wait(5).tell({ recorder: "sending" }).tell({ rec: `r${n}`, way: "sent" }).wait(3)
  assert.deepEqual(mode.words(), ["down", "sending-first", "sent", "down", "sending", "sent"])
})

test("G9: sent is said when the host has it, once, and never of what had arrived before the mode opened", () => {
  assert.deepEqual(play(page({ rec: "old", way: "sent" })).wait(4).words(), [])
  const mode = play().tell({ recorder: "sending" }).tell({ rec: "a", way: "sending" })
  assert.deepEqual([mode.at, mode.words(), mode.acts()[0]], ["sending", [], "record"], "the recorder is free, so Record is")
  mode.tell({ rec: "a", way: "kept" }).tell({ rec: "a", way: "kept" }).wait(5)
  assert.deepEqual(mode.words(), ["no-network"])
  mode.tell({ rec: "a", way: "sending" }).tell({ rec: "a", way: "sent" }).wait(5).tell({ rec: "a", way: "sent" })
  assert.deepEqual(mode.words(), ["no-network", "sent"])
  assert.equal(mode.at, "rest")
})

test("a recording the host refuses is said, and does not hide an answer that comes", () => {
  const mode = play().tell({ rec: "a", way: "refused" }).wait(1).tell({ rec: "a", way: "refused", unheard: 1 })
  assert.equal(mode.at, "kept")
  mode.wait(3).tell({ rec: "a", way: "refused", unheard: 1 })
  assert.equal(mode.at, "arrived")
  mode.tell({ rec: "a", way: "refused" })
  assert.deepEqual(mode.words(), ["not-taken", "answered"])
})

test("without sound, the question is said once, with the pictures only when there are some", () => {
  const said = (more) => { const mode = play().tell(more).tell(more).wait(3); return mode.tell({ ...more, voice: { playing: true, at: 0, total: 9 } }).tell(more).words() }
  assert.deepEqual(said({ nothing: "empty" }), ["nothing"])
  assert.deepEqual(said({ nothing: "refused" }), ["no-microphone"])
  assert.deepEqual(said({ nothing: "silent" }), ["silent"])
  assert.deepEqual(said({ nothing: "silent", asIs: true }), ["silent-as-is"])
  assert.deepEqual(said({ nothing: "silent", words: true, asIs: true }), ["words-wait"])
  assert.deepEqual(said({ nothing: "empty", words: true, pictures: 2 }), ["words-and-pictures-wait"])
  const again = play().tell({ nothing: "empty" }).go("begin").tell({ nothing: "empty" })
  assert.equal(again.at, "starting", "the note before a new recording is not taken for the last failure")
  again.tell({ recorder: "starting" }).tell({ nothing: "empty" })
  assert.deepEqual([again.at, again.words()], ["nosound", ["nothing", "nothing"]], "and a second failure is said too")
})

test("a touch that leads nowhere ends by itself", () => {
  const mode = play().go("begin")
  assert.deepEqual([mode.at, mode.acts()], ["starting", ["", "", ""]])
  mode.wait(2)
  assert.equal(mode.at, "rest")
})

test("G11: what arrives is named and opens nothing, one answer after the other", () => {
  const mode = play().tell({ unheard: 1 }).tell({ unheard: 1 }).tell({ unheard: 2, brings: "more" })
  assert.deepEqual(mode.words(), ["answered", "answered-more"])
  assert.deepEqual(mode.shows()[2], "Hear Mia, 2 new")
})

test("G10: every state is told by its words and its sign, not by a colour alone", () => {
  const seen = new Map()
  for (const [name, [arrive]] of Object.entries(ROWS)) for (const lang of ["en", "fr"]) {
    const strip = stripFor(arrive().state, { lang, name: "Mia" })
    assert.ok(strip.title && strip.sign && strip.status && !/undefined|null|NaN/.test(JSON.stringify(strip)), name)
    const key = `${strip.title}|${strip.sign}`
    if (seen.has(key)) assert.equal(seen.get(key), strip.tone, `${name}: the same words with another colour`)
    seen.set(key, strip.tone)
  }
  assert.doesNotMatch(stripFor(ROWS["about to leave"][0]().state, about).status, /\d/, "a screen reader does not hear each second")
})

test("G8: the sentences exist in both languages, without numbers, with a name for each companion that has one recorded", () => {
  assert.deepEqual(Object.keys(SENTENCES.en), Object.keys(SENTENCES.fr))
  for (const lang of ["en", "fr"]) for (const [key, text] of Object.entries(SENTENCES[lang])) assert.ok(!/\d/.test(text), `${lang} ${key}`)
  assert.equal(soundFile("answered", { lang: "fr", companion: "orpheus" }), "fr/answered.orpheus.mp3")
  assert.equal(soundFile("answered", { lang: "en", companion: "kherix" }), "en/answered.mp3")
  assert.equal(soundFile("sent", { lang: "en", companion: "mia" }), "en/sent.mp3")
  const files = soundFiles()
  assert.equal(new Set(files.map((one) => one.file)).size, files.length)
  assert.equal(files.find((one) => one.file === "en/answered.mp3").says, "Your companion answered.")
  assert.equal(files.find((one) => one.file === "fr/answered-drawing.mia.mp3").says, "Mia a répondu, avec un dessin.")
  assert.deepEqual([langOf("fr-CA"), langOf("en-CA"), langOf(""), langOf("fro")], ["fr", "en", "en", "en"])
})

test("G8: every sentence has its sound file, and the file says what the code says", () => {
  const sounds = join(import.meta.dirname, "../sounds"), list = JSON.parse(readFileSync(join(sounds, "sounds.json"), "utf8"))
  const wrong = soundFiles().filter((one) => !existsSync(join(sounds, one.file)) || (one.lang && list[one.file]?.says !== one.says)).map((one) => one.file)
  assert.deepEqual(wrong, [], "record these again: node scripts/on-the-go-sounds.mjs")
  // The page's voice is one in each language, and it is no companion's.
  assert.deepEqual([...new Set(Object.entries(list).map(([file, one]) => `${file.slice(0, 2)} ${one.voice}`))].sort(), ["en en-GB-RyanNeural", "fr fr-FR-HenriNeural"])
})
