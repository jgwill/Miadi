// Marks made on a reply are found when the same reply is fetched again
// (Episode 339, 2026-09-21: William opens an agent in the cockpit and finds
// Mia's marks). listMarks reads whose each mark is; findMarkedVessel picks the
// earlier vessel of the same pane holding the same reply, only when marked.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { findMarkedVessel, listMarks, SOURCE_FILE, WEB_VESSEL_SUBDIR } from "../src/annotate"

function vessel(root: string, run: string, paneId: string, text: string): string {
  const dir = join(root, WEB_VESSEL_SUBDIR, run, "260921-000000-pane")
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "reply.md"), text)
  writeFileSync(join(dir, SOURCE_FILE), JSON.stringify({ target: paneId, pane_id: paneId }))
  return join(dir, "reply.md")
}

function marksOn(store: string, doc: string, annotations: unknown[]): void {
  const dir = join(store, "mia", `doc-${Math.random().toString(16).slice(2)}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "annotations.json"), JSON.stringify({ path: doc, annotations }))
}

test("listMarks: each mark with whose it is; unattributed marks answer null", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  const doc = vessel(root, "20260921-020000-aaaaaa", "%7", "the reply")
  marksOn(store, doc, [
    { id: "a1", body: "tighten this", author: "node:human:1:mia", author_name: "Mia", anchor: { originalText: "the reply" } },
    { id: "a2", body: "old mark", author: null },
  ])
  const marks = await listMarks(doc, store)
  assert.deepEqual(marks.map(m => [m.id, m.author_name, m.text, m.quote]), [["a1", "Mia", "tighten this", "the reply"], ["a2", null, "old mark", ""]])
  assert.deepEqual(await listMarks(join(root, "nowhere.md"), store), [])
})

test("findMarkedVessel: the newest marked vessel of the same pane with the same reply", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  const older = vessel(root, "20260921-020000-aaaaaa", "%7", "the reply")
  const newer = vessel(root, "20260921-021000-bbbbbb", "%7", "the reply")
  const unmarked = vessel(root, "20260921-022000-cccccc", "%7", "the reply")
  marksOn(store, older, [{ id: "a1", body: "x" }])
  marksOn(store, newer, [{ id: "b1", body: "y" }])
  const found = await findMarkedVessel("%7", "the reply", { root, storeRoot: store })
  assert.equal(found?.doc, newer)
  assert.equal(found?.source.pane_id, "%7")
  // the fresh copy being fetched is never its own match
  const excluded = await findMarkedVessel("%7", "the reply", { root, storeRoot: store, exclude: join(root, WEB_VESSEL_SUBDIR, "20260921-021000-bbbbbb") })
  assert.equal(excluded?.doc, older)
  assert.ok(unmarked)
})

test("findMarkedVessel: another pane, a changed reply, or no marks → null", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  const doc = vessel(root, "20260921-020000-aaaaaa", "%7", "the reply")
  assert.equal(await findMarkedVessel("%7", "the reply", { root, storeRoot: store }), null)
  marksOn(store, doc, [{ id: "a1", body: "x" }])
  assert.equal(await findMarkedVessel("%8", "the reply", { root, storeRoot: store }), null)
  assert.equal(await findMarkedVessel("%7", "the agent answered since", { root, storeRoot: store }), null)
  assert.equal(await findMarkedVessel("%7", "the reply", { root: join(root, "missing"), storeRoot: store }), null)
})
