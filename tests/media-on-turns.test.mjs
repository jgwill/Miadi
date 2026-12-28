/**
 * A finished piece is kept beside the words of a turn and of a diary entry, as `media` on the wheel, and its own page says
 * where it was spoken about (jgwill/Miadi#1430). What the two routes keep, which pieces a page then shows, and what a
 * person who may not read a ceremony is told: nothing.
 *
 *   node --experimental-transform-types --test tests/media-on-turns.test.mjs
 */

import { after, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

const chronicle = mkdtempSync(join(tmpdir(), "miadi-media-on-turns-"))
after(() => rmSync(chronicle, { recursive: true, force: true }))
process.env.MIADI_CHRONICLE_ROOT = chronicle
process.env.MIADI_FILM_BOOKS_DIR = join(chronicle, "no-books")
delete process.env.MIADI_MEDIA_DOOR_URL

registerRouteTestHooks({ stubs: { "@/lib/chronicle-audience": "chronicle-audience.mjs", "@/lib/identity": "ceremony-identity.mjs", "@/lib/wheel": "spoken-wheel.mjs" } })
const { MOST_PIECES, eachPieceOnce, pieceAddressesOf } = await importRoute("lib/piece-address.ts")
const turns = await importRoute("app/api/ceremony/[id]/turns/route.ts")
const diary = await importRoute("app/api/ceremony/[id]/diary/route.ts")
const pieces = await importRoute("app/api/chronicle/pieces/route.ts")
const spoken = await importRoute("app/api/chronicle/pieces/spoken/route.ts")

const sha = (c) => c.repeat(64)
const file = (c) => `miadi-media:${sha(c)}`
const DOOR = "https://media.sanctuaireagentique.com"
const ANA = "node:human:ana", BEN = "node:human:ben", CLEO = "node:human:cleo", CIRCLE = "circle:one"

function episode(number, films, yaml = "") {
  const name = `2026-05-0${number}-episode-10${number}-a-test`
  mkdirSync(join(chronicle, name), { recursive: true })
  writeFileSync(join(chronicle, name, "episode.yaml"), yaml)
  for (const [folder, film] of Object.entries(films)) {
    mkdirSync(join(chronicle, name, "film", folder), { recursive: true })
    writeFileSync(join(chronicle, name, "film", folder, "film.json"), JSON.stringify({ schema: "miadi.film.v1", name: folder, title: `The film ${folder}`, ...film }))
  }
  return { name, number: 100 + number, title: `Episode 10${number}` }
}
const versions = (inForce, digests) => ({ in_force: { version: inForce }, versions: Object.entries(digests).map(([version, c]) => ({ version, media: file(c) })) })
const rain = (inForce) => episode(1, { rain: { short: "r", ...versions(inForce, { v1: "1", v2: "2" }) }, snow: versions("v1", { v1: "3" }) })
const one = rain("v2")
const two = episode(2, {}, `media:\n  - address: ${file("a")}\n    name: song\n    title: A song\n    mime: audio/mpeg\n    kind: music\n`)
const many = episode(3, Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`f${i}`, { in_force: { version: "v1" }, versions: [{ version: "v1", media: `miadi-media:${String(i).padStart(64, "e")}` }] }])))

const T0 = "2026-12-27T10:00:00Z"
beforeEach(() => {
  rain("v2")
  Object.defineProperty(globalThis, "__visibleEpisodes", { value: [one, two, many], writable: true, configurable: true })
  const person = (id, name) => ({ id, name, role: "member" })
  globalThis.__ceremonyTest = { audits: [], people: { [ANA]: person(ANA, "Ana"), [BEN]: person(BEN, "Ben"), [CLEO]: person(CLEO, "Cleo") } }
  const node = (id, name) => ({ id, name, type: "human", metadata: { kind: "person", role: "participant", api_access: false }, created_at: T0, updated_at: T0 })
  globalThis.__spoken = {
    beatsRead: 0,
    ceremonies: [
      { id: "c1", direction: "east", type: "talking_circle", participants: [ANA], circle_id: CIRCLE, timestamp: T0 },
      { id: "c2", direction: "east", type: "talking_circle", participants: [ANA], timestamp: T0 },
    ],
    beats: [],
    diary: [],
    nodes: { [ANA]: node(ANA, "Ana"), [BEN]: node(BEN, "Ben"), [CIRCLE]: circleNode({ id: CIRCLE, name: "An invented circle", intention: "a test", facilitator_id: ANA }, T0) },
    edges: [membershipEdge(BEN, CIRCLE, "member", T0)],
  }
})

