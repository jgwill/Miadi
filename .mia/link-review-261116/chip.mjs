// Phase 3(b) of jgwill/Miadi#1032: the Cockpit review chip is named by its label, and keeps its whole address.
import { chromium } from "@playwright/test"
const BASE = "http://127.0.0.1:3392"
const browser = await chromium.launch({ channel: "chrome" })
for (const width of [1280, 400]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  await ctx.routeWebSocket(/hmr/, (ws) => { const s = ws.connectToServer(); s.onMessage((m) => { if (!/"type":"restart"/.test(String(m))) ws.send(m) }); ws.onMessage((m) => s.send(m)) })
  await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/chronicle/120`, { waitUntil: "domcontentloaded", timeout: 240000 })
  const chip = page.getByRole("link", { name: "Cockpit review", exact: true })
  await chip.waitFor({ timeout: 240000 })
  await page.waitForTimeout(6000)
  await chip.evaluate((a) => a.scrollIntoView({ block: "center" }))
  await page.waitForTimeout(800)
  console.log(width, "accessible name:", JSON.stringify(await chip.evaluate((a) => a.getAttribute("aria-label"))), "| href:", await chip.getAttribute("href"), "| aria:", (await chip.ariaSnapshot()).trim())
  await page.screenshot({ path: new URL(`./shots/chip-${width}.png`, import.meta.url).pathname })
  await ctx.close()
}
await browser.close()
