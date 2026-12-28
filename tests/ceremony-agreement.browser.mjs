/**
 * Where the agreement of a ceremony stands on the ceremony's page, and that the page fills a phone (jgwill/Miadi#1440).
 *
 * Run against a Miadi app that holds this branch, named in MIADI_TEST_BASE_URL. Every answer of its doors is given here,
 * so no ceremony is read and nothing is kept. MIADI_BROWSER_EVIDENCE_DIR keeps a picture of each state.
 */
import assert from "node:assert/strict"
import { mkdirSync } from "node:fs"
import { join } from "node:path"
import { after, before, test } from "node:test"
import { webkit } from "@playwright/test"

const base = process.env.MIADI_TEST_BASE_URL
const evidence = process.env.MIADI_BROWSER_EVIDENCE_DIR
const skip = base ? false : "no Miadi app: set MIADI_TEST_BASE_URL"
const ID = "11111111-71d8-415f-a3ea-61064bdee6d4"
const T0 = "2026-12-12T21:56:00.000Z"
const LONG = `https://an-address.example/${"with-no-space-in-it/".repeat(12)}`
const ADA = "node:human:178971064906:person", BEN = "node:human:178971066321:person"
const sha256 = "a".repeat(64)
const text = { version: 1, date: "2026-12-25", sha256, title: { en: "We make this together", fr: "On crée ceci ensemble" }, points: { en: ["One.", "Two."], fr: ["Un.", "Deux."] }, button: { en: "We make this together", fr: "On crée ceci ensemble" } }
const accepted = { at: "2026-12-26T15:10:00.000Z", version: 1, sha256, current: true }

/** `holding`: who accepted, of ada, who reads the page, and ben. */
const agreement = (holding) => ({
  ceremony: ID, shared_creation: holding.length > 0, text, earlier_texts: [], accept_at: "https://page.example/api/agreement",
  people: [[ADA, "Ada"], [BEN, "Ben"]].map(([person, name]) => ({ person, name, seat: true, holds: holding.includes(name), accepted: holding.includes(name) ? accepted : null, stopped_at: null, before: [] })),
  you: { person: ADA, name: "Ada", seat: true },
})
const ceremony = (words) => ({
  ceremony: { id: ID, type: "talking_circle", direction: "east", participants: [ADA, BEN], medicines_used: [], intentions: [`A made-up reason ${words}`], timestamp: T0, circle_id: "circle:1" },
  episode: words ? { episode_path: "2026-12-01-episode-908-made-up", episode_number: 908, summary: { title: `A made-up episode ${words}`, goal: `A goal ${words}`, status: "vessel", number_label: "908", date: "2026-12-01" } } : null,
  siblings: [], subject: null, circle: { id: "circle:1", name: "A made-up circle", members: [{ person_id: ADA, role: "facilitator", name: "Ada" }, { person_id: BEN, role: "member", name: "Ben" }] },
  turns: [{ id: "t1", title: "turn", speaker: BEN, speaker_name: "Ben", prose: `A made-up turn ${words} ${words && "w".repeat(120)}`, description: "", timestamp: T0, witnesses: [], witness_names: [], responses: [], reactions: [] }],
  diary: words ? [{ id: "d1", participant: BEN, phase: "opening", entryType: "reflection", content: `A made-up entry ${words} ${"w".repeat(120)}`, timestamp: T0 }] : [],
  handoffs: [], closing: null, closed: false, names: { [ADA]: "Ada", [BEN]: "Ben" }, beings: {},
  me: { id: ADA, name: "Ada", role: "participant", member: true, facilitator: true }, can: { speak: true, witness: true, respond: true, diary: true, close: true, ask: true },
})
const sessions = { participations: [1, 2].map((n) => ({ id: `${ID}/p${n}`, role: "companion", started_at: T0, session: { tmux: "a-made-up-session-".repeat(8) + n, session_id: `s${n}` } })), seats: {} }

let browser
before(async () => {
  if (skip) return
  browser = await webkit.launch()
  if (evidence) mkdirSync(evidence, { recursive: true })
})
after(async () => { await browser?.close() })

