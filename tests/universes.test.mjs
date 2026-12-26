/**
 * Who may open what in a universe (`lib/universes.ts`, jgwill/Miadi#1264,
 * `rispecs/several-universes/SPEC.md`: T2, T3, T5, T6). The pages under
 * /universes, the chips and the two doors ask this file and nothing else. The
 * host is the invented one of tests/fixtures/universes, the first universe an
 * empty folder.
 *
 *   node --experimental-transform-types --test tests/universes.test.mjs
 */

import { after, test } from "node:test"
import assert from "node:assert/strict"
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute, REPO_ROOT } from "./helpers/next-route-harness.mjs"
import { hostUniverses } from "@miadi/inquiry-weave"
import { parseMiadiChronicleUri, parseUniverseUri } from "@miadi/inquiry-weave/references"

registerRouteTestHooks()
const lib = await importRoute("lib/universes.ts")

const FIXTURES = join(REPO_ROOT, "tests/fixtures/universes")
const chronicle = mkdtempSync(join(tmpdir(), "first-universe-"))
after(() => rmSync(chronicle, { recursive: true, force: true }))
const host = hostUniverses({ MIADI_CHRONICLE_ROOT: chronicle, MIADI_UNIVERSES_FILE: join(FIXTURES, "universes.yaml") })
const SIGNED_IN = { signedIn: true }
const VISITOR = { signedIn: false }
const at = (uri, reader, on = host) => lib.universeTarget(parseUniverseUri(uri), reader, on)
const info = (uri, reader) => lib.universeInfoOf(parseUniverseUri(uri), reader, async (episode) => (episode.episodePath === "587" ? { name: "2026-12-03-episode-587-a", number: 587, title: "The threshold" } : null), host)

test("the host of the fixtures reads whole", () => {
  assert.deepEqual(host.problems, [])
  assert.deepEqual(host.universes.map((one) => one.name), ["miadi", "harbour-test", "orchard-test"])
})

test("a person signed in enters the universe that is for everyone signed in, and never hears of the other", () => {
  const open = lib.universesOpenTo(SIGNED_IN, host)
  assert.deepEqual(open.map((one) => [one.universe.name, one.reads]), [["miadi", true], ["harbour-test", true]])
  assert.deepEqual(open[1].series.map((one) => [one.series.id, one.episodes.map((episode) => episode.number)]), [["tides", [3, 2, 1]], ["lamps", [1]]])
  assert.doesNotMatch(JSON.stringify(open), /orchard/i)
})

test("a visitor reads what is public there, and a silence about readers is never public", () => {
  const [, harbour] = lib.universesOpenTo(VISITOR, host)
  assert.equal(harbour.reads, false)
  assert.deepEqual(harbour.series.map((one) => [one.series.id, one.episodes.map((episode) => episode.number)]), [["tides", [1]]], "the series with nothing public is not named")
  assert.equal(at("miadi-universe://harbour-test/tides/1", VISITOR).episode.title, "High water")
  for (const hidden of ["tides/2", "tides/3", "lamps", "lamps/1"]) assert.equal(at(`miadi-universe://harbour-test/${hidden}`, VISITOR), null, hidden)
  assert.equal(at("miadi-universe://harbour-test/tides/3", SIGNED_IN).episode.audience, "community")
})

test("not open and not there are one answer, whoever asks (V3), and no role changes it (V5)", async () => {
  for (const reader of [SIGNED_IN, VISITOR, { signedIn: true, role: "admin", permissions: ["*"] }]) {
    for (const uri of ["miadi-universe://orchard-test", "miadi-universe://orchard-test/1", "miadi-universe://0a1b2c3d-2222-4222-8222-000000000002/seasons/1", "miadi-universe://nowhere-test/1"]) {
      assert.equal(at(uri, reader), null, uri)
      assert.deepEqual(await info(uri, reader), { kind: "universe", id: parseUniverseUri(uri).id, exists: false }, uri)
    }
  }
})

