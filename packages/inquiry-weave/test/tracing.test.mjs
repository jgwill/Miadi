import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { attachEpisodeTracing, EpisodeServiceError, listEpisodeTracing, mintEpisode } from "../dist/index.js"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const TRACE = "94e83f1094c14cc1aeaf3d3b2d94e120"
const PROMPT = "miadi-ep120-fork-voice-layer-ingestion-261009"
const UI = `https://cloud.langfuse.com/project/cmkgk10zy009tad077uc42ixf/traces/${TRACE}`
const REFS = ["jgwill/Miadi#769"]

async function setup(t, wheelOptions = {}) {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel(wheelOptions)
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = {
    chronicleRoot: repos.chronicleRoot,
    inquiryRoot: join(repos.base, "inquiry-root"),
    wheelUrl: wheel.url,
    now: () => new Date("2026-10-10T21:00:00Z"),
  }
  return { repos, wheel, ctx }
}

const manifestOf = async (dir) => parse(await readFile(join(dir, "episode.yaml"), "utf8"))

test("a trace enters an episode by reference: manifest entry by domain and resource, node with the provider, edge, landed", async (t) => {
  const { repos, wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "traced", goal: "g", references: REFS, number: 120 })
  assert.equal(ep.ok, true)

  const result = await attachEpisodeTracing(ctx, "ep120", {
    reference: `miadi-tracing:ceremony/trace/${TRACE}`,
    name: "Miadi Episode 120 | branching, marks, Jev, voice-layer research",
    session: "miadi-chronicle-documentation",
    ui_url: UI,
  })
  assert.deepEqual(result.entry, {
    domain: "ceremony",
    resource: "trace",
    id: TRACE,
    name: "Miadi Episode 120 | branching, marks, Jev, voice-layer research",
    session: "miadi-chronicle-documentation",
    relation: "is-traced-in",
    added: "2026-10-10T21:00:00.000Z",
  })
  const manifest = await manifestOf(ep.identity.dir)
  assert.deepEqual(manifest.tracing, [result.entry])
  const written = JSON.stringify(manifest)
  assert.equal(written.includes("langfuse"), false, "the manifest names no provider")
  assert.equal(written.includes("cmkgk10zy009tad077uc42ixf"), false, "the manifest names no project")
  const node = wheel.store.nodes.get(`tracing:ceremony/trace/${TRACE}`)
  assert.equal(node.type, "knowledge")
  assert.equal(node.metadata.kind, "tracing_resource")
  assert.equal(node.metadata.provider, "langfuse")
  assert.equal(node.metadata.domain, "ceremony")
  assert.equal(node.metadata.ui_url, UI)
  const edge = wheel.store.edges.find((e) => e.to_id === `tracing:ceremony/trace/${TRACE}`)
  assert.equal(edge.from_id, `chronicle:${ep.identity.name}`)
  assert.equal(edge.relationship_type, "is-traced-in")
  assert.deepEqual([result.wheel.node.state, result.wheel.edge.state], ["created", "created"])
  assert.equal(result.ok, true)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /ep120: trace Miadi Episode 120[\s\S]*miadi-tracing:ceremony\/trace\//)

  const reader = await listEpisodeTracing(ctx, "ep120")
  assert.equal(reader.tracing[0].ui_url, undefined, "a reader is not handed the provider's page")
  assert.equal(reader.provider, "langfuse")
  const writer = await listEpisodeTracing(ctx, "ep120", { includeLinks: true })
  assert.equal(writer.tracing[0].ui_url, UI)
})

test("a prompt enters by fields with its version and label; its default relation is is-prompted-by and a creative prompt may say generates-with", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "prompted", goal: "g", references: REFS, number: 121 })
  const prompt = await attachEpisodeTracing(ctx, "ep121", { domain: "ceremony", resource: "prompt", id: PROMPT, version: "2", label: "draft" })
  assert.deepEqual(prompt.entry, { domain: "ceremony", resource: "prompt", id: PROMPT, version: 2, label: "draft", relation: "is-prompted-by", added: "2026-10-10T21:00:00.000Z" })
  assert.equal(wheel.store.nodes.get(`tracing:ceremony/prompt/${PROMPT}`).metadata.address, `miadi-tracing:ceremony/prompt/${PROMPT}`, "the node's address never pins a version (F10)")

  const story = await attachEpisodeTracing(ctx, "ep121", {
    domain: "creative",
    resource: "prompt",
    id: "miadiStory-nfff-NarrativeBeatGalaxy",
    relation: "generates-with",
    backstage: ["miadi-chronicle://120", `miadi-tracing:ceremony/trace/${TRACE}`],
  })
  assert.equal(story.entry.relation, "generates-with")
  assert.deepEqual(story.entry.backstage, ["miadi-chronicle://120", `miadi-tracing:ceremony/trace/${TRACE}`])
  assert.equal(wheel.store.edges.find((e) => e.to_id === "tracing:creative/prompt/miadiStory-nfff-NarrativeBeatGalaxy").relationship_type, "generates-with")
  assert.equal((await manifestOf(ep.identity.dir)).tracing.length, 2)

  const again = await attachEpisodeTracing(ctx, "ep121", { reference: `miadi-tracing:ceremony/prompt/${PROMPT}@2`, relation: "is-assessed-against" })
  assert.equal(again.manifest.wrote, false)
  assert.equal(again.entry.relation, "is-prompted-by")
  assert.match(again.relationNote, /kept 'is-prompted-by'/)
})

