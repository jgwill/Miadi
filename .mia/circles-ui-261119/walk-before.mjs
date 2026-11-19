// Before shots: one circle and one of its ceremonies on :3335 at 1280 and 400, signed in with MIADI_PERSON_TOKEN. Read-only.
import { chromium } from "@playwright/test"
import { appendFileSync } from "node:fs"
const BASE = process.env.BASE || "http://127.0.0.1:3335"
const OUT = new URL(process.env.OUT || "./shots-before/", import.meta.url).pathname
const LOG = `${OUT}walk.log`
const log = (s) => appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`)
const CIRCLE = process.env.CIRCLE || "circle:1794592544137:s28u6v"
const CEREMONY = process.env.CEREMONY || "d5696bf6-49be-4302-b94c-87bd5a552570"
const browser = await chromium.launch({ channel: "chrome" })
for (const width of (process.env.WIDTHS || "1280,400").split(",").map(Number)) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  page.on("request", (r) => { if (r.method() !== "GET" && !r.url().includes("/api/identity/login")) log(`NON-GET ${r.method()} ${r.url()}`) })
  const signed = await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  log(`sign-in ${signed.status()}`)
  for (const [name, path, ready] of [["circle", `/circles/${encodeURIComponent(CIRCLE)}`, "main h1"], ["ceremony", `/ceremony/${CEREMONY}`, "#turns-heading"], ...(process.env.EXTRA ? JSON.parse(process.env.EXTRA) : [])]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle", timeout: 120000 })
    await page.waitForSelector(ready, { timeout: 120000 }).catch(() => log(`${name}: ${ready} not seen`))
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${OUT}${name}-${width}.png` })
    await page.screenshot({ path: `${OUT}${name}-full-${width}.png`, fullPage: true })
    const m = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, height: document.documentElement.scrollHeight }))
    log(`${name} ${width}: overflow ${m.overflow}, page height ${m.height}`)
  }
  await ctx.close()
}
await browser.close()
log("done")
