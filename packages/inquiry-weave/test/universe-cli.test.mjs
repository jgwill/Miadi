import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { stringify } from "yaml"
import { UniverseError, resolveChronicleEnv, resolveDoorContext, resolveEnv, runCli } from "../dist/index.js"
import { HARBOUR_ID, makeEpisode, makeHost } from "./universes.mjs"

const WHEEL = "http://127.0.0.1:9"

async function run(argv, env) {
  let out = ""
  let err = ""
  const code = await runCli(argv, { env, stdout: { write: (chunk) => (out += chunk) }, stderr: { write: (chunk) => (err += chunk) } })
  return { code, out, err }
}

/** Everything in every universe of the host, so "nothing was written" is read and not supposed. */
async function everything(host) {
  const names = await readdir(host.root, { recursive: true })
  return names.sort()
}

async function withArtefact(t, options) {
  const host = await makeHost(t, options)
  const inquiryRoot = join(host.root, "shelf")
  await mkdir(join(inquiryRoot, "a-question"), { recursive: true })
  await writeFile(join(inquiryRoot, "a-question", "README.md"), "# A question\n")
  return { ...host, env: { ...host.env, MIADI_INQUIRY_DIR: inquiryRoot, MIADI_CHRONICLE_MW_URL: WHEEL } }
}
const NEW = ["weave", "--artefact", "a-question", "--new-episode", "first-light"]

test("with one universe, the roots, the wheel and the series are what they were", async (t) => {
  const { env, chronicle } = await makeHost(t, { list: false })
  const found = resolveEnv({}, { ...env, MIADI_CHRONICLE_MW_URL: WHEEL })
  assert.deepEqual([found.chronicleRoot, found.mwUrl, found.series], [chronicle, WHEEL, "miadi-chronicle"])
  const named = resolveEnv({ chronicleRoot: "/some/where" }, { ...env, MIADI_CHRONICLE_MW_URL: WHEEL })
  assert.deepEqual([named.chronicleRoot, named.mwUrl, named.series, named.universe], ["/some/where", WHEEL, "miadi-chronicle", null])
})

test("several universes and none named: a command that makes an episode writes nothing (T4)", async (t) => {
  const host = await withArtefact(t)
  const before = await everything(host)
  const { code, err } = await run(NEW, host.env)
  assert.equal(code, 2)
  assert.match(err, /none was named/)
  assert.deepEqual(await everything(host), before)
  const series = await run([...NEW, "--universe", "harbour-test"], host.env)
  assert.equal(series.code, 2)
  assert.match(series.err, /several series/)
  assert.deepEqual(await everything(host), before)
})

test("an episode is made in the universe and the series that were named, numbered from 1, and nowhere else", async (t) => {
  const host = await withArtefact(t)
  await makeEpisode(host.chronicle, "2030-01-01-episode-041-of-the-first")
  const { code, err } = await run([...NEW, "--universe", "harbour-test", "--series", "lamps"], host.env)
  assert.equal(code, 0, err)
  const [made, ...more] = await readdir(join(host.harbour, "lamps"))
  assert.match(made, /-episode-001-first-light$/)
  assert.deepEqual(more, [])
  assert.match(await readFile(join(host.harbour, "lamps", made, "episode.yaml"), "utf8"), /^series: lamps$/m)
  assert.deepEqual(await readdir(join(host.harbour, "tides")), [])
  assert.deepEqual(await readdir(join(host.orchard, "seasons")), [])
  assert.equal((await readdir(host.chronicle)).length, 1)
  // The session's universe does the same, and the Chronicle's own number goes on from its own.
  assert.equal((await run(NEW, { ...host.env, MIADI_UNIVERSE: "miadi" })).code, 0)
  assert.match((await readdir(host.chronicle)).join(), /-episode-042-first-light/)
})