async function open({ holding = [], width = 390, words = "", address = "" }, run) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, locale: "en-CA" })
  try {
    const page = await context.newPage()
    await page.route("https://page.example/**", (route) => route.fulfill({ body: "{}" }))
    await page.route(`${base}/api/**`, (route) => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname)
      const json = path === `/api/ceremony/${ID}` ? ceremony(words)
        : path.endsWith("/agreement") ? agreement(holding)
        : path.endsWith("/participations") ? (words ? sessions : { participations: [], seats: {} })
        : path.endsWith("/reviews") ? { reviews: words ? [{ id: "r1", url: "https://review.example", title: `A made-up review ${words}`, declared: "reviews" }] : [] }
        : null
      return route.fulfill(json ? { json } : { status: 404, json: { error: "not here" } })
    })
    await page.goto(`${base}/ceremony/${ID}${address}`)
    const card = page.locator("#agreement")
    await card.waitFor()
    await run({ page, card, line: card.locator("h2 button"), bar: page.getByRole("navigation", { name: "In this ceremony" }).getByRole("link", { name: "Agreement" }), shot: (name) => evidence && page.screenshot({ path: join(evidence, `${name}-${width}.png`), fullPage: true }) })
  } finally {
    await context.close()
  }
}
const inView = (card) => card.evaluate((node) => { const { top } = node.getBoundingClientRect(); return top >= 0 && top < innerHeight / 2 })

test("where nobody holds it, it is one closed line, the last of the page, with no sign in the bar", { skip }, async () => {
  await open({}, async ({ page, card, line, bar, shot }) => {
    assert.equal(await line.getAttribute("aria-expanded"), "false")
    assert.match(await line.innerText(), /We make this together ·\s+read the text/)
    assert.equal(await card.locator("li").count(), 0)
    assert.equal(await bar.count(), 0)
    assert.equal(await card.evaluate((node) => [...document.querySelectorAll("main *")].every((other) => other.contains(node) || node.contains(other) || other.getBoundingClientRect().bottom <= node.getBoundingClientRect().top)), true, "nothing stands under it")
    await shot("nobody")
    await line.click()
    await card.getByRole("button", { name: "We make this together", exact: true }).waitFor()
    assert.equal(await card.locator("ol li").count(), 2)
    await page.keyboard.press("Enter")
    assert.equal(await line.getAttribute("aria-expanded"), "false", "the line that opened it closes it")
  })
})

test("where somebody holds it, one row under why the ceremony is held says who, and opens in place", { skip }, async () => {
  for (const width of [390, 820]) {
    await open({ holding: ["Ben"], width }, async ({ page, card, line, bar, shot }) => {
      assert.match(await line.innerText(), /We make this together ·\s+Ben accepted/)
      const { height, y } = await line.boundingBox()
      assert.ok(height >= 44 && height < 50, `one row, ${height} px`)
      assert.ok(y < (await page.locator("#turns").boundingBox()).y)
      await shot("somebody")
      await line.click()
      await card.getByRole("button", { name: "Close", exact: true }).click()
      assert.equal(await line.evaluate((node) => node === document.activeElement), true)
      await bar.click()
      assert.equal(await line.getAttribute("aria-expanded"), "true", "the bar opens it")
    })
  }
})

test("whoever holds it reads the day on one row, and how to stop is inside", { skip }, async () => {
  await open({ holding: ["Ada", "Ben"] }, async ({ card, line, shot }) => {
    assert.match(await line.innerText(), /We make this together ·\s+you accepted 26 Dec/)
    assert.ok((await line.boundingBox()).height < 50)
    assert.equal(await card.getByRole("button", { name: "How to stop" }).count(), 0)
    await shot("mine")
    await line.click()
    await card.getByRole("button", { name: "How to stop" }).waitFor()
  })
})

test("coming back from the touch, or by its address, it is open and in view wherever it stands", { skip }, async () => {
  for (const [address, holding, words] of [
    ["?agreement=accepted", ["Ada"], "You accepted on"],
    ["?agreement=stopped", [], "One."],
    ["?agreement_refused=device", [], "That device cannot say that it is you."],
    ["#agreement", [], "One."],
  ]) {
    await open({ address, holding }, async ({ page, card, line }) => {
      await card.getByText(words).waitFor()
      assert.equal(await line.getAttribute("aria-expanded"), "true", address)
      await page.waitForFunction(() => { const { top } = document.getElementById("agreement").getBoundingClientRect(); return top >= 0 && top < innerHeight / 2 })
      assert.equal(await inView(card), true, address)
    })
  }
})

test("long words of an episode, a turn, a diary, a session and a review leave the page as wide as the phone", { skip }, async () => {
  for (const width of [360, 390, 440]) {
    await open({ words: LONG, width }, async ({ page, shot }) => {
      await page.getByText("A made-up review").waitFor()
      await page.locator("#sessions").waitFor()
      await shot("long-words")
      const [page_, column] = await page.evaluate(() => [document.documentElement, document.getElementById("main-content")].map((node) => [node.scrollWidth, node.clientWidth]))
      assert.deepEqual([page_, column], [[width, width], [width, width]])
    })
  }
})
