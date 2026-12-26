/**
 * The Chronicle's films and music (jgwill/Miadi#1430): app/chronicle/lib/pieces.ts reads one episode, pieceList.ts
 * lists the episodes a reader may see, and components/pieces/words.ts says what a card shows. What a record means
 * is tested beside its reader, in packages/episodic-memory-schema/test/episode-piece.test.mjs.
 *
 * Plain node + assert, as the other tests here. Each module is transpiled alone, with one seam: the catalog of
 * the episodes the reader may see.
 *
 *   node tests/pieces.test.mjs
 */

import { createRequire } from "node:module"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const require = createRequire(import.meta.url)
const ts = require("typescript")
const outDir = mkdtempSync(join(tmpdir(), "miadi-pieces-"))
const chronicle = mkdtempSync(join(tmpdir(), "miadi-pieces-chronicle-"))
process.on("exit", () => [outDir, chronicle].forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const SEAMS = {
  "@miadi/episodic-memory-schema": pathToFileURL(join(repoRoot, "packages/episodic-memory-schema/dist/index.js")).href,
  "js-yaml": pathToFileURL(require.resolve("js-yaml")).href,
  "@/lib/chronicle-audience": "./audience.mjs",
  "./getManifest": "./audience.mjs",
  "./pieces": "./pieces.mjs",
  "../../../lib/film-book.mjs": pathToFileURL(join(repoRoot, "lib/film-book.mjs")).href,
}
writeFileSync(join(outDir, "audience.mjs"), "export const seen = { episodes: [] }\nexport const getVisibleManifest = async () => seen\nexport const chronicleRoot = () => process.env.MIADI_CHRONICLE_ROOT\n")
for (const [source, out] of [["app/chronicle/lib/pieces.ts", "pieces.mjs"], ["app/chronicle/lib/pieceList.ts", "pieceList.mjs"], ["components/pieces/words.ts", "words.mjs"]]) {
  const { outputText } = ts.transpileModule(readFileSync(join(repoRoot, source), "utf8"), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } })
  writeFileSync(join(outDir, out), outputText.replace(/from "([^"]+)"/g, (whole, name) => (SEAMS[name] ? `from "${SEAMS[name]}"` : whole)))
}
process.env.MIADI_CHRONICLE_ROOT = chronicle
process.env.MIADI_FILM_BOOKS_DIR = join(outDir, "books")
delete process.env.MIADI_MEDIA_DOOR_URL
const from = (file) => import(pathToFileURL(join(outDir, file)).href)
const { readPiecesOf } = await from("pieces.mjs")
const { listPieces } = await from("pieceList.mjs")
const { clock, countWords, languageName, makerLine } = await from("words.mjs")
const { seen } = await from("audience.mjs")

let failed = 0
async function test(name, fn) {
  try {
    await fn()
    console.log(`  ok  ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  FAIL  ${name}`)
    console.error(err)
  }
}

const digest = (letter) => letter.repeat(64)
const film = (name, over = {}) => ({ schema: "miadi.film.v1", name, title: name, by: "a-session-name", in_force: { version: "v1" }, versions: [{ version: "v1", seconds: 100, media: `miadi-media:${digest("a")}`, at: "2026-12-15T06:00:00-05:00" }], ...over })
/** One episode on disk, and its line in the catalog. */
function episode(number, date, { films = {}, media = "" } = {}) {
  const name = `${date}-episode-${number}-a-story`
  mkdirSync(join(chronicle, name), { recursive: true })
  writeFileSync(join(chronicle, name, "episode.yaml"), `episode: ${number}\ntitle: Story ${number}\n${media}`)
  for (const [folder, record] of Object.entries(films)) {
    mkdirSync(join(chronicle, name, "film", folder), { recursive: true })
    writeFileSync(join(chronicle, name, "film", folder, "film.json"), typeof record === "string" ? record : JSON.stringify(record))
  }
  return { name, number, date, title: `Story ${number}` }
}
const read = (entry) => readPiecesOf(join(chronicle, entry.name), readFileSync(join(chronicle, entry.name, "episode.yaml"), "utf8"), entry.number)

