import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { attachEpisodeCapability, EpisodeServiceError, listEpisodeCapabilities, mintEpisode } from "../dist/index.js"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const MAPPER = "miadi-capability:jgwill/Miadi/package/@miadi/relational-git-repository-mapper"
const NODE = "capability:package-miadi-relational-git-repository-mapper"

async function setup(t) {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = { chronicleRoot: repos.chronicleRoot, inquiryRoot: join(repos.base, "inquiry-root"), wheelUrl: wheel.url, now: () => new Date("2026-11-01T15:00:00Z") }
  return { repos, wheel, ctx }
}

const manifestOf = async (dir) => parse(await readFile(join(dir, "episode.yaml"), "utf8"))

test("an episode holds a capability it revised: the entry per version with its evidence, the registry's node, one edge, landed", async (t) => {
  const { repos, wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "registry", goal: "g", references: ["jgwill/Miadi#901"], number: 568 })

  const first = await attachEpisodeCapability(ctx, "568", { capability: `miadi-capability://jgwill/Miadi/package/@miadi/relational-git-repository-mapper`, relation: "revises", version: "0.5.0", evidence: ["jgwill/Miadi#901", "jgwill/Miadi@df8d3006"] })
  assert.deepEqual(first.entry, { capability: MAPPER, relation: "revises", version: "0.5.0", evidence: ["jgwill/Miadi#901", "jgwill/Miadi@df8d3006"], added: "2026-11-01T15:00:00.000Z" })
  assert.equal(first.ok, true)
  const node = wheel.store.nodes.get(NODE)
  assert.deepEqual([node.type, node.metadata.kind, node.metadata.address, node.metadata.capability_kind, node.metadata.name], ["knowledge", "capability", MAPPER, "package", "@miadi/relational-git-repository-mapper"])
  assert.equal(node.direction, undefined, "a capability carries no direction of its own")
  const edges = () => wheel.store.edges.filter((e) => e.to_id === NODE)
  assert.equal(edges().length, 1)
  assert.equal(edges()[0].relationship_type, "revises")
  assert.equal(edges()[0].description, "Episode 568 revises @miadi/relational-git-repository-mapper 0.5.0.")

  // A second release is a second entry, on the same edge.
  const second = await attachEpisodeCapability(ctx, "568", { capability: MAPPER, relation: "revises", version: "0.5.1", evidence: ["jgwill/Miadi#902"] })
  assert.equal(second.wheel.edge.state, "already-present")
  assert.equal(edges().length, 1)
  assert.deepEqual((await manifestOf(ep.identity.dir)).capabilities.map((c) => [c.version, c.evidence]), [["0.5.0", ["jgwill/Miadi#901", "jgwill/Miadi@df8d3006"]], ["0.5.1", ["jgwill/Miadi#902"]]])

  // Repeating adds only the evidence it lacks, and keeps the relation recorded.
  const again = await attachEpisodeCapability(ctx, "568", { capability: MAPPER, relation: "uses", version: "0.5.1", evidence: ["jgwill/Miadi#902", "npm:@miadi/relational-git-repository-mapper@0.5.1"] })
  assert.deepEqual(again.manifest.filled, ["evidence"])
  assert.equal(again.entry.relation, "revises")
  assert.match(again.relationNote, /kept 'revises'/)
  assert.deepEqual(again.entry.evidence, ["jgwill/Miadi#902", "npm:@miadi/relational-git-repository-mapper@0.5.1"])
  const unchanged = await attachEpisodeCapability(ctx, "568", { capability: MAPPER, version: "0.5.1" })
  assert.equal(unchanged.manifest.wrote, false)

  // Landed: the manifest is committed in the chronicle.
  const log = git(repos.chronicleRoot, "log", "--format=%s", "-3")
  assert.match(log, /ep568: revises @miadi\/relational-git-repository-mapper 0\.5\.1/)

  const { capabilities } = await listEpisodeCapabilities(ctx, "ep568")
  assert.deepEqual(capabilities.map((c) => `${c.relation} ${c.version}`), ["revises 0.5.0", "revises 0.5.1"])
})

test("the door refuses what is not a holding, and a dry run writes nothing", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "registry", goal: "g", references: ["jgwill/Miadi#901"], number: 569 })
  for (const input of [
    { capability: "rise://jgwill/Miadi/x" },
    { capability: MAPPER, relation: "invents" },
    { capability: MAPPER, version: "not a version" },
    { capability: MAPPER, evidence: ["two words"] },
  ]) {
    await assert.rejects(attachEpisodeCapability(ctx, "569", input), (e) => e instanceof EpisodeServiceError && e.code === "invalid_field", JSON.stringify(input))
  }
  const dry = await attachEpisodeCapability(ctx, "569", { capability: "miadi-capability:jgwill/medicine-wheel/skill/fire-keeper-check", dryRun: true })
  assert.deepEqual([dry.dryRun, dry.manifest.wrote, dry.entry.relation, dry.wheel.node.state, dry.wheel.edge.state], [true, false, "uses", "skipped", "skipped"])
  assert.equal((await manifestOf(ep.identity.dir)).capabilities, undefined)
  assert.equal(wheel.store.nodes.has("capability:skill-fire-keeper-check"), false)
})
