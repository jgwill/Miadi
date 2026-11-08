import assert from "node:assert/strict"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, before, test } from "node:test"

import {
  compositionsForEpisode,
  readCompositionLinks,
  resolveChronicleRoot,
  studioWeaveStatus,
} from "../dist/linked.js"

let root
let studio
let chronicle
let options

const DEVICE_PATH = "/data/data/com.termux/files/home/compositions-nyro/ep097-ceremony-agent-skills"

before(async () => {
  root = await mkdtemp(join(tmpdir(), "cte-linked-"))
  studio = join(root, "miadi-studio")
  chronicle = join(root, "miadi-chronicle")
  options = { studioRoot: studio, chronicleRoot: chronicle }

  for (const ref of ["aureon/ava002", "aureon/ava003", "nyro/ep069"]) {
    await mkdir(join(studio, ref), { recursive: true })
  }

  // Woven the new way: a portable ref.
  await episode("2026-08-17-episode-336-portable", {
    episode: 336,
    title: "portable",
    source_composition: {
      path: join(studio, "aureon", "ava002"),
      ref: "aureon/ava002",
      studio_relative: "aureon/ava002",
      classification: "current-ui-ready",
      role: "provenance-and-requirements",
    },
  })

  // Woven the old way, on the device: a path true on exactly one machine.
  await episode("2026-06-28-episode-097-device", {
    episode: 97,
    title: "device",
    source_composition: { path: DEVICE_PATH, role: "living-provenance-and-requirements" },
  })

  // An episode that records two compositions at once.
  await episode("2026-08-17-episode-337-pair", {
    episode: 337,
    source_composition: [
      { path: join(studio, "aureon", "ava003"), ref: "aureon/ava003" },
      { path: join(studio, "nyro", "ep069"), ref: "nyro/ep069" },
    ],
  })

  // No composition at all, and one manifest that does not parse.
  await episode("2026-08-17-episode-338-plain", { episode: 338 })
  await mkdir(join(chronicle, "2026-08-17-episode-339-broken"), { recursive: true })
  await writeFile(
    join(chronicle, "2026-08-17-episode-339-broken", "episode.yaml"),
    "this: [is: not: yaml",
    "utf8",
  )
})

after(async () => {
  await rm(root, { recursive: true, force: true })
})

async function episode(name, manifest) {
  const dir = join(chronicle, name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "episode.yaml"), toYaml(manifest), "utf8")
}

function toYaml(value) {
  return JSON.stringify(value, null, 2) // JSON is a subset of YAML; the parser accepts it.
}

test("the chronicle root chain is option, then env, then the default", () => {
  assert.equal(resolveChronicleRoot({ chronicleRoot: "/x" }, {}), "/x")
  assert.equal(resolveChronicleRoot({}, { MIADI_CHRONICLE_ROOT: "/y" }), "/y")
  assert.equal(resolveChronicleRoot({}, {}), "/srv/miadi/episodes/miadi-chronicle")
})

test("every recorded link is read, including the one naming a phone", async () => {
  const links = await readCompositionLinks(options, {})
  assert.equal(links.length, 4)

  const device = links.find((link) => link.recordedPath === DEVICE_PATH)
  assert.ok(device, "the device link is read, not dropped")
  assert.equal(device.resolvable, false)
  // The recorded value is kept verbatim — this reader never repairs a provenance.
  assert.equal(device.recordedPath, DEVICE_PATH)
})

test("a portable ref resolves against THIS host's studio", async () => {
  const links = await readCompositionLinks(options, {})
  const portable = links.find((link) => link.ref === "aureon/ava002")
  assert.equal(portable.resolvable, true)
  assert.equal(portable.dir, join(studio, "aureon", "ava002"))
  assert.equal(portable.episodeNumber, 336)
  assert.equal(portable.episodeTitle, "portable")
})

test("one episode may record several compositions", async () => {
  const links = await compositionsForEpisode("2026-08-17-episode-337-pair", options, {})
  assert.deepEqual(links.map((l) => l.ref).sort(), ["aureon/ava003", "nyro/ep069"])
})

test("an episode name may arrive as a path or with a trailing slash", async () => {
  const byPath = await compositionsForEpisode(
    join(chronicle, "2026-08-17-episode-336-portable") + "/",
    options,
    {},
  )
  assert.equal(byPath.length, 1)
  assert.equal(byPath[0].ref, "aureon/ava002")
})

test("an episode with no composition, and a manifest that will not parse, yield nothing — not a throw", async () => {
  assert.deepEqual(await compositionsForEpisode("2026-08-17-episode-338-plain", options, {}), [])
  assert.deepEqual(await compositionsForEpisode("2026-08-17-episode-339-broken", options, {}), [])
  assert.deepEqual(await compositionsForEpisode("no-such-episode", options, {}), [])
})

test("the studio is told woven from unwoven", async () => {
  const rows = await studioWeaveStatus(options, {})
  assert.equal(rows.length, 3)

  const byRef = Object.fromEntries(rows.map((row) => [row.composition.ref, row]))
  assert.equal(byRef["aureon/ava002"].woven, true)
  assert.deepEqual(byRef["aureon/ava002"].episodes, ["2026-08-17-episode-336-portable"])
  assert.equal(byRef["aureon/ava003"].woven, true)
  assert.equal(byRef["nyro/ep069"].woven, true)
})

test("a composition no episode records reads unwoven, with no episodes", async () => {
  await mkdir(join(studio, "aureon", "ava004"), { recursive: true })
  const rows = await studioWeaveStatus(options, {})
  const fresh = rows.find((row) => row.composition.ref === "aureon/ava004")
  assert.equal(fresh.woven, false)
  assert.deepEqual(fresh.episodes, [])
})

test("a missing chronicle reads as no links rather than an error", async () => {
  const links = await readCompositionLinks(
    { studioRoot: studio, chronicleRoot: join(root, "absent") },
    {},
  )
  assert.deepEqual(links, [])
})