test("an act that writes in a memory store is refused in another universe, and never goes to the first one's", async (t) => {
  const host = await withArtefact(t)
  const env = { ...host.env, MIADI_UNIVERSE: "orchard-test" }
  const name = "2030-01-01-episode-001-a"
  const dir = await makeEpisode(join(host.orchard, "seasons"), name)
  await makeEpisode(join(host.orchard, "seasons"), "2030-01-02-episode-002-b")
  for (const argv of [
    ["register", "--episode", "1"],
    ["audience", "--episode", "1"],
    ["open", "--artefact", "a-question", "--episode", "1", "--dry-run"],
    ["lineage", "--from", "2", "--to", "1", "--relation", "goes on from it"],
  ]) {
    const { code, err } = await run(argv, env)
    assert.equal(code, 2, argv[0])
    assert.match(err, /memory store/, argv[0])
  }
  assert.equal((await run(["lineage", "--from", "2", "--to", "1", "--relation", "goes on from it", "--no-wheel"], env)).code, 0)
  assert.equal(resolveEnv({ mwUrl: WHEEL }, env).mwUrl, "")
  assert.throws(() => resolveDoorContext({}, env), UniverseError)
  assert.throws(() => resolveDoorContext({ chronicleRoot: join(host.orchard, "seasons") }, host.env), UniverseError)
  assert.equal(resolveDoorContext({ chronicleRoot: host.chronicle }, host.env).wheelUrl, WHEEL)
  assert.ok(dir)
})

test("what serves the Chronicle alone goes on when the host has several universes and none is named", async (t) => {
  const host = await makeHost(t)
  const env = { ...host.env, MIADI_CHRONICLE_MW_URL: WHEEL, MIADI_INQUIRY_DIR: "/shelf" }
  assert.throws(() => resolveEnv({ cwd: "/" }, env), UniverseError)
  const { chronicleRoot, inquiryRoot, mwUrl, series } = resolveChronicleEnv({}, env)
  assert.deepEqual([chronicleRoot, inquiryRoot, mwUrl, series], [host.chronicle, "/shelf", WHEEL, "miadi-chronicle"])
  const { env: alone } = await makeHost(t, { list: false })
  const { universe: _one, ...before } = resolveEnv({}, alone)
  const { universe: _two, ...after } = resolveChronicleEnv({}, alone)
  assert.deepEqual(after, before, "with one universe the two are the same")
})

test("a folder and a universe that do not go together are refused", async (t) => {
  const host = await makeHost(t)
  assert.throws(() => resolveEnv({ chronicleRoot: host.chronicle, universe: "orchard-test" }, host.env), UniverseError)
  assert.equal(resolveEnv({ chronicleRoot: join(host.orchard, "seasons"), universe: "orchard-test" }, host.env).series, "seasons")
})

test("a catalogue holds the episodes of one series, with that universe's own node ids", async (t) => {
  const host = await makeHost(t)
  const name = "2030-01-01-episode-001-high-water"
  await makeEpisode(join(host.harbour, "tides"), name)
  await makeEpisode(host.chronicle, "2030-01-01-episode-001-of-the-first")
  const other = JSON.parse((await run(["catalog", "--json", "--universe", "harbour-test", "--series", "tides"], host.env)).out).manifest
  assert.deepEqual(other.episodes.map((one) => one.nodeId), [`universe:${HARBOUR_ID}:${name}`])
  assert.deepEqual([other.series, other.parentNodeId], ["tides", `universe:${HARBOUR_ID}:tides`])
  const first = JSON.parse((await run(["catalog", "--json", "--universe", "miadi"], host.env)).out).manifest
  assert.deepEqual(first.episodes.map((one) => one.nodeId), ["chronicle:2030-01-01-episode-001-of-the-first"])
  assert.equal(first.parentNodeId, "chronicle:miadi-chronicle")
})

test("universes: what the host has, where one is, and what could not be read", async (t) => {
  const host = await makeHost(t)
  const all = await run(["universes"], host.env)
  assert.equal(all.code, 0)
  for (const line of [/^miadi: Miadi \(the first one\), read by everyone signed in$/m, /^orchard-test: .*the people with a place in it$/m, /^here: this host has several/m]) assert.match(all.out, line)
  assert.match((await run(["universes"], { ...host.env, MIADI_UNIVERSE: "orchard-test" })).out, /^here: orchard-test, series seasons \(session\)$/m)
  await writeFile(host.list, stringify({ universes: [{ folder: "nowhere" }] }))
  const broken = await run(["universes", "--json"], host.env)
  assert.equal(broken.code, 1)
  assert.equal(JSON.parse(broken.out).problems.length, 1)
})
