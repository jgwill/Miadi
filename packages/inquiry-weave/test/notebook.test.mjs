import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { attachEpisodeNotebook, EpisodeServiceError, listEpisodeNotebooks, mintEpisode } from "../dist/index.js"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const ID = "0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea"
const URL = `https://notebook.google.com/notebook/${ID}`
const REFS = ["jgwill/Miadi#707"]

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
    now: () => new Date("2026-10-07T17:23:39Z"),
  }
  return { repos, wheel, ctx }
}

const manifestOf = async (dir) => parse(await readFile(join(dir, "episode.yaml"), "utf8"))

test("a notebook enters an episode: manifest entry with its folder's files, knowledge node, episode→notebook edge, landed", async (t) => {
  const { repos, wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "walk", goal: "g", references: REFS, number: 550 })
  assert.equal(ep.ok, true)
  const folder = join(ep.identity.dir, "captures", `notebook-${ID}`)
  await mkdir(join(folder, "keep"), { recursive: true })
  await writeFile(join(folder, "README.md"), "# The screenwalk, studied\n\nbody\n")
  await writeFile(join(folder, "manifest.json"), "{}\n")
  await writeFile(join(folder, "keep", "overview.mp4"), "x")

  const result = await attachEpisodeNotebook(ctx, "ep550", {
    notebook: URL,
    made_by: "miadisabelle/deepdiver (test)",
    sources: ["miadi-review:d64a2fdf-2dbe-48f9-8199-251e5d01a41f", " miadi-screenwalk:2610061207 "],
  })
  assert.deepEqual(result.entry, {
    id: ID,
    url: URL,
    path: `captures/notebook-${ID}`,
    relation: "cites",
    made_by: "miadisabelle/deepdiver (test)",
    sources: ["miadi-review:d64a2fdf-2dbe-48f9-8199-251e5d01a41f", "miadi-screenwalk:2610061207"],
    files: ["manifest.json", "README.md", "keep/overview.mp4"],
    added: "2026-10-07T17:23:39.000Z",
  })
  assert.deepEqual((await manifestOf(ep.identity.dir)).notebooks, [result.entry])
  const node = wheel.store.nodes.get(`notebook:${ID}`)
  assert.equal(node.type, "knowledge")
  assert.equal(node.metadata.kind, "miadi_notebook")
  assert.equal(node.metadata.public_url, URL)
  assert.equal(node.name, "Notebook — The screenwalk, studied")
  const edge = wheel.store.edges.find((e) => e.to_id === `notebook:${ID}`)
  assert.equal(edge.from_id, `chronicle:${ep.identity.name}`)
  assert.equal(edge.relationship_type, "cites")
  assert.deepEqual([result.wheel.node.state, result.wheel.edge.state], ["created", "created"])
  assert.equal(result.ok, true)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /ep550: notebook The screenwalk, studied[\s\S]*Notebook: https:\/\/notebook\.google\.com\/notebook\//)

  // Repeating adds nothing, and a hand-set relation is kept over a new ask.
  const again = await attachEpisodeNotebook(ctx, "ep550", { notebook: `miadi-notebook:${ID}`, relation: "studies" })
  assert.equal(again.manifest.created, false)
  assert.equal(again.manifest.wrote, false)
  assert.equal(again.entry.relation, "cites")
  assert.match(again.relationNote, /kept 'cites'/)
  assert.deepEqual([again.wheel.node.state, again.wheel.edge.state], ["already-present", "already-present"])
  assert.equal(wheel.store.edges.filter((e) => e.to_id === `notebook:${ID}`).length, 1)

  const listed = await listEpisodeNotebooks(ctx, "ep550")
  assert.deepEqual(listed.notebooks.map((n) => [n.id, n.declared, n.path]), [[ID, "notebooks", `captures/notebook-${ID}`]])
})

test("a hand-written entry is filled, never overwritten, and a notebook without a folder has no path", async (t) => {
  const { wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "hand", goal: "g", references: REFS, number: 120 })
  const manifestPath = join(ep.identity.dir, "episode.yaml")
  await writeFile(
    manifestPath,
    (await readFile(manifestPath, "utf8")) +
      `notebooks:\n- id: ${ID}\n  url: ${URL}\n  relation: cites\n  made_by: by hand\n  sources:\n    - miadi-review:e29a4fc3-302a-4309-8ad9-39085ee26283 v10\n  added: 2026-10-10\n`,
  )
  const result = await attachEpisodeNotebook(ctx, "ep120", { notebook: ID, made_by: "later tool", relation: "studies" })
  assert.equal(result.manifest.created, false)
  assert.deepEqual(result.manifest.filled, [])
  assert.equal(result.entry.made_by, "by hand")
  assert.equal(result.entry.relation, "cites")
  assert.equal(result.entry.path, undefined, "no captures/notebook-<id>/ folder, so no path")
  assert.deepEqual(result.entry.sources, ["miadi-review:e29a4fc3-302a-4309-8ad9-39085ee26283 v10"])
  assert.equal(result.entry.added, "2026-10-10")
  const node = wheel.store.nodes.get(`notebook:${ID}`)
  assert.equal(node.metadata.made_by, "by hand")
  assert.equal(wheel.store.edges.find((e) => e.to_id === `notebook:${ID}`).relationship_type, "cites")
})

test("a reference that is not a notebook is refused before anything is touched", async (t) => {
  const { wheel, ctx } = await setup(t)
  await mintEpisode(ctx, { title: "no", goal: "g", references: REFS, number: 3 })
  await assert.rejects(
    attachEpisodeNotebook(ctx, "ep3", { notebook: "https://example.com/notebook/x" }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_notebook",
  )
  await assert.rejects(
    attachEpisodeNotebook(ctx, "ep3", { notebook: ID, relation: "Not Kebab" }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_field",
  )
  assert.equal(wheel.store.nodes.has(`notebook:${ID}`), false)
})
