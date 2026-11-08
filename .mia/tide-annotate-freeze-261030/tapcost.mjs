// What one tap on a reply part costs on the main thread, in WebKit as an iPhone 14:
// the synchronous click (React renders a discrete event before click() returns) and the
// time to the next two frames. Marks and deliveries are intercepted, nothing is written.
// Run: TOKEN=<token> PANE=%NN xvfb-run -a node .mia/tide-annotate-freeze-261030/tapcost.mjs <out-dir> <label> [base]
import { webkit, devices } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, label, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const log = (...a) => { const line = [label, ...a].join(" "); console.log(line); appendFileSync(`${S}/tapcost.log`, line + "\n") }
const browser = await webkit.launch({ headless: false })
const ctx = await browser.newContext({ ...devices["iPhone 14"], viewport: { width: 390, height: 664 } })
await ctx.route("**/api/tide/annotate/mark", (r) => r.fulfill({ status: 500, body: "{}" }))
await ctx.route("**/api/tide/annotate/deliver", (r) => r.fulfill({ status: 500, body: "{}" }))
const signin = await ctx.newPage()
await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
await signin.locator("input#token").fill(process.env.TOKEN)
await signin.getByRole("button", { name: "Sign in", exact: true }).click()
await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
await signin.close()
const p = await ctx.newPage()
await p.goto(`${base}/tide?mux=tmux&pane=${encodeURIComponent(process.env.PANE)}&full=1&annotate=1`, { waitUntil: "domcontentloaded", timeout: 120000 })
await p.locator("[data-annotate-block]").first().waitFor({ timeout: 90000 })
await p.waitForTimeout(5000)
const costs = []
for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 2, 5]) {
  const c = await p.evaluate((i) => new Promise((resolve) => {
    const el = document.querySelector(`[data-annotate-block="${i}"]`)
    const t = performance.now()
    el.click()
    const sync = performance.now() - t
    requestAnimationFrame(() => requestAnimationFrame(() => resolve({ sync: Math.round(sync), frames: Math.round(performance.now() - t) })))
  }), i)
  costs.push(c)
  await p.waitForTimeout(300)
}
log("tap costs ms", JSON.stringify(costs))
const sum = costs.reduce((n, c) => n + c.sync, 0)
log("mean sync", Math.round(sum / costs.length), "max sync", Math.max(...costs.map((c) => c.sync)))
await browser.close()
