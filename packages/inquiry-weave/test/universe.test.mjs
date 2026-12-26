import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { stringify } from "yaml"
import { DEFAULT_CHRONICLE_ROOT, NOTHING_OPEN_TO_YOU, hostUniverses, placeOfSeriesFolder, resolveUniverse } from "../dist/index.js"
import { HARBOUR_ID, ORCHARD_ID, harbour, makeHost, makeUniverse, orchard } from "./universes.mjs"

const refused = (code) => (error) => error.name === "UniverseError" && error.code === code
const at = (place) => `${place.universe.name}/${place.series.id} ${place.by}`

test("a host with no list has one universe, where MIADI_CHRONICLE_ROOT says", async (t) => {
  const host = await makeHost(t, { list: false })
  const found = hostUniverses(host.env)
  assert.equal(found.named, 1)
  assert.deepEqual(found.problems, [])
  const [first] = found.universes
  assert.deepEqual([first.id, first.name, first.title, first.readers, first.first], [null, "miadi", "Miadi", "signed-in", true])
  assert.equal(first.folder, join(host.root, "first"), "the repository is the universe, and the Chronicle a folder of it")
  // From anywhere, the only universe is the answer.
  for (const cwd of [null, "/", host.root, host.chronicle]) {
    const place = resolveUniverse({ cwd }, host.env)
    assert.equal(at(place), "miadi/miadi-chronicle only")
    assert.equal(place.series.folder, host.chronicle)
  }
  assert.equal(resolveUniverse({ cwd: null }, {}).series.folder, DEFAULT_CHRONICLE_ROOT)
})

test("a universe is found by name, former name and id, and its series by id", async (t) => {
  const { env, harbour: folder } = await makeHost(t)
  assert.equal(at(resolveUniverse({ universe: "harbour-test", series: "lamps", cwd: null }, env)), "harbour-test/lamps given")
  assert.equal(resolveUniverse({ universe: HARBOUR_ID, series: "tides", cwd: null }, env).series.folder, join(folder, "tides"))
  assert.equal(at(resolveUniverse({ universe: "old-orchard-test", cwd: null }, env)), "orchard-test/seasons given")
  assert.equal(at(resolveUniverse({ universe: "miadi", cwd: null }, env)), "miadi/miadi-chronicle given")
})

test("the order: what was given, then the session, then the folder", async (t) => {
  const host = await makeHost(t)
  const session = { ...host.env, MIADI_UNIVERSE: "orchard-test" }
  assert.equal(at(resolveUniverse({ universe: "miadi", cwd: host.orchard }, session)), "miadi/miadi-chronicle given")
  assert.equal(at(resolveUniverse({ cwd: "/" }, session)), "orchard-test/seasons session")
  assert.equal(at(resolveUniverse({ cwd: join(host.harbour, "lamps") }, host.env)), "harbour-test/lamps folder")
  assert.equal(at(resolveUniverse({ cwd: join(host.root, "first") }, host.env)), "miadi/miadi-chronicle folder")
})

test("several universes and none named: refused, with MIADI_CHRONICLE_ROOT set", async (t) => {
  const host = await makeHost(t)
  assert.ok(host.env.MIADI_CHRONICLE_ROOT)
  assert.throws(() => resolveUniverse({ cwd: "/" }, host.env), (error) => {
    assert.ok(refused("universe_not_named")(error))
    assert.match(error.message, /miadi, harbour-test, orchard-test/)
    return true
  })
  assert.throws(() => resolveUniverse({ cwd: "/", write: false }, host.env), refused("universe_not_named"))
})

test("several series and none named: refused, unless the folder says which", async (t) => {
  const host = await makeHost(t)
  assert.throws(() => resolveUniverse({ universe: "harbour-test", cwd: null }, host.env), refused("series_not_named"))
  assert.throws(() => resolveUniverse({ cwd: host.harbour }, host.env), refused("series_not_named"))
  assert.throws(() => resolveUniverse({ universe: "harbour-test", series: "seasons", cwd: null }, host.env), refused("series_unknown"))
})

test("the session and the folder name two universes: no write, and a read goes by the session", async (t) => {
  const host = await makeHost(t)
  const session = { ...host.env, MIADI_UNIVERSE: "orchard-test" }
  assert.throws(() => resolveUniverse({ cwd: join(host.harbour, "tides") }, session), (error) => {
    assert.ok(refused("universe_disagreement")(error))
    assert.match(error.message, /orchard-test/)
    assert.match(error.message, /harbour-test/)
    return true
  })
  assert.equal(at(resolveUniverse({ cwd: join(host.harbour, "tides"), write: false }, session)), "orchard-test/seasons session")
})

