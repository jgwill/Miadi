import { chromium } from "@playwright/test"
const browser = await chromium.launch({ channel: "chrome" })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
await ctx.request.post("http://127.0.0.1:3392/api/identity/login", { data: { token: process.env.MIADI_PERSON_TOKEN } })
const msgs = []
await ctx.routeWebSocket(/hmr/, (ws) => {
  const server = ws.connectToServer()
  server.onMessage((m) => { msgs.push(String(m).slice(0, 160)); ws.send(m) })
  ws.onMessage((m) => server.send(m))
})
const page = await ctx.newPage()
await page.goto("http://127.0.0.1:3392/search?q=Babysitting", { waitUntil: "domcontentloaded", timeout: 120000 })
await page.waitForTimeout(6000)
console.log([...new Set(msgs)].slice(0, 15).join("\n"))
await browser.close()
