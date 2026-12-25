import assert from "node:assert/strict"
import { test } from "node:test"

import {
  readLedger,
  voicedBasenames,
  openGates,
  entryBasenames,
  FILE_KEYS,
  VOICE_KEYS,
} from "../dist/consent.js"

const jsonl = (...entries) => entries.map((e) => JSON.stringify(e)).join("\n") + "\n"

// --------------------------------------------------------------------------
// the field vocabulary — the bug that made a guard blind
// --------------------------------------------------------------------------

test("every key a writer has used is read, not just the one the guard guessed", () => {
  assert.ok(FILE_KEYS.includes("path"), "the consent tool writes path")
  assert.ok(FILE_KEYS.includes("source"), "the portal writes source")
  assert.ok(FILE_KEYS.includes("filename"), "the portal writes filename")
  assert.ok(FILE_KEYS.includes("portal_filename"))
  assert.equal(FILE_KEYS.includes("file"), false, "nothing has ever written `file`")
})

test("a filename is found under any of them", () => {
  for (const key of FILE_KEYS) {
    const names = entryBasenames({ [key]: `/w/take.m4a` })
    assert.deepEqual([...names], ["take.m4a"], `key ${key} was not read`)
  }
})

test("a URL is not a filename", () => {
  // Taking the basename of a URL once put `download` and `audio` in the voiced
  // set, after which every upload mentioning those words was refused.
  assert.deepEqual([...entryBasenames({ source: "https://host/audio/download" })], [])
  assert.deepEqual([...entryBasenames({ path: "http://host/x.m4a" })], [])
})

test("non-string values are ignored rather than coerced", () => {
  assert.deepEqual([...entryBasenames({ path: 42, src: null, out: ["a"] })], [])
})

test("a trailing slash and a bare dot do not become a name", () => {
  assert.deepEqual([...entryBasenames({ path: "/w/dir/" })], ["dir"])
  assert.deepEqual([...entryBasenames({ path: "/" })], [])
})

// --------------------------------------------------------------------------
// voiced marks, and the door out of a refusal
// --------------------------------------------------------------------------

test("a marked file is seen — the denial that could never fire, firing", () => {
  const read = readLedger(jsonl({ event: "fetched", path: "/w/voice.m4a", voice: true }))
  assert.deepEqual([...voicedBasenames(read)], ["voice.m4a"])
})

test("every voice key marks", () => {
  for (const key of VOICE_KEYS) {
    const read = readLedger(jsonl({ event: "fetched", path: "/w/v.m4a", [key]: true }))
    assert.deepEqual([...voicedBasenames(read)], ["v.m4a"], `key ${key} did not mark`)
  }
})

test("an unmarked file is not in the set", () => {
  const read = readLedger(jsonl({ event: "fetched", path: "/w/render.wav" }))
  assert.deepEqual([...voicedBasenames(read)], [])
})

test("`cleared` lifts the mark — a refusal must have a door", () => {
  const read = readLedger(
    jsonl(
      { event: "fetched", path: "/w/voice.m4a", voice: true },
      { event: "cleared", filename: "voice.m4a", quote: "yes, this one" },
    ),
  )
  assert.deepEqual([...voicedBasenames(read)], [])
})

test("clearing one file does not clear the next — consent is not transitive", () => {
  const read = readLedger(
    jsonl(
      { event: "fetched", path: "/w/one.m4a", voice: true },
      { event: "fetched", path: "/w/two.m4a", voice: true },
      { event: "cleared", filename: "one.m4a" },
    ),
  )
  assert.deepEqual([...voicedBasenames(read)], ["two.m4a"])
})

// --------------------------------------------------------------------------
// held gates — temporal, because names alone disarmed the future
// --------------------------------------------------------------------------

const held = (name, ts, extra = {}) => ({ event: "held", name, ts, status: "open", why: `${name} reason`, ...extra })
const released = (name, ts) => ({ event: "held", name, ts, status: "released", why: "released" })

test("an open gate is open", () => {
  const gates = openGates(readLedger(jsonl(held("sf2", "2026-08-17T01:00:00"))))
  assert.equal(gates.length, 1)
  assert.equal(gates[0].name, "sf2")
})

