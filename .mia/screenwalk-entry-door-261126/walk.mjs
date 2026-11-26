// Walk of the entry door's amend route and Episode 257's gathering (jgwill/Miadi#1102), on a side server whose
// chronicle is a copy (MIADI_SCREENWALK_LANDING=off). Signs in as Guillaume with MIADI_PERSON_TOKEN.
import { chromium } from "@playwright/test"
const BASE = process.argv[2] ?? "http://127.0.0.1:3393"
const SHOTS = new URL("./shots/", import.meta.url).pathname
const only = process.argv[3] ?? "all"
const browser = await chromium.launch({ channel: "chrome" })
const log = (...a) => console.log(...a)
async function ctxFor(width) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  await ctx.routeWebSocket(/hmr|webpack-hmr|_next\/turbopack/, (ws) => { const s = ws.connectToServer(); s.onMessage((m) => { if (!/"type":"restart"/.test(String(m))) ws.send(m) }); ws.onMessage((m) => s.send(m)) })
  const r = await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  if (!r.ok()) throw new Error("login " + r.status())
  return ctx
}
async function hydrated(locator) {
  await locator.waitFor({ timeout: 240000 })
  for (let i = 0; i < 120; i++) {
    if (await locator.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps")))) return
    await new Promise((r) => setTimeout(r, 500))
  }
}
async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

const widths = (process.argv[4] ?? "1280,400").split(",").map(Number)
for (const width of widths) {
  const ctx = await ctxFor(width)
  const page = await ctx.newPage()
  if (only === "all" || only === "record") {
    await page.goto(`${BASE}/screenwalks/2611260648`, { waitUntil: "domcontentloaded", timeout: 240000 })
    const row = page.getByRole("link", { name: /This record, through the entry door/ })
    await row.waitFor({ timeout: 240000 })
    await row.evaluate((a) => a.scrollIntoView({ block: "center" }))
    await page.waitForTimeout(500)
    log(width, "record: correct row href", await row.getAttribute("href"), "overflow", await overflow(page))
    await page.screenshot({ path: `${SHOTS}record-correct-row-${width}.png` })
  }
  if (only === "all" || only === "amend") {
    await page.goto(`${BASE}/screenwalks/new?amend=2611260648`, { waitUntil: "domcontentloaded", timeout: 240000 })
    const area = page.locator("textarea").first()
    await hydrated(area)
    const entry = JSON.parse(await area.inputValue())
    log(width, "amend: prefilled", entry.screenwalk, "relations", entry.relations.length)
    await page.screenshot({ path: `${SHOTS}amend-open-${width}.png` })
    entry.relations = entry.relations.filter((x) => x.id !== "continued-by-002")
    await area.fill(JSON.stringify(entry, null, 2))
    const note = page.getByLabel(/Why this amendment/)
    await note.fill("2611260729-002 states the continues relation (continues-001); this record no longer states it a second time.")
    await page.getByRole("button", { name: /Check, writing nothing/ }).click()
    const said = page.getByText(/This is an amendment/)
    await said.waitFor({ timeout: 120000 })
    await said.evaluate((el) => el.scrollIntoView({ block: "center" }))
    log(width, "amend: check says", (await said.innerText()).slice(0, 200))
    await page.screenshot({ path: `${SHOTS}amend-checked-${width}.png` })
    await page.getByRole("button", { name: /Amend…/ }).click()
    const plan = page.getByText(/It writes revision/)
    await plan.waitFor({ timeout: 30000 })
    await plan.evaluate((el) => el.scrollIntoView({ block: "center" }))
    log(width, "amend: plan overflow", await overflow(page))
    await page.screenshot({ path: `${SHOTS}amend-plan-${width}.png` })
    if (width === 1280) {
      const posts = []
      page.on("request", (q) => q.method() !== "GET" && posts.push(q.url()))
      await page.getByRole("button", { name: /^Amend$/ }).click()
      const done = page.getByText(/^Amended /)
      await done.waitFor({ timeout: 120000 })
      await done.evaluate((el) => el.scrollIntoView({ block: "center" }))
      log(width, "amend: result", (await done.innerText()).slice(0, 200), "| writes sent", posts.length)
      await page.screenshot({ path: `${SHOTS}amend-done-${width}.png` })
    }
  }
  if (only === "all" || only === "episode") {
    await page.goto(`${BASE}/chronicle/257`, { waitUntil: "domcontentloaded", timeout: 240000 })
    const card = page.locator("#walk-relations")
    await card.waitFor({ timeout: 240000 })
    await card.evaluate((el) => el.scrollIntoView({ block: "start" }))
    await page.waitForTimeout(800)
    const n = await card.locator("[data-relation]").count()
    log(width, "episode: relations shown", n, "groups", await card.locator("h3").allInnerTexts(), "overflow", await overflow(page))
    await page.screenshot({ path: `${SHOTS}episode-257-relations-${width}.png` })
    // A tall phone shot of the whole card.
    const box = await card.boundingBox()
    if (box) await page.screenshot({ path: `${SHOTS}episode-257-relations-card-${width}.png`, clip: { x: 0, y: box.y, width, height: Math.min(box.height + 10, 4000) }, fullPage: true })
  }
  await ctx.close()
}
await browser.close()
