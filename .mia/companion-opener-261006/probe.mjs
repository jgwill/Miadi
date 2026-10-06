// Probe the /tide companion opener as a signed-in person, desktop and phone.
// Run: GTOKEN=<admin person token> node .mia/companion-opener-261006/probe.mjs <shots-dir> [base]
import { chromium } from "@playwright/test"
const S = process.argv[2]
const base = process.argv[3] || "http://127.0.0.1:3335"
const browser = await chromium.launch()
for (const [name, vp] of [["desk", { width: 1400, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp })
  const signin = await ctx.newPage()
  await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded" })
  await signin.getByLabel("Token").fill(process.env.GTOKEN)
  await signin.getByRole("button", { name: "Sign in", exact: true }).click()
  await signin.getByText("My tokens").first().waitFor({ timeout: 30000 })
  await signin.close()
  const page = await ctx.newPage()
  page.on("response", async r => { if (r.url().includes("/api/tide/companion")) console.log(name, r.status(), (await r.text().catch(() => "")).slice(0, 300)) })
  page.on("console", m => { if (m.type() === "error") console.log(name, "console:", m.text().slice(0, 200)) })
  await page.goto(`${base}/tide`, { waitUntil: "domcontentloaded" })
  await page.getByText("Open Mia for this episode").first().waitFor({ timeout: 30000 }).catch(() => {})
  console.log(name, "opener visible:", await page.getByText("Open Mia for this episode").first().isVisible().catch(() => false))
  const btns = await page.locator("button", { hasText: /show plan|^run$/ }).evaluateAll(bs => bs.map(b => ({ t: b.textContent, d: b.disabled, r: b.getBoundingClientRect().toJSON() })))
  console.log(name, "buttons:", JSON.stringify(btns))
  const input = page.getByLabel("episode number")
  if (await input.count()) { await input.fill("339"); await input.press("Enter"); await page.waitForTimeout(5000) }
  await page.screenshot({ path: `${S}/${name}.png` })
  await ctx.close()
}
await browser.close()
