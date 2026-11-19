// After shots on the side dev server, signed in with MIADI_PERSON_TOKEN. Nothing is written:
// every non-GET request is answered here (a reaction's POST is logged and answered 201), and the
// ceremony's reactions are added to its GET answer in the browser so their drawing can be seen.
import { chromium } from "@playwright/test"
import { appendFileSync } from "node:fs"
const BASE = process.env.BASE || "http://127.0.0.1:3393"
const OUT = new URL(process.env.OUT || "./shots-after/", import.meta.url).pathname
const LOG = `${OUT}walk.log`
const log = (s) => appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`)
const CIRCLE = "circle:1794690454412:ypaqrj"
const CEREMONY = "a2a5f1e9-ae4a-4d81-8d53-fbe90933b8e2"
const G = "node:human:1789710464906:v02y5m", AVA = "node:human:1789786084482:np9i46", JERRY = "node:human:1793984994409:gwdamn", MIETTE = "node:human:1789964479972:pnylj0"
const browser = await chromium.launch({ channel: "chrome" })
async function open(page, url, ready) {
  for (let i = 0; i < 4; i++) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 240000 })
      await page.waitForSelector(ready, { timeout: 120000 })
      await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => Object.keys(b).some((k) => k.startsWith("__reactProps"))), null, { timeout: 60000 }).catch(() => {})
      await page.waitForTimeout(1200)
      return true
    } catch (e) { log(`retry ${i + 1} ${url}: ${String(e).split("\n")[0]}`) }
  }
  return false
}
const metrics = (page) => page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, height: document.documentElement.scrollHeight }))
for (const width of (process.env.WIDTHS || "1280,400").split(",").map(Number)) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  const signed = await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  log(`sign-in ${width} ${signed.status()}`)
  await ctx.route("**/*", async (route) => {
    const req = route.request()
    if (req.method() === "GET" || req.url().includes("/api/identity/login")) return route.fallback()
    log(`HELD ${req.method()} ${req.url()} ${req.postData() ?? ""}`)
    if (req.url().includes("/respond")) return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ reaction: { changed: true } }) })
    return route.fulfill({ status: 204, body: "" })
  })
  await ctx.route(`**/api/ceremony/${CEREMONY}`, async (route) => {
    if (route.request().method() !== "GET") return route.fallback()
    const res = await route.fetch()
    const body = await res.json()
    const t = body.turns.find((x) => x.speaker !== G) ?? body.turns[0]
    if (t) t.reactions = [{ reaction: "light", people: [{ id: AVA, name: "Ava" }] }, { reaction: "gratitude", people: [{ id: G, name: "Guillaume" }, { id: JERRY, name: "Jerry (Gerico)" }] }]
    log(`injected reactions on turn ${t?.id} (speaker ${t?.speaker_name})`)
    return route.fulfill({ response: res, json: body })
  })
  const page = await ctx.newPage()
  page.on("pageerror", (e) => log(`pageerror ${e.message}`))

  if (await open(page, `${BASE}/circles/${encodeURIComponent(CIRCLE)}`, "nav[aria-label='In this circle']")) {
    await page.screenshot({ path: `${OUT}1-circle-${width}.png` })
    await page.screenshot({ path: `${OUT}1-circle-full-${width}.png`, fullPage: true })
    log(`circle ${width}: ${JSON.stringify(await metrics(page))}`)
    await page.locator("button[aria-label='How the members works']").first().click()
    await page.waitForTimeout(400)
    await page.locator("#members").screenshot({ path: `${OUT}2-circle-help-${width}.png` })
  }

  if (await open(page, `${BASE}/ceremony/${CEREMONY}`, "#turns-heading")) {
    await page.screenshot({ path: `${OUT}3-ceremony-${width}.png` })
    await page.screenshot({ path: `${OUT}3-ceremony-full-${width}.png`, fullPage: true })
    log(`ceremony ${width}: ${JSON.stringify(await metrics(page))}; nav links ${await page.locator("nav[aria-label='In this ceremony'] a").count()}`)
    await page.locator("button[aria-label='How the turns works']").click()
    await page.waitForTimeout(400)
    await page.locator("#turns > div").first().screenshot({ path: `${OUT}4-turns-help-${width}.png` })
    const group = page.locator("[role=group][aria-label='Answer this turn']").first()
    if (await group.count()) {
      await group.scrollIntoViewIfNeeded()
      await page.locator("#turns ol > li").first().screenshot({ path: `${OUT}5-turn-feedback-${width}.png` })
      await group.locator("button[aria-label^='Brings light']").click()
      await page.waitForTimeout(800)
      log(`turn feedback: buttons ${await group.locator("button").count()}`)
    } else log("no feedback group shown")
    const box = page.locator("#said")
    if (await box.count()) {
      await box.scrollIntoViewIfNeeded()
      await box.click()
      await box.pressSequentially("Merci @Je", { delay: 40 })
      await page.waitForTimeout(500)
      await page.locator("#your-turn").screenshot({ path: `${OUT}6-mention-${width}.png` })
      log(`mention options ${await page.locator("[role=listbox] [role=option]").count()}`)
      await box.press("Enter")
      await page.waitForTimeout(300)
      log(`after Enter the box says: ${JSON.stringify(await box.inputValue())}`)
      await box.fill("")
    }
    await page.locator("nav[aria-label='In this ceremony'] a[href='#diary']").click()
    await page.waitForTimeout(900)
    await page.screenshot({ path: `${OUT}7-jump-diary-${width}.png` })
    log(`after the Diary anchor: ${JSON.stringify(await page.evaluate(() => { const n = document.querySelector("nav[aria-label='In this ceremony']").getBoundingClientRect(); const d = document.getElementById("diary").getBoundingClientRect(); return { navTop: Math.round(n.top), navBottom: Math.round(n.bottom), diaryTop: Math.round(d.top), widths: [...document.querySelectorAll("nav[aria-label='In this ceremony'] a")].map((a) => Math.round(a.getBoundingClientRect().width)) } }))}`)
  }

  if (await open(page, `${BASE}/people/${encodeURIComponent(JERRY)}`, "main h1")) {
    await page.screenshot({ path: `${OUT}8-person-${width}.png` })
    log(`person ${width}: ${JSON.stringify(await metrics(page))}; rows ${await page.locator("main ul li").count()}`)
  }
  if (await open(page, `${BASE}/teachings?ask=${encodeURIComponent("How does a talking circle work, and how do I answer a turn?")}&about=${encodeURIComponent("miadi-chronicle://257")}#teaching-request`, "#teaching-request")) {
    await page.screenshot({ path: `${OUT}9-ask-${width}.png` })
    log(`ask ${width}: box says ${JSON.stringify(await page.locator("#teaching-request").inputValue())}, about says ${JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("input")].map((i) => i.value).filter(Boolean)))}`)
  }
  await ctx.close()
}
await browser.close()
log("done")
