/**
 * A piece is added to a turn from a list, and an episode's page shows the pieces its ceremonies spoke about
 * (jgwill/Miadi#1430): what the two reads answer, and to whom.
 *
 *   node --experimental-transform-types --test tests/spoken-pieces.test.mjs
 */

import { after, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

const chronicle = mkdtempSync(join(tmpdir(), "miadi-spoken-pieces-"))
after(() => rmSync(chronicle, { recursive: true, force: true }))
process.env.MIADI_CHRONICLE_ROOT = chronicle
delete process.env.MIADI_MEDIA_DOOR_URL

registerRouteTestHooks({ stubs: { "@/lib/chronicle-audience": "chronicle-audience.mjs", "@/lib/identity": "ceremony-identity.mjs", "@/lib/wheel": "spoken-wheel.mjs" } })
const { addPieceAddress } = await importRoute("lib/piece-address.ts")
const pieces = await importRoute("app/api/chronicle/pieces/route.ts")
const spoken = await importRoute("app/api/chronicle/pieces/spoken/route.ts")

const sha = (c) => c.repeat(64)
const DOOR = "https://media.sanctuaireagentique.com"
const ANA = "node:human:ana"
const BEN = "node:human:ben"

function episode(number, date, { films = {}, yaml = "" } = {}) {
  const name = `${date}-episode-${number}-a-test`
  mkdirSync(join(chronicle, name), { recursive: true })
  writeFileSync(join(chronicle, name, "episode.yaml"), yaml)
  for (const [folder, film] of Object.entries(films)) {
    mkdirSync(join(chronicle, name, "film", folder), { recursive: true })
    writeFileSync(join(chronicle, name, "film", folder, "film.json"), JSON.stringify({ schema: "miadi.film.v1", ...film }))
  }
  return { name, number, title: `Episode ${number}`, date }
}
const film = (name, digest, over = {}) => ({ name, title: `Film ${name}`, in_force: { version: "v1" }, versions: [{ version: "v1", ...(digest ? { media: `miadi-media:${digest}` } : {}) }], ...over })
const song = `media:\n  - address: miadi-media:${sha("a")}\n    name: song\n    title: A song\n    mime: audio/mpeg\n    kind: music\n  - address: miadi-media:${sha("b")}\n    name: told\n    title: Told aloud\n    mime: audio/mpeg\n`
const first = episode(101, "2026-05-01", { films: { a: film("one", sha("1")), b: film("later", null), c: film("twin", sha("2")), d: film("twin", sha("3")) } })
const second = episode(102, "2026-05-02", { yaml: song })
const third = episode(103, "2026-05-03")

const ceremony = (id, participants, episode_path = third.name) => ({ id, participants, episode_path, type: "talking_circle", timestamp: "2026-12-25T10:00:00Z" })
const turn = (id, held, prose, at, over = {}) => ({ id, ceremonies: [held], title: "turn", description: prose, prose, timestamp: at, speaker: ANA, ...over })

beforeEach(() => {
  globalThis.__visibleEpisodes = [first, second, third]
  globalThis.__ceremonyTest = { people: { [ANA]: { id: ANA, name: "Ana", role: "member" }, [BEN]: { id: BEN, name: "Ben", role: "member" } } }
  globalThis.__spoken = {
    beatsRead: 0,
    ceremonies: [ceremony("c1", [ANA, BEN]), ceremony("c2", [ANA]), ceremony("elsewhere", [ANA, BEN], first.name)],
    beats: [
      turn("t1", "c1", `I watched it: ${DOOR}/101/one`, "2026-12-25T10:01:00Z"),
      turn("t2", "c1", `And the song, ${DOOR}/102/song. And ${DOOR}/101/nothing.`, "2026-12-25T10:03:00Z"),
      turn("t3", "c2", `Only here: miadi-media:${sha("2")}`, "2026-12-25T10:05:00Z"),
      turn("t4", "elsewhere", `${DOOR}/102/told`, "2026-12-25T10:06:00Z"),
    ],
    diary: [{ id: "d1", ceremony_id: "c1", content: `The same file: miadi-media:${sha("1")}`, timestamp: "2026-12-25T10:04:00Z" }],
  }
})

const get = async (route, path, person) => {
  const answer = await route.GET(new Request(`http://test${path}`, { headers: person ? { "x-test-person": person } : {} }))
  return { status: answer.status, body: await answer.json() }
}
const heard = (person, folder = third.name) => get(spoken, `/api/chronicle/pieces/spoken?episode=${folder}`, person)
const titles = ({ body }) => body.pieces.map(({ piece }) => piece.title)

test("the list to add from holds the stored films and music, newest first, each with an address that opens it", async () => {
  const { status, body } = await get(pieces, "/api/chronicle/pieces", ANA)
  assert.equal(status, 200)
  assert.deepEqual(body.pieces.map(({ address }) => address), [`${DOOR}/102/song`, `${DOOR}/101/one`, `miadi-media:${sha("2")}`, `miadi-media:${sha("3")}`])
  for (const { address, piece } of body.pieces) {
    const named = await get(pieces, `/api/chronicle/pieces?address=${encodeURIComponent(address)}`, ANA)
    assert.equal(named.body.pieces[0].piece.versions[0].src, piece.versions[0].src, address)
  }
})

test("the list leaves out an episode the reader may not open, and a visitor is refused", async () => {
  globalThis.__visibleEpisodes = [second]
  assert.deepEqual(titles(await get(pieces, "/api/chronicle/pieces", ANA)), ["A song"])
  assert.equal((await get(pieces, "/api/chronicle/pieces", null)).status, 401)
})

test("an address goes on a line of its own, once", () => {
  assert.equal(addPieceAddress("", `${DOOR}/101/one`), `${DOOR}/101/one\n`)
  assert.equal(addPieceAddress("I watched it. \n", `${DOOR}/101/one`), `I watched it.\n${DOOR}/101/one\n`)
  assert.equal(addPieceAddress(`See ${DOOR}/101/one?raw=1 again`, `${DOOR}/101/one`), `See ${DOOR}/101/one?raw=1 again`)
  assert.equal(addPieceAddress(`${DOOR}/101/one/v1`, `${DOOR}/101/one`), `${DOOR}/101/one/v1\n${DOOR}/101/one\n`)
})

test("an episode shows what its ceremonies named, the last spoken about first, with every place it was said", async () => {
  const answer = await heard(ANA)
  assert.equal(answer.status, 200)
  assert.deepEqual(titles(answer), ["Film twin", "Film one", "A song"])
  const one = answer.body.pieces[1]
  assert.deepEqual(one.said.map((s) => [s.ceremony, s.in, s.id]), [["c1", "diary", "d1"], ["c1", "turn", "t1"]], "a short address and the file's own are one piece")
})

test("a ceremony this person may not read gives nothing, and says nothing", async () => {
  const answer = await heard(BEN)
  assert.deepEqual(titles(answer), ["Film one", "A song"])
  assert.equal(JSON.stringify(answer.body).includes("c2"), false)
})

test("a piece in an episode this person may not open is left out", async () => {
  globalThis.__visibleEpisodes = [second, third]
  assert.deepEqual(titles(await heard(ANA)), ["A song"])
})

test("what was said in another episode's ceremony is not shown here", async () => {
  globalThis.__spoken.beats = [turn("t9", "elsewhere", "nothing named", "2026-12-25T10:00:00Z")]
  globalThis.__spoken.diary = []
  assert.deepEqual((await heard(ANA)).body, { pieces: [] })
})

test("an episode with no ceremony this person may read does not read the turns", async () => {
  assert.deepEqual((await heard(ANA, second.name)).body, { pieces: [] })
  assert.equal(globalThis.__spoken.beatsRead, 0)
})

test("a visitor, a wrong name and an episode this person may not see are refused", async () => {
  assert.equal((await heard(null)).status, 401)
  assert.equal((await heard(ANA, "../secrets")).status, 400)
  globalThis.__visibleEpisodes = [first]
  assert.equal((await heard(ANA)).status, 404)
})

test("a wheel that does not answer is an error, not an empty list", async () => {
  Object.defineProperty(globalThis.__spoken, "ceremonies", { get() { throw new Error("no wheel") } })
  assert.equal((await heard(ANA)).status, 502)
})

test("a companion's phone page reads a piece with its reader's sign-in, and no other page does", async () => {
  const PHONE = "https://phone.example:8443"
  const service = createServer((_, response) => response.end(JSON.stringify({ page: `${PHONE}/` })))
  await new Promise((ready) => service.listen(0, "127.0.0.1", ready))
  process.env.MIADI_PHONE_CAPTURE_URL = `http://127.0.0.1:${service.address().port}`
  try {
    const from = async (origin, person = "ana") => {
      const answer = await pieces.GET(new Request(`https://miadi.test/api/chronicle/pieces?address=${encodeURIComponent(`${DOOR}/101/one`)}`, { headers: { origin, ...(person ? { "x-test-person": person } : {}) } }))
      return { status: answer.status, allowed: answer.headers.get("access-control-allow-origin"), credentials: answer.headers.get("access-control-allow-credentials"), vary: answer.headers.get("vary") }
    }
    assert.deepEqual(await from(PHONE), { status: 200, allowed: PHONE, credentials: "true", vary: "origin" })
    assert.deepEqual(await from(PHONE, null), { status: 401, allowed: PHONE, credentials: "true", vary: "origin" })
    for (const other of ["https://phone.example", "https://elsewhere.example", "null"]) assert.deepEqual(await from(other), { status: 200, allowed: null, credentials: null, vary: "origin" }, other)
  } finally {
    delete process.env.MIADI_PHONE_CAPTURE_URL
    await new Promise((closed) => service.close(closed))
  }
})
