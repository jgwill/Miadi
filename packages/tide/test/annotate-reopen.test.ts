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

import {
  DEFAULT_REVIEW_SCRIPT,
  findMarkedVessel,
  findReplyVessel,
  listMarks,
  PACKAGED_REVIEW_SCRIPT,
  resolveReviewScript,
  resolveStoreRoot,
  SOURCE_FILE,
  WEB_VESSEL_SUBDIR,
} from "../src/annotate"

/** A pane as tmux reports it, each id in its own place with its own process. */
function pane(id: string): { pane_id: string; session_name: string; window_index: string; pane_index: string; pane_pid: string } {
  return { pane_id: id, session_name: `session-${id}`, window_index: "0", pane_index: "0", pane_pid: `pid-${id}` }
}

function vessel(root: string, run: string, paneId: string, text: string): string {
  const dir = join(root, WEB_VESSEL_SUBDIR, run, "260921-000000-pane")
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "reply.md"), text)
  writeFileSync(join(dir, SOURCE_FILE), JSON.stringify({ ...pane(paneId), target: paneId }))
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
  const found = await findMarkedVessel(pane("%7"), "the reply", { root, storeRoot: store })
  assert.equal(found?.doc, newer)
  assert.equal(found?.source.pane_id, "%7")
  // the fresh copy being fetched is never its own match
  const excluded = await findMarkedVessel(pane("%7"), "the reply", { root, storeRoot: store, exclude: join(root, WEB_VESSEL_SUBDIR, "20260921-021000-bbbbbb") })
  assert.equal(excluded?.doc, older)
  assert.ok(unmarked)
})

test("findMarkedVessel: another pane, a changed reply, or no marks → null", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  const doc = vessel(root, "20260921-020000-aaaaaa", "%7", "the reply")
  assert.equal(await findMarkedVessel(pane("%7"), "the reply", { root, storeRoot: store }), null)
  marksOn(store, doc, [{ id: "a1", body: "x" }])
  assert.equal(await findMarkedVessel(pane("%8"), "the reply", { root, storeRoot: store }), null)
  assert.equal(await findMarkedVessel(pane("%7"), "the agent answered since", { root, storeRoot: store }), null)
  assert.equal(await findMarkedVessel(pane("%7"), "the reply", { root: join(root, "missing"), storeRoot: store }), null)
})

// A reply marked in the terminal (`tan`) reopens in the cockpit too: terminal
// runs sit at <root>/<stamp>-<target>/ with the source.json the review script
// writes since jgwill/gaia#87 (Ref: jgwill/Miadi#686).
function terminalVessel(root: string, run: string, paneId: string, text: string, fetchedAt?: string): string {
  const dir = join(root, run)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "reply.md"), text)
  writeFileSync(join(dir, SOURCE_FILE), JSON.stringify({ ...pane(paneId), target: paneId, fetched_at: fetchedAt, via: "tan" }))
  return join(dir, "reply.md")
}

test("findMarkedVessel: a terminal run marked in tan is found", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  const doc = terminalVessel(root, "260924-225135-gaia-review", "%7", "the reply", "2026-09-25T02:51:36.436Z")
  assert.equal(await findMarkedVessel(pane("%7"), "the reply", { root, storeRoot: store }), null)
  marksOn(store, doc, [{ id: "t1", body: "from the terminal" }])
  const found = await findMarkedVessel(pane("%7"), "the reply", { root, storeRoot: store })
  assert.equal(found?.doc, doc)
  assert.equal(found?.vessel, join(root, "260924-225135-gaia-review"))
  assert.equal(await findMarkedVessel(pane("%8"), "the reply", { root, storeRoot: store }), null)
})

test("findMarkedVessel: across web and terminal runs the latest fetch wins, not the stamp", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  // The web stamp is UTC, the terminal stamp local time: 22:51 local is after 01:00 UTC here.
  const web = vessel(root, "20260925-010000-aaaaaa", "%7", "the reply")
  writeFileSync(join(web, "..", SOURCE_FILE), JSON.stringify({ ...pane("%7"), target: "%7", fetched_at: "2026-09-25T01:00:00.000Z" }))
  const tan = terminalVessel(root, "260924-225135-gaia-review", "%7", "the reply", "2026-09-25T02:51:36.436Z")
  marksOn(store, web, [{ id: "w1", body: "web" }])
  marksOn(store, tan, [{ id: "t1", body: "tan" }])
  assert.equal((await findMarkedVessel(pane("%7"), "the reply", { root, storeRoot: store }))?.doc, tan)
  // a terminal run from before source.json is skipped, not an error
  mkdirSync(join(root, "260901-120000-old-run"))
  writeFileSync(join(root, "260901-120000-old-run", "reply.md"), "the reply")
  assert.equal((await findMarkedVessel(pane("%7"), "the reply", { root, storeRoot: store }))?.doc, tan)
})

test("findReplyVessel: after a restart the same place finds its marks under a new id, and a reused id in another place finds nothing (jgwill/Miadi#938)", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  const doc = vessel(root, "20260921-020000-aaaaaa", "%115", "the reply")
  marksOn(store, doc, [{ id: "a1", body: "x" }])
  const place = { session_name: "session-%115", window_index: "0", pane_index: "0" }
  const restored = { ...place, pane_id: "%110", pane_pid: "new-process" }
  const found = await findReplyVessel(restored, "the reply", { root, storeRoot: store })
  assert.equal(found?.doc, doc)
  assert.equal(found?.marked, true)
  // The old id now names another agent, which happens to hold the same words (a fork does).
  assert.equal(await findReplyVessel({ pane_id: "%115", session_name: "t8-tide-drafts-card", window_index: "0", pane_index: "0", pane_pid: "other" }, "the reply", { root, storeRoot: store }), null)
  // The same place holding other words is not this reply.
  assert.equal(await findReplyVessel(restored, "the agent answered since", { root, storeRoot: store }), null)
  // A renamed session is still one unbroken pane.
  assert.equal((await findReplyVessel({ ...pane("%115"), session_name: "renamed" }, "the reply", { root, storeRoot: store }))?.doc, doc)
})

