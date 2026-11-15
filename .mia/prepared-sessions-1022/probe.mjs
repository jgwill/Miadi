// jgwill/Miadi#1022: one link opened at phone width on a fresh context, with what the page logs.
// Run: TOKEN=<person token> node .mia/prepared-sessions-1022/probe.mjs <prepared id> <shot.png> [base]
import { chromium } from "@playwright/test"
const [id, shot, base = "http://127.0.0.1:3352"] = process.argv.slice(2)
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 400, height: 844 }, hasTouch: true, isMobile: true })
const s = await ctx.newPage()
await s.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 180000 })
await s.locator("input#token").fill(process.env.TOKEN, { timeout: 180000 })
await s.locator("#main-content button[type=submit]").click()
await s.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 90000 })
await s.close()
const p = await ctx.newPage()
p.on("console", (m) => { if (m.type() === "error") console.log("console error:", m.text().slice(0, 240)) })
p.on("pageerror", (e) => console.log("page error:", String(e).slice(0, 240)))
p.on("response", (r) => { if (r.url().includes("/api/tide/prepared")) console.log("response:", r.status(), r.url().replace(base, "")) })
await p.goto(`${base}/tide?view=new&prepared=${id}`, { waitUntil: "domcontentloaded", timeout: 180000 })
for (const t of [3000, 7000, 10000]) {
  await p.waitForTimeout(t)
  console.log(`+${t}:`, JSON.stringify(await p.evaluate(() => ({ search: location.search, outcome: document.querySelector("[data-tide-new-outcome]")?.getAttribute("data-tide-new-outcome") ?? null, panelHidden: document.querySelector("#tide-panel-new")?.hidden, tab: document.querySelector('[role=tab][aria-selected=true]')?.id ?? null, text: document.querySelector("#tide-panel-new")?.innerText.slice(0, 120) ?? null }))))
}
await p.screenshot({ path: shot })
await browser.close()
