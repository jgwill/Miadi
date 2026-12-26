import assert from "node:assert/strict"
import test from "node:test"
import {
  canonicalUniverseRef,
  extractUniverseUris,
  findTextReferences,
  isUniverseUri,
  parseMiadiChronicleUri,
  parseUniverseUri,
  transformDirectives,
  universeOpenRoute,
  universePageRoute,
} from "../dist/references.js"
import { HARBOUR_ID } from "./universes.mjs"

const read = (uri) => {
  const u = parseUniverseUri(uri)
  return u && [u.universe, u.series, u.episodePath]
}

test("a universe, its first series' episode, a series and an episode of it (V9, V10)", () => {
  assert.deepEqual(read("miadi-universe://harbour-test"), ["harbour-test", undefined, undefined])
  assert.deepEqual(read("miadi-universe://harbour-test/3"), ["harbour-test", undefined, "3"])
  assert.deepEqual(read("miadi-universe://harbour-test/lamps"), ["harbour-test", "lamps", undefined])
  assert.deepEqual(read("miadi-universe://harbour-test/lamps/1"), ["harbour-test", "lamps", "1"])
  assert.deepEqual(read("miadi-universe://harbour-test/2030-01-02-episode-001-a"), ["harbour-test", undefined, "2030-01-02-episode-001-a"])
  assert.deepEqual(read(`miadi-universe://${HARBOUR_ID}/lamps/1`), [HARBOUR_ID, "lamps", "1"], "the id stands for the name")
  assert.deepEqual(read("miadi-universe:harbour-test/3/"), ["harbour-test", undefined, "3"], "written without //, or with a last /")
  assert.deepEqual(read("miadi-universe://Harbour-Test/3"), ["harbour-test", undefined, "3"], "the authority has no case")
})

test("what follows the episode is read as in miadi-chronicle:, and the canonical form keeps the //", () => {
  const u = parseUniverseUri("miadi-universe://harbour-test/lamps/12/2?take=1&mc.label=Dusk#top")
  const c = parseMiadiChronicleUri("miadi-chronicle:12/2?take=1&mc.label=Dusk#top")
  assert.deepEqual([u.episode.episodeSegment, u.episode.query, u.options, u.fragment], [c.episodeSegment, { take: "1" }, { label: "Dusk" }, "top"])
  assert.equal(u.canonical, c.canonical.replace("miadi-chronicle:", "miadi-universe://harbour-test/lamps/"))
  assert.equal(parseUniverseUri(u.canonical).canonical, u.canonical)
  assert.equal(parseUniverseUri("miadi-universe:harbour-test?mc.show=card#a").canonical, "miadi-universe://harbour-test?mc.show=card#a")
  assert.equal(canonicalUniverseRef({ universe: "harbour-test", series: "tides", episodePath: "1" }), "miadi-universe://harbour-test/tides/1")
  assert.equal(universePageRoute(u), "/universes/harbour-test/lamps/12/2")
  assert.equal(universeOpenRoute({ universe: "harbour-test" }), "/api/chronicle/open?uri=miadi-universe%3A%2F%2Fharbour-test")
})

test("what is not a universe address is refused, and no scheme answers for another (V11)", () => {
  for (const bad of ["miadi-universe:", "miadi-universe://", "miadi-universe://3", "miadi-universe://harbour_test", "miadi-universe://harbour-test/Not_A_Series", "miadi-universe://harbour-test/lamps/tides/1", "miadi-universe://harbour-test/3\u0007", "miadi-universe://../x"]) {
    assert.equal(parseUniverseUri(bad), null, bad)
  }
  assert.equal(isUniverseUri("miadi-chronicle://587"), false)
  assert.equal(parseUniverseUri("miadi-chronicle://587"), null)
  assert.equal(parseMiadiChronicleUri("miadi-universe://harbour-test/3"), null)
})

test("prose names one: bare, link, autolink and directive forms", () => {
  const text = [
    "It goes on in miadi-universe://harbour-test/lamps/1.",
    "See [the keeper](miadi-universe://orchard-test/2) and <miadi-universe://orchard-test>.",
    '{{ miadi-universe://harbour-test/tides/3 | label="High water" }}',
    "`miadi-universe://harbour-test/9` is code.",
  ].join("\n\n")
  assert.deepEqual(findTextReferences(text).map((r) => [r.kind, r.form, r.uri, r.label]), [
    ["universe", "bare", "miadi-universe://harbour-test/lamps/1", undefined],
    ["universe", "link", "miadi-universe://orchard-test/2", "the keeper"],
    ["universe", "autolink", "miadi-universe://orchard-test", undefined],
    ["universe", "directive", "miadi-universe://harbour-test/tides/3", "High water"],
  ])
  assert.match(transformDirectives(text), /\[High water\]\(miadi-universe:\/\/harbour-test\/tides\/3\?mc\.label=High%20water\)/)
  assert.deepEqual(extractUniverseUris(text).length, 4)
})
