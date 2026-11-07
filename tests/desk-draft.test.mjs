/**
 * Words typed at the Author's Desk and not saved yet (jgwill/Miadi#955). Pure tests of
 * lib/desk-draft.mjs, and of how the desk wires it. The browser walk is
 * .mia/authors-desk-mvp-261016/walk-unsaved-words.mjs.
 *
 *   node tests/desk-draft.test.mjs
 */

import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import { FRAME_SLOT, NEW_SLOT, cardIdOf, cardSlot, clearDraft, deskStorage, draftKey, draftsOfDesk, readDraft, writeDraft } from "../lib/desk-draft.mjs"

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

function fakeStorage() {
  const map = new Map()
  return {
    get length() {
      return map.size
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    map,
  }
}

const EP = "2026-10-20-episode-560-the-author-s-desk-receives-what-the-ceremonies-made"
const ME = "person-node-human-1"
const refuses = {
  length: 0,
  key: () => {
    throw new Error("refused")
  },
  getItem: () => {
    throw new Error("refused")
  },
  setItem: () => {
    throw new Error("QuotaExceededError")
  },
  removeItem: () => {
    throw new Error("refused")
  },
}

test("a draft is kept per desk, per author and per slot", () => {
  const keys = new Set([
    draftKey(EP, ME, NEW_SLOT),
    draftKey(EP, ME, FRAME_SLOT),
    draftKey(EP, ME, cardSlot("card-1")),
    draftKey(EP, "person-node-human-2", NEW_SLOT),
    draftKey("2026-06-15-episode-057-x", ME, NEW_SLOT),
  ])
  assert.equal(keys.size, 5)
})

test("a slot names its card, and only a card's slot does", () => {
  assert.equal(cardIdOf(cardSlot("card-1")), "card-1")
  assert.equal(cardIdOf(NEW_SLOT), null)
  assert.equal(cardIdOf(FRAME_SLOT), null)
})

test("the words come back exactly as they were typed", () => {
  const storage = fakeStorage()
  const key = draftKey(EP, ME, NEW_SLOT)
  const text = "Première ligne.\n\n  Deuxième, avec « guillemets » et \\ et 🌸.\n"
  assert.equal(writeDraft(storage, key, { text, title: "Un titre", surface: "scene", act: 2, page: { id: "p1", address: "miadi-chronicle:560/pages/p1" }, at: "2026-11-07T19:00:00.000Z" }), true)
  assert.deepEqual(readDraft(storage, key), { text, title: "Un titre", surface: "scene", act: 2, page: { id: "p1", address: "miadi-chronicle:560/pages/p1" }, at: "2026-11-07T19:00:00.000Z" })
})

test("anything unexpected in storage is no draft, and a bad field is dropped", () => {
  const storage = fakeStorage()
  const key = draftKey(EP, ME, NEW_SLOT)
  assert.equal(readDraft(storage, key), null)
  for (const bad of ["not json", "null", "[]", "3", '{"title":"no text"}', '{"text":5}']) {
    storage.setItem(key, bad)
    assert.equal(readDraft(storage, key), null, bad)
  }
  storage.setItem(key, JSON.stringify({ text: "kept", act: 9, page: { id: 1 }, surface: 4, title: 5, base: "x", at: 7 }))
  assert.deepEqual(readDraft(storage, key), { text: "kept", at: "" })
})

test("a browser that refuses says so instead of pretending, and nothing throws", () => {
  const key = draftKey(EP, ME, NEW_SLOT)
  assert.equal(writeDraft(refuses, key, { text: "x", at: "" }), false)
  assert.equal(readDraft(refuses, key), null)
  assert.doesNotThrow(() => clearDraft(refuses, key))
  assert.deepEqual(draftsOfDesk(refuses, EP, ME), [])
})

test("no window, as on the server: no storage", () => {
  assert.equal(deskStorage(), null)
})

test("clearing forgets the words", () => {
  const storage = fakeStorage()
  const key = draftKey(EP, ME, FRAME_SLOT)
  writeDraft(storage, key, { text: "x", at: "" })
  clearDraft(storage, key)
  assert.equal(readDraft(storage, key), null)
  assert.equal(storage.map.size, 0)
})

test("a desk lists only its own drafts, newest first", () => {
  const storage = fakeStorage()
  writeDraft(storage, draftKey(EP, ME, NEW_SLOT), { text: "older", at: "2026-11-07T10:00:00.000Z" })
  writeDraft(storage, draftKey(EP, ME, cardSlot("card-1")), { text: "newest", at: "2026-11-07T12:00:00.000Z" })
  writeDraft(storage, draftKey(EP, ME, FRAME_SLOT), { text: "middle", at: "2026-11-07T11:00:00.000Z" })
  writeDraft(storage, draftKey(EP, "person-node-human-2", NEW_SLOT), { text: "another person", at: "2026-11-07T13:00:00.000Z" })
  writeDraft(storage, draftKey("another-episode", ME, NEW_SLOT), { text: "another desk", at: "2026-11-07T13:00:00.000Z" })
  storage.setItem("something-else", "x")
  storage.setItem(draftKey(EP, ME, "card:broken"), "not json")
  assert.deepEqual(
    draftsOfDesk(storage, EP, ME).map((d) => d.slot),
    [cardSlot("card-1"), FRAME_SLOT, NEW_SLOT],
  )
})

const client = readFileSync(new URL("../app/ncp/desk/[episode]/desk-client.tsx", import.meta.url), "utf8")
const hook = readFileSync(new URL("../app/ncp/desk/[episode]/kept-draft.ts", import.meta.url), "utf8")
const lib = readFileSync(new URL("../lib/desk-draft.mjs", import.meta.url), "utf8")

test("a draft never leaves the browser: the keeper has no network call", () => {
  for (const source of [hook, lib]) assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/)
})

test("only someone who can write keeps a draft, and nothing is written before the slot is read", () => {
  assert.match(client, /enabled: canWrite/)
  assert.match(client, /const writingDraft: DraftOnPage \| null = !canWrite/)
  assert.match(hook, /if \(!enabled \|\| readKey !== key\) return/)
})

test("a saved new card forgets its draft, and only after the save succeeded", () => {
  assert.match(client, /if \(saved\) \{\s*const storage = deskStorage\(\)\s*if \(storage\) clearDraft\(storage, draftKey\(episode\.name, authorKey, NEW_SLOT\)\)/)
})

test("a confirm belongs to the words it was asked about: opening a card closes it", () => {
  assert.match(client, /function open\(c: Card \| null\) \{[\s\S]{0,160}setConfirmClear\(false\)/)
})

test("leaving the frame's unsaved words asks first", () => {
  assert.match(client, /if \(frameDraft\.trim\(\) && frameDraft !== \(frame\?\.text \?\? ""\)\) setConfirmFrameClear\(true\)/)
})

test("saving or changing the frame's words closes the question asked about them", () => {
  assert.match(client, /if \(saved\) \{\s*setFrameDraft\(null\)\s*setConfirmFrameClear\(false\)/)
  assert.match(client, /setFrameDraft\(e\.target\.value\)\s*setConfirmFrameClear\(false\)/)
})

test("the line about unsaved words comes before the title, where a person returning sees it", () => {
  assert.ok(client.indexOf("<UnsavedLine>") < client.indexOf('htmlFor="desk-title"'))
})

test("the frame is kept like a card, and the desk never fills it by itself", () => {
  assert.match(client, /slot: FRAME_SLOT/)
  assert.match(client, /onRestore: \(kept\) => setFrameDraft\(kept\.text\)/)
})

console.log(`\n${passed} tests passed`)
