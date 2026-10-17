/**
 * Unit tests for lib/wall.ts, the feed behind the home page wall. Same pattern
 * as ceremony-view.test.mjs: compile the dependency-free file with the repo's
 * tsc, import the ESM.
 *
 *   node tests/wall.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-wall-test-"))

execSync(`npx tsc lib/wall.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, {
  cwd: repoRoot,
  stdio: "inherit",
})
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
// The app imports without an extension (bundler resolution); Node's ESM loader needs one.
const compiled = join(outDir, "wall.js")
writeFileSync(compiled, readFileSync(compiled, "utf8").replace(/from "\.\/(ceremony-view|turn-response)"/g, 'from "./$1.js"'))
const { wallItems, wallPage, latestActivity, ceremonyView, displayTitle } = await import(pathToFileURL(join(outDir, "wall.js")).href)

let passed = 0
const test = (name, fn) => {
  fn()
  passed++
  console.log(`ok - ${name}`)
}

const ceremonies = [
  { id: "c-seated", type: "talking_circle", direction: "east", intentions: ["What to call the place"], timestamp: "2026-10-05T13:07:00Z", circle_id: "circle:a" },
  { id: "c-other", type: "talking_circle", direction: "east", intentions: ["Not mine"], timestamp: "2026-10-05T14:00:00Z", circle_id: "circle:b" },
  { id: "x-close", type: "closing", direction: "east", intentions: ["We named it"], timestamp: "2026-10-05T18:00:00Z", closes: "c-seated" },
  { id: "x-close-other", type: "closing", direction: "east", intentions: [], timestamp: "2026-10-05T18:30:00Z", closes: "c-other" },
]
const beats = [
  { id: "b1", title: "first", prose: "one", timestamp: "2026-10-05T13:08:00Z", speaker: "node:g", ceremonies: ["c-seated"] },
  { id: "b2", title: "elsewhere", prose: "two", timestamp: "2026-10-05T14:01:00Z", speaker: "node:x", ceremonies: ["c-other"] },
  { id: "b3", title: "loose", prose: "three", timestamp: "2026-10-05T14:02:00Z" },
]
const diary = [
  { id: "d1", participant: "node:m", phase: "nindokendaan", entryType: "synthesis", content: "naming", timestamp: "2026-10-05T13:15:00Z", ceremony_id: "c-seated" },
  { id: "d3", participant: "node:g", phase: "ningwaab", entryType: "learning", content: "kept in metadata", timestamp: "2026-10-05T13:20:00Z", metadata: { ceremony_id: "c-seated" } },
  { id: "d2", participant: "node:x", phase: "nindokendaan", entryType: "reflection", content: "hidden", timestamp: "2026-10-05T14:05:00Z", ceremony_id: "c-other" },
]
const seated = new Set(["c-seated"])

test("only the seated ceremony's turns, diary, opening and closing reach the wall", () => {
  const items = wallItems({ ceremonies, beats, diary, seated })
  assert.deepEqual(items.map((i) => `${i.kind}:${i.id}`), ["closed:x-close", "diary:d3", "diary:d1", "turn:b1", "opened:c-seated"])
  assert.ok(items.every((i) => i.ceremony_id === "c-seated"))
  assert.deepEqual(items[0].learnings, ["We named it"])
})

test("an answer to a turn is not a wall item of its own (lib/turn-response.ts)", () => {
  const answer = { id: "a1", title: "Guillaume: makes sense", prose: "On Mia's turn: makes sense.", timestamp: "2026-10-05T14:10:00Z", ceremonies: ["c-seated"], origin: { producer: "miadi:turn-response", source_ref: "b1", method: "makes-sense" } }
  const items = wallItems({ ceremonies, beats: [...beats, answer], diary, seated })
  assert.ok(!items.some((i) => i.id === "a1"))
  assert.ok(items.some((i) => i.id === "b1"))
})

test("a beat that names no seated ceremony is left out", () => {
  const items = wallItems({ ceremonies, beats, diary, seated: new Set() })
  assert.equal(items.length, 0)
})

test("pages are newest first and continue strictly before the cursor", () => {
  const items = wallItems({ ceremonies, beats, diary, seated })
  const first = wallPage(items, { limit: 2 })
  assert.deepEqual(first.items.map((i) => i.id), ["x-close", "d3"])
  assert.equal(first.next, "2026-10-05T13:20:00Z")
  const second = wallPage(items, { limit: 2, before: first.next })
  assert.deepEqual(second.items.map((i) => i.id), ["d1", "b1"])
  assert.equal(second.next, "2026-10-05T13:08:00Z")
  assert.deepEqual(wallPage(items, { limit: 2, before: second.next }).items.map((i) => i.id), ["c-seated"])
})

test("items sharing the page's last timestamp stay together", () => {
  const same = "2026-10-05T12:00:00Z"
  const items = [
    { kind: "turn", id: "t3", at: "2026-10-05T13:00:00Z", ceremony_id: "c" },
    { kind: "turn", id: "t2", at: same, ceremony_id: "c" },
    { kind: "turn", id: "t1", at: same, ceremony_id: "c" },
    { kind: "turn", id: "t0", at: "2026-10-05T11:00:00Z", ceremony_id: "c" },
  ]
  const page = wallPage(items, { limit: 2 })
  assert.deepEqual(page.items.map((i) => i.id), ["t3", "t2", "t1"])
  assert.equal(page.next, same)
  assert.deepEqual(wallPage(items, { limit: 2, before: page.next }).items.map((i) => i.id), ["t0"])
})

test("a kind narrows the page", () => {
  const items = wallItems({ ceremonies, beats, diary, seated })
  assert.deepEqual(wallPage(items, { kind: "turns" }).items.map((i) => i.id), ["b1"])
  assert.deepEqual(wallPage(items, { kind: "diary" }).items.map((i) => i.id), ["d3", "d1"])
  assert.deepEqual(wallPage(items, { kind: "ceremonies" }).items.map((i) => i.id), ["x-close", "c-seated"])
})

test("latest activity is the newest item per ceremony", () => {
  const latest = latestActivity(wallItems({ ceremonies, beats, diary, seated }))
  assert.equal(latest.get("c-seated"), "2026-10-05T18:00:00Z")
  assert.equal(latest.has("c-other"), false)
})

test("a ceremony reads with its intention, circle and episode", () => {
  const view = ceremonyView(
    { ...ceremonies[0], episode_path: "2026-10-01-episode-550-the-screenwalk-as-a-media-type" },
    { circle: { name: "Chronicle staging circle" }, episode: { title: "The Screenwalk as a Media Type" } },
    false,
    undefined,
  )
  assert.equal(view.title, "What to call the place")
  assert.equal(view.circle_name, "Chronicle staging circle")
  assert.equal(view.episode_number, 550)
  assert.equal(view.latest_at, "2026-10-05T13:07:00Z")
  assert.equal(view.closed, false)
})

test("a review address at the end of a title is dropped for the wall", () => {
  assert.equal(displayTitle('Discuss the review "Screenwalk" — https://miadi-review-service.vercel.app/review/f9d6fb1e'), 'Discuss the review "Screenwalk"')
  assert.equal(displayTitle("What to call the place"), "What to call the place")
  assert.equal(displayTitle("https://example.org/only-a-link"), "https://example.org/only-a-link")
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} passed`)
