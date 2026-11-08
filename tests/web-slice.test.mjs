/**
 * Unit tests for lib/web-slice.ts, the places behind the home page's "Where
 * you sit" rail. Same pattern as wall.test.mjs: compile the dependency-free
 * file with the repo's tsc, import the ESM.
 *
 *   node tests/web-slice.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-web-slice-test-"))

execSync(`npx tsc lib/web-slice.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, {
  cwd: repoRoot,
  stdio: "inherit",
})
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { splitNames, snippet, circlePlaces } = await import(pathToFileURL(join(outDir, "web-slice.js")).href)

let passed = 0
const test = (name, fn) => {
  fn()
  passed++
  console.log(`ok - ${name}`)
}

test("a prefix two names share becomes a label; a lone prefix stays in the title", () => {
  const out = splitNames(["Follow-up at the date: K14: the review", "Follow-up at the date: S48: the wheel", "Episode 564 Root Circle", "Signals: one"])
  assert.deepEqual(out[0], { label: "Follow-up at the date", title: "K14: the review" })
  assert.deepEqual(out[1], { label: "Follow-up at the date", title: "S48: the wheel" })
  assert.deepEqual(out[2], { title: "Episode 564 Root Circle" })
  assert.deepEqual(out[3], { title: "Signals: one" })
})

test("the prefix stops at the first colon", () => {
  const out = splitNames(["S4: a: b", "S4: c"])
  assert.deepEqual(out[0], { label: "S4", title: "a: b" })
})

test("a URL's colon is not a prefix", () => {
  const out = splitNames(["https://github.com/a", "https://github.com/b"])
  assert.equal(out[0].label, undefined)
  assert.equal(out[0].title, "https://github.com/a")
})

test("snippet keeps short text, cuts long text at a word and folds whitespace", () => {
  assert.equal(snippet("  one\n two  "), "one two")
  const long = "word ".repeat(60)
  const s = snippet(long, 40)
  assert.ok(s.endsWith("…"))
  assert.ok(s.length <= 41)
  assert.ok(!s.includes("  "))
  const emoji = snippet("🪶".repeat(10), 5)
  assert.equal(emoji, "🪶🪶🪶🪶🪶…")
})

test("circlePlaces writes the line under the name and the detail", () => {
  const [p, q] = circlePlaces([
    {
      id: "node:circle:1", name: "Episode 564 Root Circle", direction: "east", is_public: false, role: "facilitator", latest_at: "2026-10-29T09:00:00Z",
      intention: " Hold the episode ", members: 3, episode: { path: "564-the-wheel", number: 564, title: "The wheel" },
      open: [{ id: "cer-1", title: "A turn", direction: "south" }, { id: "cer-2", title: "Another", direction: "east" }],
      latest: { who: "Guillaume", text: "hello", at: "2026-10-29T09:00:00Z", kind: "turn" },
    },
    { id: "c2", name: "Quiet", direction: "north", is_public: true, role: "member", latest_at: "2026-10-01T00:00:00Z", members: 0 },
  ])
  assert.deepEqual(p.summary, ["2 ceremonies open"])
  assert.equal(p.live, true)
  assert.equal(p.href, "/circles/node%3Acircle%3A1")
  assert.equal(p.detail.intention, "Hold the episode")
  assert.equal(p.detail.visibility, "private")
  assert.deepEqual(p.detail.episode, { label: "Episode 564 · The wheel", href: "/chronicle/564-the-wheel" })
  assert.equal(p.detail.open[0].href, "/ceremony/cer-1")
  assert.equal(p.detail.address, "miadi-circle://node:circle:1")
  assert.deepEqual(q.summary, [])
  const [r] = circlePlaces([{ id: "c3", name: "Seated", direction: "west", is_public: false, role: "member", latest_at: "2026-10-01T00:00:00Z", members: 4 }])
  assert.deepEqual(r.summary, ["4 seated"])
  const [many] = circlePlaces([{ id: "c4", name: "Busy", direction: "east", is_public: false, role: "member", latest_at: "2026-10-01T00:00:00Z", open: [{ id: "a", title: "A", direction: "east" }, { id: "b", title: "B", direction: "east" }, { id: "c", title: "C", direction: "east" }], open_count: 7 }])
  assert.deepEqual(many.summary, ["7 ceremonies open"])
  assert.equal(many.detail.open_more, 4)
  assert.equal(q.live, false)
  assert.equal(q.detail.visibility, "public")
  assert.equal(q.detail.intention, undefined)
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} passed`)
