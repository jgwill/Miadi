/**
 * Contract tests for the Chronicle episode door, /api/chronicle/episodes/**.
 *
 * Run:
 *   node --experimental-transform-types --test tests/chronicle-episodes-route.test.mjs
 *
 * Every write lands in a throwaway git repository (bare origin + clone) and a
 * stub wheel from packages/inquiry-weave/test/door-fixtures.mjs. Nothing here
 * touches /srv/miadi/episodes or http://127.0.0.1:8040.
 *
 * Ref: jgwill/Miadi#621, jgwill/Miadi#682 (reviews), jgwill/Miadi#867 (the main circle)
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { git, makeChronicleRepos, makeReviewService, makeWheel, pushFromOtherHost } from "../packages/inquiry-weave/test/door-fixtures.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-621-writer"

let repos
let wheel
let collection
let status
let land
let lineage
let inquiry
let register
let reviews
let audience
let service
const REVIEW = "1e1ba57a-9e30-41ea-8126-5735c3f344bd"

before(async () => {
  repos = await makeChronicleRepos({ withHook: true })
  wheel = await makeWheel()
  service = await makeReviewService({ [REVIEW]: { title: "Software Fundamentals in the Age of AI", latest_version: 3 } })
  process.env.MIADI_REVIEW_BASE_URL = service.url
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  process.env.MIADI_CHRONICLE_ROOT = repos.chronicleRoot
  process.env.MIADI_INQUIRY_ROOT = join(repos.base, "inquiry-root")
  // resolveEnv() reads MIADI_INQUIRY_DIR first; this host sets it, so the test must too.
  process.env.MIADI_INQUIRY_DIR = process.env.MIADI_INQUIRY_ROOT
  process.env.INQUIRY_ROOT = process.env.MIADI_INQUIRY_ROOT
  process.env.MIADI_CHRONICLE_MW_URL = wheel.url
  delete process.env.MW_API_URL
  delete process.env.MW_API_URL_OVERRIDE
  // The Factory opens a circle for the episode's author; with none named here it is owed (K12).
  delete process.env.MIADI_EPISODE_AUTHOR
  delete process.env.MIADI_EPISODE_SPIRITS
  await mkdir(process.env.MIADI_INQUIRY_ROOT, { recursive: true })
  collection = await importRoute("app/api/chronicle/episodes/route.ts")
  status = await importRoute("app/api/chronicle/episodes/[ref]/route.ts")
  land = await importRoute("app/api/chronicle/episodes/[ref]/land/route.ts")
  lineage = await importRoute("app/api/chronicle/episodes/[ref]/lineage/route.ts")
  inquiry = await importRoute("app/api/chronicle/episodes/[ref]/inquiry/route.ts")
  register = await importRoute("app/api/chronicle/episodes/[ref]/register/route.ts")
  reviews = await importRoute("app/api/chronicle/episodes/[ref]/reviews/route.ts")
  audience = await importRoute("app/api/chronicle/episodes/audience/route.ts")
})

after(async () => {
  await service?.close()
  await wheel?.close()
  await repos?.cleanup()
})

function req(path, { method = "GET", body, token = WRITER } = {}) {
  const headers = {}
  if (body !== undefined) headers["content-type"] = "application/json"
  if (token) headers.authorization = `Bearer ${token}`
  return new Request(`http://localhost:3335${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  })
}

const ctx = (ref) => ({ params: Promise.resolve({ ref }) })

test("GET /api/chronicle/episodes is public and describes itself; mint capability follows the writer gate", async () => {
  const anonymous = await collection.GET(req("/api/chronicle/episodes", { token: null }))
  assert.equal(anonymous.status, 200)
  const body = await anonymous.json()
  assert.equal(body.capabilities.view, true)
  assert.equal(body.capabilities.mint, false)
  assert.ok(body.usage["POST /api/chronicle/episodes"])
  assert.equal(body.chronicle, undefined, "a stranger is not told this host's folders or wheel address")

  const writer = await collection.GET(req("/api/chronicle/episodes?allocate=1&number=343"))
  const seen = await writer.json()
  assert.equal(seen.chronicle.root, repos.chronicleRoot)
  assert.equal(seen.chronicle.wheel, wheel.url)
  assert.equal(seen.capabilities.mint, true)
  assert.equal(seen.number.value, 343)
  assert.equal(seen.number.free, true)
  assert.equal(seen.allocation.next, 1)
})

test("POST /api/chronicle/episodes requires the writer token and a JSON object", async () => {
  const denied = await collection.POST(req("/api/chronicle/episodes", { method: "POST", body: { title: "x" }, token: null }))
  assert.equal(denied.status, 401)
  const malformed = await collection.POST(req("/api/chronicle/episodes", { method: "POST", body: "{" }))
  assert.equal(malformed.status, 400)
  assert.equal((await malformed.json()).error, "invalid_json")
  const incomplete = await collection.POST(req("/api/chronicle/episodes", { method: "POST", body: { title: "x" } }))
  assert.equal(incomplete.status, 422)
  assert.equal((await incomplete.json()).error, "identity_required")
  assert.equal(git(repos.gitRoot, "status", "--porcelain", "--", "miadi-chronicle"), "")
})

test("POST mint: dry run is side-effect free, the real thing lands and proves five stages", async () => {
  await pushFromOtherHost(repos, "2026-09-03-episode-347-elsewhere")
  const dry = await collection.POST(
    req("/api/chronicle/episodes", { method: "POST", body: { title: "The Door Opens", goal: "a proven vessel", references: ["jgwill/Miadi#621"], dryRun: true } }),
  )
  assert.equal(dry.status, 200)
  const preview = await dry.json()
  assert.equal(preview.dryRun, true)
  assert.equal(preview.identity.number, 348)
  assert.equal(preview.integration.state, "would-integrate")
  assert.equal(wheel.requests.filter((r) => r.method === "POST").length, 0)
  // The writer token is the Factory, which opens the circle for the episode's author; with no author it is owed (#867, K12).
  assert.equal(preview.wouldOpenMainCircle.expect, "owed")
  assert.match(preview.wouldOpenMainCircle.reason, /MIADI_EPISODE_AUTHOR/)
  assert.equal(preview.wouldOpenMainCircle.names[0].name, "Episode 348 Root Circle")

  const created = await collection.POST(
    req("/api/chronicle/episodes", { method: "POST", body: { title: "The Door Opens", goal: "a proven vessel", references: ["jgwill/Miadi#621", "miadisabelle/Etuaptmumk-RSM#265"] } }),
  )
  assert.equal(created.status, 201)
  const body = await created.json()
  assert.equal(body.ok, true, JSON.stringify(body.closing, null, 2))
  assert.equal(body.identity.name, `${new Date().toISOString().slice(0, 10) === body.identity.date ? body.identity.date : body.identity.date}-episode-348-the-door-opens`)
  assert.equal(body.number.source, "allocated")
  assert.equal(body.integration.state, "fast-forwarded")
  assert.equal(body.registration.state, "registered")
  assert.equal(body.landing.commit.state, "committed")
  assert.equal(body.landing.push.state, "pushed")
  assert.deepEqual(body.drift, [])
  assert.equal(wheel.store.nodes.get(`chronicle:${body.identity.name}`).metadata.source_issue, "jgwill/Miadi#621")
  // Born through the writer token with no author named: the Factory's circle is owed with its reason and names, and nothing opened (#867, K12).
  assert.equal(body.mainCircle.state, "owed")
  assert.match(body.mainCircle.reason, /author/)
  assert.deepEqual(body.mainCircle.names.map((n) => n.name), ["Episode 348 Root Circle", "Episode 348 circle", "Episode 348 main circle", "Episode 348 talking circle", "Episode 348 · The Door Opens"])
  assert.equal([...wheel.store.nodes.values()].filter((n) => n.type === "circle").length, 0)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s%n%b"), /^ep348: The Door Opens[\s\S]*Ref: jgwill\/Miadi#621[\s\S]*Minted-By: miadi-api/)
  assert.equal(git(repos.gitRoot, "rev-list", "--count", "origin/main..main"), "0")

  const twin = await collection.POST(
    req("/api/chronicle/episodes", { method: "POST", body: { title: "twin", goal: "g", references: ["jgwill/Miadi#621"], number: 348 } }),
  )
  assert.equal(twin.status, 409)
  const refused = await twin.json()
  assert.equal(refused.error, "number_taken")
  assert.equal(refused.detail.existing[0].seen, "disk")
})

test("a minted episode is read by the community; POST …/episodes/audience reads it, and opens it only after showing what a visitor would see (#950)", async () => {
  const refused = await collection.POST(
    req("/api/chronicle/episodes", { method: "POST", body: { title: "x", goal: "g", references: ["jgwill/Miadi#950"], audience: "everyone", dryRun: true } }),
  )
  assert.equal(refused.status, 422)
  assert.equal((await refused.json()).error, "invalid_audience")

  const visitor = async () => (await status.GET(req("/api/chronicle/episodes/ep348", { token: null }), ctx("ep348"))).status
  assert.equal(await visitor(), 404)

  const ask = (body, token) => audience.POST(req("/api/chronicle/episodes/audience", { method: "POST", body, token }))
  assert.equal((await ask({ episodes: ["348"] }, null)).status, 401)
  const read = await (await ask({ episodes: ["348"] })).json()
  assert.equal(read.episodes[0].audience, "community")
  assert.equal(read.episodes[0].readBy, "people signed in to Miadi")

  const show = await (await ask({ episodes: ["348"], set: "public", because: "asked" })).json()
  assert.equal(show.episodes[0].state, "confirm")
  const opened = await (await ask({ episodes: ["348"], set: "public", because: "asked", confirm: show.opening.confirm })).json()
  assert.equal(opened.episodes[0].state, "set")
  assert.equal(await visitor(), 200)
  assert.equal((await ask({ episodes: ["348"], set: null, because: "asked" })).status, 422)
  assert.equal((await ask({ episodes: ["9999"] })).status, 404)
  const closed = await (await ask({ episodes: ["348"], set: "community", because: "asked" })).json()
  assert.equal(closed.episodes[0].state, "set")
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s"), /^Episode 348: read by people signed in to Miadi/)

  const again = await (await ask({ episodes: ["348"], set: "public", because: "asked" })).json()
  await ask({ episodes: ["348"], set: "public", because: "asked", confirm: again.opening.confirm })
  assert.equal(await visitor(), 200, "left open: the tests below read it as a visitor")
})

test("GET /api/chronicle/episodes/{ref} answers a visitor for an episode open to the public; unknown → 404; a path → 422", async () => {
  const ok = await status.GET(req("/api/chronicle/episodes/ep348", { token: null }), ctx("ep348"))
  assert.equal(ok.status, 200)
  const body = await ok.json()
  assert.equal(body.ok, true)
  assert.equal(body.manifest.status, "vessel")
  assert.deepEqual(body.closing.map((s) => s.stage), ["created", "committed", "pushed", "registered", "receipt-verified"])

  const missing = await status.GET(req("/api/chronicle/episodes/999", { token: null }), ctx("999"))
  assert.equal(missing.status, 404)
  assert.equal((await missing.json()).error, "episode_not_found")

  const path = await status.GET(req("/api/chronicle/episodes/x", { token: null }), ctx("../etc"))
  assert.equal(path.status, 422)
  assert.equal((await path.json()).error, "invalid_ref")
})

test("POST {ref}/lineage authors manifest + wheel edge and lands; a bad field is 422", async () => {
  const bad = await lineage.POST(req("/api/chronicle/episodes/ep348/lineage", { method: "POST", body: { field: "sideways", to: "347", relation: "x" } }), ctx("ep348"))
  assert.equal(bad.status, 422)
  assert.equal((await bad.json()).error, "invalid_field")

  // A hand-made, manifest-less directory resolves by name but cannot carry an edge.
  await mkdir(join(repos.chronicleRoot, "2026-09-01-episode-300-bare"), { recursive: true })
  const noManifest = await lineage.POST(req("/api/chronicle/episodes/300/lineage", { method: "POST", body: { field: "relates_to", to: "348", relation: "x" } }), ctx("300"))
  assert.equal(noManifest.status, 409)
  assert.equal((await noManifest.json()).error, "manifest_missing")

  const ok = await lineage.POST(
    req("/api/chronicle/episodes/ep348/lineage", { method: "POST", body: { field: "continues_from", to: "347", relation: "the door continues the elsewhere" } }),
    ctx("ep348"),
  )
  assert.equal(ok.status, 200)
  const body = await ok.json()
  assert.equal(body.edges[0].wheel.state, "created")
  assert.equal(body.landing.landing.commit.state, "committed")
  assert.equal(body.ok, true)
})

test("POST {ref}/inquiry weaves an artefact by name, refuses a path, lands the copy", async () => {
  const artefact = join(process.env.MIADI_INQUIRY_ROOT, "ep348-a-question-260904-abc")
  await mkdir(artefact, { recursive: true })
  await writeFile(join(artefact, "README.md"), "# a question\n")

  const escape = await inquiry.POST(req("/api/chronicle/episodes/ep348/inquiry", { method: "POST", body: { artefact: "../../etc" } }), ctx("ep348"))
  assert.equal(escape.status, 422)
  assert.equal((await escape.json()).error, "invalid_artefact")

  const ok = await inquiry.POST(
    req("/api/chronicle/episodes/ep348/inquiry", { method: "POST", body: { artefact: "ep348-a-question-260904-abc", issue: "miadisabelle/Etuaptmumk-RSM#265" } }),
    ctx("ep348"),
  )
  assert.equal(ok.status, 200)
  const body = await ok.json()
  assert.equal(body.inquiry.synced.status, "synced")
  assert.equal(body.inquiry.related.issue, "miadisabelle/Etuaptmumk-RSM#265")
  assert.match(body.inquiry.artefactSide, /another repository/)
  assert.equal(body.landing.landing.commit.state, "committed")
  assert.match(git(repos.gitRoot, "show", "--stat", "--format=", "HEAD"), /inquiry\/ep348-a-question-260904-abc\/README\.md/)
})

test("POST {ref}/land and {ref}/register are idempotent recovery verbs", async () => {
  const landed = await land.POST(req("/api/chronicle/episodes/ep348/land", { method: "POST", body: {} }), ctx("ep348"))
  assert.equal(landed.status, 200)
  const body = await landed.json()
  assert.equal(body.landing.commit.state, "owed")
  assert.match(body.landing.commit.observed, /nothing to commit/)
  assert.equal(body.ok, true)

  const redeemed = await register.POST(req("/api/chronicle/episodes/ep348/register", { method: "POST", body: { dryRun: true } }), ctx("ep348"))
  assert.equal(redeemed.status, 200)
  assert.equal((await redeemed.json()).registration.state, "would-register")

  const denied = await register.POST(req("/api/chronicle/episodes/ep348/register", { method: "POST", body: {}, token: null }), ctx("ep348"))
  assert.equal(denied.status, 401)
})

test("POST {ref}/reviews: the review enters manifest and wheel and lands; the writer token leaves the circle owed to a person", async () => {
  const refused = await reviews.POST(req("/api/chronicle/episodes/ep348/reviews", { method: "POST", body: { review: `https://evil.example/review/${REVIEW}` } }), ctx("ep348"))
  assert.equal(refused.status, 422)
  assert.equal((await refused.json()).error, "invalid_review")
  const missing = await reviews.POST(req("/api/chronicle/episodes/ep348/reviews", { method: "POST", body: { review: "0b9c5e2a-1111-4222-8333-444455556666" } }), ctx("ep348"))
  assert.equal(missing.status, 404)
  const denied = await reviews.POST(req("/api/chronicle/episodes/ep348/reviews", { method: "POST", body: { review: REVIEW }, token: null }), ctx("ep348"))
  assert.equal(denied.status, 401)

  const added = await reviews.POST(req("/api/chronicle/episodes/ep348/reviews", { method: "POST", body: { review: `${service.url}/review/${REVIEW}`, relation: "uses-to-ground-vocabulary" } }), ctx("ep348"))
  assert.equal(added.status, 201)
  const body = await added.json()
  assert.equal(body.entry.relation, "uses-to-ground-vocabulary")
  assert.equal(body.entry.version, 3)
  assert.equal(body.wheel.edge.state, "created")
  assert.equal(body.ceremony.state, "owed")
  assert.match(body.ceremony.reason, /opened by a person/)
  assert.equal(body.landing.landing.commit.state, "committed")
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s"), /^ep348: review Software Fundamentals/)
  assert.ok(wheel.store.nodes.has(`review:${REVIEW}`))

  const listed = await reviews.GET(req("/api/chronicle/episodes/ep348/reviews", { token: null }), ctx("ep348"))
  assert.equal(listed.status, 200)
  const list = await listed.json()
  assert.deepEqual(list.reviews.map((r) => [r.id, r.version, r.latest_version, r.newer]), [[REVIEW, 3, 3, false]])
})

test("POST /api/chronicle/episodes {review} mints an episode born from the review", async () => {
  const minted = await collection.POST(req("/api/chronicle/episodes", { method: "POST", body: { review: `miadi-review:${REVIEW}`, number: 351, date: "2026-09-24" } }))
  assert.equal(minted.status, 201)
  const body = await minted.json()
  assert.equal(body.identity.name, "2026-09-24-episode-351-software-fundamentals-in-the-age-of-ai")
  assert.deepEqual(body.fromReview, ["title", "goal", "references"])
  assert.equal(body.review.entry.id, REVIEW)
  assert.equal(body.review.ceremony.state, "owed")
  assert.equal(body.ok, true)
})

test("POST /api/chronicle/episodes {review, dryRun}: review stays null, wouldAttachReview says what the live call would do (#682)", async () => {
  const asWriter = await collection.POST(req("/api/chronicle/episodes", { method: "POST", body: { review: `${service.url}/review/${REVIEW}?v=2`, number: 360, reviewRelation: "informs", dryRun: true } }))
  assert.equal(asWriter.status, 200)
  const body = await asWriter.json()
  assert.equal(body.ok, false)
  assert.equal(body.review, null)
  assert.equal(body.wouldAttachReview.version, 2)
  assert.equal(body.wouldAttachReview.latest_version, 3)
  assert.equal(body.wouldAttachReview.relation, "informs")
  assert.equal(body.wouldAttachReview.node_id, `review:${REVIEW}`)
  // The shared writer token is no person: the circle would be owed, and the reason says how to open it.
  assert.equal(body.wouldAttachReview.ceremony.expect, "owed")
  assert.match(body.wouldAttachReview.ceremony.reason, /opened by a person/)

  const declined = await collection.POST(req("/api/chronicle/episodes", { method: "POST", body: { review: REVIEW, number: 361, ceremony: false, dryRun: true } }))
  const quiet = await declined.json()
  // A caller who asks for no circle owes none.
  assert.deepEqual(quiet.wouldAttachReview.ceremony, { expect: "skipped", reason: "the caller asked for no ceremony (ceremony: false)" })
  assert.equal(git(repos.gitRoot, "status", "--porcelain", "--", "miadi-chronicle"), "")
})

test("POST {ref}/reviews {ceremony:false}: the review is attached and the ceremony is skipped, not owed (#682)", async () => {
  const minted = await collection.POST(req("/api/chronicle/episodes", { method: "POST", body: { title: "Quiet review", goal: "g", references: ["jgwill/Miadi#682"], number: 362, date: "2026-09-27" } }))
  assert.equal(minted.status, 201)
  const added = await reviews.POST(req("/api/chronicle/episodes/362/reviews", { method: "POST", body: { review: REVIEW, ceremony: false } }), ctx("362"))
  assert.equal(added.status, 201)
  const body = await added.json()
  assert.deepEqual(body.ceremony, { state: "skipped", reason: "the caller asked for no ceremony (ceremony: false)" })
  assert.equal(body.entry.ceremony, undefined)
  assert.equal(body.ok, true, "nothing is owed when the caller declined the circle")
})
