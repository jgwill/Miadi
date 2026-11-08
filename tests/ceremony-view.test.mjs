/**
 * Unit tests for lib/ceremony-view.ts, the logic behind the shared
 * CeremonyList (jgwill/Miadi#648). Same pattern as chronicle-dsl.test.mjs:
 * compile the one dependency-free file with the repo's tsc, import the ESM.
 *
 *   node tests/ceremony-view.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-ceremony-view-test-"))

execSync(`npx tsc lib/ceremony-view.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, {
  cwd: repoRoot,
  stdio: "inherit",
})
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { holdCeremonies, formatDuration, formatWhen, ceremonyTypeLabel, episodeNumber, ceremonyHeadline, contextFor, readListContext, participantName } = await import(
  pathToFileURL(join(outDir, "ceremony-view.js")).href
)

let passed = 0
const test = (name, fn) => {
  fn()
  passed += 1
  console.log(`ok - ${name}`)
}

// Shaped like ep349's records on the chronicle wheel, 2026-09-18.
const rec = (id, type, timestamp, extra = {}) => ({ id, type, direction: "east", intentions: [`${id} intention`], participants: ["node:a", "node:b"], timestamp, ...extra })
const records = [
  rec("close-2", "closing", "2026-09-18T14:13:24.055Z", { closes: "circle-2" }),
  rec("circle-2", "talking_circle", "2026-09-18T14:13:18.846Z"),
  rec("circle-open", "talking_circle", "2026-09-18T14:07:48.499Z"),
  rec("close-1", "closing", "2026-09-18T05:47:49.083Z", { closes: "circle-1" }),
  rec("circle-1", "talking_circle", "2026-09-18T05:47:47.366Z"),
  rec("opening", "opening", "2026-09-18T04:23:57.339Z"),
  rec("orphan-close", "closing", "2026-09-18T03:00:00.000Z", { closes: "not-in-list" }),
]

test("closings fold into what they close and are not rows of their own", () => {
  const held = holdCeremonies(records)
  assert.deepEqual(held.map((h) => h.ceremony.id), ["circle-open", "opening", "circle-2", "circle-1"])
  assert.equal(held.find((h) => h.ceremony.id === "circle-2").closing.id, "close-2")
})

test("open ceremonies come first, newest first; then closed, newest first", () => {
  const held = holdCeremonies(records)
  assert.deepEqual(held.map((h) => h.open), [true, true, false, false])
})

test("a closed ceremony carries its duration; an open one does not", () => {
  const held = holdCeremonies(records)
  assert.equal(held.find((h) => h.ceremony.id === "circle-2").durationMs, 5209)
  assert.equal(held.find((h) => h.ceremony.id === "circle-open").durationMs, undefined)
})

test("the latest of two closings is the one kept", () => {
  const held = holdCeremonies([
    rec("c", "talking_circle", "2026-09-18T10:00:00Z"),
    rec("late", "closing", "2026-09-18T11:00:00Z", { closes: "c" }),
    rec("early", "closing", "2026-09-18T10:30:00Z", { closes: "c" }),
  ])
  assert.equal(held[0].closing.id, "late")
  assert.equal(held[0].durationMs, 3_600_000)
})

test("durations read in words", () => {
  assert.equal(formatDuration(5_209), "<1 min")
  assert.equal(formatDuration(14 * 60_000), "14 min")
  assert.equal(formatDuration(125 * 60_000), "2 h 5 min")
  assert.equal(formatDuration(120 * 60_000), "2 h")
  assert.equal(formatDuration(26 * 3_600_000), "1 day")
  assert.equal(formatDuration(80 * 3_600_000), "3 days")
})

test("times read as a mail client dates them, in the viewer's zone", () => {
  const opts = { now: new Date("2026-09-18T22:00:00Z"), locale: "en-US", timeZone: "America/Toronto" }
  assert.equal(formatWhen("2026-09-18T14:13:18Z", opts).label, "10:13 AM")
  assert.equal(formatWhen("2026-09-17T13:40:00Z", opts).label, "Yesterday")
  assert.equal(formatWhen("2026-09-12T22:12:00Z", opts).label, "Sep 12")
  assert.equal(formatWhen("2025-09-12T22:12:00Z", opts).label, "Sep 12, 2025")
  // 01:00Z on the 19th is still the 18th in Toronto.
  assert.equal(formatWhen("2026-09-19T01:00:00Z", opts).label, "9:00 PM")
  assert.equal(formatWhen("not a date", opts).label, "not a date")
  assert.match(formatWhen("2026-09-12T22:12:00Z", opts).full, /September 12, 2026.*6:12/)
})

test("labels and episode numbers", () => {
  assert.equal(ceremonyTypeLabel("talking_circle"), "Talking circle")
  assert.equal(ceremonyTypeLabel("spirit_feeding"), "Spirit feeding")
  assert.equal(ceremonyTypeLabel("new_kind"), "New kind")
  assert.equal(episodeNumber("2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"), "349")
  assert.equal(episodeNumber(undefined), undefined)
})

test("a card leads with what the ceremony is about", () => {
  const ep = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"
  const base = { id: "c", type: "talking_circle", direction: "east", timestamp: "2026-09-23T09:02:10Z" }
  const context = { episode: { title: "Miadi conducts a ceremony" }, circle: { name: "Morning circle" } }
  assert.deepEqual(ceremonyHeadline({ ...base, intentions: ["  ", " Listen for the land "], episode_path: ep }, context), {
    title: "Listen for the land",
    source: "intention",
    episode: "Episode 349 · Miadi conducts a ceremony",
  })
  assert.equal(ceremonyHeadline({ ...base, research_context: "Relational accountability" }).source, "research_context")
  assert.deepEqual(ceremonyHeadline({ ...base, episode_path: ep }, context), {
    title: "Miadi conducts a ceremony",
    source: "episode",
    episode: "Episode 349 · Miadi conducts a ceremony",
  })
  assert.equal(ceremonyHeadline({ ...base, circle_id: "k" }, { circle: { name: "Morning circle" } }).title, "Talking circle in Morning circle")
  assert.deepEqual(ceremonyHeadline(base), { title: "Talking circle", source: "type", episode: undefined })
  assert.equal(ceremonyHeadline({ ...base, episode_path: ep }).episode, "Episode 349")
})

test("a list's context speaks about each ceremony it names, and tolerates absence", () => {
  const list = readListContext({ context: { episodes: { e: { number: 349, title: "T" } }, circles: { k: { name: "Morning council" } } } })
  assert.deepEqual(contextFor({ id: "c", type: "opening", direction: "east", timestamp: "", episode_path: "e", circle_id: "k" }, list), {
    episode: { number: 349, title: "T" },
    circle: { name: "Morning council" },
  })
  assert.deepEqual(contextFor({ id: "c", type: "opening", direction: "east", timestamp: "" }, list), { episode: undefined, circle: undefined })
  assert.deepEqual(contextFor({ id: "c", type: "opening", direction: "east", timestamp: "" }, undefined), {})
  assert.deepEqual(readListContext({ ceremonies: [] }), { episodes: {}, circles: {}, people: {} })
  assert.deepEqual(readListContext(null), { episodes: {}, circles: {}, people: {} })
})

test("a participant reads as a name, never as a wheel id", () => {
  const list = readListContext({ context: { people: { "node:human:1789786084482:np9i46": { name: "Guillaume" } } } })
  assert.equal(participantName("node:human:1789786084482:np9i46", list), "Guillaume")
  assert.equal(participantName("node:human:1789710464906:v02y5m", list), "someone")
  assert.equal(participantName("system:mia", undefined), "someone")
  assert.equal(participantName("Elder Albert", list), "Elder Albert")
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} passed`)
