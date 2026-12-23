/**
 * A chapter's address in a browser (jgwill/Miadi#1347): what the site rewrites to the
 * room, what the bar says while a chapter is read, and what the copy control hands over.
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §15.2.
 *
 *   node --test tests/chapter-address.test.mjs
 */

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs"
import { createRequire } from "node:module"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { after, test } from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import { parseMiadiChronicleUri } from "@miadi/inquiry-weave/references"
import { chapterRewrites } from "../lib/chapter-address.mjs"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
mkdirSync(join(repoRoot, "node_modules/.cache"), { recursive: true })
const outDir = mkdtempSync(join(repoRoot, "node_modules/.cache/miadi-chapter-test-"))
after(() => rmSync(outDir, { recursive: true, force: true }))
// The file imports only types, so it is one module once they are gone.
const source = readFileSync(join(repoRoot, "app/chronicle/lib/segments.ts"), "utf8")
writeFileSync(join(outDir, "segments.js"), ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { addressWhileReading, episodeInAddress, fragmentOf, headingIds, headingInAddress, segmentAddress, segmentStem, segmentWebAddress } =
  await import(pathToFileURL(join(outDir, "segments.js")).href)

// The matcher Next compiles a rewrite's source with.
const { getPathMatch } = createRequire(import.meta.url)("next/dist/shared/lib/router/utils/path-match.js")
const roomFor = (path) => {
  for (const { source, destination } of chapterRewrites()) {
    const params = getPathMatch(source, { removeUnnamedParams: true, strict: true })(path)
    if (params) return destination.replace(/:(episode|segment|number)/g, (_, key) => params[key])
  }
  return null
}

const FOLDER = "2026-12-22-episode-598-what-an-episode-is-made-of"

test("the site rewrites a chapter's address to its room, and nothing else", () => {
  assert.equal(roomFor("/chronicle/598/chapter-02"), "/chronicle/598?segment=chapter-02")
  assert.equal(roomFor("/chronicle/598/2"), "/chronicle/598?segment=chapter-2")
  assert.equal(roomFor(`/chronicle/${FOLDER}/chapter-02`), `/chronicle/${FOLDER}?segment=chapter-02`)
  assert.equal(roomFor("/chronicle/587/chapter-08-simple-take-iris"), "/chronicle/587?segment=chapter-08-simple-take-iris")
  assert.equal(roomFor("/chronicle/587/interlude-07-08-what-it-holds"), "/chronicle/587?segment=interlude-07-08-what-it-holds")
  for (const other of ["/chronicle/598", "/chronicle/598/126", "/chronicle/598/nowhere", "/chronicle/598/squares", "/chronicle/598/threads/PT4", "/chronicle/598/chapter-02.md", "/chronicle/598/chapter-02/audio"]) {
    assert.equal(roomFor(other), null, other)
  }
})

test("the site and the address grammar read the same names", () => {
  for (const name of ["chapter-02", "chapter-2", "2", "02", "12", "part-1", "interlude-07-08-what-it-holds", "chapter-08-simple-take-iris", "126", "0126", "chapter-choosing", "chapter-02.md", "nowhere"]) {
    const read = parseMiadiChronicleUri(`miadi-chronicle:598/${name}`)?.episodeSegment !== undefined
    assert.equal(roomFor(`/chronicle/598/${name}`) !== null, read, name)
  }
})

test("the bar says the chapter being read, and keeps what else the link carries", () => {
  const page = `https://miadi.test/chronicle/${FOLDER}`
  assert.equal(addressWhileReading(page, "chapter-02"), `${page}/chapter-02`)
  assert.equal(addressWhileReading(`${page}/chapter-02#the-goal`, "chapter-03"), `${page}/chapter-03`)
  assert.equal(addressWhileReading(`${page}?segment=chapter-02&attention=q1`, "chapter-02", "the-goal"), `${page}/chapter-02?attention=q1#the-goal`)
  assert.equal(addressWhileReading(`${page}/chapter-02#the-goal`, null), page)
  assert.equal(addressWhileReading(`https://front.test/miadi/chronicle/${FOLDER}`, "chapter-02"), `https://front.test/miadi/chronicle/${FOLDER}/chapter-02`)
})

test("the copied addresses carry the number and the heading, and never a reader's token", () => {
  const here = `https://front.test/miadi/chronicle/${FOLDER}/chapter-02?token=secret&file=a.md#x`
  assert.equal(segmentWebAddress(here, "598", "chapter-02"), "https://front.test/miadi/chronicle/598/chapter-02")
  assert.equal(segmentWebAddress(here, "598", "chapter-02", "l-épisode"), "https://front.test/miadi/chronicle/598/chapter-02#l-%C3%A9pisode")
  assert.equal(segmentAddress("598", "chapter-02"), "miadi-chronicle://598/chapter-02")
  const passage = segmentAddress("598", "chapter-02", "what-each-reader-sees")
  assert.equal(passage, "miadi-chronicle://598/chapter-02#what-each-reader-sees")
  assert.equal(parseMiadiChronicleUri(passage).fragment, "what-each-reader-sees")
})

test("an episode is named by its number while one folder carries it", () => {
  const catalog = [{ name: FOLDER, number: 598 }, { name: "2026-07-10-episode-120-a", number: 120 }, { name: "2026-07-10-episode-120-b", number: 120 }]
  assert.equal(episodeInAddress({ name: FOLDER, number: 598 }, catalog), "598")
  assert.equal(episodeInAddress({ name: "2026-07-10-episode-120-b", number: 120 }, catalog), "2026-07-10-episode-120-b")
  assert.equal(episodeInAddress({ name: "2026-05-21-a-loop" }, catalog), "2026-05-21-a-loop")
})

test("a chapter is named by its number, or by its stem when two carry it", () => {
  const segment = (id, order, kind = "chapter") => ({ id, kind, order, label: "", files: [] })
  const all = [segment("chapter-07-a", 7), segment("chapter-08-simple-take-iris", 8), segment("chapter-08-kherix", 8), segment("part-1", 1, "part")]
  assert.deepEqual(all.map((one) => segmentStem(one, all)), ["chapter-07", "chapter-08-simple-take-iris", "chapter-08-kherix", "part-01"])
})

test("a heading is found from its fragment, and written back the same", () => {
  const id = "chapter-02-who-sees-what"
  assert.equal(headingInAddress(id, `${id}-script-the-goal`), "the-goal")
  assert.equal(headingInAddress(id, `${id}-narration-the-goal`), "narration-the-goal")
  assert.equal(headingInAddress(id, "diagrams"), null)
  for (const written of ["the-goal", "narration-the-goal"]) {
    assert.ok(headingIds(id, written).some((element) => headingInAddress(id, element) === written))
  }
  assert.equal(fragmentOf("#l-%C3%A9pisode"), "l-épisode")
  assert.equal(fragmentOf("#50%zz"), "50%zz")
})