const post = async (route, ceremony, body, person = ANA) => {
  const answer = await route.POST(new Request(`http://test/api/ceremony/${ceremony}`, { method: "POST", headers: { "x-test-person": person }, body: JSON.stringify(body) }), { params: Promise.resolve({ id: ceremony }) })
  return { status: answer.status, body: await answer.json() }
}
/** Both routes, told the same thing. Each answers its status and what the wheel then holds. */
const ROUTES = {
  "a turn": async (words, media, over) => { const { status, body } = await post(turns, "c1", { said: words, media, ...over }); return { status, body, kept: globalThis.__spoken.beats.at(-1) } },
  "a diary entry": async (words, media, over) => { const { status, body } = await post(diary, "c1", { content: words, media, ...over }); return { status, body, kept: globalThis.__spoken.diary.at(-1) } },
}
const wordsOf = (kept) => kept.prose ?? kept.content
const addresses = (kept) => (kept.media ?? []).map(({ address }) => address)

for (const [what, say] of Object.entries(ROUTES)) {
  test(`${what} keeps the pieces sent and those its words name, each file once, and its words as they were said`, async () => {
    const words = `Look at ${DOOR}/101/r, then ${DOOR}/101/rain/v1 and ${DOOR}/102/song. Again ${DOOR}/101/rain`
    const { status, kept } = await say(words, [{ address: file("2"), title: "The rain, as I call it" }, { address: `${DOOR}/101/snow` }])
    assert.equal(status, 201)
    assert.equal(wordsOf(kept), words)
    assert.deepEqual(kept.media, [{ address: file("2"), title: "The rain, as I call it" }, { address: file("3") }, { address: file("1") }, { address: file("a") }])
  })

  test(`${what} that names no piece has no field`, async () => {
    for (const media of [undefined, []]) {
      const { status, kept } = await say("Nothing here but https://example.org/101/rain", media)
      assert.equal(status, 201)
      assert.equal("media" in kept, false)
    }
  })

  test(`${what} with a wrong form, or more than twelve sent, is refused and nothing is kept`, async () => {
    const wrong = [null, "x", {}, [file("1")], [{ title: "no address" }], [{ address: "not an address" }], [{ address: "javascript:alert(1)" }], [{ address: "file:/etc/hosts" }], [{ address: file("1"), title: "" }], [{ address: file("1"), more: 1 }], Array.from({ length: 13 }, () => ({ address: file("1") }))]
    for (const media of wrong) {
      const { status, body } = await say("Some words", media)
      assert.equal(status, 400, JSON.stringify(media))
      assert.match(body.error, /at most 12/)
    }
    assert.deepEqual([globalThis.__spoken.beats, globalThis.__spoken.diary], [[], []])
  })

  test(`${what} whose words name more than twelve is kept, with the first twelve`, async () => {
    const { status, kept } = await say(Array.from({ length: 14 }, (_, i) => `${DOOR}/103/f${i}`).join("\n"))
    assert.equal(status, 201)
    assert.equal(kept.media.length, MOST_PIECES)
    assert.equal(kept.media[11].address, `miadi-media:${"11".padStart(64, "e")}`)
  })

  test(`${what} leaves out a piece its writer may not open, or that nothing names, and does not say which`, async () => {
    globalThis.__visibleEpisodes = [two]
    const { status, body, kept } = await say(`${DOOR}/101/rain and ${DOOR}/102/song`, [{ address: file("3"), title: "Snow" }, { address: file("f") }, { address: "https://example.org/x" }])
    assert.equal(status, 201)
    assert.deepEqual(addresses(kept), [file("a")])
    assert.equal(JSON.stringify(body).includes(sha("3")), false)
    assert.equal(wordsOf(kept), `${DOOR}/101/rain and ${DOOR}/102/song`)
  })

  test(`${what} is kept with its words where the chronicle cannot be read, and is refused when a piece was sent apart from them`, async () => {
    Object.defineProperty(globalThis, "__visibleEpisodes", { get() { throw new Error("no chronicle here") }, configurable: true })
    const said = await say(`${DOOR}/101/rain`)
    assert.deepEqual([said.status, "media" in said.kept], [201, false])
    assert.equal((await say("Look", [{ address: file("1") }])).status, 502)
  })
}

