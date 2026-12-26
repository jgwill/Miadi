import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  FIRST_UNIVERSE,
  SERIES_STATES,
  UNIVERSE_READERS,
  findUniverse,
  isUniverseId,
  isUniverseName,
  readUniverseRecord,
  universeClash,
  universeEpisodeNodeId,
} from "../dist/index.js"

// Two invented universes. One alone could not show that they are kept apart.
const HARBOUR = {
  id: "0a1b2c3d-1111-4111-8111-000000000001",
  name: "harbour-test",
  title: "Harbour, a test universe",
  owners: ["node:human:test:harbour"],
  answered_by: "node:human:test:harbour",
  readers: "signed-in",
  series: [
    { id: "tides", title: "Tides" },
    { id: "lamps", title: "Lamps", state: "resting", continues: "tides" },
  ],
}
const ORCHARD = {
  id: "0a1b2c3d-2222-4222-8222-000000000002",
  name: "orchard-test",
  former_names: ["old-orchard-test"],
  title: "Orchard, a test universe",
  owners: ["node:human:test:orchard", "node:human:test:second"],
  answered_by: "node:human:test:second",
  series: [{ id: "seasons", title: "Seasons" }],
}
const read = (value) => {
  const reading = readUniverseRecord(value)
  assert.ok(reading.ok, reading.errors?.join("; "))
  return reading.record
}
const errorsOf = (value) => {
  const reading = readUniverseRecord(value)
  assert.equal(reading.ok, false)
  return reading.errors.join("\n")
}

test("two universes are read, each with what it leaves unsaid", () => {
  const harbour = read(HARBOUR)
  const orchard = read(ORCHARD)
  assert.equal(harbour.readers, "signed-in")
  assert.deepEqual(harbour.series.map((one) => one.state), ["running", "resting"])
  assert.equal(orchard.readers, "members", "a universe that says nothing is for its members")
  assert.equal(orchard.name_known, false)
  assert.deepEqual(harbour.former_names, [])
})

test("an unknown field is refused, so a misspelled one opens nothing", () => {
  const { readers, ...rest } = HARBOUR
  assert.match(errorsOf({ ...rest, reader: readers }), /reader: unknown field/)
  assert.match(errorsOf({ ...HARBOUR, folder: "/somewhere" }), /folder: unknown field/)
})

test("every error is given at once, each with its field", () => {
  const errors = errorsOf({ ...HARBOUR, id: "mine", title: " ", answered_by: "node:human:test:other", series: [] })
  for (const field of ["id:", "title:", "answered_by:", "series:"]) assert.ok(errors.includes(field), `${field} in ${errors}`)
  for (const nothing of [null, undefined, "text", []]) assert.match(errorsOf(nothing), /no record/)
})

test("a name can stand in an address, and is never read as an id or a number", () => {
  for (const good of ["harbour-test", "a", "u2", "x".repeat(63)]) assert.ok(isUniverseName(good), good)
  for (const bad of ["Harbour", "587", "2u", "-a", "a-", "a b", "a/b", "a.b", "", "x".repeat(64), "abcdef01-1111-4111-8111-000000000001"]) {
    assert.ok(!isUniverseName(bad), bad)
  }
  assert.ok(isUniverseId(HARBOUR.id))
  assert.ok(!isUniverseId(HARBOUR.id.toUpperCase()))
})

test("series: one id each, and one goes on from another of the same universe", () => {
  assert.match(errorsOf({ ...HARBOUR, series: [{ id: "tides", title: "a" }, { id: "tides", title: "b" }] }), /twice/)
  assert.match(errorsOf({ ...HARBOUR, series: [{ id: "tides", title: "a", continues: "seasons" }] }), /not another series/)
  assert.match(errorsOf({ ...HARBOUR, series: [{ id: "tides", title: "a", continues: "tides" }] }), /not another series/)
})

test("a universe answers to its id, its name and its former names", () => {
  const all = [read(HARBOUR), read(ORCHARD)]
  assert.equal(findUniverse(all, "orchard-test").id, ORCHARD.id)
  assert.equal(findUniverse(all, "old-orchard-test").id, ORCHARD.id)
  assert.equal(findUniverse(all, ORCHARD.id).name, "orchard-test")
  assert.equal(findUniverse(all, "nobody"), undefined)
})

test("a former name is taken for good", () => {
  const orchard = read(ORCHARD)
  assert.equal(universeClash(read(HARBOUR), [orchard]), null)
  assert.match(universeClash({ ...read(HARBOUR), name: "old-orchard-test" }, [orchard]), /taken/)
  assert.match(universeClash({ ...read(HARBOUR), former_names: ["orchard-test"] }, [orchard]), /taken/)
  assert.match(universeClash({ ...read(HARBOUR), id: ORCHARD.id }, [orchard]), /id/)
})

test("the first universe keeps its nodes, and any other carries its id", () => {
  const folder = "2030-01-01-episode-001-invented"
  assert.equal(universeEpisodeNodeId({ id: null, first: true }, folder), `chronicle:${folder}`)
  assert.equal(universeEpisodeNodeId({ id: HARBOUR.id, first: true }, folder), `chronicle:${folder}`)
  assert.equal(universeEpisodeNodeId({ id: HARBOUR.id, first: false }, folder), `universe:${HARBOUR.id}:${folder}`)
  assert.throws(() => universeEpisodeNodeId({ id: null, first: false }, folder))
})

test("the JSON Schema and the reader name the same fields, words and patterns", () => {
  const schema = JSON.parse(readFileSync(new URL("../schema/universe.schema.json", import.meta.url), "utf8"))
  assert.deepEqual(schema.properties.readers.enum, [...UNIVERSE_READERS])
  assert.deepEqual(schema.$defs.series.properties.state.enum, [...SERIES_STATES])
  const everything = { ...ORCHARD, successor: "node:human:test:third", home: "a-test-host", readers: "members", name_known: true }
  assert.deepEqual(Object.keys(everything).sort(), Object.keys(schema.properties).sort())
  read(everything)
  for (const field of schema.required) {
    const { [field]: _gone, ...rest } = everything
    assert.match(errorsOf(rest), new RegExp(`^${field}:`, "m"))
  }
  const name = new RegExp(schema.$defs.name.pattern)
  for (const word of ["harbour-test", "a", "587", "a-", "A"]) assert.equal(name.test(word), isUniverseName(word), word)
  assert.ok(isUniverseName(FIRST_UNIVERSE.name) && isUniverseName(FIRST_UNIVERSE.series.id))
})