test("a name nobody has and a name this host does not list get the same words", async (t) => {
  const { env } = await makeHost(t)
  for (const universe of ["nobody-test", "0a1b2c3d-9999-4999-8999-000000000009"]) {
    assert.throws(() => resolveUniverse({ universe, cwd: null }, env), (error) => refused("universe_not_open")(error) && error.message === NOTHING_OPEN_TO_YOU)
  }
  // A session whose universe is gone never falls back on another.
  assert.throws(() => resolveUniverse({ cwd: null }, { ...env, MIADI_UNIVERSE: "nobody-test" }), refused("universe_not_open"))
})

test("a folder of a universe this host does not list is not taken for the only one", async (t) => {
  const host = await makeHost(t, { list: false })
  assert.throws(() => resolveUniverse({ cwd: join(host.harbour, "tides") }, host.env), refused("universe_not_named"))
})

test("a universe that cannot be read is counted, reported and never opened", async (t) => {
  const host = await makeHost(t)
  await writeFile(host.list, stringify({ universes: [{ folder: "harbour" }] }))
  await writeFile(join(host.harbour, "universe.yaml"), stringify({ ...harbour(), reader: "signed-in" }))
  const found = hostUniverses(host.env)
  assert.deepEqual(found.universes.map((one) => one.name), ["miadi"])
  assert.equal(found.named, 2)
  assert.match(found.problems.join("\n"), /reader: unknown field/)
  // One is open, but the host names two: the first is not guessed.
  assert.throws(() => resolveUniverse({ cwd: "/" }, host.env), refused("universe_not_named"))
  // Neither is it when the list itself is gone.
  const lost = { ...host.env, MIADI_UNIVERSES_FILE: join(host.root, "nowhere.yaml") }
  assert.equal(hostUniverses(lost).problems.length, 1)
  assert.throws(() => resolveUniverse({ cwd: "/" }, lost), refused("universe_not_named"))
})

test("a name, a former name and an id belong to one universe", async (t) => {
  const host = await makeHost(t)
  for (const over of [{ name: "harbour-test" }, { former_names: ["miadi"] }, { id: HARBOUR_ID }]) {
    await writeFile(join(host.orchard, "universe.yaml"), stringify(orchard(over)))
    const found = hostUniverses(host.env)
    assert.deepEqual(found.universes.map((one) => one.name), ["miadi", "harbour-test"], JSON.stringify(over))
    assert.equal(found.problems.length, 1)
  }
})

test("a series that rests or has ended takes no new work, and is still read", async (t) => {
  const host = await makeHost(t)
  await writeFile(join(host.orchard, "universe.yaml"), stringify(orchard({ series: [{ id: "seasons", title: "Seasons", state: "resting" }] })))
  assert.throws(() => resolveUniverse({ universe: "orchard-test", cwd: null }, host.env), refused("series_closed"))
  assert.equal(resolveUniverse({ universe: "orchard-test", cwd: null, write: false }, host.env).series.state, "resting")
})

test("the first universe keeps its folder when it gets its universe.yaml", async (t) => {
  const host = await makeHost(t)
  const before = resolveUniverse({ universe: "miadi", cwd: null }, host.env)
  const record = { ...orchard(), id: "0a1b2c3d-3333-4333-8333-000000000003", name: "miadi", former_names: [], title: "Miadi", readers: "signed-in", series: [{ id: "miadi-chronicle", title: "Miadi Chronicle" }] }
  await makeUniverse(join(host.root, "first"), record)
  const after = resolveUniverse({ universe: "miadi", cwd: null }, host.env)
  assert.equal(after.series.folder, before.series.folder)
  assert.deepEqual([after.universe.first, after.universe.id], [true, record.id])
  // A file that cannot be read is reported, and the Chronicle stays open.
  await writeFile(join(host.root, "first", "universe.yaml"), "name: [")
  const broken = hostUniverses(host.env)
  assert.equal(broken.problems.length, 1)
  assert.equal(broken.universes[0].series[0].folder, host.chronicle)
})

test("a folder is known as a series' own only when it is exactly that", async (t) => {
  const host = await makeHost(t)
  const all = hostUniverses(host.env)
  assert.equal(placeOfSeriesFolder(`${host.orchard}/seasons/`, all).universe.id, ORCHARD_ID)
  assert.equal(placeOfSeriesFolder(host.orchard, all), null)
  await mkdir(join(host.root, "elsewhere"))
  assert.equal(placeOfSeriesFolder(join(host.root, "elsewhere"), all), null)
})
