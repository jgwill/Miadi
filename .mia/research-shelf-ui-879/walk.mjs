// Read-only walk of /research as a signed-in person, at 1280 and 400. It opens reports, rows and folders and reads them. It never decides, saves or weaves.
import { chromium } from "/a/src/Miadi-18/node_modules/@playwright/test/index.mjs"
import { readFileSync } from "node:fs"
const [base = "http://127.0.0.1:3335", out = "shots"] = process.argv.slice(2)
const token = readFileSync("/src/.env.miadi-260919", "utf8").match(/^EH_TOKEN=["']?([^"'\n]+)/m)[1]
const b = await chromium.launch()
const measure = (page) => page.evaluate(() => {
  const main = document.querySelector("main")
  const controls = [...main.querySelectorAll("button, a[title], [role=tab], [role=radio]")].filter((x) => x.offsetParent)
  return {
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
    buttons: main.querySelectorAll("button").length,
    noIcon: [...main.querySelectorAll("button")].filter((x) => !x.querySelector("svg") && !x.closest("[role=tablist]")).map((x) => x.innerText.slice(0, 30)),
    small: controls.filter((x) => { const r = x.getBoundingClientRect(); return r.height < 34 || r.width < 34 }).map((x) => `${x.tagName} ${(x.getAttribute("aria-label") ?? x.innerText).slice(0, 30)} ${Math.round(x.getBoundingClientRect().width)}x${Math.round(x.getBoundingClientRect().height)}`).slice(0, 8),
  }
})
for (const [name, width, height] of [["wide", 1280, 1000], ["phone", 400, 860]]) {
  const ctx = await b.newContext({ viewport: { width, height } })
  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)))
  await page.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await page.locator("input#token").fill(token)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await page.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 90000 })
  await page.goto(`${base}/research`, { waitUntil: "domcontentloaded", timeout: 240000 })
  await page.getByRole("tab", { name: /^Shelf/ }).waitFor({ timeout: 180000 })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${out}/${name}-shelf.png` })
  console.log(name, "shelf", JSON.stringify(await measure(page)))

  await page.screenshot({ path: `${out}/${name}-shelf-full.png`, fullPage: true })

  await page.getByRole("button", { name: /^Read the report/ }).first().click()
  await page.getByText(/same as when saved|changed since it was saved/).first().waitFor({ timeout: 60000 })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${out}/${name}-reading.png` })
  console.log(name, "reading", JSON.stringify(await measure(page)), "reader in view at", await page.evaluate(() => Math.round(document.querySelector("article h1, article h2, article .prose h1")?.getBoundingClientRect().top ?? -1)))
  await page.getByRole("button", { name: /^Show all \d+ files/ }).first().click().catch(() => {})
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${name}-reading-files.png` })
  await page.getByRole("button", { name: "Close the report", exact: true }).first().click()

  // The second report, whose stray fence the digest must survive.
  await page.getByRole("button", { name: /^Read the report/ }).nth(1).click().catch(() => {})
  await page.getByText(/same as when saved|changed since it was saved/).first().waitFor({ timeout: 60000 })
  await page.waitForTimeout(1000)
  await page.screenshot({ path: `${out}/${name}-reading-second.png` })
  await page.getByRole("heading", { name: /Academic literature review/ }).first().scrollIntoViewIfNeeded().catch(() => {})
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${name}-reading-literature.png` })
  await page.getByRole("button", { name: "Close the report", exact: true }).first().click()

  // A folder whose visible files hold one document, and the last folder, thin ones included.
  await page.getByRole("button", { name: /^Show all \d+$/ }).first().click().catch(() => {})
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${name}-folders-all.png`, fullPage: true })
  // The ways to look at it: by episode, longest first, as rows, by month.
  await page.getByLabel("Group the shelf").selectOption("episode")
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${name}-by-episode.png` })
  await page.getByLabel("Sort the shelf").selectOption("longest")
  await page.getByRole("button", { name: "Show as rows" }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${name}-rows-longest.png` })
  await page.getByLabel("Group the shelf").selectOption("month")
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${name}-rows-month.png` })
  console.log(name, "views", JSON.stringify(await measure(page)))
  await page.getByLabel("Sort the shelf").selectOption("newest")
  await page.getByLabel("Group the shelf").selectOption("kind")
  await page.getByRole("button", { name: "Show as cards" }).click()
  await page.waitForTimeout(300)
  await page.getByRole("button", { name: /^Read the folder/ }).first().click()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${out}/${name}-folder.png` })
  await page.getByRole("button", { name: "Close the folder" }).first().click()
  await page.getByRole("button", { name: /^Read the folder/ }).last().click()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${out}/${name}-folder-thin.png` })
  await page.getByRole("button", { name: "Close the folder" }).first().click()

  // The plan before linking: opened, read and cancelled. Nothing is confirmed.
  if (name === "wide") {
    await page.getByRole("button", { name: "Link to an episode, or start one" }).first().click()
    await page.getByLabel("Episode number").first().fill("1002")
    await page.getByRole("button", { name: "Link to this episode" }).first().click()
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${out}/${name}-link-plan.png` })
    await page.getByRole("button", { name: "Cancel" }).first().click()
    await page.getByRole("button", { name: "Close", exact: true }).first().click()
  }

  await page.getByRole("tab", { name: /^Decisions/ }).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${name}-decisions.png` })
  console.log(name, "decisions", JSON.stringify(await measure(page)))
  await page.getByRole("button", { name: /^Open: / }).first().click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${name}-decision-open.png` })

  await page.getByRole("tab", { name: /^Threads/ }).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${name}-threads.png` })
  console.log(name, "threads", JSON.stringify(await measure(page)))
  await page.getByRole("button", { name: /^Open: / }).nth(1).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${name}-thread-open.png` })
  await page.getByRole("button", { name: /^Stopped/ }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${name}-threads-stopped.png` })
  console.log(name, "errors", JSON.stringify(errors))
  await ctx.close()
}
await b.close()
