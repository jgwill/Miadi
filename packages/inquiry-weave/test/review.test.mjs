import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"
import {
  attachEpisodeReview,
  EpisodeServiceError,
  listEpisodeReviews,
  mintEpisode,
  NO_OPENER_REASON,
  DECLINED_REASON,
} from "../dist/index.js"
import { git, makeChronicleRepos, makeReviewService, makeWheel } from "./door-fixtures.mjs"

const ID = "1e1ba57a-9e30-41ea-8126-5735c3f344bd"
const OTHER = "6394c566-081e-4f89-bace-3758066534a1"
const REFS = ["jgwill/Miadi#682"]

async function setup(t, { wheelOptions = {}, reviews } = {}) {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel(wheelOptions)
  const service = await makeReviewService(
    reviews ?? { [ID]: { title: "Software Fundamentals in the Age of AI", latest_version: 3 }, [OTHER]: { title: "Loop to Graph", latest_version: 7 } },
  )
  t.after(async () => {
    await wheel.close()
    await service.close()
    await repos.cleanup()
  })
  const ctx = {
    chronicleRoot: repos.chronicleRoot,
    inquiryRoot: join(repos.base, "inquiry-root"),
    wheelUrl: wheel.url,
    reviewBaseUrl: service.url,
    now: () => new Date("2026-09-24T12:00:00Z"),
  }
  return { repos, wheel, service, ctx }
}

async function manifestOf(dir) {
  return parse(await readFile(join(dir, "episode.yaml"), "utf8"))
}

test("a review enters an episode: manifest entry, review node, episode→review edge, landed; the ceremony is owed without an opener", async (t) => {
  const { repos, wheel, service, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1 })
  assert.equal(ep.ok, true)

  const result = await attachEpisodeReview(ctx, "ep1", { review: `${service.url}/review/${ID}` })
  assert.equal(result.review.title, "Software Fundamentals in the Age of AI")
  assert.equal(result.manifest.created, true)
  assert.deepEqual(result.entry, {
    id: ID,
    url: `${service.url}/review/${ID}`,
    title: "Software Fundamentals in the Age of AI",
    version: 3,
    relation: "discusses",
    added: "2026-09-24T12:00:00.000Z",
  })
  assert.deepEqual((await manifestOf(ep.identity.dir)).reviews, [result.entry])

  const node = wheel.store.nodes.get(`review:${ID}`)
  assert.equal(node.type, "knowledge")
  assert.equal(node.metadata.kind, "miadi_review")
  assert.equal(node.metadata.latest_version, 3)
  assert.equal(node.metadata.public_url, `${service.url}/review/${ID}`)
  const edge = wheel.store.edges.find((e) => e.to_id === `review:${ID}`)
  assert.equal(edge.from_id, `chronicle:${ep.identity.name}`)
  assert.equal(edge.relationship_type, "discusses")
  assert.match(edge.obligations[0], /version 3/)
  assert.deepEqual([result.wheel.node.state, result.wheel.edge.state], ["created", "created"])

  assert.equal(result.ceremony.state, "owed")
  assert.equal(result.ok, false, "an owed ceremony is not a closed act")
  assert.equal(result.landing.landing.commit.state, "committed")
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /ep1: review Software Fundamentals[\s\S]*Review: .*version 3/)
  assert.equal(git(repos.gitRoot, "rev-list", "--count", "origin/main..main"), "0")
})

test("the opener runs after the edge, its note lands in the same commit, and a repeat opens nothing new", async (t) => {
  const { repos, wheel, ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1 })
  const calls = []
  const hold = async ({ identity, review, entry }) => {
    calls.push(entry.id)
    assert.ok(wheel.store.edges.some((e) => e.to_id === `review:${review.id}`), "edge exists before the ceremony opens")
    const dir = join(identity.dir, "ceremonies", "c-1")
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, "notes.md"), "# Ceremony c-1\n")
    return { state: "opened", ceremony: "c-1", circle: "circle:ep1-review", note: { relative_path: "ceremonies/c-1/notes.md", written: true } }
  }
  const first = await attachEpisodeReview(ctx, "1", { review: `miadi-review:${ID}`, relation: "uses-to-ground-vocabulary", hold })
  assert.equal(first.ceremony.state, "opened")
  assert.equal(first.ok, true)
  assert.equal(first.entry.ceremony, "c-1")
  assert.equal(first.entry.circle, "circle:ep1-review")
  assert.equal(first.entry.relation, "uses-to-ground-vocabulary")
  const shown = git(repos.gitRoot, "show", "--stat", "--format=%b", "HEAD")
  assert.match(shown, /Ceremony: c-1/)
  assert.match(shown, /ceremonies\/c-1\/notes\.md/)
  assert.match(shown, /episode\.yaml/)

  const again = await attachEpisodeReview(ctx, "1", { review: ID, hold })
  assert.equal(calls.length, 1, "the opener is not called for a review whose ceremony is recorded")
  assert.deepEqual(again.ceremony, { state: "already-open", ceremony: "c-1", circle: "circle:ep1-review" })
  assert.equal(again.manifest.created, false)
  assert.deepEqual(again.manifest.filled, [])
  assert.equal(again.wheel.edge.state, "already-present")
  assert.equal(again.wheel.node.state, "already-present")
  assert.equal((await manifestOf(ep.identity.dir)).reviews.length, 1)
})

