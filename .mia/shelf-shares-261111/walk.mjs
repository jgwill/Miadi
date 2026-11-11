// Walk /research on the worktree's dev server (fixture shelf, never the real one) at 1280 and 400:
// the Shared view, a shared report opened, the owner's share panel, the circle and person plans,
// a share made and withdrawn (on the fixture), and the empty Shared view.
import { chromium } from "@playwright/test"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
const BASE = process.env.BASE ?? "http://127.0.0.1:3391"
const OUT = new URL("./shots/", import.meta.url).pathname
const SHELF = process.env.SHELF
const MIA = "person:node:human:1789710466321:95nnhl"
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: "chrome" })
for (const width of [1280, 400]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1 })
  await ctx.addCookies([{ name: "miadi_identity", value: process.env.TOKEN, url: BASE }])
  const page = await ctx.newPage()
  const shot = async (name, el) => { await page.waitForTimeout(400); if (el) await el.evaluate((n) => n.scrollIntoView({ block: "center" })); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}${width}-${name}.png` }); console.log("shot", width, name, await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) }
  await page.goto(`${BASE}/research#shared`, { waitUntil: "networkidle", timeout: 180000 })
  await page.getByRole("tab", { name: /Shared/ }).click()
  await shot("1-shared")
  await page.getByRole("button", { name: /^Read Fixture: shared through/ }).click()
  await page.getByText("This is a fixture report").first().waitFor({ timeout: 60000 })
  await shot("2-shared-read")
  await page.getByRole("tab", { name: /Shelf/ }).click()
  await page.getByRole("button", { name: "Share it with a circle or a person" }).first().click()
  const select = page.getByRole("combobox", { name: "Share it with" })
  await page.waitForFunction(() => !document.querySelector('select[aria-label="Share it with"]')?.disabled, null, { timeout: 60000 })
  await shot("3-share-panel", select)
  const circle = await page.evaluate(() => [...document.querySelectorAll('select[aria-label="Share it with"] option')].find((o) => o.value.startsWith("circle:") && !o.disabled)?.value)
  await select.selectOption(circle)
  await page.getByRole("button", { name: /^Share with .*see what it does first/ }).click()
  await shot("4-circle-plan", page.locator('section[aria-label="Sharing"]'))
  await page.getByRole("button", { name: "Cancel" }).click()
  await select.selectOption(MIA)
  await page.getByRole("button", { name: /^Share with .*see what it does first/ }).click()
  await shot("5-person-plan", page.locator('section[aria-label="Sharing"]'))
  await page.getByRole("button", { name: "Share", exact: true }).click()
  await page.getByRole("status").filter({ hasText: /Shared with|Already shared/ }).waitFor({ timeout: 60000 })
  await shot("6-shared-result", page.locator('section[aria-label="Sharing"]'))
  await page.getByRole("button", { name: /^Withdraw the share with Mia/ }).click()
  await shot("7-withdraw-plan", page.locator('section[aria-label="Sharing"]'))
  await page.getByRole("button", { name: "Withdraw", exact: true }).click()
  await page.getByRole("status").filter({ hasText: /Withdrawn from/ }).waitFor({ timeout: 60000 })
  await shot("8-withdrawn-result", page.locator('section[aria-label="Sharing"]'))
  // The Shared view with nothing shared: the fixture's shares set aside for one reading, then put back.
  const files = ["fixture-shared-directly-261111-b", "fixture-shared-through-circle-261111-c"].map((n) => `${SHELF}/${n}/.weave.yaml`)
  const kept = files.map((f) => readFileSync(f, "utf8"))
  try {
    files.forEach((f, i) => writeFileSync(f, kept[i].replace(/\nshares:[\s\S]*$/, "\n")))
    await page.goto(`${BASE}/research#shared`, { waitUntil: "networkidle", timeout: 180000 })
    await page.getByRole("tab", { name: /Shared/ }).click()
    await page.getByText("Nothing is shared with you yet").waitFor({ timeout: 60000 })
    await shot("9-shared-empty")
  } finally {
    files.forEach((f, i) => writeFileSync(f, kept[i]))
  }
  await ctx.close()
}
await browser.close()
