// Phase 2 of jgwill/Miadi#1032: the Search Center's Reviews card, signed in, at 1280 and 400.
import { chromium } from "@playwright/test"
import { appendFileSync } from "node:fs"
const BASE = process.env.BASE || "http://127.0.0.1:3392"
const OUT = new URL("./shots/", import.meta.url).pathname
const log = (s) => appendFileSync(new URL("./search.log", import.meta.url).pathname, `${new Date().toISOString()} ${s}\n`)
const QUERIES = [["unheld", "Babysitting an Overly Agreeable AI"], ["held", "Structuring Embodied Capture and Relational Film Production in the Miadi Factory"]]
const browser = await chromium.launch({ channel: "chrome" })
for (const width of [1280, 400]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  // The side dev server sends a chunk "restart" on every connect and the page full-reloads in a loop;
  // the walk drops that one message and passes the rest, so the page hydrates and holds still.
  await ctx.routeWebSocket(/hmr/, (ws) => {
    const server = ws.connectToServer()
    server.onMessage((m) => { if (!/"type":"restart"/.test(String(m))) ws.send(m) })
    ws.onMessage((m) => server.send(m))
  })
  await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  const page = await ctx.newPage()
  for (const [tag, q] of QUERIES) {
    await page.goto(`${BASE}/search?q=${encodeURIComponent(q)}`, { waitUntil: "domcontentloaded", timeout: 240000 })
    await page.locator("ul[aria-label='Reviews found'] li").first().waitFor({ timeout: 240000 })
    await page.waitForTimeout(800)
    const rows = await page.locator("ul[aria-label='Reviews found'] li").evaluateAll((lis) => lis.map((li) => [...li.querySelectorAll("a")].map((a) => `${a.getAttribute("aria-label")} -> ${a.getAttribute("href")}`).join(" | ")))
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const small = await page.locator("ul[aria-label='Reviews found'] a").evaluateAll((as) => as.filter((a) => a.getBoundingClientRect().height < 34).length)
    log(`${width} ${tag}: ${rows.join(" || ")} | overflow ${overflow} | rows under 34px ${small}`)
    await page.screenshot({ path: `${OUT}search-${tag}-${width}.png` })
  }
  await ctx.close()
}
await browser.close()
log("done")
