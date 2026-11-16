/**
 * Reviews on their own (jgwill/Miadi#1032), against the real route handlers:
 *
 *   GET /api/reviews/search?q=   a review by its title or its id, held by an episode or not,
 *                                with every episode the reader may see that holds it
 *   reviewHolderCount            how many episodes hold a review, the ones a visitor may not
 *                                see included; the resolve door answers it as `holder_count`
 *                                (its route's import chain loads a .tsx module this harness
 *                                cannot, so the door's field is checked on a running server)
 *
 * Run:
 *   node --experimental-transform-types --test tests/review-search-route.test.mjs
 *
 * The chronicle is a throwaway root and the review service is a stub behind
 * globalThis.fetch: nothing here touches /srv/miadi or the network.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/pde/fs-store": "pde-fs-store-none.mjs" } })

const WRITER = "test-writer-token-jgwill-miadi-1032-review-search"
const SERVICE = "https://miadi-review-service.vercel.app"
const HELD_PUBLIC = "4c59843a-6d11-4f79-9d84-e31aacac4fc8"
const HELD_COMMUNITY = "e29a4fc3-302a-4309-8ad9-39085ee26283"
const UNHELD = "575d122d-ccd9-4f28-b42c-3646ec2e9e04"
const PUBLIC_EP = "2026-07-10-episode-920-public-holder-under-test"
const COMMUNITY_EP = "2026-07-11-episode-921-community-holder-under-test"
const TITLES = {
  [HELD_PUBLIC]: "Structuring Embodied Capture and Relational Film Production in the Miadi Factory",
  [HELD_COMMUNITY]: "Engineering Dual-Layer Narrative and Observability",
  [UNHELD]: "Babysitting an Overly Agreeable AI | Development Diary 001",
}

let root
let search
let holderCount
let realFetch
const serviceCalls = []

function episode(folder, number, audience, reviews) {
  fs.mkdirSync(path.join(root, folder))
  const lines = [`episode: ${number}`, `title: Holder ${number}`, "status: open", `audience: ${audience}`, "reviews:"]
  for (const r of reviews) lines.push(`  - id: ${r.id}`, `    url: ${SERVICE}/review/${r.id}`, `    title: "${TITLES[r.id]}"`, `    version: ${r.version}`, `    relation: ${r.relation}`)
  fs.writeFileSync(path.join(root, folder, "episode.yaml"), lines.join("\n") + "\n")
}

before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "review-search-"))
  episode(PUBLIC_EP, 920, "public", [{ id: HELD_PUBLIC, version: 4, relation: "source_screenwalk" }])
  episode(COMMUNITY_EP, 921, "community", [
    { id: HELD_COMMUNITY, version: 10, relation: "is-screenwalked-in" },
    { id: HELD_PUBLIC, version: 3, relation: "discusses" },
  ])
  process.env.MIADI_CHRONICLE_ROOT = root
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_REVIEW_TOKEN = "test-review-service-token-1032"
  delete process.env.MIADI_REVIEW_BASE_URL
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE

  realFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url)
    if (url.origin !== SERVICE) return realFetch(input, init)
    serviceCalls.push({ path: url.pathname, q: url.searchParams.get("q"), auth: new Headers(init?.headers).get("authorization") })
    const one = url.pathname.match(/^\/review\/([0-9a-f-]{36})\/json$/)
    if (one) {
      const title = TITLES[one[1]]
      return title ? Response.json({ id: one[1], title, latest_version: 5 }) : new Response("not found", { status: 404 })
    }
    if (url.pathname === "/api/reviews/search") {
      if (new Headers(init?.headers).get("authorization") !== `Bearer ${process.env.MIADI_REVIEW_TOKEN}`) return Response.json({ error: "unauthorized" }, { status: 401 })
      const words = (url.searchParams.get("q") ?? "").toLowerCase().split(/\s+/).filter(Boolean)
      const results = Object.entries(TITLES)
        .filter(([id, title]) => words.every((w) => title.toLowerCase().includes(w) || id.startsWith(w)))
        .map(([id, title]) => ({ id, title, latest_version: 5, url: `${SERVICE}/review/${id}` }))
      return Response.json({ query: url.searchParams.get("q"), count: results.length, results })
    }
    return new Response("not found", { status: 404 })
  }

  search = await importRoute("app/api/reviews/search/route.ts")
  ;({ reviewHolderCount: holderCount } = await importRoute("app/chronicle/lib/artefactRef.ts"))
})

after(() => {
  globalThis.fetch = realFetch
  fs.rmSync(root, { recursive: true, force: true })
})

const asPerson = { authorization: `Bearer ${WRITER}` }
async function get(handler, url, headers = {}) {
  const response = await handler.GET(new Request(`http://localhost:3335${url}`, { headers }))
  return { status: response.status, body: await response.json() }
}
const find = (q, headers) => get(search, `/api/reviews/search?q=${encodeURIComponent(q)}`, headers)

test("a review no episode holds is found by its title, with nowhere it is held", async () => {
  const { status, body } = await find("Babysitting an Overly Agreeable AI", asPerson)
  assert.equal(status, 200)
  const hit = body.reviews.find((r) => r.id === UNHELD)
  assert.ok(hit, JSON.stringify(body))
  assert.equal(hit.title, TITLES[UNHELD])
  assert.equal(hit.url, `${SERVICE}/review/${UNHELD}`)
  assert.deepEqual(hit.holders, [])
  assert.equal(serviceCalls.at(-1).auth, `Bearer ${process.env.MIADI_REVIEW_TOKEN}`)
})

test("a review is found by its id, or its page address, without searching the service", async () => {
  for (const q of [UNHELD, `${SERVICE}/review/${UNHELD}`, `miadi-review:${UNHELD}`]) {
    const before = serviceCalls.length
    const { status, body } = await find(q)
    assert.equal(status, 200)
    assert.deepEqual(body.reviews.map((r) => r.id), [UNHELD], q)
    assert.equal(body.reviews[0].title, TITLES[UNHELD])
    assert.ok(serviceCalls.slice(before).every((c) => c.path === `/review/${UNHELD}/json`), "only the public page of the review is read")
  }
})

test("a held review answers every episode the reader may see that holds it", async () => {
  const signed = await find("Structuring Embodied Capture", asPerson)
  const hit = signed.body.reviews.find((r) => r.id === HELD_PUBLIC)
  assert.deepEqual(hit.holders.map((h) => h.number).sort(), [920, 921])
  assert.deepEqual(hit.holders.find((h) => h.number === 920), { episode: PUBLIC_EP, number: 920, relation: "source_screenwalk", version: 4 })

  const visitor = await find(HELD_PUBLIC)
  assert.deepEqual(visitor.body.reviews[0].holders.map((h) => h.episode), [PUBLIC_EP], "a community episode is not named to a visitor")
})

test("a visitor finds held reviews by title from the episodes they may see, and the service's search stays for a person", async () => {
  const before = serviceCalls.length
  const visitor = await find("Structuring Embodied Capture")
  assert.equal(visitor.status, 200)
  assert.deepEqual(visitor.body.reviews.map((r) => r.id), [HELD_PUBLIC])
  assert.equal(visitor.body.service, "signed_out")
  assert.equal(serviceCalls.length, before, "a visitor's words never reach the review service")

  const hidden = await find("Engineering Dual-Layer")
  assert.deepEqual(hidden.body.reviews, [], "a review only a community episode holds is not offered to a visitor")
})

test("a host without the review token still answers what its episodes hold, and says the service was not searched", async () => {
  const token = process.env.MIADI_REVIEW_TOKEN
  delete process.env.MIADI_REVIEW_TOKEN
  process.env.MIADI_REVIEW_ENV_FILE = path.join(root, "no-such.env")
  try {
    const { body } = await find("Dual-Layer Narrative", asPerson)
    assert.deepEqual(body.reviews.map((r) => r.id), [HELD_COMMUNITY])
    assert.equal(body.service, "unavailable")
  } finally {
    process.env.MIADI_REVIEW_TOKEN = token
    delete process.env.MIADI_REVIEW_ENV_FILE
  }
})

test("an empty query is refused", async () => {
  const { status } = await find("  ", asPerson)
  assert.equal(status, 400)
})

test("the holder count includes the episodes a visitor may not see, and names none of them", async () => {
  assert.equal(holderCount(HELD_COMMUNITY), 1, "held only by a community episode")
  assert.equal(holderCount(HELD_PUBLIC), 2)
  assert.equal(holderCount(UNHELD), 0)
  assert.equal(typeof holderCount(HELD_PUBLIC), "number")
})
