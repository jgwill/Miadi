// jgwill/Miadi#838: the bar's ⋯ menu on a phone, and the panel beside the list on a desktop.
// Run: TOKEN=<token> PANE=%NN node .mia/tide-phone-838/menus.mjs <out-dir> [base]
import { chromium } from "@playwright/test"
const [S, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const browser = await chromium.launch()
for (const [tag, opts] of [["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }], ["desktop", { viewport: { width: 1440, height: 900 } }]]) {
  const ctx = await browser.newContext(opts)
  const s = await ctx.newPage()
  await s.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await s.locator("input#token").fill(process.env.TOKEN)
  await s.getByRole("button", { name: "Sign in", exact: true }).click()
  await s.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await s.close()
  const p = await ctx.newPage()
  await p.goto(`${base}/tide?mux=tmux&pane=${encodeURIComponent(process.env.PANE)}`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator(".tide-conv .tide-scrollback").waitFor({ timeout: 90000 })
  await p.waitForTimeout(3000)
  await p.screenshot({ path: `${S}/menus-${tag}-panel.png` })
  await p.getByRole("button", { name: "View and copy" }).click()
  await p.waitForTimeout(400)
  await p.screenshot({ path: `${S}/menus-${tag}-bar-menu.png` })
  console.log(tag, "bar menu items:", (await p.locator(".tide-pop__panel button").allInnerTexts()).join(" | "))
  await ctx.close()
}
await browser.close()