test("a released gate stops appearing — it used to come back every session", () => {
  const gates = openGates(
    readLedger(jsonl(held("sf2", "2026-08-17T01:00:00"), released("sf2", "2026-08-17T02:00:00"))),
  )
  assert.deepEqual(gates, [])
})

test("HOLD, RELEASE, HOLD AGAIN is visible — a yes for one is not a yes for the next", () => {
  const gates = openGates(
    readLedger(
      jsonl(
        held("sf2", "2026-08-17T01:00:00"),
        released("sf2", "2026-08-17T02:00:00"),
        held("sf2", "2026-08-17T03:00:00", { why: "a NEW recording, held again" }),
      ),
    ),
  )
  assert.equal(gates.length, 1, "the second hold vanished — one release disarmed the name forever")
  assert.match(gates[0].why, /NEW recording/)
})

test("a release for a name never held does not disarm a later hold", () => {
  const gates = openGates(
    readLedger(jsonl(released("never", "2026-08-17T01:00:00"), held("never", "2026-08-17T02:00:00"))),
  )
  assert.equal(gates.length, 1)
})

test("two holds of one name with two reasons are two gates, not one", () => {
  const gates = openGates(
    readLedger(
      jsonl(
        held("sf2", "2026-08-17T01:00:00", { why: "reason one" }),
        held("sf2", "2026-08-17T02:00:00", { why: "reason two" }),
      ),
    ),
  )
  assert.equal(gates.length, 2, "collapsing by name drops a reason silently")
})

test("gates come back newest first", () => {
  const gates = openGates(
    readLedger(jsonl(held("a", "2026-08-17T01:00:00"), held("b", "2026-08-17T05:00:00"))),
  )
  assert.deepEqual(gates.map((g) => g.name), ["b", "a"])
})

test("a hold carries the person's own words through", () => {
  const gates = openGates(
    readLedger(jsonl(held("sf2", "2026-08-17T01:00:00", { quote: "nobody is authorized" }))),
  )
  assert.equal(gates[0].quote, "nobody is authorized")
})

// --------------------------------------------------------------------------
// a partial read is not an answer
// --------------------------------------------------------------------------

test("a whole read says so", () => {
  const read = readLedger(jsonl(held("sf2", "2026-08-17T01:00:00")))
  assert.equal(read.complete, true)
  assert.equal(read.skipped, 0)
})

test("one truncated line makes the read incomplete", () => {
  const read = readLedger(
    jsonl(held("sf2", "2026-08-17T01:00:00")) + '{"event":"held","name":"cut"\n',
  )
  assert.equal(read.complete, false)
  assert.equal(read.skipped, 1)
  assert.equal(read.entries.length, 1)
})

test("an incomplete read returns null — NOT an empty answer", () => {
  const read = readLedger('{"event":"held","name":"cut"\n')
  assert.equal(openGates(read), null, "a half-read ledger claimed no gate was open")
  assert.equal(voicedBasenames(read), null, "a half-read ledger claimed nothing was marked")
})

test("an empty ledger is complete and answers empty", () => {
  const read = readLedger("")
  assert.equal(read.complete, true)
  assert.deepEqual(openGates(read), [])
  assert.deepEqual([...voicedBasenames(read)], [])
})

test("blank lines are not a corruption", () => {
  const read = readLedger("\n\n" + jsonl(held("sf2", "2026-08-17T01:00:00")) + "\n")
  assert.equal(read.complete, true)
  assert.equal(openGates(read).length, 1)
})

test("a JSON array on a line is skipped, not read as an entry", () => {
  const read = readLedger("[1,2,3]\n")
  assert.equal(read.complete, false)
  assert.equal(read.entries.length, 0)
})

// --------------------------------------------------------------------------
// the package touches no filesystem
// --------------------------------------------------------------------------

test("consent.js imports nothing from node", async () => {
  const { readFileSync } = await import("node:fs")
  const src = readFileSync(new URL("../dist/consent.js", import.meta.url), "utf8")
  assert.equal(/from ["']node:/.test(src), false, "this module must run in a browser too")
  assert.equal(/require\(/.test(src), false)
})
