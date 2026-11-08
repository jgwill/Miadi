// The first real open of a companion seat through the /tide opener (jgwill/Miadi#714).
// Signs in as a person, types the episode, presses Enter, clicks the gold button, and
// times each step until the opener says Mia is listening. This one DOES open a seat.
// Run: GTOKEN=<admin person token> node .mia/companion-opener-261006/open.mjs <shots-dir> <episode> [base]
import { chromium } from "@playwright/test"
const [S, ep, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
if (!ep) throw new Error("episode required")
const t0 = Date.now()
const at = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const signin = await ctx.newPage()
await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded" })
await signin.getByLabel("Token").fill(process.env.GTOKEN)
await signin.getByRole("button", { name: "Sign in", exact: true }).click()
await signin.getByText("My tokens").first().waitFor({ timeout: 30000 })
await signin.close()
const page = await ctx.newPage()
page.on("response", async r => {
  if (!r.url().includes("/api/tide/companion")) return
  const body = r.request().postData() ?? ""
  const a = await r.json().catch(() => ({}))
  console.log(at(), r.status(), body.includes('"run":true') ? "RUN" : "plan", a.plan?.state ?? "", a.plan?.executed ? "executed" : "", a.message ?? a.error ?? "")
})
await page.goto(`${base}/tide`, { waitUntil: "domcontentloaded" })
const input = page.getByLabel("episode number")
await input.waitFor({ timeout: 30000 })
await input.fill(ep); await input.press("Enter")
const open = page.getByRole("button", { name: `▶ open episode-${ep}-mia-companion` })
await open.waitFor({ timeout: 30000 })
console.log(at(), "gold button:", await open.textContent())
await page.screenshot({ path: `${S}/open-${ep}-plan.png` })
await open.click()
console.log(at(), "clicked")
await page.screenshot({ path: `${S}/open-${ep}-running.png` })
const done = page.getByText(new RegExp(`Mia is listening in episode-${ep}-mia-companion|No answer after|Sign in|observer mode|HTTP \\d`))
await done.first().waitFor({ timeout: 9 * 60_000 })
console.log(at(), "result:", await done.first().textContent())
const details = page.locator("details summary", { hasText: /steps taken/ })
if (await details.count()) { await details.click(); console.log(await page.locator("details").first().innerText()) }
await page.screenshot({ path: `${S}/open-${ep}-done.png` })
await browser.close()
