// "Lire en français" on a Latest row of the demonstration desk (Episode 57). One translation call.
import { readFileSync, mkdirSync } from "node:fs"
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const writer = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(readFileSync("/a/src/Miadi/.env", "utf8"))[1].replace(/^["']|["']$/g, "")
const OUT = "/a/src/Miadi/.mia/authors-desk-mvp-261016/french"
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: "chrome", headless: true })
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ctx.setDefaultTimeout(180000)
  await ctx.addCookies([{ name: "miadi_ncp_token", value: writer, url: "http://127.0.0.1:3335" }])
  const p = await ctx.newPage()
  p.on("pageerror", (e) => errors.push(e.message))
  await p.goto("http://127.0.0.1:3335/ncp/desk/57?author=agent-authors-desk-seat-demonstration", { waitUntil: "domcontentloaded" })
  await p.getByRole("button", { name: "All", exact: true }).click()
  const row = p.locator("section[aria-label=Backstage] li", { hasText: "Wilson caution" })
  await row.getByRole("button", { name: "Lire en français" }).click()
  const fr = row.locator('div[lang="fr"]')
  await fr.waitFor()
  console.log(`translated: ${(await fr.locator("p").first().innerText()).slice(0, 160)}`)
  console.log(`note: ${await fr.locator("p").nth(1).innerText()}`)
  console.log(`toggle now reads: ${await row.getByRole("button", { name: "Masquer la traduction" }).count()}`)
  await row.screenshot({ path: `${OUT}/1-latest-row-fr.png` })
  console.log(errors.length ? `PAGE ERRORS: ${errors.join(" | ")}` : "no page errors\nPASS")
} catch (e) {
  console.log(`${errors.join("\n")}\nFAIL: ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
