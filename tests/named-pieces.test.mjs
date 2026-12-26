/**
 * A turn and a diary page play the finished piece their words name (jgwill/Miadi#1430): the addresses found in a
 * text (lib/piece-address.ts), and the route that says which piece each one is, for the person who reads.
 *
 *   node --experimental-transform-types --test tests/named-pieces.test.mjs
 */

import { after, test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

const chronicle = mkdtempSync(join(tmpdir(), "miadi-named-pieces-"))
after(() => rmSync(chronicle, { recursive: true, force: true }))
process.env.MIADI_CHRONICLE_ROOT = chronicle
delete process.env.MIADI_MEDIA_DOOR_URL

registerRouteTestHooks({ stubs: { "@/lib/chronicle-audience": "chronicle-audience.mjs" } })
const { parsePieceAddress, pieceAddressesIn } = await importRoute("lib/piece-address.ts")
const { GET } = await importRoute("app/api/chronicle/pieces/route.ts")

const sha = (c) => c.repeat(64)
const DOOR = "https://media.sanctuaireagentique.com"

function episode(number, { films = {}, yaml = "" } = {}) {
  const name = `2026-05-0${(number % 9) + 1}-episode-${number}-a-test`
  const dir = join(chronicle, name)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "episode.yaml"), yaml)
  for (const [folder, film] of Object.entries(films)) {
    mkdirSync(join(dir, "film", folder), { recursive: true })
    writeFileSync(join(dir, "film", folder, "film.json"), JSON.stringify({ schema: "miadi.film.v1", ...film }))
  }
  return { name, number, title: `Episode ${number}` }
}
const two = { name: "how", short: "h", title: "How do they know", by: "t8-a-session", in_force: { version: "v2" }, versions: [{ version: "v1", media: `miadi-media:${sha("1")}` }, { version: "v2", media: `miadi-media:${sha("2")}` }] }

const seven = episode(7, { films: { a: two, b: { name: "later", title: "Later", in_force: { version: "v1" }, versions: [{ version: "v1" }] } } })
const eight = episode(8, { yaml: `media:\n  - address: miadi-media:${sha("a")}\n    name: song\n    title: A song\n    mime: audio/mpeg\n    kind: music\n  - address: miadi-media:${sha("b")}\n    name: told\n    title: Told aloud\n    mime: audio/mpeg\n  - address: miadi-media:${sha("c")}\n    name: seen\n    title: Seen\n    mime: image/png\n` })
const nine = episode(9, { films: { a: { ...two, title: "One" }, b: { ...two, title: "Other" } } })
globalThis.__visibleEpisodes = [seven, eight, nine]

const ask = async (addresses, person = "ana") => {
  const url = new URL("http://test/api/chronicle/pieces")
  for (const address of addresses) url.searchParams.append("address", address)
  const answer = await GET(new Request(url, { headers: person ? { "x-test-person": person } : {} }))
  return { status: answer.status, body: await answer.json() }
}
const played = async (address) => (await ask([address])).body.pieces.map(({ piece }) => piece.versions[0].src)

test("the addresses of a text, each once and in order", () => {
  const said = `Watch ${DOOR}/7/how. Then (${DOOR}/7/how/v1), and miadi-media:${sha("a")}; again ${DOOR}/7/how?raw=1`
  assert.deepEqual(pieceAddressesIn(said), [`${DOOR}/7/how`, `${DOOR}/7/how/v1`, `miadi-media:${sha("a")}`])
  assert.deepEqual(pieceAddressesIn(`https://miadi.sanctuaireagentique.com/media/o/${sha("2")}?raw=1`), [`miadi-media:${sha("2")}`])
})

test("what is not a piece's address stays the link it is", () => {
  for (const text of [
    `${DOOR}/m/a-share-link`,
    `${DOOR}/7/how/v1/more`,
    `${DOOR}/o/${sha("a")}ff`,
    `https://example.org/7/how`,
    `https://example.org/media/o/${sha("a")}`,
    "miadi-chronicle://587",
    "nothing here",
  ]) assert.deepEqual(pieceAddressesIn(text), [], text)
  assert.equal(parsePieceAddress(`see ${DOOR}/7/how`), null)
})

test("a hostile text is read in little time", () => {
  const began = performance.now()
  pieceAddressesIn(`${DOOR}/7/${"a-".repeat(60_000)}`)
  pieceAddressesIn("miadi-media:".repeat(20_000))
  assert.ok(performance.now() - began < 1000)
})

test("a short address plays the version in force, and /v1 plays that one", async () => {
  assert.deepEqual(await played(`${DOOR}/7/how`), [`/media/o/${sha("2")}?raw=1`])
  assert.deepEqual(await played(`${DOOR}/7/h`), [`/media/o/${sha("2")}?raw=1`], "a film's short name opens it too, as at the media door")
  const { body } = await ask([`${DOOR}/7/how/v1`])
  assert.deepEqual(body.pieces[0].piece.versions.map((v) => v.version), ["v1", "v2"])
  assert.equal(body.pieces[0].piece.episode.number, 7)
  assert.equal(JSON.stringify(body).includes("t8-a-session"), false)
})

test("the address of one file plays that file, in whichever episode holds it", async () => {
  assert.deepEqual(await played(`miadi-media:${sha("1")}`), [`/media/o/${sha("1")}?raw=1`])
  assert.deepEqual(await played(`miadi-media:${sha("a")}`), [`/media/o/${sha("a")}?raw=1`])
  assert.deepEqual(await played(`miadi-media:${sha("b")}`), [`/media/o/${sha("b")}?raw=1`])
})

test("an address nothing names, not stored, of a picture, or that two films carry, answers nothing", async () => {
  for (const address of [`${DOOR}/7/unknown`, `${DOOR}/7/how/v9`, `${DOOR}/7/later`, `${DOOR}/8/seen`, `${DOOR}/9/how`, `${DOOR}/404/how`, `miadi-media:${sha("f")}`]) {
    assert.deepEqual(await ask([address]), { status: 200, body: { pieces: [] } }, address)
  }
})

test("a piece in an episode the reader may not open is left out, as if nothing named it", async () => {
  globalThis.__visibleEpisodes = [eight]
  try {
    assert.deepEqual(await ask([`${DOOR}/7/how`, `miadi-media:${sha("1")}`]), { status: 200, body: { pieces: [] } })
  } finally {
    globalThis.__visibleEpisodes = [seven, eight, nine]
  }
})

test("a visitor is refused before anything is read", async () => {
  const { status, body } = await ask([`${DOOR}/7/how`], null)
  assert.equal(status, 401)
  assert.equal(JSON.stringify(body).includes("How"), false)
})
