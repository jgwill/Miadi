import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { attachEpisodePrototype, EpisodeServiceError, listEpisodePrototypes, mintEpisode } from "../dist/index.js"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const SLUG = "miadi-factory-interface-analysis"
const URL = "https://miadi-factory-interface-analysis.vercel.app/"
const EDITOR = "https://v0.app/jgwills-projects/chat/miadi-factory-interface-analysis-g6dimPe7PBM"
const REFS = ["jgwill/Miadi#757"]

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
    now: () => new Date("2026-10-10T20:00:00Z"),
  }
  return { repos, wheel, ctx }
}

const manifestOf = async (dir) => parse(await readFile(join(dir, "episode.yaml"), "utf8"))

test("a prototype enters an episode: manifest entry without the editing address, node holding it, edge, landed", async (t) => {
  const { repos, wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "editor", goal: "g", references: REFS, number: 120 })
  assert.equal(ep.ok, true)

  const result = await attachEpisodePrototype(ctx, "ep120", {
    prototype: `miadi-prototype:${SLUG}`,
    url: URL,
    title: "Miadi Factory Interface Analysis",
    editor: EDITOR,
    made_with: "v0",
    source: "jgwill/Miadi:packages/ep120-factory-interface-analysis/app",
    commit: "8716774d",
    issue: "jgwill/Miadi#757",
    reads: ["miadi-tracing:ceremony/trace/94e83f1094c14cc1aeaf3d3b2d94e120", "jgwill/Miadi#754"],
  })
  assert.deepEqual(result.entry, {
    id: SLUG,
    title: "Miadi Factory Interface Analysis",
    url: URL,
    made_with: "v0",
    source: "jgwill/Miadi:packages/ep120-factory-interface-analysis/app",
    commit: "8716774d",
    issue: "jgwill/Miadi#757",
    relation: "is-prototyped-in",
    reads: ["miadi-tracing:ceremony/trace/94e83f1094c14cc1aeaf3d3b2d94e120", "jgwill/Miadi#754"],
    added: "2026-10-10T20:00:00.000Z",
  })
  const manifest = await manifestOf(ep.identity.dir)
  assert.deepEqual(manifest.prototypes, [result.entry])
  assert.equal(JSON.stringify(manifest).includes("v0.app"), false, "the editing address never reaches the manifest")
  const node = wheel.store.nodes.get(`prototype:${SLUG}`)
  assert.equal(node.type, "knowledge")
  assert.equal(node.metadata.kind, "miadi_prototype")
  assert.equal(node.metadata.public_url, URL)
  assert.equal(node.metadata.editor_url, EDITOR)
  const edge = wheel.store.edges.find((e) => e.to_id === `prototype:${SLUG}`)
  assert.equal(edge.from_id, `chronicle:${ep.identity.name}`)
  assert.equal(edge.relationship_type, "is-prototyped-in")
  assert.deepEqual([result.wheel.node.state, result.wheel.edge.state], ["created", "created"])
  assert.equal(result.ok, true)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /ep120: prototype Miadi Factory Interface Analysis[\s\S]*Ref: jgwill\/Miadi#757/)

  const reader = await listEpisodePrototypes(ctx, "ep120")
  assert.equal(reader.prototypes[0].editor, undefined, "a reader is not handed the editing address")
  const writer = await listEpisodePrototypes(ctx, "ep120", { includeEditor: true })
  assert.equal(writer.prototypes[0].editor, EDITOR)

  const again = await attachEpisodePrototype(ctx, "ep120", { prototype: SLUG, url: URL, relation: "demonstrates" })
  assert.equal(again.manifest.created, false)
  assert.equal(again.manifest.wrote, false)
  assert.equal(again.entry.relation, "is-prototyped-in")
  assert.match(again.relationNote, /kept 'is-prototyped-in'/)
  assert.deepEqual([again.wheel.node.state, again.wheel.edge.state], ["already-present", "already-present"])
  assert.equal(wheel.store.edges.filter((e) => e.to_id === `prototype:${SLUG}`).length, 1)
})

test("an editing address given later is added to a node that lacks one, and nothing else on it changes", async (t) => {
  const { wheel, ctx } = await setup(t)
  await mintEpisode(ctx, { title: "later", goal: "g", references: REFS, number: 121 })
  await attachEpisodePrototype(ctx, "ep121", { prototype: SLUG, url: URL })
  assert.equal(wheel.store.nodes.get(`prototype:${SLUG}`).metadata.editor_url, undefined)
  const result = await attachEpisodePrototype(ctx, "ep121", { prototype: SLUG, url: URL, editor: EDITOR })
  assert.equal(result.wheel.node.state, "refreshed")
  assert.equal(wheel.store.nodes.get(`prototype:${SLUG}`).metadata.editor_url, EDITOR)
  assert.equal(result.manifest.wrote, false)
})

test("a prototype without an https address, or with a bad slug, is refused before anything is touched", async (t) => {
  const { wheel, ctx } = await setup(t)
  await mintEpisode(ctx, { title: "no", goal: "g", references: REFS, number: 3 })
  await assert.rejects(
    attachEpisodePrototype(ctx, "ep3", { prototype: SLUG, url: "http://insecure.example/" }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_prototype",
  )
  await assert.rejects(
    attachEpisodePrototype(ctx, "ep3", { prototype: "../x", url: URL }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_prototype",
  )
  for (const editor of ["ftp://x", "ssh://mia:secret@gaia/workspace", "https://mia:secret@v0.app/chat/x", "gaia:/workspace/x", "mia@gaia://x", "not an address"]) {
    await assert.rejects(
      attachEpisodePrototype(ctx, "ep3", { prototype: SLUG, url: URL, editor }),
      (error) => error instanceof EpisodeServiceError && error.code === "invalid_prototype",
      editor,
    )
  }
  assert.equal(wheel.store.nodes.has(`prototype:${SLUG}`), false)
})

test("an editing address may be a checkout reached by ssh, or an http editor", async (t) => {
  const { wheel, ctx } = await setup(t)
  await mintEpisode(ctx, { title: "ssh", goal: "g", references: REFS, number: 4 })
  const cases = [
    ["scp-form", "mia@gaia:/workspace/repos/miadisabelle/asterion", "mia@gaia:/workspace/repos/miadisabelle/asterion"],
    ["git-form", "git@github.com:miadisabelle/asterion.git", "git@github.com:miadisabelle/asterion.git"],
    ["ssh-url", "ssh://mia@gaia.tail3b11eb.ts.net:22/workspace/repos/miadisabelle/asterion", "ssh://mia@gaia.tail3b11eb.ts.net:22/workspace/repos/miadisabelle/asterion"],
    ["http-editor", "http://gaia:3335/ncp/desk/ep4", "http://gaia:3335/ncp/desk/ep4"],
  ]
  for (const [slug, editor, kept] of cases) {
    const result = await attachEpisodePrototype(ctx, "ep4", { prototype: slug, url: `https://${slug}.vercel.app/`, editor: `  ${editor} ` })
    assert.equal(result.ok, true, slug)
    assert.equal(wheel.store.nodes.get(`prototype:${slug}`).metadata.editor_url, kept, slug)
    assert.equal(JSON.stringify(await manifestOf(result.identity.dir)).includes(kept), false, `${slug}: the editing address never reaches the manifest`)
  }
  const writer = await listEpisodePrototypes(ctx, "ep4", { includeEditor: true })
  assert.equal(writer.prototypes.find((p) => p.id === "scp-form").editor, "mia@gaia:/workspace/repos/miadisabelle/asterion")
})
