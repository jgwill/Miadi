// The Author's Desk page in a real browser, end to end, under one author key.
// The browser is enabled with the shared writer token in the studio's own
// cookie, as `POST /api/ncp/session` sets it, so the seat writes its own words
// at its own desk and never at a person's.
//
//   KEY=authors-desk-seat-test SHOTS=.mia/authors-desk-mvp-261016/shots-test node .mia/authors-desk-mvp-261016/walk-ui.mjs
//
// Ref: jgwill/Miadi#780.
import { readFileSync, mkdirSync } from "node:fs"
import { chromium } from "@playwright/test"

const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335"
const KEY = process.env.KEY ?? "agent-authors-desk-seat-test"
const EP = process.env.EP ?? "57"
const SHOTS = process.env.SHOTS ?? ".mia/authors-desk-mvp-261016/shots-test"
const WORDS = JSON.parse(process.env.WORDS ?? "null") ?? {
  scene1: { title: "Test scene one", text: "A first line written by the test.\nA second line." },
  scene1b: "A first line written by the test, revised.\nA second line.",
  scene2: { title: "Test scene two", text: "Another scene for the last act." },
  story: "A test story",
}
mkdirSync(SHOTS, { recursive: true })
const token = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(readFileSync(".env", "utf8"))[1].replace(/^["']|["']$/g, "")

const browser = await chromium.launch({ channel: "chrome", headless: true })
const results = []
const ok = (name, detail = "") => { results.push(`PASS  ${name}${detail ? `  ${detail}` : ""}`) }
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  context.setDefaultTimeout(120000)
  await context.addCookies([{ name: "miadi_ncp_token", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }])
  const page = await context.newPage()
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  const status = () => page.getByRole("status").first()
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })

  await page.goto(`${BASE}/ncp/desk/${EP}?author=${KEY}`, { waitUntil: "domcontentloaded" })
  await page.getByRole("heading", { name: "The Author's Desk" }).waitFor()
  await page.getByText("Backstage ·").first().waitFor()
  await shot("01-open")
  ok("the desk opens with Backstage")

  await page.getByRole("tab", { name: "A Scene" }).click()
  await page.getByLabel("Title (yours, optional)").fill(WORDS.scene1.title)
  await page.getByLabel("Your words").fill(WORDS.scene1.text)
  await page.getByRole("button", { name: "Save my words" }).click()
  await status().getByText("Saved as revision 1.").waitFor()
  ok("a scene is saved as revision 1")

  const citeButtons = page.getByRole("button", { name: "Cite on the open card" })
  await citeButtons.nth(1).click()
  await status().getByText(/^Cited on/).waitFor()
  ok("a Backstage address is cited on the card")

  await page.getByLabel("Your words").fill(WORDS.scene1b)
  await page.getByRole("button", { name: "Save as a new revision" }).click()
  await status().getByText(/Saved as revision 2\. Revision 1 is kept/).waitFor()
  await page.getByRole("button", { name: "Echo my words" }).click()
  const echoed = await page.locator("figure pre").innerText()
  if (echoed !== WORDS.scene1b) throw new Error(`echo differs: ${JSON.stringify(echoed)}`)
  ok("echo repeats revision 2 exactly")

  await page.getByLabel("Card state").selectOption("selected")
  await status().getByText("The card is selected.").waitFor()
  await page.getByLabel("Act", { exact: true }).selectOption("1")
  await page.getByRole("button", { name: "Approve this revision for the stage" }).click()
  await status().getByText("Revision 2 is onstage in act 1.").waitFor()
  ok("revision 2 is approved into act 1")

  await page.getByRole("button", { name: "New card", exact: true }).click()
  await page.getByLabel("Title (yours, optional)").fill(WORDS.scene2.title)
  await page.getByLabel("Your words").fill(WORDS.scene2.text)
  await page.getByRole("button", { name: "Save my words" }).click()
  await status().getByText("Saved as revision 1.").waitFor()
  await page.getByLabel("Card state").selectOption("selected")
  await status().getByText("The card is selected.").waitFor()
  await page.getByLabel("Act", { exact: true }).selectOption("3")
  await page.getByRole("button", { name: "Approve this revision for the stage" }).click()
  await status().getByText("Revision 1 is onstage in act 3.").waitFor()
  ok("a second scene is approved into act 3")

  const title = page.getByLabel("Story title")
  await title.fill(WORDS.story)
  await title.blur()
  await status().getByText("Title saved.").waitFor()

  await page.getByLabel("Add an address to the doorway").fill(`miadi-chronicle:${EP}`)
  await page.getByRole("button", { name: "Add", exact: true }).click()
  await status().getByText(/not that/).waitFor()
  const refusal = await status().innerText()
  await shot("02-doorway-refused")
  ok("the doorway refuses what a visitor cannot open", refusal.split("\n")[0])
  await page.getByLabel("Add an address to the doorway").fill("miadi-review:d7dcde0c-8ab2-4cd7-98d6-a2a937ff28fd")
  await page.getByRole("button", { name: "Add", exact: true }).click()
  await status().getByText("Added to the doorway.").waitFor()
  ok("the doorway takes a public review")

  await page.getByRole("button", { name: "Carry the three acts onto a belt" }).click()
  await status().getByText(/Carried through NCP onto a belt/).waitFor()
  await page.getByText("Your three acts did not cross.").waitFor()
  await page.locator("table td").first().waitFor()
  await shot("03-belt")
  ok("the crossing shows the belt and the report")

  await page.getByRole("button", { name: "Take this up as A Question" }).last().click()
  await status().getByText(/An empty A Question card is open/).waitFor()
  ok("a note from the report opens an empty A Question card")

  await page.getByRole("button", { name: "Read it as an audience would" }).click()
  await page.getByText(WORDS.scene2.text).waitFor()
  await shot("04-audience")
  ok("the audience reading shows the approved revisions")

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await phone.addCookies([{ name: "miadi_ncp_token", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }])
  const p2 = await phone.newPage()
  await p2.goto(`${BASE}/ncp/desk/${EP}?author=${KEY}`, { waitUntil: "domcontentloaded" })
  await p2.getByRole("navigation", { name: "Desk panels" }).waitFor()
  const overflow = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await p2.screenshot({ path: `${SHOTS}/05-phone.png`, fullPage: false })
  ok("the phone shows panel tabs", `horizontal overflow ${overflow}px`)

  const anon = await (await browser.newContext()).newPage()
  const response = await anon.goto(`${BASE}/ncp/desk/${EP}?author=${KEY}`, { waitUntil: "domcontentloaded" })
  const anonText = await anon.locator("main").innerText()
  if (anonText.includes(WORDS.scene2.text)) throw new Error("a visitor sees the desk's words")
  ok("a visitor does not see the desk", `HTTP ${response.status()}`)
  const room = await anon.request.get(`${BASE}/api/chronicle/episodes/${EP}/files/desk/${KEY}.desk.json`)
  ok("a visitor cannot read the desk file through the room", `HTTP ${room.status()}`)
  if (room.status() === 200) throw new Error("the room serves the desk file to a visitor")

  console.log(results.join("\n"))
  console.log(errors.length ? `PAGE ERRORS:\n${errors.join("\n")}` : "no page errors")
  console.log("PASS")
} catch (error) {
  console.log(results.join("\n"))
  console.log(errors.length ? `PAGE ERRORS:\n${errors.join("\n")}` : "")
  console.log(`FAIL: ${error.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
