// The same two pages on WebKit as an iPhone draws them: they load, nothing is wider than the screen, no page error.
//   BASE=… ADMIN_TOKEN=… xvfb-run -a node webkit.mjs       jgwill/Miadi#961
import { devices, webkit } from "@playwright/test"
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = process.env.BASE ?? "http://127.0.0.1:3364"
const OUT = join(HERE, "webkit")
const LOG = join(HERE, "webkit.log")
mkdirSync(OUT, { recursive: true })
writeFileSync(LOG, "")
const note = (line) => {
  appendFileSync(LOG, `${line}\n`)
  console.log(line)
}
const browser = await webkit.launch({ headless: false })
const context = await browser.newContext({ ...devices["iPhone 14"], colorScheme: "dark" })
await context.addCookies([{ name: "miadi_identity", value: process.env.ADMIN_TOKEN, url: BASE, httpOnly: true, sameSite: "Lax" }])
const page = await context.newPage()
const errors = []
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)))
let failed = 0
for (const [name, path, ready] of [
  ["list", "/reviews", 'ul[aria-label="Reviews, newest first"] > li'],
  ["review", "/reviews/e98004f1-1172-463b-be44-702538bf9aaa", "#records li"],
]) {
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" })
  await page.locator(ready).first().waitFor({ timeout: 90_000 })
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  if (wide > 0) failed++
  note(`${wide > 0 ? "FAIL" : "ok  "} webkit ${name}: ${wide > 0 ? `${wide}px wider than the screen` : "fits an iPhone 14"}`)
  await page.screenshot({ path: join(OUT, `${name}.png`) })
}
await page.locator("#ask").scrollIntoViewIfNeeded()
await page.locator("#ask").getByRole("button", { name: "Link to an episode", exact: true }).tap()
await page.locator("#ask").getByRole("button", { name: "Ask to link" }).waitFor()
await page.screenshot({ path: join(OUT, "ask-link.png") })
note(`ok   webkit review: tapping an ask unfolds its plan`)
await page.locator("#text").getByRole("button", { name: "Changes from v1" }).tap()
await page.locator("#text").getByText(/lines? added/).waitFor()
const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
if (wide > 0) failed++
note(`${wide > 0 ? "FAIL" : "ok  "} webkit changes: ${wide > 0 ? `${wide}px wider` : "fits"}`)
if (errors.length) failed++
note(`${errors.length ? "FAIL" : "ok  "} webkit errors: ${errors.length ? errors.join(" | ") : "none"}`)
await browser.close()
process.exit(failed ? 1 : 0)
