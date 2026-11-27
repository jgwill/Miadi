// A read-only walk of the released pages: nothing is asked or decided. The token comes from the environment.
//   BASE=https://miadi.sanctuaireagentique.com ADMIN_TOKEN=… node walk-production.mjs       jgwill/Miadi#961
import { chromium } from "@playwright/test"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.BASE ?? "http://127.0.0.1:3335"
const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, "production")
const REVIEW = "e98004f1-1172-463b-be44-702538bf9aaa"
mkdirSync(OUT, { recursive: true })
const log = [`walk of ${BASE} at ${new Date().toISOString()}`]
const note = (line) => {
  log.push(line)
  console.log(line)
}
const expect = (ok, line) => note(`${ok ? "ok  " : "FAIL"} ${line}`)
const browser = await chromium.launch({ channel: "chrome", headless: true })
for (const width of [1280, 400]) {
  const viewport = { width, height: width < 600 ? 860 : 900 }
  const visitor = await browser.newContext({ viewport, colorScheme: "dark" })
  const v = await visitor.newPage()
  await v.goto(`${BASE}/reviews/${REVIEW}`, { waitUntil: "networkidle" })
  const href = await v.getByRole("link", { name: "Read this review on the review service" }).getAttribute("href")
  expect(href === `https://miadi-review-service.vercel.app/review/${REVIEW}`, `visitor ${width}: door links to ${href}`)
  expect((await v.request.get(`${BASE}/api/reviews/${REVIEW}`)).status() === 401, `visitor ${width}: GET /api/reviews/<id> is 401`)
  await v.screenshot({ path: join(OUT, `door-${width}.png`) })
  await visitor.close()

  const context = await browser.newContext({ viewport, colorScheme: "dark" })
  await context.addCookies([{ name: "miadi_identity", value: process.env.ADMIN_TOKEN, url: BASE, httpOnly: true, sameSite: "Lax" }])
  const p = await context.newPage()
  const errors = []
  p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)))
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}/reviews`, { waitUntil: "domcontentloaded" })
  await p.locator('ul[aria-label="Reviews, newest first"] > li').first().waitFor({ timeout: 90_000 })
  const header = (await p.locator("main header").innerText()).replace(/\n/g, " ")
  expect(/\d+ reviews/.test(header), `list ${width}: "${header}"`)
  note(`ok   list ${width}: ${await p.locator('ul[aria-label="Reviews, newest first"] > li').count()} rows shown first`)
  if (width >= 1000) {
    await p.getByRole("button", { name: "Factory" }).first().click()
    const entry = p.locator('a[href="/reviews"]', { hasText: "Reviews" }).first()
    await entry.waitFor({ timeout: 15_000 }).catch(() => {})
    expect(await entry.isVisible(), `menu ${width}: Factory lists Reviews`)
    await p.screenshot({ path: join(OUT, `menu-${width}.png`) })
    await p.keyboard.press("Escape")
  }
  expect((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `list ${width}: fits`)
  await p.screenshot({ path: join(OUT, `list-${width}.png`) })
  await p.goto(`${BASE}/reviews/${REVIEW}`, { waitUntil: "domcontentloaded" })
  await p.locator("#records li").first().waitFor({ timeout: 90_000 })
  const versions = (await p.locator('ul[aria-label="Versions, newest first"] > li').allInnerTexts()).map((t) => t.replace(/\s+/g, " "))
  expect(versions.length >= 2 && /v2 .*manual-import/.test(versions.at(-2)) && /v1 /.test(versions.at(-1)), `review ${width}: versions ${versions.join(" | ")}`)
  expect(/transcript stored/.test(await p.locator("#transcript").innerText()), `review ${width}: ${(await p.locator("#transcript").innerText()).replace(/\n/g, " ").slice(0, 170)}`)
  const iris = (await p.locator("#records li").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")).find((t) => /asked by Iris/.test(t) && /Review request/.test(t))
  expect(Boolean(iris && /decided by Ava/.test(iris)), `review ${width}: ${iris}`)
  expect((await p.locator("#records li").first().locator("a").first().getAttribute("href"))?.startsWith("https://mcp.sanctuaireagentique.com/records/"), `review ${width}: a record opens on the public connector`)
  note(`ok   review ${width}: capabilities "${(await p.locator("#capabilities").innerText()).replace(/\n/g, " ").slice(0, 200)}"`)
  expect((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `review ${width}: fits`)
  await p.screenshot({ path: join(OUT, `review-${width}.png`) })
  await p.locator("#records").screenshot({ path: join(OUT, `records-${width}.png`) })
  expect(errors.length === 0, `console ${width}: ${errors.length ? [...new Set(errors)].join(" | ") : "no error"}`)
  await context.close()
}
await browser.close()
writeFileSync(join(HERE, `walk-production-${new URL(BASE).port || "public"}.log`), `${log.join("\n")}\n`)
const bad = log.filter((l) => l.startsWith("FAIL")).length
console.log(`${bad} FAIL`)
process.exit(bad ? 1 : 0)
