import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { stringify } from "yaml"

/**
 * A host with the Miadi Chronicle and two invented universes, all in a
 * temporary folder. No name, person or work here is real.
 *
 *   first/miadi-chronicle          the first universe, with no universe.yaml, as today
 *   harbour/{tides,lamps}          open to people signed in, two series
 *   orchard/seasons                for its members
 */
export const HARBOUR_ID = "0a1b2c3d-1111-4111-8111-000000000001"
export const ORCHARD_ID = "0a1b2c3d-2222-4222-8222-000000000002"

export const harbour = (over = {}) => ({
  id: HARBOUR_ID,
  name: "harbour-test",
  title: "Harbour, a test universe",
  owners: ["node:human:test:harbour"],
  answered_by: "node:human:test:harbour",
  readers: "signed-in",
  series: [
    { id: "tides", title: "Tides" },
    { id: "lamps", title: "Lamps" },
  ],
  ...over,
})
export const orchard = (over = {}) => ({
  id: ORCHARD_ID,
  name: "orchard-test",
  former_names: ["old-orchard-test"],
  title: "Orchard, a test universe",
  owners: ["node:human:test:orchard"],
  answered_by: "node:human:test:orchard",
  series: [{ id: "seasons", title: "Seasons" }],
  ...over,
})

export async function makeUniverse(folder, record) {
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, "universe.yaml"), stringify(record))
  for (const { id } of record.series) await mkdir(join(folder, id), { recursive: true })
  return folder
}

export async function makeEpisode(seriesFolder, name, manifest = {}) {
  const dir = join(seriesFolder, name)
  await mkdir(dir, { recursive: true })
  const [, date, number, slug] = /^(\d{4}-\d{2}-\d{2})-episode-(\d+)-(.+)$/.exec(name)
  await writeFile(join(dir, "episode.yaml"), stringify({ episode: Number(number), title: slug, slug, date, ...manifest }))
  return dir
}

/** `env` is what a session on that host is started with: the Chronicle's variable is always set. */
export async function makeHost(t, { list = true } = {}) {
  const root = await realpath(await mkdtemp(join(tmpdir(), "universes-")))
  t.after(() => rm(root, { recursive: true, force: true }))
  const chronicle = join(root, "first", "miadi-chronicle")
  await mkdir(chronicle, { recursive: true })
  await mkdir(join(root, "first", ".git"))
  const host = {
    root,
    chronicle,
    harbour: await makeUniverse(join(root, "harbour"), harbour()),
    orchard: await makeUniverse(join(root, "orchard"), orchard()),
    list: join(root, "universes.yaml"),
  }
  await writeFile(host.list, stringify({ universes: [{ folder: "harbour" }, { folder: "orchard", memory: "http://127.0.0.1:9/" }] }))
  return { ...host, env: { MIADI_CHRONICLE_ROOT: chronicle, ...(list ? { MIADI_UNIVERSES_FILE: host.list } : {}) } }
}
