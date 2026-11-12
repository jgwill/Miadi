// Walk what jgwill/Miadi#1005's second pass changed, on the worktree's dev server with a fixture shelf
// (never the real one) at 1280 and 400: /me's "Shared with you (n)", the owner's card saying who else
// reads it (not shared, and shared), the circle and person plans with their notice lines, the circle's
// page listing what is shared with it, and the Shared tab. No share is made and no mail is sent.
import { chromium } from "@playwright/test"
import { mkdirSync } from "node:fs"
const BASE = process.env.BASE ?? "http://127.0.0.1:3391"
const OUT = new URL("./shots/", import.meta.url).pathname
const CIRCLE = "circle:1794073490044:5zr6wn"
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: "chrome" })
for (const width of [1280, 400]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  await ctx.addCookies([{ name: "miadi_identity", value: process.env.TOKEN, url: BASE }])
  const page = await ctx.newPage()
  const shot = async (name, el) => {
    await page.waitForTimeout(400)
    if (el) await el.evaluate((n) => n.scrollIntoView({ block: "center" }))
    await page.waitForTimeout(150)
    await page.screenshot({ path: `${OUT}${width}-${name}.png` })
    console.log("shot", width, name, "overflow", await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
  }
  await page.goto(`${BASE}/me`, { waitUntil: "networkidle", timeout: 240000 })
  await page.getByRole("link", { name: /Shared with you: \d+ report/ }).waitFor({ timeout: 120000 })
  await shot("1-me-shared-link")

  await page.goto(`${BASE}/research#shelf`, { waitUntil: "networkidle", timeout: 240000 })
  const mine = page.getByRole("article", { name: "Fixture: yours, not shared" })
  await mine.getByRole("button", { name: "Share it with a circle or a person" }).click()
  const select = mine.getByRole("combobox", { name: "Share it with" })
  // The panel reads the circles and the people; wait until both lists are in the select.
  await page.waitForFunction(() => [...document.querySelectorAll('select[aria-label="Share it with"] option')].some((o) => o.value.startsWith("person:")) && [...document.querySelectorAll('select[aria-label="Share it with"] option')].some((o) => o.value.startsWith("circle:")), null, { timeout: 180000 })
  await shot("2-not-shared-who-reads", mine.locator('section[aria-label="Sharing"]'))
  const circle = await select.evaluate((s) => [...s.options].find((o) => o.value.startsWith("circle:") && !o.disabled)?.value)
  await select.selectOption(circle)
  await mine.getByRole("button", { name: /^Share with .*see what it does first/ }).click()
  await shot("3-circle-plan-notice", mine.locator('section[aria-label="Sharing"]'))
  await mine.getByRole("button", { name: "Cancel" }).click()
  const person = await select.evaluate((s) => [...s.options].find((o) => o.value.startsWith("person:") && !o.disabled)?.value)
  await select.selectOption(person)
  await mine.getByRole("button", { name: /^Share with .*see what it does first/ }).click()
  await shot("4-person-plan-notice", mine.locator('section[aria-label="Sharing"]'))
  await mine.getByRole("button", { name: "Cancel" }).click()
  await mine.getByRole("button", { name: "Close sharing" }).click()

  const shared = page.getByRole("article", { name: "Fixture: yours, shared with one reader" })
  await shared.getByRole("button", { name: "Share it with a circle or a person" }).click()
  await shot("5-shared-who-else-reads", shared.locator('section[aria-label="Sharing"]'))

  await page.goto(`${BASE}/research#shared`, { waitUntil: "networkidle", timeout: 240000 })
  await page.getByRole("tab", { name: /Shared/ }).click()
  await shot("6-shared-tab")

  await page.goto(`${BASE}/circles/${encodeURIComponent(CIRCLE)}`, { waitUntil: "networkidle", timeout: 240000 })
  const card = page.getByText("Shared with this circle", { exact: true })
  await card.waitFor({ timeout: 120000 })
  await shot("7-circle-shared", card)
  await ctx.close()
}
await browser.close()
