// The Author's Desk memory tab: start a conversation with the episode's ceremonies, reply, at 1280 and 400.
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const OUT = process.argv[2]
const browser = await chromium.launch({ channel: "chrome", headless: true })
for (const width of [1280, 400]) {
  const context = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 860 }, colorScheme: "dark", hasTouch: width <= 500 })
  context.setDefaultTimeout(180000)
  await context.request.post(`${process.env.BASE}/api/identity/login`, { data: { token: process.env.EH_TOKEN } })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto(`${process.env.BASE}/ncp/desk/${process.env.EPISODE}`, { waitUntil: "domcontentloaded" })
  if (width <= 500) {
    const back = page.getByRole("button", { name: "Backstage" }).or(page.getByRole("tab", { name: "Backstage" }))
    for (let i = 0; i < 30 && !(await back.count()); i++) await page.waitForTimeout(3000)
    // Clicked before the page hydrates, the switch does nothing: click until the backstage shows.
    for (let i = 0; i < 20; i++) {
      await back.first().click()
      await page.waitForTimeout(2000)
      if (await page.getByRole("tab", { name: "Circle memory" }).count()) break
    }
  }
  const tab = page.getByRole("tab", { name: "Circle memory" })
  for (let i = 0; i < 30 && !(await tab.count()); i++) await page.waitForTimeout(3000)
  if (!(await tab.count())) { await page.screenshot({ path: `${OUT}/9-desk-notab-${width}.png` }); console.log(`${width}: no tab; ${(await page.locator("body").innerText()).slice(0, 200)}`); await context.close(); continue }
  await page.waitForTimeout(5000)
  await tab.click()
  const box = page.getByLabel("Your question to the memory")
  try { await box.waitFor({ timeout: 120000 }) } catch {
    await page.screenshot({ path: `${OUT}/9-desk-nobox-${width}.png` })
    console.log(`${width}: no box; selected ${await tab.getAttribute("aria-selected")}; ${(await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 400)}`)
    await context.close(); continue
  }
  await box.fill(width > 500 ? "What did Guillaume say a cycle of work does instead of closing?" : "Dis-le en une phrase, en français.")
  if (width <= 500) {
    // On the phone, continue the conversation opened at 1280.
    const fold = page.getByRole("button", { name: /Your conversations/ })
    await page.locator('[data-mw-part="listItem"]').first().waitFor({ timeout: 90000 })
    await page.locator('[data-mw-part="listOpen"]').first().click()
    await page.locator('[data-mw-part="thread"]').waitFor()
    await box.fill("Dis-le en une phrase, en français.")
    void fold
  }
  await box.press("Enter")
  await page.locator('[data-mw-part="pending"]').waitFor({ timeout: 20000 }).catch(() => {})
  await page.locator('[data-mw-part="pending"]').waitFor({ state: "detached", timeout: 180000 })
  await page.waitForTimeout(800)
  await page.locator('[data-mw-part="group"]').last().scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${OUT}/9-desk-${width}.png` })
  console.log(`${width}: desk groups ${await page.locator('[data-mw-part="group"]').count()}, cite buttons ${await page.getByRole("button", { name: /Cite this ceremony/ }).count()}, overflow ${await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)}px, errors ${errors.length ? errors.join(" | ").slice(0, 200) : "none"}`)
  console.log(`${width}: last answer: ${(await page.locator('[data-mw-part="answerBody"]').last().innerText()).replace(/\s+/g, " ").slice(0, 220)}`)
  await context.close()
}
await browser.close()
