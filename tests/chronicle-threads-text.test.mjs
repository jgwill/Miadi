/**
 * An episode's threads.yaml edited as text (app/chronicle/lib/threads-text.ts): a beat lands after
 * the thread's last beat, a state change replaces a folded note, a new thread opens at the end, and
 * every comment of the record stays. Run on Episode 120's real record. jgwill/Miadi#780.
 *
 * Same pattern as tests/chronicle-lineage-web.test.mjs: compile with the repo's tsc into a temp dir
 * and import the emitted ESM.
 *
 *   node tests/chronicle-threads-text.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { createRequire } from "node:module"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const require = createRequire(join(repoRoot, "package.json"))
const yaml = require("js-yaml")
mkdirSync(join(repoRoot, "node_modules/.cache"), { recursive: true })
const outDir = mkdtempSync(join(repoRoot, "node_modules/.cache/miadi-threads-text-test-"))
execSync(`npx tsc app/chronicle/lib/threads-text.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, {
  cwd: repoRoot,
  stdio: "inherit",
})
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const T = await import(pathToFileURL(join(outDir, "threads-text.js")).href)

const parse = (text) => yaml.load(text, { schema: yaml.JSON_SCHEMA })
const thread = (doc, code) => doc.threads.find((t) => t.code === code)

// A record shaped like the ones the seats keep: header comments, folded scalars, flow-map beats.
const sample = `# Plot threads of a test episode.
#
# A comment the door must keep.

episode: 2026-10-26-episode-999-test
keeper: some-seat
threads:
  - code: PT1
    thread: the first thread
    wanted_result: >-
      a result that runs
      over two lines
    state: active
    state_note: >-
      a note that also runs
      over two lines
    opened_at: 2026-10-25
    beats:
      - { ref: abc1234, at: "2026-10-25", by: "seat-a", what: "first" }
      - { ref: "take 261025101010", at: "2026-10-25", by: "William", what: "second" }
    depends_on: []

  - code: PT2
    thread: the second thread
    state: emerging
    opened_at: 2026-10-26
    beats: []
`

// A beat lands after the last beat of its own thread, not after the next thread's.
const withBeat = T.appendBeat(sample, "PT1", { ref: "def5678", at: "2026-10-26", by: "seat-b", what: "third, with \"quotes\"" })
let doc = parse(withBeat)
assert.deepEqual(thread(doc, "PT1").beats.map((b) => b.ref), ["abc1234", "take 261025101010", "def5678"])
assert.equal(thread(doc, "PT1").beats[2].what, 'third, with "quotes"')
assert.deepEqual(thread(doc, "PT1").depends_on, [])
assert.deepEqual(thread(doc, "PT2").beats, [])
assert.ok(withBeat.includes("# A comment the door must keep."))

// An empty list becomes a list with one beat.
doc = parse(T.appendBeat(sample, "PT2", { ref: "0a1b2c3", at: "2026-10-26", by: "seat-c", what: "first of PT2" }))
assert.equal(thread(doc, "PT2").beats.length, 1)
assert.equal(thread(doc, "PT1").beats.length, 2)

// A state change replaces the folded note whole, and removes it when no note is given.
const resolved = T.setState(sample, "PT1", "resolved", "done on 2026-10-26")
doc = parse(resolved)
assert.equal(thread(doc, "PT1").state, "resolved")
assert.equal(thread(doc, "PT1").state_note, "done on 2026-10-26")
assert.ok(!resolved.includes("a note that also runs"))
assert.equal(thread(doc, "PT1").opened_at, "2026-10-25")
doc = parse(T.setState(sample, "PT1", "deferred"))
assert.equal(thread(doc, "PT1").state, "deferred")
assert.equal(thread(doc, "PT1").state_note, undefined)

// Opening appends a thread; a code already used is refused; a missing record starts one.
const opened = T.openThread(sample, { episode: "x", keeper: "k", openedBy: "seat-d" }, {
  code: "PT3", thread: "a third", wanted_result: "w", current_reality: "c", state: "emerging", opened_at: "2026-10-26",
})
doc = parse(opened)
assert.deepEqual(doc.threads.map((t) => t.code), ["PT1", "PT2", "PT3"])
assert.deepEqual(thread(doc, "PT3").beats, [])
// A thread opened with a domain carries it; one without reads as engineering (Episode 560, B2).
assert.equal(thread(doc, "PT3").domain, undefined)
assert.equal(T.domainOf(thread(doc, "PT3")), "engineering")
doc = parse(T.openThread(sample, { episode: "x", keeper: "k", openedBy: "seat-d" }, {
  code: "PT4", thread: "le sanctuaire", wanted_result: "w", current_reality: "c", state: "emerging", opened_at: "2026-10-30", domain: "creative",
}))
assert.equal(thread(doc, "PT4").domain, "creative")
assert.equal(T.domainOf(thread(doc, "PT4")), "creative")
assert.equal(T.domainOf({ domain: "story" }), "engineering")
assert.throws(() => T.openThread(sample, { episode: "x", keeper: "k", openedBy: "s" }, { ...thread(doc, "PT3"), code: "PT1" }), /already/)
doc = parse(T.openThread(null, { episode: "2026-10-26-episode-999-test", keeper: "k", openedBy: "seat-d" }, {
  code: "PT1", thread: "t", wanted_result: "w", current_reality: "c", state: "active", opened_at: "2026-10-26",
}))
assert.equal(doc.keeper, "k")
assert.equal(doc.threads.length, 1)
assert.throws(() => T.appendBeat(sample, "PT9", { ref: "a", at: "b", by: "c", what: "d" }), /No thread PT9/)
assert.equal(T.isThreadState("active"), true)
assert.equal(T.isThreadState("done"), false)

// Episode 120's real record: one beat appended, and every other thread reads as before.
const ep120 = "/srv/miadi/episodes/miadi-chronicle/2026-07-10-episode-120-relational-film-production-media-editor/threads.yaml"
if (existsSync(ep120)) {
  const real = readFileSync(ep120, "utf8")
  const before = parse(real)
  const code = before.threads[1].code
  const after = parse(T.appendBeat(real, code, { ref: "0000000", at: "2026-10-26", by: "test", what: "test beat" }))
  assert.equal(thread(after, code).beats.length, thread(before, code).beats.length + 1)
  assert.equal(thread(after, code).beats.at(-1).ref, "0000000")
  for (const t of before.threads) if (t.code !== code) assert.deepEqual(thread(after, t.code), t)
}

console.log("chronicle-threads-text: ok")
