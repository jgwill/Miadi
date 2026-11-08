// Academic writing at the desk (Episode 560 PT4), in a browser, on the demonstration desk (Episode 57):
// the Sources tab searches the foundations' ledgers, checks a DOI and an ISBN against their registries,
// cites a work on an onstage scene, and the reader's view ends with its reference. One save lands on
// the demonstration desk only.
import { readFileSync, mkdirSync } from "node:fs"
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const writer = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(readFileSync("/a/src/Miadi/.env", "utf8"))[1].replace(/^["']|["']$/g, "")
const OUT = "/a/src/Miadi/.mia/authors-desk-mvp-261016/academic"
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: "chrome", headless: true })
const out = []
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } })
  ctx.setDefaultTimeout(120000)
  await ctx.addCookies([{ name: "miadi_ncp_token", value: writer, url: "http://127.0.0.1:3335" }])
  const p = await ctx.newPage()
  p.on("pageerror", (e) => errors.push(e.message))
  await p.goto("http://127.0.0.1:3335/ncp/desk/57?author=agent-authors-desk-seat-demonstration", { waitUntil: "domcontentloaded" })

  // Open an onstage scene card, so a citation reaches the reader's view.
  await p.getByText("A Scene", { exact: true }).first().click()
  await p.locator("button", { hasText: "Two belts" }).first().click()

  const back = p.locator("section[aria-label=Backstage]")
  await back.getByRole("tab", { name: "Sources" }).click()
  await back.getByText(/sources, \d+ citable by an identifier/).waitFor()
  out.push(`sources: ${await back.getByText(/sources, \d+ citable by an identifier/).innerText()}`)

  await back.getByLabel("Search the sources").fill("wilson ceremony")
  const wilson = back.locator("li", { hasText: "Research Is Ceremony" }).filter({ has: p.getByRole("button", { name: "Check it" }) }).first()
  await wilson.getByRole("button", { name: "Check it" }).click()
  await wilson.getByText(/Found at|Not found/).waitFor()
  out.push(`Wilson's ISBN, checked with the ledger's author: ${(await wilson.getByText(/Found at|Not found/).innerText()).slice(0, 160)}`)

  await back.getByLabel("Search the sources").fill("orality literacy ong")
  const ong = back.locator("li", { hasText: "Orality and Literacy" }).filter({ has: p.getByRole("button", { name: "Check it" }) }).first()
  await ong.getByRole("button", { name: "Check it" }).click()
  await ong.getByText(/Found at|Not found/).waitFor()
  out.push(`Ong's DOI: ${(await ong.getByText(/Found at|Not found/).innerText()).slice(0, 120)}`)
  await back.screenshot({ path: `${OUT}/1-sources.png` })
  await ong.getByRole("button", { name: "Cite on the open card" }).click()
  await p.getByText(/Cited on/).first().waitFor()
  out.push(`cited: ${(await p.getByText(/Cited on/).first().innerText()).slice(0, 120)}`)

  const onstage = p.locator("section[aria-label=Onstage]")
  await onstage.getByRole("button", { name: "Read it as an audience would" }).click()
  await onstage.getByText(/^Références$/).waitFor()
  const refs = onstage.locator("section", { has: p.getByText(/^Références$/) })
  await refs.getByText(/Found at/).first().waitFor()
  out.push(`reader's references: ${(await refs.locator("li").first().innerText()).replace(/\s+/g, " ").slice(0, 200)}`)
  await refs.screenshot({ path: `${OUT}/2-references.png` })
  out.push(errors.length ? `PAGE ERRORS: ${errors.join(" | ")}` : "no page errors")
  console.log(out.join("\n") + "\nPASS")
} catch (e) {
  console.log(out.join("\n") + `\n${errors.join("\n")}\nFAIL: ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