test("a hand-made edge and node are kept, past the wheel's 100-row page; only latest_version is refreshed", async (t) => {
  const handNode = { id: `review:${ID}`, type: "knowledge", name: "Review — hand name", description: "hand description", metadata: { kind: "miadi_review", latest_version: 2 } }
  // 150 unrelated edges first, so the hand-made one sits where a bare list never reaches (Episodes 339-345 sit at 131-137 on the live wheel).
  const filler = Array.from({ length: 150 }, (_, i) => ({ from_id: `x:${i}`, to_id: `y:${i}`, relationship_type: "relates_to" }))
  const { wheel, ctx } = await setup(t, { wheelOptions: { nodes: [handNode], edges: filler } })
  const ep = await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1 })
  wheel.store.edges.push({ from_id: `chronicle:${ep.identity.name}`, to_id: `review:${ID}`, relationship_type: "demonstrates-manual-review-import" })
  const result = await attachEpisodeReview(ctx, "1", { review: ID, relation: "discusses" })
  assert.match(result.relationNote, /asked for 'discusses', kept 'demonstrates-manual-review-import'/)
  assert.equal(result.entry.relation, "demonstrates-manual-review-import", "the manifest names the relation the hand-made edge carries")
  assert.equal(result.wheel.node.state, "refreshed")
  assert.equal(wheel.store.nodes.get(`review:${ID}`).name, "Review — hand name")
  assert.equal(wheel.store.nodes.get(`review:${ID}`).metadata.latest_version, 3)
  assert.deepEqual(result.wheel.edge, { id: `chronicle:${ep.identity.name}:review:${ID}`, state: "already-present", relationship_type: "demonstrates-manual-review-import" })
  assert.equal(wheel.store.edges.find((e) => e.to_id === `review:${ID}`).relationship_type, "demonstrates-manual-review-import")
  assert.equal(wheel.store.edges.length, 151)
})

test("the ceremony waits for the review node: a wheel that is down leaves it owed and the opener uncalled", async (t) => {
  const { ctx } = await setup(t)
  await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1, register: false })
  let called = false
  const result = await attachEpisodeReview({ ...ctx, wheelUrl: "http://127.0.0.1:9" }, "1", {
    review: ID,
    land: false,
    hold: async () => {
      called = true
      return { state: "opened", ceremony: "x" }
    },
  })
  assert.equal(called, false)
  assert.equal(result.wheel.node.state, "pending")
  assert.equal(result.ceremony.state, "owed")
  assert.match(result.ceremony.reason, /review node is not on the wheel/)
})

test("refusals: another origin, an unknown review, a malformed relation", async (t) => {
  const { ctx } = await setup(t)
  await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1 })
  await assert.rejects(
    () => attachEpisodeReview(ctx, "1", { review: `https://evil.example/review/${ID}` }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_review",
  )
  await assert.rejects(
    () => attachEpisodeReview(ctx, "1", { review: "0b9c5e2a-1111-4222-8333-444455556666" }),
    (error) => error instanceof EpisodeServiceError && error.code === "review_not_found",
  )
  await assert.rejects(
    () => attachEpisodeReview(ctx, "1", { review: ID, relation: "Uses It!" }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_field",
  )
})

test("an episode born from a review takes its title, goal and reference from it, and holds the review in one commit", async (t) => {
  const { repos, wheel, service, ctx } = await setup(t)
  let heldAfterRegistration = false
  const minted = await mintEpisode(ctx, {
    title: "",
    goal: "",
    references: [],
    number: 7,
    review: `${service.url}/review/${OTHER}/json?v=5`,
    hold: async ({ identity }) => {
      heldAfterRegistration = wheel.store.nodes.has(`chronicle:${identity.name}`)
      return { state: "opened", ceremony: "c-7", circle: "circle:7" }
    },
  })
  assert.equal(minted.ok, true)
  assert.equal(heldAfterRegistration, true)
  assert.deepEqual(minted.fromReview, ["title", "goal", "references"])
  assert.equal(minted.identity.name, "2026-09-24-episode-007-loop-to-graph")
  const manifest = await manifestOf(minted.identity.dir)
  assert.equal(manifest.title, "Loop to Graph")
  assert.match(manifest.goal, /^Hold the review "Loop to Graph"/)
  assert.deepEqual(manifest.references, [`miadi-review:${OTHER}`])
  assert.equal(manifest.reviews[0].version, 5, "the pinned version is the one the episode used")
  assert.equal(manifest.reviews[0].ceremony, "c-7")
  assert.equal(git(repos.gitRoot, "log", "--format=%s", "-1"), "ep7: Loop to Graph")
  assert.equal(git(repos.gitRoot, "status", "--porcelain", "--", `miadi-chronicle/${minted.identity.name}`), "")
})

