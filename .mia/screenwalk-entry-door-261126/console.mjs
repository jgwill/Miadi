import { chromium } from "@playwright/test"
const BASE = process.argv[2]
const browser = await chromium.launch({ channel: "chrome" })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
await ctx.routeWebSocket(/hmr|webpack-hmr|_next\/turbopack/, (ws) => { const s = ws.connectToServer(); s.onMessage((m) => { if (!/"type":"restart"/.test(String(m))) ws.send(m) }); ws.onMessage((m) => s.send(m)) })
await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
for (const p of ["/screenwalks/new?amend=2611260648", "/screenwalks/2611260648", "/chronicle/257"]) {
  const page = await ctx.newPage()
  const errs = []
  page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 300)))
  page.on("pageerror", (e) => errs.push("pageerror " + String(e).slice(0, 300)))
  await page.goto(BASE + p, { waitUntil: "load", timeout: 240000 })
  await page.waitForTimeout(8000)
  console.log(p, JSON.stringify(errs, null, 1))
  await page.close()
}
await browser.close()