test("two episodes 1 are two addresses, and the one the factory writes names the series (V10)", async () => {
  const route = (uri, reader = SIGNED_IN) => lib.routeOfTarget(at(uri, reader), parseUniverseUri(uri).fragment)
  assert.equal(route("miadi-universe://harbour-test/1"), "/universes/harbour-test/tides/1", "the short form is the first series")
  assert.equal(route("miadi-universe://harbour-test/lamps/1"), "/universes/harbour-test/lamps/1")
  assert.equal(route("miadi-universe://old-harbour-test/lamps/2030-02-01-episode-001-the-first-lamp"), "/universes/harbour-test/lamps/1", "a former name and a folder name lead to the present address")
  assert.equal(route("miadi-universe://0a1b2c3d-1111-4111-8111-000000000001"), "/universes/harbour-test")
  assert.equal(route("miadi-universe://harbour-test/lamps/1/1"), "/universes/harbour-test/lamps/1#chapter-01")
  assert.equal(route("miadi-universe://harbour-test/lamps/1#going"), "/universes/harbour-test/lamps/1#script-going")
  const said = await info("miadi-universe://harbour-test/lamps/1", SIGNED_IN)
  assert.deepEqual([said.title, said.universe, said.episode.number], ["The first lamp", "The Harbour, an invented universe", 1])
  assert.equal((await info("miadi-universe://harbour-test/lamps/1/chapter-01", SIGNED_IN)).title, "The first lamp, chapter-01")
})

test("the Miadi Chronicle is reached by its universe's address, and its episodes are looked for by the Chronicle's own reading", async () => {
  const target = at("miadi-universe://miadi/587", VISITOR)
  assert.equal(target.at, "chronicle")
  assert.equal(lib.routeOfTarget(target), `/api/chronicle/open?uri=${encodeURIComponent(parseMiadiChronicleUri("miadi-chronicle:587").canonical)}`)
  assert.equal((await info("miadi-universe://miadi/miadi-chronicle/587", VISITOR)).title, "The threshold")
  assert.equal((await info("miadi-universe://miadi/588", VISITOR)).exists, false, "one this reader may not see is not there")
  // Among the entries a reader sees, the chip opens the very room the Chronicle's own address opens.
  const entries = [{ name: "2026-12-03-episode-587-a", number: 587, title: "The threshold", date: "2026-12-03" }]
  const room = async (uri) => (await lib.universeInfoOf(parseUniverseUri(uri), VISITOR, async (episode) => lib.chronicleTarget(episode, entries), host)).route
  assert.equal(await room("miadi-universe://miadi/587"), "/chronicle/2026-12-03-episode-587-a")
  assert.equal(await room("miadi-universe://miadi/587/foundations/lattice"), `/api/chronicle/open?uri=${encodeURIComponent("miadi-chronicle:587/foundations/lattice")}`, "a thing the episode holds is found by the Chronicle's door")
})

test("with one universe there is the Chronicle and nothing else (T3)", () => {
  const alone = hostUniverses({ MIADI_CHRONICLE_ROOT: chronicle })
  assert.deepEqual(lib.universesOpenTo(SIGNED_IN, alone).map((one) => one.universe.name), ["miadi"])
  assert.equal(at("miadi-universe://harbour-test/1", SIGNED_IN, alone), null)
})

test("the texts of an episode are its script and its chapters, and nothing kept outside the room", () => {
  const folder = mkdtempSync(join(tmpdir(), "harbour-"))
  after(() => rmSync(folder, { recursive: true, force: true }))
  cpSync(join(FIXTURES, "harbour-test"), folder, { recursive: true })
  const name = "2030-02-01-episode-001-the-first-lamp"
  const episode = join(folder, "lamps", name)
  mkdirSync(join(episode, "captures"))
  writeFileSync(join(episode, "captures", "script.md"), "# Private\n")
  const series = { id: "lamps", title: "Lamps", state: "running", folder: join(folder, "lamps") }
  const texts = lib.textsOf(series, { name, title: "The first lamp" })
  assert.deepEqual(texts.map((text) => [text.id, text.title]), [["script", "The first lamp"], ["chapter-01", "The wick"]])
  assert.doesNotMatch(JSON.stringify(texts), /Private/)
})