test("a person with no seat keeps no turn, whatever they send", async () => {
  assert.equal((await post(turns, "c1", { said: `${DOOR}/101/rain` }, CLEO)).status, 403)
  assert.deepEqual(globalThis.__spoken.beats, [])
})

/** What the ceremony's page shows under a turn or an entry: the pieces it asks for, then each once (components/pieces/named-pieces.tsx). */
async function shown({ text, media }) {
  const asked = pieceAddressesOf({ text, media }).slice(0, MOST_PIECES)
  if (asked.length === 0) return []
  const answer = await pieces.GET(new Request(`http://test/api/chronicle/pieces?${asked.map((address) => `address=${encodeURIComponent(address)}`).join("&")}`, { headers: { "x-test-person": ANA } }))
  return eachPieceOnce((await answer.json()).pieces, media).map(({ piece }) => piece.versions[0].address)
}

test("the page shows a piece from the field, from the words, and once from both", async () => {
  assert.deepEqual(await shown({ text: "Look at this", media: [{ address: file("1") }] }), [file("1")], "the field alone")
  assert.deepEqual(await shown({ text: `Look at ${DOOR}/101/rain` }), [file("2")], "a turn written before the field")
  assert.deepEqual(await shown({ text: `Look at ${DOOR}/101/rain`, media: [{ address: file("2") }] }), [file("2")], "both")
  assert.deepEqual(await shown({ text: `${DOOR}/101/snow, ${DOOR}/101/r and ${file("2")}`, media: [{ address: file("a") }] }), [file("a"), file("3"), file("2")], "the field first, then what only the words name")
  assert.deepEqual(await shown({ text: "Nothing", media: [{ address: "https://example.org/x" }] }), [])
})

test("a turn plays the version it was about after a new one is in force, and still both when it names both", async () => {
  rain("v1")
  const { kept } = await ROUTES["a turn"](`Look at ${DOOR}/101/rain`)
  const both = (await ROUTES["a turn"](`${DOOR}/101/rain/v1 or ${DOOR}/101/rain/v2`)).kept
  rain("v2")
  assert.deepEqual(await shown({ text: kept.prose, media: kept.media }), [file("1")])
  assert.deepEqual(await shown({ text: both.prose, media: both.media }), [file("1"), file("2")])
})

const where = async (person, address = `${DOOR}/101/rain`) => {
  const answer = await spoken.GET(new Request(`http://test/api/chronicle/pieces/spoken?address=${encodeURIComponent(address)}`, { headers: person ? { "x-test-person": person } : {} }))
  return { status: answer.status, body: await answer.json() }
}
const turn = (id, held, at, over) => ({ id, ceremonies: [held].flat(), title: "turn", description: "", speaker: ANA, timestamp: `2026-12-27T${at}:00Z`, ...over })
/** Two ceremonies: the circle's, which Ben reads as a member, and one where Ana sits alone. */
const spokenOfRain = () => {
  globalThis.__spoken.beats = [
    turn("t1", "c1", "10:01", { prose: `Before the field: ${DOOR}/101/r` }),
    turn("t2", "c1", "10:02", { prose: "The first version", media: [{ address: file("1") }] }),
    turn("t3", "c2", "10:03", { prose: `A sentence of the other ceremony, ${DOOR}/101/rain`, media: [{ address: file("2") }] }),
    turn("t4", "c1", "10:04", { prose: "Another film", media: [{ address: file("3") }] }),
    turn("a1", "c1", "10:05", { prose: `An answer ${DOOR}/101/rain`, origin: { producer: "miadi:turn-response", source_ref: "t1", method: "reply" } }),
    turn("t5", ["c2", "c1"], "10:06", { prose: "Held in both", media: [{ address: file("2") }], speaker: BEN }),
  ]
  globalThis.__spoken.diary = [{ id: "d1", participant: BEN, content: "In the diary", media: [{ address: file("2") }], timestamp: "2026-12-27T10:07:00Z", metadata: { ceremony_id: "c1", participant_name: "Ben" } }]
}