test("a held prompt moves to a newer pinned version and drops the older version's label, and never moves back", async (t) => {
  const { ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "revised", goal: "g", references: REFS, number: 122 })
  await attachEpisodeTracing(ctx, "ep122", { domain: "ceremony", resource: "prompt", id: PROMPT, version: "2", label: "draft" })

  const revised = await attachEpisodeTracing(ctx, "ep122", { reference: `miadi-tracing:ceremony/prompt/${PROMPT}@3` })
  assert.deepEqual(revised.manifest.advanced, { from: 2, to: 3 })
  assert.equal(revised.manifest.wrote, true)
  let held = (await manifestOf(ep.identity.dir)).tracing
  assert.equal(held.length, 1)
  assert.equal(held[0].version, 3)
  assert.equal(held[0].label, undefined, "draft named version 2")
  assert.equal(held[0].added, "2026-10-10T21:00:00.000Z")

  const older = await attachEpisodeTracing(ctx, "ep122", { reference: `miadi-tracing:ceremony/prompt/${PROMPT}@2` })
  assert.equal(older.manifest.wrote, false)
  assert.equal(older.manifest.advanced, undefined)
  held = (await manifestOf(ep.identity.dir)).tracing
  assert.equal(held[0].version, 3)
})

test("a metric is assessed against by default, and the earlier is-scored-by is written as is-assessed-against", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "assessed", goal: "g", references: REFS, number: 123 })
  const metric = await attachEpisodeTracing(ctx, "ep123", { domain: "eng", resource: "score-config", id: "faithfulness" })
  assert.equal(metric.entry.relation, "is-assessed-against")
  const judge = await attachEpisodeTracing(ctx, "ep123", { domain: "eng", resource: "prompt", id: "judge-faithfulness", relation: "is-scored-by" })
  assert.equal(judge.entry.relation, "is-assessed-against")
  assert.equal(wheel.store.edges.find((e) => e.to_id === "tracing:eng/prompt/judge-faithfulness").relationship_type, "is-assessed-against")
  assert.equal((await manifestOf(ep.identity.dir)).tracing.find((e) => e.id === "judge-faithfulness").relation, "is-assessed-against")
})

test("a decision instance is held by its address, as a record the episode is traced in (jgwill/Miadi#1147)", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "decided", goal: "g", references: REFS, number: 124 })
  const held = await attachEpisodeTracing(ctx, "ep124", { reference: "miadi-tracing://eng/decision/isd-20261130134149626" })
  assert.deepEqual([held.entry.domain, held.entry.resource, held.entry.id, held.entry.relation], ["eng", "decision", "isd-20261130134149626", "is-traced-in"])
  const node = wheel.store.nodes.get("tracing:eng/decision/isd-20261130134149626")
  assert.match(node.name, /^Decision — /)
  assert.equal(node.metadata.address, "miadi-tracing:eng/decision/isd-20261130134149626")
  assert.equal((await manifestOf(ep.identity.dir)).tracing[0].resource, "decision")
})

test("a resource outside the vocabulary is refused before anything is touched", async (t) => {
  const { wheel, ctx } = await setup(t)
  await mintEpisode(ctx, { title: "no", goal: "g", references: REFS, number: 3 })
  for (const input of [
    { reference: `miadi-tracing:langfuse/trace/${TRACE}` },
    { domain: "ceremony", resource: "observation", id: TRACE },
    { domain: "ceremony", resource: "trace", id: "has space" },
    { domain: "ceremony", resource: "trace", id: TRACE, ui_url: "http://plain" },
  ]) {
    await assert.rejects(
      attachEpisodeTracing(ctx, "ep3", input),
      (error) => error instanceof EpisodeServiceError && error.code === "invalid_tracing",
      JSON.stringify(input),
    )
  }
  await assert.rejects(
    attachEpisodeTracing(ctx, "ep3", { domain: "ceremony", resource: "trace", id: TRACE, relation: "Not Kebab" }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_field",
  )
  assert.equal(wheel.store.nodes.size, 1, "only the episode's own node")
})
