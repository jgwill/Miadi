// The Latest panel in a browser, on the demonstration desk (Episode 57): first opening starts at today,
// a second opening offers "since you last opened", filters, a beat opens on its own bead. Reads only.
import { readFileSync, mkdirSync } from "node:fs"
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const writer = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(readFileSync("/a/src/Miadi/.env", "utf8"))[1].replace(/^["']|["']$/g, "")
const OUT = "/a/src/Miadi/.mia/authors-desk-mvp-261016/latest"
mkdirSync(OUT, { recursive: true })
const URL = "http://127.0.0.1:3335/ncp/desk/57?author=agent-authors-desk-seat-demonstration"
const browser = await chromium.launch({ channel: "chrome", headless: true })
const out = []
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ctx.setDefaultTimeout(180000)
  await ctx.addCookies([{ name: "miadi_ncp_token", value: writer, url: "http://127.0.0.1:3335" }])
  const p = await ctx.newPage()
  p.on("pageerror", (e) => errors.push(e.message))
  await p.goto(URL, { waitUntil: "domcontentloaded" })
  await p.getByRole("tab", { name: "Latest" }).waitFor()
  await p.getByText(/What arrived lately/).waitFor()
  await p.getByText(/^Today · \d{4}-\d{2}-\d{2}$|^Nothing yet today\.$/).first().waitFor()
  const todayPressed = await p.getByRole("button", { name: "Today", exact: true }).getAttribute("aria-pressed")
  out.push(`first opening: Today pressed=${todayPressed}, ${await p.locator("section[aria-label=Backstage] li").count()} rows today`)
  await p.screenshot({ path: `${OUT}/1-today.png`, fullPage: true })

  await p.reload({ waitUntil: "domcontentloaded" })
  const since = p.getByRole("button", { name: /Since you last opened/ })
  await since.waitFor()
  out.push(`second opening: "${(await since.innerText()).trim()}" offered, pressed=${await since.getAttribute("aria-pressed")}`)

  await p.getByRole("button", { name: "All", exact: true }).click()
  const all = await p.locator("section[aria-label=Backstage] li").count()
  await p.getByLabel("Filter by thread").selectOption({ label: "PT3 · Jev in Mia's turn" })
  const pt3 = await p.locator("section[aria-label=Backstage] li").count()
  out.push(`all: ${all} rows; filtered to PT3: ${pt3}`)
  await p.getByLabel("Filter by source").selectOption("suggestion")
  out.push(`PT3 and suggestions only: ${await p.locator("section[aria-label=Backstage] li").count()} rows (a thread filter keeps beats only)`)
  await p.getByLabel("Filter by source").selectOption("")
  await p.screenshot({ path: `${OUT}/2-PT3.png`, fullPage: true })

  const wilson = p.locator("section[aria-label=Backstage] li", { hasText: "Wilson caution" })
  await wilson.getByRole("button", { name: "On the belt" }).click()
  const dialog = p.getByRole("dialog")
  await dialog.getByText(/Readings · PT3/).waitFor()
  out.push("a beat opens the belt on its bead, its readings shown")
  await dialog.screenshot({ path: `${OUT}/3-beat-on-belt.png` })
  await dialog.getByRole("button", { name: "Back to the desk" }).click()
  out.push(errors.length ? `PAGE ERRORS: ${errors.join(" | ")}` : "no page errors")
  console.log(out.join("\n") + "\nPASS")
} catch (e) {
  console.log(out.join("\n") + `\n${errors.join("\n")}\nFAIL: ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
