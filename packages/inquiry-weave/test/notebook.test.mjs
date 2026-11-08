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

// ── Media plans: jgwill/Miadi#940 ──

const NB = "78507190-4018-41c6-9fe0-47ed17df5300"
const CARD_1 = "26192ae5-88f2-4443-b870-8c0df3cc4e41"
const CARD_2 = "093772f6-d352-469c-b18e-7ea9cc7b98c9"
const CARD_3 = "43aba98c-5836-46c1-a42a-f6e4268be1e6"
const plan = (version, card, family, extra = {}) => ({
  title: `Plan v${version}`,
  family_label: "Outline",
  outline_of: card,
  outline_version: version,
  outline_family: family,
  plan_sha256: `sha${version}`,
  item_count: 6,
  path: `/somewhere/else/outline-0${version}-${card.slice(0, 8)}.md`,
  saved_at: "2026-11-05T18:06:21",
  kept: { path: `outline-0${version}-${card.slice(0, 8)}.md` },
  ...extra,
})
const MANIFEST = {
  notebook_id: NB,
  downloads: [
    plan(1, CARD_1, "Slide Deck", { proceeded_at: "2026-11-05T17:36:01", feedback_sent: true, rendered_as: { artifact_id: CARD_1, title: "Deep Diver Media Pipeline" } }),
    { title: "Feedback on plan v1", outline_of: CARD_1, feedback_on_version: 1, path: "/x/f.md", kept: { path: "outline-01-26192ae5.feedback.md" } },
    plan(2, CARD_2, "Video Overview"),
    plan(3, CARD_3, "Slide Deck", { seeded_from: "outline-01-26192ae5.md" }),
    { title: "A deck", family_label: "Slide Deck", artifact_id: CARD_1, path: "/x/deck.pdf" },
  ],
}

async function episodeWithPlans(t, manifest = MANIFEST, wheelOptions = {}) {
  const { repos, wheel, ctx } = await setup(t, wheelOptions)
  const ep = await mintEpisode(ctx, { title: "plans", goal: "g", references: REFS, number: 251 })
  const folder = join(ep.identity.dir, "captures", `notebook-${NB}`)
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, "README.md"), "# The plan step, measured\n")
  await writeFile(join(folder, "manifest.json"), JSON.stringify(manifest))
  return { repos, wheel, ctx, ep, folder }
}

test("each saved plan becomes a media-plan node, held by the notebook, with its seed", async (t) => {
  const { wheel, ctx, ep } = await episodeWithPlans(t)
  const answer = await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  assert.deepEqual(answer.plans.map((p) => [p.id, p.version, p.planState, p.node.state]), [
    [`media-plan:${CARD_1}`, 1, "rendered", "created"],
    [`media-plan:${CARD_2}`, 2, "paused", "created"],
    [`media-plan:${CARD_3}`, 3, "paused", "created"],
  ])
  const node = wheel.store.nodes.get(`media-plan:${CARD_1}`)
  assert.equal(node.type, "knowledge")
  assert.equal(node.metadata.kind, "media-plan")
  assert.equal(node.metadata.parent_id, `notebook:${NB}`)
  assert.equal(node.metadata.address, `miadi-media-plan:${CARD_1}`)
  assert.equal(node.metadata.path, `captures/notebook-${NB}/outline-01-26192ae5.md`)
  assert.equal(node.metadata.feedback_path, "outline-01-26192ae5.feedback.md")
  assert.equal(node.metadata.made_with, "miadi-capability:miadisabelle/deepdiver/cli/deepdiver")
  assert.deepEqual(node.metadata.rendered_as, { artifact_id: CARD_1, title: "Deep Diver Media Pipeline" })
  const edge = (from, to) => wheel.store.edges.find((e) => e.from_id === from && e.to_id === to)
  assert.equal(edge(`notebook:${NB}`, `media-plan:${CARD_2}`).relationship_type, "holds-plan")
  assert.equal(edge(`media-plan:${CARD_3}`, `media-plan:${CARD_1}`).relationship_type, "seeded-from")
  assert.equal(edge(`media-plan:${CARD_2}`, `media-plan:${CARD_1}`), undefined)
})

