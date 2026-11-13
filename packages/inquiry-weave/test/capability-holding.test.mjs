import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { amendEpisodeCapability, attachEpisodeCapability, EpisodeServiceError, listEpisodeCapabilities, mintEpisode, removeEpisodeCapability } from "../dist/index.js"
import { writeFile } from "node:fs/promises"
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
  assert.equal(node.direction, "west", "a capability is west, what executes and is offered")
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

test("a correction removes a holding, and the edge goes only when no holding of the capability remains", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "registry", goal: "g", references: ["jgwill/Miadi#901"], number: 570 })
  await attachEpisodeCapability(ctx, "570", { capability: MAPPER, relation: "revises", version: "0.5.0", evidence: ["jgwill/Miadi#901"] })
  await attachEpisodeCapability(ctx, "570", { capability: MAPPER, relation: "revises", version: "0.5.1", evidence: ["jgwill/Miadi#902"] })
  const edges = () => wheel.store.edges.filter((e) => e.to_id === NODE)

  const one = await removeEpisodeCapability(ctx, "570", { capability: MAPPER, version: "0.5.0" })
  assert.deepEqual([one.manifest.removed.map((e) => e.version), one.manifest.remaining.map((e) => e.version), one.wheel.state], [["0.5.0"], ["0.5.1"], "matching"])
  assert.equal(edges().length, 1, "another version still holds it")

  const all = await removeEpisodeCapability(ctx, "570", { capability: MAPPER })
  assert.deepEqual([all.manifest.removed.map((e) => e.version), all.wheel.state, all.ok], [["0.5.1"], "deleted", true])
  assert.equal(edges().length, 0)
  assert.equal(wheel.store.nodes.has(NODE), true, "the capability node stays: other episodes hold it")
  assert.deepEqual((await manifestOf(ep.identity.dir)).capabilities, [])

  const again = await removeEpisodeCapability(ctx, "570", { capability: MAPPER })
  assert.deepEqual([again.manifest.wrote, again.wheel.state], [false, "absent"])
})

test("removing what a hand edit already took out of the manifest clears the edge it left (Episode 568's mcp)", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "registry", goal: "g", references: ["jgwill/Miadi#901"], number: 571 })
  const MCP = "miadi-capability:jgwill/medicine-wheel/package/@medicine-wheel/mcp"
  await attachEpisodeCapability(ctx, "571", { capability: MCP, relation: "revises", version: "4.27.4" })
  // the entry is taken out of episode.yaml by hand; the edge stays on the wheel
  const manifest = await manifestOf(ep.identity.dir)
  delete manifest.capabilities
  const { stringify } = await import("yaml")
  await writeFile(join(ep.identity.dir, "episode.yaml"), stringify(manifest))
  assert.equal(wheel.store.edges.filter((e) => e.to_id === "capability:package-medicine-wheel-mcp").length, 1)

  const dry = await removeEpisodeCapability(ctx, "571", { capability: MCP, dryRun: true })
  assert.deepEqual([dry.manifest.removed, dry.wheel.state], [[], "skipped"])
  const cleared = await removeEpisodeCapability(ctx, "571", { capability: `miadi-capability://jgwill/medicine-wheel/package/@medicine-wheel/mcp` })
  assert.deepEqual([cleared.manifest.wrote, cleared.wheel.state, cleared.landing, cleared.ok], [false, "deleted", undefined, true])
  assert.equal(wheel.store.edges.filter((e) => e.to_id === "capability:package-medicine-wheel-mcp").length, 0)
})

test("a correction amends one holding's relation and evidence, and the edge takes the first holding's relation", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "registry", goal: "g", references: ["jgwill/Miadi#901"], number: 572 })
  await attachEpisodeCapability(ctx, "572", { capability: MAPPER, relation: "uses", version: "0.5.0", evidence: ["jgwill/Miadi@0f17ff0"] })
  const amended = await amendEpisodeCapability(ctx, "572", { capability: MAPPER, version: "0.5.0", relation: "revises", evidence: ["jgwill/Miadi#901"] })
  assert.deepEqual([amended.manifest.changed, amended.manifest.entry.relation, amended.manifest.entry.evidence, amended.wheel.state], [["relation", "evidence"], "revises", ["jgwill/Miadi#901"], "amended"])
  const edge = wheel.store.edges.find((e) => e.to_id === NODE)
  assert.deepEqual([edge.relationship_type, edge.description], ["revises", "Episode 572 revises @miadi/relational-git-repository-mapper 0.5.0."])
  assert.deepEqual((await manifestOf(ep.identity.dir)).capabilities[0].evidence, ["jgwill/Miadi#901"])
  const same = await amendEpisodeCapability(ctx, "572", { capability: MAPPER, version: "0.5.0", relation: "revises" })
  assert.deepEqual([same.manifest.wrote, same.wheel.state], [false, "matching"])
  await assert.rejects(amendEpisodeCapability(ctx, "572", { capability: MAPPER, version: "9.9.9", relation: "uses" }), (e) => e instanceof EpisodeServiceError && e.code === "invalid_field")
})


test("miadi-chronicle:<N>/capabilities names what an episode holds, and resolves to the room when it holds any", async (t) => {
  const { parseMiadiChronicleUri } = await import("../dist/references.js")
  const { resolveArtifactTarget } = await import("../dist/chronicle-terminal.js")
  const parsed = parseMiadiChronicleUri("miadi-chronicle://568/capabilities")
  assert.deepEqual([parsed.artifact, parsed.episodeSegments], ["capabilities", ["568"]])

  const { ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "registry", goal: "g", references: ["jgwill/Miadi#901"], number: 573 })
  assert.equal(await resolveArtifactTarget("capabilities", ep.identity.dir), null, "an episode holding none has no such list")
  await attachEpisodeCapability(ctx, "573", { capability: MAPPER, relation: "uses", version: "0.5.1" })
  assert.deepEqual(await resolveArtifactTarget("capabilities", ep.identity.dir), { kind: "capabilities", path: join(ep.identity.dir, "episode.yaml") })
})

test("a capability node made before it had a direction is given west the next time an episode holds it", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel({ nodes: [{ id: NODE, type: "knowledge", name: "Capability — package mapper", metadata: { kind: "capability" } }] })
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = { chronicleRoot: repos.chronicleRoot, inquiryRoot: join(repos.base, "inquiry-root"), wheelUrl: wheel.url, now: () => new Date("2026-11-11T15:00:00Z") }
  await mintEpisode(ctx, { title: "registry", goal: "g", references: ["jgwill/Miadi#901"], number: 574 })
  const dry = await attachEpisodeCapability(ctx, "574", { capability: MAPPER, relation: "uses", version: "0.6.1", dryRun: true })
  assert.equal(dry.wheel.node.state, "skipped")
  assert.equal(wheel.store.nodes.get(NODE).direction, undefined)
  const held = await attachEpisodeCapability(ctx, "574", { capability: MAPPER, relation: "uses", version: "0.6.1" })
  assert.equal(held.wheel.node.state, "refreshed")
  assert.equal(wheel.store.nodes.get(NODE).direction, "west")
  const again = await attachEpisodeCapability(ctx, "574", { capability: MAPPER, relation: "uses", version: "0.6.2" })
  assert.equal(again.wheel.node.state, "already-present")
})