test("a film's page says who spoke about it, in which ceremony and when, the last first, to a person who may read them", async () => {
  spokenOfRain()
  const { status, body } = await where(ANA)
  assert.equal(status, 200)
  assert.deepEqual(body.said, [
    { ceremony: "c1", in: "diary", id: "d1", at: "2026-12-27T10:07:00Z", who: "Ben", called: "An invented circle" },
    { ceremony: "c2", in: "turn", id: "t5", at: "2026-12-27T10:06:00Z", who: "Ben", called: "Talking circle" },
    { ceremony: "c2", in: "turn", id: "t3", at: "2026-12-27T10:03:00Z", who: "Ana", called: "Talking circle" },
    { ceremony: "c1", in: "turn", id: "t2", at: "2026-12-27T10:02:00Z", who: "Ana", called: "An invented circle" },
    { ceremony: "c1", in: "turn", id: "t1", at: "2026-12-27T10:01:00Z", who: "Ana", called: "An invented circle" },
  ])
  assert.deepEqual((await where(ANA, file("1"))).body, body, "every address of the film gives the same answer")
  assert.equal(JSON.stringify(body).includes("version"), false, "no word of a turn is in the answer")
})

test("a person who may not read a ceremony is told nothing of it, not even a number", async () => {
  spokenOfRain()
  const ben = await where(BEN)
  assert.deepEqual(ben.body.said.map(({ id, ceremony }) => [id, ceremony]), [["d1", "c1"], ["t5", "c1"], ["t2", "c1"], ["t1", "c1"]], "a turn held in two ceremonies is shown by the one Ben reads")
  assert.equal(JSON.stringify(ben.body).includes("c2"), false)
  assert.deepEqual(await where(CLEO), { status: 200, body: { said: [] } })
})

test("a film nobody spoke about, one this person may not open and one nothing names have the same answer", async () => {
  const nothing = { status: 200, body: { said: [] } }
  assert.deepEqual(await where(ANA), nothing)
  spokenOfRain()
  assert.deepEqual(await where(ANA, `${DOOR}/101/unknown`), nothing)
  globalThis.__visibleEpisodes = [two]
  assert.deepEqual(await where(ANA), nothing)
})

test("a visitor and a wrong address are refused, and a silent wheel is an error", async () => {
  assert.equal((await where(null)).status, 401)
  assert.equal((await where(ANA, "https://example.org/101/rain")).status, 400)
  Object.defineProperty(globalThis.__spoken, "beats", { get() { throw new Error("no wheel") } })
  assert.equal((await where(ANA)).status, 502)
})

test("an episode's page counts a turn once when the field and the words name one piece, and reads the field alone too", async () => {
  Object.assign(globalThis.__spoken.ceremonies[0], { episode_path: two.name })
  globalThis.__spoken.beats = [
    turn("t1", "c1", "10:01", { prose: `Both: ${DOOR}/101/rain`, media: [{ address: file("1") }] }),
    turn("t2", "c1", "10:02", { prose: "The field alone", media: [{ address: file("a") }] }),
  ]
  const answer = await spoken.GET(new Request(`http://test/api/chronicle/pieces/spoken?episode=${two.name}`, { headers: { "x-test-person": ANA } }))
  const body = await answer.json()
  assert.deepEqual(body.pieces.map(({ piece, said }) => [piece.versions[0].address, said.map(({ id }) => id)]), [[file("a"), ["t2"]], [file("1"), ["t1"]]])
})