test("a second call adds nothing, and refreshes only what happened to the plan since", async (t) => {
  const { wheel, ctx, ep, folder } = await episodeWithPlans(t)
  await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  const before = wheel.store.edges.length
  wheel.store.nodes.get(`media-plan:${CARD_2}`).name = "A name someone wrote by hand"
  const quiet = await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  assert.ok(quiet.plans.every((p) => p.node.state === "already-present" && p.edges.every((e) => e.state === "already-present")))
  assert.equal(wheel.store.edges.length, before)

  const later = structuredClone(MANIFEST)
  later.downloads[2].proceeded_at = "2026-11-06T09:00:00"
  later.downloads[2].rendered_as = { artifact_id: CARD_2, title: "The video" }
  await writeFile(join(folder, "manifest.json"), JSON.stringify(later))
  const again = await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  assert.equal(again.plans[1].node.state, "refreshed")
  assert.equal(again.plans[1].planState, "rendered")
  const node = wheel.store.nodes.get(`media-plan:${CARD_2}`)
  assert.equal(node.name, "A name someone wrote by hand")
  assert.equal(node.metadata.state, "rendered")
  assert.equal(node.metadata.version, 2)
  assert.equal(wheel.store.edges.length, before)
})

test("a plan written under an older kind is filed again, and nothing else about it changes", async (t) => {
  const { wheel, ctx, ep } = await episodeWithPlans(t)
  await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  const node = wheel.store.nodes.get(`media-plan:${CARD_2}`)
  node.metadata.kind = "miadi_media_plan"
  delete node.metadata.parent_id
  const again = await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  assert.equal(again.plans[1].node.state, "refreshed")
  const healed = wheel.store.nodes.get(`media-plan:${CARD_2}`)
  assert.equal(healed.metadata.kind, "media-plan")
  assert.equal(healed.metadata.parent_id, `notebook:${NB}`)
  assert.equal(healed.metadata.version, 2)
  assert.equal(healed.metadata.path, `captures/notebook-${NB}/outline-02-093772f6.md`)
})

test("a dry run writes no plan, and says what it would do", async (t) => {
  const { wheel, ctx, ep } = await episodeWithPlans(t)
  const answer = await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false, dryRun: true })
  assert.ok(answer.plans.every((p) => p.node.state === "skipped"))
  assert.equal([...wheel.store.nodes.keys()].filter((id) => id.startsWith("media-plan:")).length, 0)
})

test("a notebook with no plans, or an unreadable manifest, answers no plans", async (t) => {
  const { ctx, ep, folder } = await episodeWithPlans(t, { downloads: [{ title: "A video", artifact_id: "x", path: "/x/v.mp4" }] })
  assert.deepEqual((await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })).plans, [])
  await writeFile(join(folder, "manifest.json"), "not json")
  assert.deepEqual((await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })).plans, [])
})

test("a seed that is not in the folder leaves the plan without that edge", async (t) => {
  const { wheel, ctx, ep } = await episodeWithPlans(t, { downloads: [plan(4, CARD_3, "Slide Deck", { seeded_from: "outline-09-gone.md" })] })
  const answer = await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  assert.deepEqual(answer.plans[0].edges.map((e) => e.relationship_type), ["holds-plan"])
  assert.equal(wheel.store.edges.filter((e) => e.relationship_type === "seeded-from").length, 0)
})

test("a wheel that is down leaves the plans out and the answer not ok, and nothing throws", async (t) => {
  const { ctx, ep } = await episodeWithPlans(t, MANIFEST, { down: true })
  const answer = await attachEpisodeNotebook(ctx, ep.identity.name, { notebook: NB, land: false })
  assert.equal(answer.ok, false)
  assert.equal(answer.wheel.node.state, "pending")
  assert.deepEqual(answer.plans, [])
})
