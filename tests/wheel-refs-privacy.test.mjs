/**
 * Live privacy check for ceremony and circle references
 * (rispecs/miadi-chronicle-dsl/SPEC.md §9.4, jgwill/Miadi#680).
 *
 * Renders the demo article from a running Miadi and asserts that a reader who
 * is not signed in receives none of what the referenced ceremony and circle
 * say: not in the HTML, and not in the page's flight data. With a person's
 * token, the same page carries the ceremony's intention.
 *
 *   node tests/wheel-refs-privacy.test.mjs
 *   MIADI_TEST_BASE=http://127.0.0.1:3335 MIADI_PERSON_TOKEN=… node tests/wheel-refs-privacy.test.mjs
 *
 * It asks as a visitor from outside, whatever the host trusts of its own
 * requests, and says so and stops when no Miadi or no wheel answers.
 *
 * The signed-in half runs only when MIADI_PERSON_TOKEN is set, and that
 * person must sit in the circle (an admin does).
 */

import assert from "node:assert/strict"

const BASE = (process.env.MIADI_TEST_BASE ?? "http://127.0.0.1:3335").replace(/\/$/, "")
const WHEEL = (process.env.MIADI_CHRONICLE_MW_URL ?? process.env.MW_API_URL ?? "http://127.0.0.1:8040").replace(/\/$/, "")
const TOKEN = process.env.MIADI_PERSON_TOKEN?.trim()
const SLUG = "ceremonies-and-circles-get-an-address-202609270900"
const CEREMONY = "c63c657a-be40-443a-b20f-bcbdf9da9d30"
const CIRCLE = "circle:1789710466736:2b6wpp"

/** What a proxy says of a visitor: without it, a request from this host can be read as one of the host's own. */
const VISITOR = { "x-forwarded-for": "203.0.113.9", "x-forwarded-host": "example.org" }

for (const [name, url] of [["Miadi", `${BASE}/api/config`], ["wheel", WHEEL]]) {
  const up = await fetch(url, { signal: AbortSignal.timeout(10_000) }).then(() => true, () => false)
  if (!up) {
    console.log(`skipped: no ${name} answers`)
    process.exit(0)
  }
}

async function json(url) {
  const res = await fetch(url)
  assert.equal(res.ok, true, `${url} answered ${res.status}`)
  return res.json()
}

async function page(cookie) {
  const res = await fetch(`${BASE}/articles/${SLUG}`, { headers: cookie ? { ...VISITOR, cookie } : VISITOR })
  assert.equal(res.status, 200, `the article answered ${res.status}`)
  return res.text()
}

/** Every form a string can take in the HTML or in the RSC flight data. */
function forms(text) {
  const html = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;")
  return [...new Set([text, html, JSON.stringify(text).slice(1, -1)])]
}

let passed = 0
async function test(name, fn) {
  await fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log("ceremony and circle references: privacy")

const ceremonyDoc = await json(`${WHEEL}/api/ceremonies/${CEREMONY}`)
const ceremony = ceremonyDoc.ceremony ?? ceremonyDoc
const circleDoc = await json(`${WHEEL}/api/nodes/${encodeURIComponent(CIRCLE)}`)
const circle = circleDoc.node ?? circleDoc
const secrets = [...ceremony.intentions, circle.metadata?.intention].filter((s) => typeof s === "string" && s.length > 8)
assert.ok(secrets.length > 0, "the fixture ceremony and circle carry an intention to look for")

await test("a reader who is not signed in gets hidden chips and none of the intentions", async () => {
  const html = await page()
  assert.ok(html.includes('data-miadi-private="true"'), "hidden chips rendered")
  assert.ok(!html.includes("data-miadi-ceremony="), "no readable ceremony view")
  assert.ok(!html.includes("data-miadi-circle="), "no readable circle view")
  for (const secret of secrets) {
    for (const form of forms(secret)) assert.ok(!html.includes(form), `leaked: ${form}`)
  }
  assert.ok(html.includes("sign in or take your seat to see what it holds"), "episode lists say how to see them")
})

if (TOKEN) {
  await test("a person seated in the circle reads the ceremony's intention", async () => {
    const html = await page(`miadi_identity=${encodeURIComponent(TOKEN)}`)
    assert.ok(html.includes(`data-miadi-ceremony="${CEREMONY}"`), "readable ceremony view")
    assert.ok(html.includes(`data-miadi-circle="${CIRCLE}"`), "readable circle view")
    assert.ok(forms(ceremony.intentions[0]).some((f) => html.includes(f)), "the intention is on the page")
  })
} else {
  console.log("  - signed-in half skipped: set MIADI_PERSON_TOKEN")
}

console.log(`\n${passed} tests passed`)
