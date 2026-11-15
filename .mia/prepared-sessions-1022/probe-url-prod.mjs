// jgwill/Miadi#1022: does the cockpit's URL keep what the page writes, on the production build?
// Read only: it signs in, opens the New session tab on :3335, chooses a team, reads the URL for 12 s,
// then leaves the team and reads the URL again.
import { chromium, webkit } from "@playwright/test"
const base = process.argv[2] ?? "http://127.0.0.1:3335"
for (const [name, engine] of [["chromium", chromium], ["webkit", webkit]]) {
  const browser = name === "webkit" ? await engine.launch({ headless: false }) : await engine.launch()
  const ctx = await browser.newContext({ viewport: { width: 400, height: 844 } })
  const s = await ctx.newPage()
  await s.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await s.locator("input#token").fill(process.env.TOKEN, { timeout: 60000 })
  await s.locator("#main-content button[type=submit]").click()
  await s.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await s.close()
  const p = await ctx.newPage()
  await p.goto(`${base}/tide?view=new`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator(".tide-new__team", { hasText: "T2" }).first().click({ timeout: 90000 })
  const seen = []
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(2000); seen.push(await p.evaluate(() => location.search)) }
  console.log(name, [...new Set(seen)].join(" | "), seen.every((u) => u === "?view=new&team=T2") ? "KEPT for 12 s" : "CHANGED")
  // Taking a key off the URL: the chosen team's row puts the team list back.
  await p.locator('.tide-new__team[data-chosen="true"]').click()
  const after = []
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(1500); after.push(await p.evaluate(() => location.search)) }
  console.log(name, "after leaving the team:", [...new Set(after)].join(" | "), after.at(-1) === "?view=new" ? "REMOVED" : "NOT REMOVED")
  await browser.close()
}