// The marks tide reads are where plannotator-tui wrote them: the binary's own
// data-dir order (plannotator-tui-schema data_dir), so a host that shares
// annotations through PLANNOTATOR_DATA_DIR shows them in the cockpit too.
test("resolveStoreRoot: the binary's data-dir order, PLANNOTATOR_STORE_DIR over all", () => {
  const tail = join("clients", "plannotator-tui", "annotations")
  const none = () => false
  assert.equal(resolveStoreRoot({ PLANNOTATOR_STORE_DIR: "/s" }, "/h", none), "/s")
  assert.equal(resolveStoreRoot({ PLANNOTATOR_DATA_DIR: "/shared/plannotator" }, "/h", none), join("/shared/plannotator", tail))
  assert.equal(resolveStoreRoot({ PLANNOTATOR_DATA_DIR: "~/p" }, "/h", none), join("/h/p", tail))
  assert.equal(resolveStoreRoot({ PLANNOTATOR_DATA_DIR: "~" }, "/h", none), join("/h", tail))
  assert.equal(resolveStoreRoot({ XDG_DATA_HOME: "/x" }, "/h", p => p === "/h/.plannotator"), join("/h/.plannotator", tail))
  assert.equal(resolveStoreRoot({ XDG_DATA_HOME: "/x" }, "/h", none), join("/x/plannotator", tail))
  assert.equal(resolveStoreRoot({ XDG_DATA_HOME: "relative" }, "/h", none), join("/h/.plannotator", tail))
  assert.equal(resolveStoreRoot({}, "/h", none), join("/h/.plannotator", tail))
})

test("listMarks: the block plannotator-tui anchored on comes with each mark", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  const doc = vessel(root, "20260921-030000-bbbbbb", "%8", "Run the tests. Done.\n\nDone.")
  marksOn(store, doc, [
    { id: "b1", body: "👍", anchor: { originalText: "Done.", plannotator_tui: { kind: "comment", block: 1 } } },
    { id: "b2", body: "older", anchor: { originalText: "Done." } },
    { id: "b3", body: "bad", anchor: { plannotator_tui: { block: -2 } } },
  ])
  assert.deepEqual((await listMarks(doc, store)).map(m => [m.id, m.block]), [["b1", 1], ["b2", null], ["b3", null]])
})

test("resolveReviewScript: env override, installed package, then canonical Miadi source", () => {
  const all = () => true
  const none = () => false
  assert.equal(resolveReviewScript({ PLANNOTATOR_TMUX_REVIEW_SCRIPT: "/x/review.sh" }, all), "/x/review.sh")
  assert.equal(resolveReviewScript({}, all), PACKAGED_REVIEW_SCRIPT)
  assert.equal(resolveReviewScript({}, none), DEFAULT_REVIEW_SCRIPT)
  assert.equal(resolveReviewScript({ PLANNOTATOR_TMUX_REVIEW_SCRIPT: "  " }, none), DEFAULT_REVIEW_SCRIPT)
})

test("findReplyVessel: an earlier copy of the same reply is reopened, a marked one first, so clients share one document (jgwill/Miadi#643)", async () => {
  const root = mkdtempSync(join(tmpdir(), "tide-reopen-"))
  const store = mkdtempSync(join(tmpdir(), "tide-store-"))
  assert.equal(await findReplyVessel(pane("%7"), "the reply", { root, storeRoot: store }), null)
  const marked = vessel(root, "20260921-020000-aaaaaa", "%7", "the reply")
  const plain = vessel(root, "20260921-021000-bbbbbb", "%7", "the reply")
  // Nobody marked it yet: the newest copy of the same reply.
  writeFileSync(join(root, WEB_VESSEL_SUBDIR, "20260921-020000-aaaaaa", "260921-000000-pane", SOURCE_FILE), JSON.stringify({ ...pane("%7"), target: "%7", fetched_at: "2026-09-21T02:00:00Z" }))
  writeFileSync(join(root, WEB_VESSEL_SUBDIR, "20260921-021000-bbbbbb", "260921-000000-pane", SOURCE_FILE), JSON.stringify({ ...pane("%7"), target: "%7", fetched_at: "2026-09-21T02:10:00Z" }))
  assert.deepEqual(await findReplyVessel(pane("%7"), "the reply", { root, storeRoot: store }).then(f => [f?.doc, f?.marked]), [plain, false])
  // Marked: the marked one wins over a newer unmarked copy.
  marksOn(store, marked, [{ id: "a1", body: "x" }])
  assert.deepEqual(await findReplyVessel(pane("%7"), "the reply", { root, storeRoot: store }).then(f => [f?.doc, f?.marked]), [marked, true])
  // Another pane or another reply is never reopened.
  assert.equal(await findReplyVessel(pane("%8"), "the reply", { root, storeRoot: store }), null)
  assert.equal(await findReplyVessel(pane("%7"), "the agent answered since", { root, storeRoot: store }), null)
})
