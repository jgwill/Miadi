import assert from "node:assert/strict"
import test from "node:test"

import { parseReviewRef, readEpisodeReviews, reviewNodeId, reviewJsonUrl } from "../dist/index.js"

const ID = "1e1ba57a-9e30-41ea-8126-5735c3f344bd"
const BASE = "https://miadi-review-service.vercel.app"

test("parseReviewRef reads every published form on the configured origin", () => {
  const page = { id: ID, url: `${BASE}/review/${ID}`, base: BASE }
  assert.deepEqual(parseReviewRef(`${BASE}/review/${ID}`), page)
  assert.deepEqual(parseReviewRef(`${BASE}/review/${ID}/json`), page)
  assert.deepEqual(parseReviewRef(`${BASE}/review/${ID}/raw?v=2`), { ...page, version: 2 })
  assert.deepEqual(parseReviewRef(`miadi-review:${ID}`), page)
  assert.deepEqual(parseReviewRef(`review:${ID}`), page)
  assert.deepEqual(parseReviewRef(ID.toUpperCase()), page)
})

test("parseReviewRef refuses other origins, other paths and non-uuids", () => {
  assert.equal(parseReviewRef(`https://evil.example/review/${ID}`), null)
  assert.equal(parseReviewRef(`${BASE}/api/reviews/${ID}`), null)
  assert.equal(parseReviewRef(`${BASE}/review/not-a-uuid`), null)
  assert.equal(parseReviewRef(""), null)
  assert.equal(parseReviewRef(42), null)
  // Another deployment is accepted only when it is the configured base.
  assert.equal(parseReviewRef(`https://reviews.example/review/${ID}`)?.id, undefined)
  assert.equal(parseReviewRef(`https://reviews.example/review/${ID}`, { base: "https://reviews.example" })?.id, ID)
})

test("readEpisodeReviews reads structured entries and Episode 345 references, one per review", () => {
  const other = "6394c566-081e-4f89-bace-3758066534a1"
  const reviews = readEpisodeReviews({
    references: ["jgwill/Miadi#630", `miadi-review:${other}`, `miadi-review:${ID}`],
    reviews: [
      { id: ID, url: `${BASE}/review/${ID}`, title: "Pocock", version: 2, relation: "discusses", added: new Date("2026-09-24T10:00:00Z"), ceremony: "c1", circle: "circle:x" },
      { id: "nope" },
      { id: ID, title: "duplicate" },
    ],
  })
  assert.deepEqual(reviews, [
    { id: ID, url: `${BASE}/review/${ID}`, title: "Pocock", version: 2, relation: "discusses", added: "2026-09-24T10:00:00.000Z", ceremony: "c1", circle: "circle:x", declared: "reviews" },
    { id: other, url: `${BASE}/review/${other}`, declared: "references" },
  ])
  assert.deepEqual(readEpisodeReviews(null), [])
})

test("node ids and json urls follow the wheel and service conventions", () => {
  assert.equal(reviewNodeId(ID.toUpperCase()), `review:${ID}`)
  assert.equal(reviewJsonUrl(ID, BASE, 3), `${BASE}/review/${ID}/json?v=3`)
})
