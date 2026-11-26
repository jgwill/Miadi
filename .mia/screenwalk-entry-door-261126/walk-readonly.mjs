// Read-only walk on :3335 (jgwill/Miadi#1102): the record page's amend row, the amend page checked and its plan
// opened, the registration form, a registered id in the field form, and Episode 257's card. Any registry POST that
// is not a dry run is aborted, so nothing is written to the chronicle.
import { chromium } from "@playwright/test"
const BASE = process.argv[2]
const SHOTS = process.argv[3]
const browser = await chromium.launch({ channel: "chrome" })
const log = (...a) => console.log(...a)
let blocked = 0
async function ctxFor(width) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  await ctx.route("**/api/screenwalks/registrations**", (route) => {
    const q = route.request()
    if (q.method() === "GET") return route.continue()
    let body = {}
    try { body = JSON.parse(q.postData() ?? "{}") } catch {}
    if (body.dry_run === true) return route.continue()
    blocked++
    return route.abort()
  })
  const r = await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  if (!r.ok()) throw new Error("login " + r.status())
  return ctx
}
async function ready(page, loc) {
  await loc.waitFor({ timeout: 120000 })
  for (let i = 0; i < 120; i++) { if (await loc.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps")))) return; await page.waitForTimeout(500) }
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
for (const width of [1280, 400]) {
  const ctx = await ctxFor(width)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/screenwalks/2611260648`, { waitUntil: "domcontentloaded", timeout: 240000 })
  const row = page.getByRole("link", { name: /This record, through the entry door/ })
  await row.waitFor({ timeout: 240000 }); await row.evaluate((a) => a.scrollIntoView({ block: "center" })); await page.waitForTimeout(400)
  log(width, "record: amend row", await row.getAttribute("href"), "overflow", await overflow(page))
  await page.screenshot({ path: `${SHOTS}/record-amend-row-${width}.png` })
  await page.goto(`${BASE}/screenwalks/new?amend=2611260648`, { waitUntil: "domcontentloaded", timeout: 240000 })
  const area = page.locator("textarea").first(); await ready(page, area)
  await page.screenshot({ path: `${SHOTS}/amend-open-${width}.png` })
  const entry = JSON.parse(await area.inputValue())
  entry.relations = entry.relations.filter((x) => x.id !== "continued-by-002")
  await area.fill(JSON.stringify(entry, null, 2))
  await page.getByLabel(/Why this amendment/).fill("2611260729-002 states the continues relation (continues-001); this record no longer states it a second time.")
  await page.getByRole("button", { name: /Check, writing nothing/ }).click()
  const said = page.getByText(/This is an amendment/); await said.waitFor({ timeout: 120000 })
  await said.evaluate((el) => el.scrollIntoView({ block: "center" }))
  log(width, "amend check:", (await said.innerText()).slice(0, 160))
  await page.screenshot({ path: `${SHOTS}/amend-checked-${width}.png` })
  await page.getByRole("button", { name: /Amend…/ }).click()
  const plan = page.getByText(/It writes revision/); await plan.waitFor({ timeout: 30000 })
  await plan.evaluate((el) => el.scrollIntoView({ block: "center" }))
  log(width, "plan overflow", await overflow(page))
  await page.screenshot({ path: `${SHOTS}/amend-plan-${width}.png` })
  await page.goto(`${BASE}/screenwalks/new`, { waitUntil: "domcontentloaded", timeout: 240000 })
  const idf = page.getByLabel(/Screenwalk id/); await ready(page, idf)
  const creative = page.getByText(/Creative title, kept as written/); await creative.evaluate((el) => el.scrollIntoView({ block: "center" }))
  await page.screenshot({ path: `${SHOTS}/register-titles-${width}.png` })
  await idf.fill("2611260729-002")
  await page.getByLabel(/Video's watch page/).fill("https://www.youtube.com/watch?v=dNTwut6Cl_Q")
  await page.getByLabel(/Safe title/).fill("screenwalk-2611260729-002-BuildingTheDevelopmentalEditor")
  await page.getByRole("button", { name: /Check, writing nothing/ }).click()
  const toRecord = page.getByRole("link", { name: /from its record/ }); await toRecord.waitFor({ timeout: 120000 })
  await toRecord.evaluate((el) => el.scrollIntoView({ block: "center" }))
  log(width, "field form on a registered id: link", await toRecord.getAttribute("href"))
  await page.screenshot({ path: `${SHOTS}/register-registered-id-${width}.png` })
  await page.goto(`${BASE}/chronicle/257`, { waitUntil: "domcontentloaded", timeout: 240000 })
  const card = page.locator("#walk-relations"); await card.waitFor({ timeout: 240000 })
  await card.evaluate((el) => el.scrollIntoView({ block: "start" })); await page.waitForTimeout(800)
  log(width, "episode 257: relations", await card.locator("[data-relation]").count(), "overflow", await overflow(page))
  await page.screenshot({ path: `${SHOTS}/episode-257-relations-${width}.png` })
  await ctx.close()
}
log("writes blocked:", blocked)
await browser.close()
