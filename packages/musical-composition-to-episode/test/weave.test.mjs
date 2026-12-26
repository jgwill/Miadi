import assert from "node:assert/strict"
import { mkdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import test from "node:test"

import { parse } from "yaml"

import {
  CompositionWeaveError,
  deriveEpisodeSlug,
  weaveComposition,
} from "../dist/index.js"

import { editorManifest, makeComposition, makeRoots } from "./fixtures.mjs"
import { makeHost } from "../../inquiry-weave/test/universes.mjs"

async function setup(slug = "ep250-routing-ep255-ep256", overrides = {}) {
  const roots = await makeRoots()
  const dir = await makeComposition(roots.compositionsRoot, slug, editorManifest(slug, overrides))
  return { ...roots, dir }
}

const baseOptions = (roots) => ({
  compositionDir: roots.dir,
  chronicleRoot: roots.chronicleRoot,
  inquiryRoot: roots.compositionsRoot,
  repo: "miadisabelle/gmtermux",
  env: {},
})

test("refuses to invent an episode number from a slug", async () => {
  const roots = await setup()

  await assert.rejects(
    () => weaveComposition(baseOptions(roots)),
    (error) => {
      assert.ok(error instanceof CompositionWeaveError)
      assert.match(error.message, /evidence, not authorization/)
      assert.match(error.message, /suggests episode 250/)
      return true
    },
  )
})

test("creates an episode vessel and relates both sides", async () => {
  const roots = await setup()

  const result = await weaveComposition({
    ...baseOptions(roots),
    number: 250,
    issue: "miadisabelle/gmtermux#31",
  })

  assert.equal(result.episodeCreated, true)
  assert.equal(result.episode.number, 250)
  assert.match(result.episode.name, /-episode-250-routing-ep255-ep256$/)

  // Artefact side: .weave.yaml beside the composition.
  const artefactWeave = parse(await readFile(join(roots.dir, ".weave.yaml"), "utf8"))
  assert.equal(artefactWeave.weave, 1)
  assert.equal(artefactWeave.artefact, "ep250-routing-ep255-ep256")
  assert.equal(artefactWeave.issue, "miadisabelle/gmtermux#31")
  assert.equal(artefactWeave.episodes[0].number, 250)

  // Episode side: inquiry/weave.yaml inside the vessel.
  const episodeWeave = parse(
    await readFile(join(result.episode.dir, "inquiry", "weave.yaml"), "utf8"),
  )
  assert.equal(episodeWeave.weave, 1)
  assert.equal(episodeWeave.episode.number, 250)
  assert.equal(episodeWeave.inquiries[0].artefact, "ep250-routing-ep255-ep256")
})

test("never bumps the weave version — every existing reader must still parse it", async () => {
  const roots = await setup()
  const result = await weaveComposition({ ...baseOptions(roots), number: 250 })

  const artefactWeave = parse(await readFile(join(roots.dir, ".weave.yaml"), "utf8"))
  const episodeWeave = parse(
    await readFile(join(result.episode.dir, "inquiry", "weave.yaml"), "utf8"),
  )

  assert.equal(artefactWeave.weave, 1)
  assert.equal(episodeWeave.weave, 1)
  assert.equal(artefactWeave.source_composition, undefined, "provenance belongs in episode.yaml")
})

test("writes composition provenance into episode.yaml, marked non-canonical", async () => {
  const roots = await setup("ep097-ceremony-agent-skills", {
    branchOf: "ep090-networking-ceremony",
    relatedEpisodes: ["ep122-chronicle-runtime"],
    key: "A minor",
    bpm: 96,
    bpmDetected: true,
  })

  const result = await weaveComposition({ ...baseOptions(roots), number: 97 })
  const manifest = parse(await readFile(join(result.episode.dir, "episode.yaml"), "utf8"))

  assert.equal(manifest.source_composition.path, roots.dir)
  assert.equal(manifest.source_composition.manifest, "composition.json")
  assert.equal(manifest.source_composition.source_manifest_sha256, result.composition.manifestSha256)
  assert.equal(manifest.projection.contract, "miadi.artifact-ref.v1")
  assert.equal(manifest.projection.canonical, false)
  assert.match(manifest.projection.episode_id, /^chronicle:\d{4}-\d{2}-\d{2}-episode-097-/)

  assert.equal(manifest.lineage.branch_of.slug, "ep090-networking-ceremony")
  assert.equal(manifest.lineage.relates_to[0].slug, "ep122-chronicle-runtime")
  assert.equal(manifest.composition_musical.key, "A minor")
  assert.equal(manifest.composition_musical.bpm_detected, true)

  // The scaffold's own fields survive untouched.
  assert.equal(manifest.episode, 97)
  assert.equal(manifest.series, "miadi-chronicle")
})

test("keeps a hand-authored lineage rather than overwriting it", async () => {
  const roots = await setup("ep097-ceremony", { branchOf: "ep090-networking-ceremony" })
  const first = await weaveComposition({ ...baseOptions(roots), number: 97 })

  const { writeFile } = await import("node:fs/promises")
  const manifestPath = join(first.episode.dir, "episode.yaml")
  const manifest = parse(await readFile(manifestPath, "utf8"))
  manifest.lineage = { branch_of: { episode: 90, relation: "authored by a human" } }
  await writeFile(manifestPath, (await import("yaml")).stringify(manifest), "utf8")

  const second = await weaveComposition({ ...baseOptions(roots), number: 97 })
  const after = parse(await readFile(manifestPath, "utf8"))

  assert.equal(after.lineage.branch_of.episode, 90)
  assert.equal(after.lineage.branch_of.relation, "authored by a human")
  assert.ok(second.diagnostics.some((note) => note.includes("authored value was kept")))
})

test("relates to an existing episode instead of creating a second vessel", async () => {
  const roots = await setup()
  const first = await weaveComposition({ ...baseOptions(roots), number: 250 })
  const second = await weaveComposition({ ...baseOptions(roots), number: 250 })

  assert.equal(first.episodeCreated, true)
  assert.equal(second.episodeCreated, false)
  assert.equal(first.episode.dir, second.episode.dir)
  assert.ok(second.diagnostics.some((note) => note.includes("already exists")))
})

test("a dry run computes the projection and writes nothing", async () => {
  const roots = await setup()

  const result = await weaveComposition({ ...baseOptions(roots), number: 250, dryRun: true })

  assert.equal(result.dryRun, true)
  assert.equal(result.relation, undefined)
  assert.equal(result.overlay.projection.canonical, false)
  await assert.rejects(() => readFile(join(roots.dir, ".weave.yaml"), "utf8"))
  await assert.rejects(() => readFile(join(result.episode.dir, "episode.yaml"), "utf8"))
})

test("refuses an unsafe composition unless explicitly forced", async () => {
  const roots = await makeRoots()
  const dir = await makeComposition(roots.compositionsRoot, "ep300-broken", ["not", "an", "object"])
  const options = {
    compositionDir: dir,
    chronicleRoot: roots.chronicleRoot,
    inquiryRoot: roots.compositionsRoot,
    repo: "miadisabelle/gmtermux",
    env: {},
    number: 300,
  }

  await assert.rejects(() => weaveComposition(options), /unsafe-or-ambiguous/)

  const forced = await weaveComposition({ ...options, force: true })
  assert.equal(forced.assessment.classification, "unsafe-or-ambiguous")
})

test("derives an episode slug without repeating the episode number", () => {
  assert.equal(deriveEpisodeSlug("ep250-routing-ep255-ep256"), "routing-ep255-ep256")
  assert.equal(deriveEpisodeSlug("ep097-ceremony-agent-skills"), "ceremony-agent-skills")
  assert.equal(deriveEpisodeSlug("111-pi-coding-agent-ilex-mut4ep099-075"), "pi-coding-agent-ilex-mut4ep099-075")
  assert.equal(deriveEpisodeSlug("guillaume-journal-personnel"), "guillaume-journal-personnel")
})

test("relating to a manifest-less folder seeds its identity, not provenance alone", async () => {
  const roots = await setup()
  // A folder born by hand: it resolves by number and carries no episode.yaml.
  const orphan = join(roots.chronicleRoot, "2026-06-19-episode-067-renaud-meeting")
  await mkdir(orphan, { recursive: true })

  const result = await weaveComposition({ ...baseOptions(roots), number: 67 })

  assert.equal(result.episodeCreated, false)
  assert.equal(result.episode.dir, orphan)
  const manifest = parse(await readFile(join(orphan, "episode.yaml"), "utf8"))
  // Without identity the manifest is unreadable by the wheel and /chronicle,
  // while still counting as "has a manifest" everywhere that only checks presence.
  assert.equal(manifest.episode, 67)
  assert.equal(manifest.slug, "renaud-meeting")
  assert.equal(manifest.date, "2026-06-19")
  assert.equal(manifest.series, "miadi-chronicle")
  assert.equal(manifest.status, "vessel")
  assert.ok(manifest.source_composition)
})

test("an authored manifest keeps every field it already carried", async () => {
  const roots = await setup()
  const first = await weaveComposition({ ...baseOptions(roots), number: 250 })
  const manifestPath = join(first.episode.dir, "episode.yaml")
  const before = parse(await readFile(manifestPath, "utf8"))

  await weaveComposition({ ...baseOptions(roots), number: 250 })

  const after = parse(await readFile(manifestPath, "utf8"))
  assert.equal(after.episode, before.episode)
  assert.equal(after.title, before.title)
  assert.equal(after.status, before.status)
})

test("every key it does not own is left exactly as written: quotes, comments and order survive the weave", async () => {
  const roots = await setup("ep097-ceremony")
  const first = await weaveComposition({ ...baseOptions(roots), number: 97 })
  const { writeFile } = await import("node:fs/promises")
  const manifestPath = join(first.episode.dir, "episode.yaml")
  const before = await readFile(manifestPath, "utf8")
  // An authored block the weave must not touch, written the way the chronicle writes it.
  const authored = [
    "# Written by hand; the weave must keep this line.",
    "rispecs:",
    "  - ref: 'rise://jgwill/episodes/miadi-chronicle/x/rispecs/y'",
    "    commit: 'c2d8f717'",
    "    added: '2026-10-31T07:59:41.823Z'",
    "",
  ].join("\n")
  await writeFile(manifestPath, before + authored, "utf8")

  await weaveComposition({ ...baseOptions(roots), number: 97 })
  const after = await readFile(manifestPath, "utf8")

  assert.ok(after.includes(authored.trimEnd()), "the authored block is byte-for-byte the same, quotes and comment included")
  const keys = (text) => text.split("\n").filter((line) => /^[a-z_]+:/.test(line)).map((line) => line.split(":")[0])
  assert.deepEqual(keys(after), keys(before + authored), "no key moved")
  const reread = parse(after)
  assert.equal(typeof reread.rispecs[0].added, "string")
  assert.equal(reread.source_composition.manifest, "composition.json")
})

test("with several universes, a composition enters the one that was named, and none when none was", async (t) => {
  const roots = await setup()
  const host = await makeHost(t)
  const { chronicleRoot: _named, ...options } = baseOptions(roots)
  const weave = (over) => weaveComposition({ ...options, env: host.env, number: 1, issue: "miadisabelle/gmtermux#31", ...over })
  await assert.rejects(() => weave({}), { name: "UniverseError", code: "universe_not_named" })
  const { episode } = await weave({ universe: "harbour-test", series: "lamps" })
  assert.equal(episode.dir, join(host.harbour, "lamps", episode.name))
  assert.equal(parse(await readFile(join(episode.dir, "episode.yaml"), "utf8")).series, "lamps")
})