test("listing reads both declarations and says when a review moved past the version the episode used", async (t) => {
  const { ctx } = await setup(t)
  const ep = await mintEpisode(ctx, { title: "first", goal: "g", references: [...REFS, `miadi-review:${OTHER}`], number: 1 })
  await attachEpisodeReview(ctx, "1", { review: `${ctx.reviewBaseUrl}/review/${ID}?v=2` })
  const { reviews } = await listEpisodeReviews(ctx, "1")
  assert.equal(ep.ok, true)
  assert.deepEqual(
    reviews.map((r) => [r.id, r.declared, r.version, r.latest_version, r.newer]),
    [
      [ID, "reviews", 2, 3, true],
      [OTHER, "references", undefined, 7, false],
    ],
  )
})

test("a mint dry run reads the review and previews what it would attach, writing nothing (jgwill/Miadi#682)", async (t) => {
  const { repos, wheel, service, ctx } = await setup(t)
  let opened = false
  const dry = await mintEpisode(ctx, {
    title: "Explicit title",
    goal: "g",
    references: REFS,
    number: 547,
    review: `${service.url}/review/${OTHER}?v=3`,
    reviewRelation: "informs",
    dryRun: true,
    hold: async () => {
      opened = true
      return { state: "opened", ceremony: "never" }
    },
  })
  assert.equal(dry.dryRun, true)
  assert.equal(dry.ok, false, "a dry run proves nothing")
  assert.equal(dry.review, null, "nothing is attached on a dry run")
  assert.deepEqual(dry.fromReview, [], "the caller named title, goal and references")
  assert.deepEqual(dry.wouldAttachReview, {
    id: OTHER,
    url: `${service.url}/review/${OTHER}`,
    title: "Loop to Graph",
    version: 3,
    latest_version: 7,
    relation: "informs",
    node_id: `review:${OTHER}`,
    edge_id: `chronicle:${dry.identity.name}:review:${OTHER}`,
    ceremony: { expect: "opener-runs", reason: "the caller's opener runs after the episode is registered and the review is on the wheel" },
  })
  assert.equal(opened, false, "the opener never runs on a dry run")
  assert.equal(existsSync(dry.identity.dir), false)
  assert.equal(git(repos.gitRoot, "status", "--porcelain", "--", "miadi-chronicle"), "")
  assert.deepEqual(wheel.requests.filter((r) => r.method !== "GET"), [])
  assert.ok(service.requests.every((r) => r.method === "GET"))

  const noOpener = await mintEpisode(ctx, { title: "t", goal: "g", references: REFS, number: 548, review: OTHER, dryRun: true })
  assert.deepEqual(noOpener.wouldAttachReview.ceremony, { expect: "owed", reason: NO_OPENER_REASON })
  assert.equal(noOpener.wouldAttachReview.relation, "discusses")
  assert.equal(noOpener.wouldAttachReview.version, 7, "no pin: the latest version")

  const plain = await mintEpisode(ctx, { title: "t", goal: "g", references: REFS, number: 549, dryRun: true })
  assert.equal("wouldAttachReview" in plain, false)

  await assert.rejects(
    () => mintEpisode(ctx, { title: "t", goal: "g", references: REFS, number: 550, review: "0b9c5e2a-1111-4222-8333-444455556666", dryRun: true }),
    (error) => error instanceof EpisodeServiceError && error.code === "review_not_found",
  )
})

test("ceremony:false is a choice: attach and mint report the ceremony skipped, never call the opener, and owe nothing (#682)", async (t) => {
  const { ctx } = await setup(t)
  await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1 })
  let called = false
  const hold = async () => {
    called = true
    return { state: "opened", ceremony: "never" }
  }
  const attached = await attachEpisodeReview(ctx, "1", { review: ID, ceremony: false, hold })
  assert.deepEqual(attached.ceremony, { state: "skipped", reason: DECLINED_REASON })
  assert.equal(attached.ok, true)
  const born = await mintEpisode(ctx, { title: "", goal: "", references: [], number: 2, review: OTHER, ceremony: false, hold })
  assert.deepEqual(born.review.ceremony, { state: "skipped", reason: DECLINED_REASON })
  const preview = await mintEpisode(ctx, { title: "t", goal: "g", references: REFS, number: 3, review: OTHER, ceremony: false, hold, dryRun: true })
  assert.deepEqual(preview.wouldAttachReview.ceremony, { expect: "skipped", reason: DECLINED_REASON })
  assert.equal(called, false)
  // Without the choice, a missing opener is still owed: a circle was expected.
  const owed = await attachEpisodeReview(ctx, "2", { review: ID })
  assert.deepEqual(owed.ceremony, { state: "owed", reason: NO_OPENER_REASON })
})
