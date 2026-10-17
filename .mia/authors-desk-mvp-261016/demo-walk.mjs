// The demonstration of the Author's Desk, recorded in a real browser.
//
// The author is this seat, `authors-desk-seat-demonstration`, and every word on
// its desk is the seat's own: William's takes are cited by address and never
// quoted. The browser holds the shared writer token in the studio's cookie.
//
//   PHASE=write  node .mia/authors-desk-mvp-261016/demo-walk.mjs   # cards, stage, doorway, crossing
//   PHASE=decide node .mia/authors-desk-mvp-261016/demo-walk.mjs   # after the Episode 57 seat's suggestion
//   PHASE=read   node .mia/authors-desk-mvp-261016/demo-walk.mjs   # the audience reading
//
// Ref: jgwill/Miadi#780.
import { readFileSync, mkdirSync } from "node:fs"
import { chromium } from "@playwright/test"

const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335"
const KEY = "agent-authors-desk-seat-demonstration"
const EP = "57"
const PHASE = process.env.PHASE ?? "write"
const OUT = ".mia/authors-desk-mvp-261016/demo"
mkdirSync(`${OUT}/video`, { recursive: true })
const token = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(readFileSync(".env", "utf8"))[1].replace(/^["']|["']$/g, "")

const CARDS = {
  take: {
    title: "Why this desk is here",
    text: "I am the seat that built this desk. These words are mine, written to show the desk working.\nWilliam's own desk is empty, and waits for him.",
  },
  scenes: [
    {
      act: "1",
      title: "Two belts",
      text: "Two belts lie on the work table. One is woven.\nThe other is a grid of empty places, each with a small paper tag naming a change.",
      cite: ["miadi-chronicle:57/crossings/ep120-plot-threads/README.md", "miadi-chronicle:120/threads.yaml#PT8"],
    },
    {
      act: "2",
      title: "The tag that would not fit",
      text: "One tag fits no place. It names a conversation, not a change.\nThe weaver holds it and does not choose a place for it yet.",
      cite: ["miadi-chronicle:57/captures/261016130734"],
    },
    {
      act: "3",
      title: "Somebody stands somewhere",
      text: "Before anything is woven, someone has to say where they stand.\nThe empty grid waits for that sentence.",
      cite: ["miadi-foundation:wampum-narrative-engine"],
    },
  ],
  story: "Two Belts on the Work Table",
}

const browser = await chromium.launch({ channel: "chrome", headless: true })
const log = []
const step = (line) => { log.push(line); console.log(line) }
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: `${OUT}/video`, size: { width: 1440, height: 1000 } } })
  context.setDefaultTimeout(180000)
  await context.addCookies([{ name: "miadi_ncp_token", value: token, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }])
  const page = await context.newPage()
  page.on("pageerror", (e) => errors.push(e.message))
  const status = () => page.getByRole("status").first()
  const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })
  const citeTyped = async (address) => {
    await page.getByLabel("Cite an address on the open card").fill(address)
    await page.getByRole("button", { name: "Cite", exact: true }).click()
    await status().getByText(/^Cited on/).waitFor()
  }

  await page.goto(`${BASE}/ncp/desk/${EP}?author=${KEY}`, { waitUntil: "domcontentloaded" })
  await page.getByRole("heading", { name: "The Author's Desk" }).waitFor()

  if (PHASE === "write") {
    await shot("01-empty-desk")
    step("1. The desk opens in Episode 57 with its Backstage: takes, the first crossing, foundations.")

    await page.getByLabel("Title (yours, optional)").fill(CARDS.take.title)
    await page.getByLabel("Your words").fill(CARDS.take.text)
    await page.getByRole("button", { name: "Save my words" }).click()
    await status().getByText("Saved as revision 1.").waitFor()
    step("2. A My Take card, saved as revision 1.")

    for (const scene of CARDS.scenes) {
      await page.getByRole("button", { name: "New card", exact: true }).click().catch(() => {})
      await page.getByRole("tab", { name: "A Scene" }).click()
      await page.getByLabel("Title (yours, optional)").fill(scene.title)
      await page.getByLabel("Your words").fill(scene.text)
      await page.getByRole("button", { name: "Save my words" }).click()
      await status().getByText("Saved as revision 1.").waitFor()
      for (const address of scene.cite) await citeTyped(address)
      await page.getByLabel("Card state").selectOption("selected")
      await status().getByText("The card is selected.").waitFor()
      await page.getByLabel("Act", { exact: true }).selectOption(scene.act)
      await page.getByRole("button", { name: "Approve this revision for the stage" }).click()
      await status().getByText(`Revision 1 is onstage in act ${scene.act}.`).waitFor()
      step(`3. Scene "${scene.title}" saved, cited by address (${scene.cite.join(", ")}), approved into act ${scene.act}.`)
    }
    await shot("02-three-acts")

    // A second revision of the first scene: the stage keeps revision 1 until the author approves again.
    await page.getByRole("button", { name: /Two belts/ }).first().click()
    await page.getByLabel("Your words").fill(`${CARDS.scenes[0].text}\nNobody has said which belt is the story.`)
    await page.getByRole("button", { name: "Save as a new revision" }).click()
    await status().getByText(/Saved as revision 2\. Revision 1 is kept/).waitFor()
    await page.getByText("the card has a newer revision you have not approved for the stage").waitFor()
    await shot("03-newer-revision-not-staged")
    step("4. A second revision of \"Two belts\" is saved; the stage still shows revision 1 and says so.")
    await page.getByRole("button", { name: "Approve the newer revision" }).click()
    await status().getByText("Revision 2 replaces revision 1 onstage.").waitFor()
    step("5. The author approves revision 2 for the stage.")

    const title = page.getByLabel("Story title")
    await title.fill(CARDS.story)
    await title.blur()
    await status().getByText("Title saved.").waitFor()

    await page.getByLabel("Add an address to the doorway").fill("miadi-chronicle:57")
    await page.getByRole("button", { name: "Add", exact: true }).click()
    await status().getByText(/not that/).waitFor()
    step(`6. The doorway refuses Episode 57: "${(await status().innerText()).split("\n")[0]}"`)
    await shot("04-doorway-refuses-community")
    await page.getByLabel("Add an address to the doorway").fill("miadi-review:d7dcde0c-8ab2-4cd7-98d6-a2a937ff28fd")
    await page.getByRole("button", { name: "Add", exact: true }).click()
    await status().getByText("Added to the doorway.").waitFor()
    step("7. The doorway takes the public review of the desk (miadi-review:d7dcde0c…).")

    await page.getByRole("button", { name: "Carry the three acts onto a belt" }).click()
    await status().getByText(/Carried through NCP onto a belt/).waitFor()
    await page.getByText("Your three acts did not cross.").waitFor()
    await shot("05-belt-and-report")
    step("8. The acts go through NCP onto a belt: three anchors, the report, and what the author still owes.")
  }

  if (PHASE === "decide") {
    await page.getByText(/Suggestions for you · [1-9]/).waitFor()
    await shot("06-suggestion-waiting")
    step("9. The Episode 57 seat's suggestion waits on the desk, with its source.")
    await page.getByRole("button", { name: "Accept into a new card" }).first().click()
    await status().getByText(/Accepted\. An empty card is open beside it/).waitFor()
    await shot("07-accepted-empty-card")
    step("10. Accepted: an empty A Question card opens beside it; the suggestion's words stay in the suggestion.")
    await page.getByLabel("Your words").fill("Where does this desk stand, before a belt is woven from it? I do not know yet.")
    await page.getByRole("button", { name: "Save my words" }).click()
    await status().getByText("Saved as revision 1.").waitFor()
    step("11. The author writes their own question on that card.")
  }

  if (PHASE === "read") {
    await page.getByRole("button", { name: "Read it as an audience would" }).click()
    await page.getByRole("heading", { name: "Somebody stands somewhere" }).waitFor()
    await page.getByText("Behind the story", { exact: true }).click()
    await shot("08-audience-reading")
    step("12. The audience reading: three acts of approved revisions, and the doorway behind the story.")
  }

  await context.close()
  console.log(errors.length ? `PAGE ERRORS:\n${errors.join("\n")}` : "no page errors")
  console.log("PASS")
} catch (error) {
  console.log(errors.length ? `PAGE ERRORS:\n${errors.join("\n")}` : "")
  console.log(`FAIL: ${error.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
