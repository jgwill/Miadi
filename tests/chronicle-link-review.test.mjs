/**
 * A link that opens an episode's add-review form with the review filled in
 * (app/chronicle/lib/linkReview.ts): `/chronicle/<episode>?review=<review>`.
 * The form itself, its relation word and its talking-circle box stay as they
 * are; this only decides what the link may put in the review field.
 *
 *   node --test tests/chronicle-link-review.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { reviewToLink } from "../app/chronicle/lib/linkReview.ts"

const ID = "575d122d-ccd9-4f28-b42c-3646ec2e9e04"
const URL_ = `https://miadi-review-service.vercel.app/review/${ID}`

test("a review page address, a miadi-review address or a bare id is put in the form as given", () => {
  assert.equal(reviewToLink(URL_), URL_)
  assert.equal(reviewToLink(`miadi-review:${ID}`), `miadi-review:${ID}`)
  assert.equal(reviewToLink(`miadi-review://${ID}`), `miadi-review://${ID}`)
  assert.equal(reviewToLink(`  ${ID}  `), ID)
})

test("the first of a repeated parameter is the one used", () => {
  assert.equal(reviewToLink([URL_, "https://example.com/other"]), URL_)
})

test("a link without a review id fills nothing", () => {
  assert.equal(reviewToLink(undefined), undefined)
  assert.equal(reviewToLink(""), undefined)
  assert.equal(reviewToLink("discusses"), undefined)
  assert.equal(reviewToLink("https://miadi-review-service.vercel.app/review/"), undefined)
  assert.equal(reviewToLink("x".repeat(600) + ID), undefined)
})
