// The desk's revision doors and editable acts, in a browser, on the demonstration desk (Episode 57).
// Calls the model twice (ask, minor). Every save lands on the demonstration desk only.
import { readFileSync, mkdirSync } from "node:fs"
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const writer = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(readFileSync("/a/src/Miadi/.env", "utf8"))[1].replace(/^["']|["']$/g, "")
const OUT = "/a/src/Miadi/.mia/authors-desk-mvp-261016/revise"
mkdirSync(OUT, { recursive: true })
const URL = "http://127.0.0.1:3335/ncp/desk/57?author=agent-authors-desk-seat-demonstration"
const browser = await chromium.launch({ channel: "chrome", headless: true })
const out = []
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } })
  ctx.setDefaultTimeout(180000)
  await ctx.addCookies([{ name: "miadi_ncp_token", value: writer, url: "http://127.0.0.1:3335" }])
  const p = await ctx.newPage()
  p.on("pageerror", (e) => errors.push(e.message))
  await p.goto(URL, { waitUntil: "domcontentloaded" })
  const group = p.locator("article#proposal-check")
  await group.waitFor()
  await group.scrollIntoViewIfNeeded()
  await group.screenshot({ path: `${OUT}/1-buttons.png` })
  out.push(`buttons: ${(await group.getByRole("button").allInnerTexts()).join(" | ")}`)

  await group.getByRole("button", { name: "Ask for a revision" }).click()
  await group.getByLabel("Revision instruction").fill("Garde l'idée, mais retire les détails techniques et les références de commits pour que ça tienne dans l'histoire de mon bureau, en trois phrases.")
  await group.getByRole("button", { name: "Ask for the revision" }).click()
  await group.getByRole("button", { name: "Accept this revision" }).waitFor()
  out.push(`F6: proposal records listed as loose suggestions: ${await p.locator('[id^="suggestion-proposal-"]').count()}`)
  out.push(`ask: a revision waits — "${(await group.locator("p.whitespace-pre-wrap").first().innerText()).slice(0, 140)}…"`)
  await group.screenshot({ path: `${OUT}/2-revision-waiting.png` })
  await group.getByRole("button", { name: "Set it aside" }).click()
  await group.getByText(/Revision 1 · declined/).waitFor()
  out.push("decline: revision 1 set aside, kept as declined")

  await group.getByRole("button", { name: "Accept with a minor revision" }).click()
  await group.getByLabel("Revision instruction").fill("Accept it, but say it as a moment in the story rather than as engineering.")
  await group.getByRole("button", { name: "Revise and accept" }).click()
  await group.getByText(/accepted by/).waitFor()
  await group.getByText(/Revision 2 · accepted/).waitFor()
  out.push(`minor: revision 2 accepted with the group; status "${(await p.locator("[role=status], .border-emerald-500\\/40").first().innerText().catch(() => "")).slice(0, 100)}"`)
  await group.screenshot({ path: `${OUT}/3-minor-accepted.png` })

  // Onstage: an open act, and the reader's view
  const onstage = p.locator("section[aria-label=Onstage]")
  const write = onstage.getByRole("button", { name: "Write a scene for this act" })
  out.push(`open acts offering a scene: ${await write.count()}`)
  if (await write.count()) {
    await write.first().click()
    await p.getByRole("button", { name: /Save my words into act \d/ }).waitFor()
    out.push("an open act starts a Scene card whose first save goes onstage there")
    await p.getByRole("button", { name: "Keep it off the stage" }).click()
  }
  await onstage.getByRole("button", { name: "Read it as an audience would" }).click()
  await onstage.getByRole("button", { name: "Back to arranging the acts" }).waitFor()
  out.push(`reader's view: ${await onstage.getByText(/This act is still open/).count()} open act(s) said plainly`)
  await onstage.screenshot({ path: `${OUT}/4-reader.png` })
  out.push(errors.length ? `PAGE ERRORS: ${errors.join(" | ")}` : "no page errors")
  console.log(out.join("\n") + "\nPASS")
} catch (e) {
  console.log(out.join("\n") + `\n${errors.join("\n")}\nFAIL: ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
