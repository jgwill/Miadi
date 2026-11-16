// Phase 1 of jgwill/Miadi#1032: a cold link carrying Episode 120 and a review lands on the
// add-review form with the review filled in. Signed in with MIADI_PERSON_TOKEN. Never submits.
import { chromium } from "@playwright/test"
import { appendFileSync } from "node:fs"
const BASE = process.env.BASE || "http://127.0.0.1:3392"
const OUT = new URL("./shots/", import.meta.url).pathname
const LOG = new URL("./walk.log", import.meta.url).pathname
const log = (s) => { appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`) }
const REVIEW = "https://miadi-review-service.vercel.app/review/575d122d-ccd9-4f28-b42c-3646ec2e9e04"
const browser = await chromium.launch({ channel: "chrome" })
for (const width of (process.env.WIDTHS || "1280,400").split(",").map(Number)) {
  for (const signedIn of [true, false]) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
    await ctx.routeWebSocket(/hmr/, (ws) => { const s = ws.connectToServer(); s.onMessage((m) => { if (!/"type":"restart"/.test(String(m))) ws.send(m) }); ws.onMessage((m) => s.send(m)) })
    const page = await ctx.newPage()
    let submitted = false
    page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/reviews")) submitted = true })
    if (signedIn) log(`sign-in ${(await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })).status()}`)
    await page.goto(`${BASE}/chronicle/120?review=${encodeURIComponent(REVIEW)}`, { waitUntil: "domcontentloaded", timeout: 240000 })
    const tag = `${width}-${signedIn ? "person" : "visitor"}`
    if (signedIn) {
      const field = page.locator("#reviews input[placeholder^='https://miadi-review-service']")
      await field.waitFor({ timeout: 240000 })
      await page.waitForTimeout(5000)
      const box = await page.locator("#review-with-circle").isChecked()
      const relation = await page.locator("#reviews input[placeholder='discusses']").inputValue()
      const top = await page.evaluate(() => { const r = document.querySelector("#reviews form").getBoundingClientRect(); return `${Math.round(r.top)}..${Math.round(r.bottom)} of ${window.innerHeight}` })
      const button = await page.locator("#reviews button[type=submit]").innerText()
      log(`${tag}: url ${page.url()} | field ${await field.inputValue()} | circle box ${box} | relation '${relation}' | form at ${top} | button '${button}' | overflow ${await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)}`)
    } else {
      await page.waitForTimeout(8000)
      const text = await page.locator("main").innerText()
      log(`${tag}: url ${page.url()} | sign-in door ${/Sign in/.test(text)} | form ${await page.locator("#reviews form").count()}`)
    }
    await page.screenshot({ path: `${OUT}${tag}.png` })
    log(`${tag}: POST sent ${submitted}`)
    await ctx.close()
  }
}
await browser.close()
log("done")
