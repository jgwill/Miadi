/**
 * Unit tests for where a miadi-chronicle reference opens
 * (app/chronicle/lib/openRef.ts, behind GET /api/chronicle/open).
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §4.1.
 *
 * Same pattern as tests/chronicle-dsl.test.mjs: compile the pure lib files
 * with the repo's tsc into a temp dir and import the emitted ESM.
 *
 *   node tests/chronicle-open.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
// Inside the repo, so the emitted dsl.js resolves @miadi/inquiry-weave/references
// from node_modules (jgwill/Miadi#713: dsl.ts re-exports the package).
mkdirSync(join(repoRoot, "node_modules/.cache"), { recursive: true })
const outDir = mkdtempSync(join(repoRoot, "node_modules/.cache/miadi-open-test-"))

execSync(
  `npx tsc app/chronicle/lib/openRef.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
// tsc emits extensionless relative imports; Node ESM requires the .js suffix.
for (const file of readdirSync(outDir).filter((f) => f.endsWith(".js"))) {
  const path = join(outDir, file)
  writeFileSync(path, readFileSync(path, "utf8").replace(/from "\.\/([A-Za-z]+)"/g, 'from "./$1.js"'))
}

const { parseMiadiChronicleUri, parseWheelRefUri } = await import(pathToFileURL(join(outDir, "dsl.js")).href)
const { openRouteFor, openRouteForWheelRef, locationFor } = await import(pathToFileURL(join(outDir, "openRef.js")).href)

const entry = (name, number, date) => ({
  name, number, date,
  nodeId: `chronicle:${name}`, numStr: String(number).padStart(3, "0"),
  dateShort: date, title: name, structured: true, hasAudioHint: false,
  direction: "east", theme: "chronicle", arc: "book-i", relations: [],
})
const ENTRIES = [
  entry("2026-06-24-episode-092-relational-accountability-in-practice", 92, "2026-06-24"),
  entry("2026-07-13-episode-126-mila-ai-indigenous-gathering", 126, "2026-07-13"),
  entry("2026-08-05-episode-311-the-relational-software-factory", 311, "2026-08-05"),
]
const ROOM_126 = "/chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering"
const ROOM_311 = "/chronicle/2026-08-05-episode-311-the-relational-software-factory"
const DIAGRAMS = new Set(["2026-08-05-episode-311-the-relational-software-factory//relational-factory"])
const diagramExists = (episode, name) => DIAGRAMS.has(`${episode}//${name}`)
const open = (uri) => openRouteFor(parseMiadiChronicleUri(uri), ENTRIES, diagramExists)

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log("miadi-chronicle open door")

test("an episode opens its room, rootless or with //", () => {
  assert.equal(open("miadi-chronicle:126"), ROOM_126)
  assert.equal(open("miadi-chronicle://126"), ROOM_126)
})

test("a journey opens its target, and the fragment travels", () => {
  assert.equal(open("miadi-chronicle:092/126#scene=river"), `${ROOM_126}#scene=river`)
})

test("the inventory reference opens its episode's room", () => {
  assert.equal(open("miadi-chronicle:311/services-inventory"), ROOM_311)
})

test("a diagram opens its episode's room, the bare form only when the diagram exists", () => {
  assert.equal(open("miadi-chronicle:311/diagrams/relational-factory"), ROOM_311)
  assert.equal(open("miadi-chronicle:311/relational-factory"), ROOM_311)
  assert.equal(open("miadi-chronicle:311/does-not-exist"), null)
})

test("an explicit diagram whose episode part names nothing falls back to the whole path", () => {
  // The fixture entries carry no slug: resolving an empty segment list once
  // matched `undefined` against them and opened an unrelated room.
  assert.equal(open("miadi-chronicle:311?mc.show=diagram"), ROOM_311)
  assert.equal(open("miadi-chronicle:999/diagrams/126"), ROOM_126)
})

test("the Location header carries any fragment: syllabics, emoji, a NUL, an escape already written", () => {
  assert.equal(locationFor(ROOM_126), ROOM_126)
  assert.equal(locationFor(`${ROOM_126}#scene=ᓀ`), `${ROOM_126}#scene=%E1%93%80`)
  assert.equal(locationFor(`${ROOM_126}#scène 🌊`), `${ROOM_126}#sc%C3%A8ne%20%F0%9F%8C%8A`)
  assert.equal(locationFor(`${ROOM_126}#a\u0000b`), `${ROOM_126}#a%00b`)
  assert.equal(locationFor(`${ROOM_126}#a%20b`), `${ROOM_126}#a%20b`)
  // A control character in the reference itself is refused by the parser
  // (@miadi/inquiry-weave, jgwill/Miadi#706 F3): the door answers 400 before
  // any Location is built. locationFor still encodes one in a route, above.
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:126#a\u0000b"), null)
  for (const fragment of ["scene=ᓀ", "🌊", "x\ud800y"]) {
    const route = open(`miadi-chronicle:126#${fragment}`)
    // The handler's own constructor: it threw a TypeError on these before.
    assert.doesNotThrow(() => new Response(null, { status: 302, headers: { Location: locationFor(route) } }))
  }
})

test("a chapter opens its episode's room on that chapter (jgwill/Miadi#1347)", () => {
  assert.equal(open("miadi-chronicle://126/chapter-03"), `${ROOM_126}?segment=chapter-03`)
  assert.equal(open("miadi-chronicle:092/126/chapter-08-simple-take-iris#simply"), `${ROOM_126}?segment=chapter-08-simple-take-iris#simply`)
  assert.equal(open("miadi-chronicle:999/chapter-03"), null)
  assert.equal(open("miadi-chronicle:chapter-03"), null)
})

test("a chapter's number alone opens that chapter, never the episode of that number (jgwill/Miadi#1347)", () => {
  const withTwo = [...ENTRIES, entry("2026-05-02-episode-002-the-second", 2, "2026-05-02")]
  const openIn = (uri, entries = withTwo) => openRouteFor(parseMiadiChronicleUri(uri), entries, diagramExists, () => true, () => null)
  assert.equal(openIn("miadi-chronicle://126/2"), `${ROOM_126}?segment=chapter-02`)
  assert.equal(openIn("miadi-chronicle://126/2#the-goal"), `${ROOM_126}?segment=chapter-02#the-goal`)
  assert.equal(openIn("miadi-chronicle://092/126/02"), `${ROOM_126}?segment=chapter-02`)
  // An episode that is not here opens nothing, though Episode 2 is.
  assert.equal(openIn("miadi-chronicle://999/2"), null)
  // A name the episode does not hold opens nothing either.
  assert.equal(openIn("miadi-chronicle://126/nowhere"), null)
  assert.equal(openIn("miadi-chronicle://126/captures/2"), null)
  // Three digits keep the journey of SPEC §1, which published pages use.
  assert.equal(openIn("miadi-chronicle://311/126"), ROOM_126)
})

test("a reference that names no episode opens nothing", () => {
  assert.equal(open("miadi-chronicle:999"), null)
  assert.equal(openRouteFor(parseMiadiChronicleUri("miadi-chronicle:126"), [], diagramExists), null)
})

test("an episode's capabilities open its room on the Capabilities card (Episode 568)", () => {
  assert.equal(open("miadi-chronicle://126/capabilities"), `${ROOM_126}#capabilities`)
})

test("an episode's foundations open its room; a topic opens the packet's README (jgwill/Miadi#713)", () => {
  assert.equal(open("miadi-chronicle:126/foundations"), ROOM_126)
  assert.equal(open("miadi-chronicle:126/foundations/screenwalk"), `${ROOM_126}?file=foundations%2Fscreenwalk%2FREADME.md`)
  assert.equal(open("miadi-chronicle:126/foundations/ceremonies"), `${ROOM_126}?file=foundations%2Fceremonies%2FREADME.md`)
  assert.equal(open("miadi-chronicle:999/foundations"), null)
  // A packet folder without a README opens the room itself (#713, V9).
  assert.equal(openRouteFor(parseMiadiChronicleUri("miadi-chronicle:126/foundations/bare"), ENTRIES, diagramExists, () => false), ROOM_126)
})

test("a plot thread opens the thread viewer; the record without a code opens the threads (jgwill/Miadi#780)", () => {
  const files = (_name, rel) => (rel === "threads.yaml" ? "threads.yaml" : rel === "notes.md" ? "notes.md" : null)
  const thread = (uri) => openRouteFor(parseMiadiChronicleUri(uri), ENTRIES, diagramExists, () => true, files)
  assert.equal(thread("miadi-chronicle:126/threads.yaml#PT4"), `${ROOM_126}/threads/PT4`)
  assert.equal(thread("miadi-chronicle:126/threads.yaml"), `${ROOM_126}/threads`)
  assert.equal(thread("miadi-chronicle:126/notes.md#a"), `${ROOM_126}?file=notes.md#a`)
  // A record the reader may not see names nothing, thread or not.
  assert.equal(openRouteFor(parseMiadiChronicleUri("miadi-chronicle:126/threads.yaml#PT4"), ENTRIES, diagramExists, () => true, () => null), null)
})

test("an episode list opens its episode's room", () => {
  assert.equal(open("miadi-chronicle:126/ceremonies"), ROOM_126)
  assert.equal(open("miadi-chronicle://311/circles"), ROOM_311)
  assert.equal(open("miadi-chronicle:999/ceremonies"), null)
})

test("a ceremony or circle opens its own page, the id as written", () => {
  const ceremony = parseWheelRefUri("miadi-ceremony:c63c657a-be40-443a-b20f-bcbdf9da9d30?mc.show=card")
  assert.equal(openRouteForWheelRef(ceremony), "/ceremony/c63c657a-be40-443a-b20f-bcbdf9da9d30")
  const circle = parseWheelRefUri("miadi-circle://circle:1789710466736:2b6wpp")
  assert.equal(openRouteForWheelRef(circle), "/circles/circle%3A1789710466736%3A2b6wpp")
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} tests passed`)
