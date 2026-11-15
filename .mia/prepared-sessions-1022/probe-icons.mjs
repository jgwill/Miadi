// jgwill/Miadi#1022: the class names lucide gives the icons the walk counts.
import { chromium } from "@playwright/test"
const base = "http://127.0.0.1:3352"
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
const s = await ctx.newPage()
await s.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 180000 })
await s.locator("input#token").fill(process.env.TOKEN, { timeout: 180000 })
await s.locator("#main-content button[type=submit]").click()
await s.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 90000 })
await s.close()
const p = await ctx.newPage()
for (let attempt = 1; attempt <= 3; attempt++) {
  await p.goto(`${base}/tide?view=new&team=T2`, { waitUntil: "domcontentloaded", timeout: 180000 })
  if (await p.locator(".tide-new__pcard").first().waitFor({ timeout: 60000 }).then(() => true).catch(() => false)) break
  console.log(`attempt ${attempt}: the page did not come up`)
}
await p.locator(".tide-new__prow .tide-new__icon").first().click()
console.log("row and unfold:", JSON.stringify(await p.locator(".tide-new__pcard svg").evaluateAll((els) => els.map((e) => e.getAttribute("class")))))
await p.locator(".tide-new__pick").click()
console.log("places:", JSON.stringify(await p.locator(".tide-new__place svg").evaluateAll((els) => els.map((e) => e.getAttribute("class")))))
await browser.close()