const stored = episode(583, "2026-11-28", { films: { "a-film": film("a-film") } })
const notStored = episode(596, "2026-12-14", { films: { later: film("later", { versions: [{ version: "v1", seconds: 99 }] }) } })
const listed = episode(599, "2026-12-24", { media: `media:\n  - name: first\n    address: miadi-media:${digest("b")}\n    title: First\n    mime: video/mp4\n` })
const map = episode(24, "2026-05-30", { media: "media:\n  preferred_delivery: episode.mp3\n" })
const song = episode(333, "2026-08-14", { media: `media:\n  - name: air\n    address: miadi-media:${digest("c")}\n    mime: audio/mpeg\n    kind: music\n  - name: told\n    address: miadi-media:${digest("d")}\n    mime: audio/mpeg\n` })

await test("a stored version plays through the door, and its short address is given", async () => {
  const [piece] = await read(stored)
  assert.equal(piece.versions[0].src, `/media/o/${digest("a")}?raw=1`)
  assert.equal(piece.href, "https://media.sanctuaireagentique.com/583/a-film")
})

await test("a version that is not stored has no player and no address", async () => {
  const [piece] = await read(notStored)
  assert.equal(piece.versions[0].src, undefined)
  assert.equal(piece.href, undefined)
})

await test("two pieces of one name have no short address, since it opens neither", async () => {
  const pieces = await read(episode(1, "2026-05-04", { films: { one: film("same"), two: film("same") } }))
  assert.deepEqual(pieces.map((p) => p.href), [undefined, undefined])
  const short = await read(episode(2, "2026-05-04", { films: { one: film("same"), two: film("other", { short: "same" }) } }))
  assert.deepEqual(short.map((p) => p.href), [undefined, "https://media.sanctuaireagentique.com/2/other"], "a short name counts as a name")
})

await test("when two episodes share a number, its short address opens nothing, so none is given", async () => {
  const one = episode(7, "2026-05-06", { films: { a: film("only-here") } })
  assert.equal((await read(one))[0].href, "https://media.sanctuaireagentique.com/7/only-here")
  episode("007", "2026-05-07")
  assert.equal((await read(one))[0].href, undefined)
})

await test("a record that does not parse, a file alone and a linked folder are left out, and the rest is read", async () => {
  const odd = episode(2, "2026-05-05", { films: { broken: "{", good: film("good") }, media: "media: [\n" })
  writeFileSync(join(chronicle, odd.name, "film", "notes.txt"), "notes")
  symlinkSync(join(chronicle, stored.name, "film", "a-film"), join(chronicle, odd.name, "film", "linked"))
  assert.deepEqual((await read(odd)).map((p) => p.name), ["good"])
  assert.deepEqual(await readPiecesOf(join(chronicle, "no-such-folder"), undefined), [])
})

await test("FILM lists the films, newest first, each with its episode, and names no session", async () => {
  seen.episodes = [map, song, stored, notStored, listed]
  const films = await listPieces("film")
  assert.deepEqual(films.map((p) => [p.title, p.episode.number]), [["First", 599], ["a-film", 583], ["later", 596]])
  assert.ok(!JSON.stringify(films).includes("a-session-name"))
})

await test("MUSIC lists only what says it is music, and is empty when nothing does", async () => {
  assert.deepEqual((await listPieces("music")).map((p) => [p.name, p.episode.number]), [["air", 333]])
  seen.episodes = [map, stored, listed]
  assert.deepEqual(await listPieces("music"), [])
})

await test("an episode the reader may not see gives nothing", async () => {
  seen.episodes = [map]
  assert.deepEqual(await listPieces("film"), [])
})

await test("the words of a card", () => {
  assert.deepEqual([114.75, 202, 59.6, 3700, 0].map(clock), ["1:54", "3:22", "0:59", "1:01:40", "0:00"])
  assert.deepEqual(["fr", "en", "not a code"].map(languageName), ["French", "English", "not a code"])
  assert.deepEqual([countWords("film", 1), countWords("film", 2), countWords("music", 1), countWords("music", 3)], ["1 film", "2 films", "1 piece of music", "3 pieces of music"])
  assert.equal(makerLine({ startsFrom: [] }), "")
  assert.equal(makerLine({ madeBy: "Ana", startsFrom: [{ by: "Ben" }] }), "Made by Ana, from a piece by Ben")
  assert.equal(makerLine({ startsFrom: [{ title: "Air", by: "Ben" }, { title: "Rain" }, {}] }), "Made from Air by Ben and Rain")
})

if (failed) process.exitCode = 1
else console.log("\nall passed")
