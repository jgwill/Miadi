// Words typed at the Author's Desk and not saved yet (jgwill/Miadi#955), in a real browser.
//
//   MIADI_MINO_TOKEN=… node walk-unsaved-words.mjs <base url> <chromium|webkit> <phone|desktop> <read-only|full> <out dir>
//
// read-only is for the real host: it types, reloads, closes and clears, and never presses a save.
// full is for a throwaway server over a scratch chronicle: it saves too, and its words go nowhere.
// With MIADI_HOST_MAP=<host> Chrome resolves that host to 127.0.0.1.
//
// A walk in a headless browser with an agent's token is an agent's check, not a person's.
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { chromium, webkit, devices } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"

const [BASE, ENGINE, SIZE, MODE, OUT] = process.argv.slice(2)
const token = process.env.MIADI_MINO_TOKEN
const MAP = process.env.MIADI_HOST_MAP
mkdirSync(OUT, { recursive: true })
const lines = []
let failed = 0
const check = (ok, what) => {
  lines.push(`${ok ? "ok  " : "FAIL"} ${what}`)
  console.log(lines.at(-1))
  if (!ok) failed++
}
const note = (what) => {
  lines.push(`info ${what}`)
  console.log(lines.at(-1))
}

const WORDS = `T8 walk ${Date.now().toString(36)}: mots tapés, jamais enregistrés. « Encore là ? »`
const TITLE = "T8 walk, not writing"
const engine = ENGINE === "webkit" ? webkit : chromium
const url = new URL(BASE)
const options = {
  ...(SIZE === "phone" ? (ENGINE === "webkit" ? devices["iPhone 14"] : { viewport: { width: 400, height: 860 } }) : { viewport: { width: 1280, height: 900 } }),
  headless: true,
  ...(process.env.MIADI_COLOR_SCHEME ? { colorScheme: process.env.MIADI_COLOR_SCHEME } : {}),
  ...(ENGINE === "chromium" ? { channel: "chrome" } : {}),
  ...(ENGINE === "chromium" && MAP ? { args: [`--host-resolver-rules=MAP ${MAP} 127.0.0.1`] } : {}),
}
const profile = mkdtempSync(path.join(os.tmpdir(), "walk-unsaved-"))

const words = (p) => p.locator("#desk-text")
const scheme = process.env.MIADI_COLOR_SCHEME ?? "light"
/** A shot of what a person sees with this element on the screen. */
async function shot(p, name, what) {
  if (what) await what.scrollIntoViewIfNeeded()
  await p.screenshot({ path: path.join(OUT, `${ENGINE}-${SIZE}-${scheme}-${name}.png`) })
}
const notSaved = (p) => p.getByText("These words are not saved yet", { exact: false }).first()
/** Everything the browser sends, to prove the words do not leave it. */
const sent = []
function watch(p) {
  p.on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`))
}
async function arrive(context, into = null, where = "/ncp/desk/560") {
  const p = into ?? context.pages()[0] ?? (await context.newPage())
  watch(p)
  await p.goto(`${BASE}${where}`, { waitUntil: "domcontentloaded" })
  await p.getByRole("heading", { name: "The Author's Desk" }).waitFor()
  // On a phone the desk is one of three panels; its writing column is the default.
  await words(p).waitFor()
  await p.waitForTimeout(1500)
  return p
}
async function launch() {
  const context = await engine.launchPersistentContext(profile, options)
  context.setDefaultTimeout(45000)
  await context.addCookies([{ name: "miadi_identity", value: token, domain: url.hostname, path: "/", secure: url.protocol === "https:", httpOnly: true, sameSite: "Lax" }])
  return context
}

let context = await launch()
try {
  // Typed, then reloaded
  let p = await arrive(context)
  note(`arrived at ${new URL(p.url()).pathname} on ${url.hostname} in ${ENGINE}, ${SIZE}`)
  check((await words(p).inputValue()) === "", "the writing column starts empty")
  await p.locator("#desk-title").fill(TITLE)
  await words(p).fill(WORDS)
  await p.waitForTimeout(400)
  await p.reload({ waitUntil: "domcontentloaded" })
  await words(p).waitFor()
  await p.waitForTimeout(1500)
  check((await words(p).inputValue()) === WORDS, "after a reload the words are there, byte for byte")
  check((await p.locator("#desk-title").inputValue()) === TITLE, "after a reload the title is there")
  await notSaved(p).waitFor()
  check(true, 'a line says "These words are not saved yet"')
  const onScreen = await notSaved(p).evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight })
  const wordsOnScreen = await words(p).evaluate((e) => e.getBoundingClientRect().top < window.innerHeight - 40)
  check(onScreen, "the line is on the first screen a person sees")
  check(wordsOnScreen, "the words are on that screen too")
  await shot(p, "1-restored-first-screen")

  // The tab closed, then a new tab
  const fresh = await context.newPage()
  await p.close()
  p = await arrive(context, fresh)
  check((await words(p).inputValue()) === WORDS, "after the tab closes, a new tab has the words")

  // The whole browser closed and opened again
  await context.close()
  context = await launch()
  p = await arrive(context)
  check((await words(p).inputValue()) === WORDS, "after the browser closes and opens again, the words are there")

  // A crash: the browser killed outright, once the words have had a few seconds to reach its store
  await p.waitForTimeout(6000)
  try {
    execFileSync("pkill", ["-9", "-f", profile])
  } catch {
    note("pkill matched nothing")
  }
  await context.close().catch(() => {})
  context = await launch()
  p = await arrive(context)
  check((await words(p).inputValue()) === WORDS, "after the browser is killed, 6 s after typing, the words are there")

  // Two tabs on one slot
  const q = await context.newPage()
  watch(q)
  await q.goto(`${BASE}/ncp/desk/560`, { waitUntil: "domcontentloaded" })
  await words(q).waitFor()
  await q.waitForTimeout(1500)
  check((await words(q).inputValue()) === WORDS, "a second tab shows the kept words")
  await words(q).fill(`${WORDS} Et le second onglet.`)
  await q.waitForTimeout(800)
  const seen = await p.getByText("Another tab is writing here too", { exact: false }).count()
  check(seen === 1, "the first tab says another tab is writing here too")
  check((await words(p).inputValue()) === WORDS, "the first tab keeps showing its own words")
  await shot(p, "2-other-tab", p.getByText("Another tab is writing here too", { exact: false }))
  await q.close()
  await p.reload({ waitUntil: "domcontentloaded" })
  await words(p).waitFor()
  await p.waitForTimeout(1500)
  check((await words(p).inputValue()) === `${WORDS} Et le second onglet.`, "this device kept whichever was typed last")

  // The words did not leave
  const stem = WORDS.slice(0, 18)
  check(!sent.some((r) => r.includes(stem) || r.includes(encodeURIComponent(stem))), `none of the ${sent.length} requests so far carries the words`)

  // Overflow at this size
  const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check(over <= 0, `no horizontal overflow (${over})`)

  if (MODE === "full") {
    // Save: the draft is gone and the revision is there
    await p.getByRole("button", { name: "Save my words" }).click()
    await p.getByText("Saved as revision 1", { exact: false }).first().waitFor()
    await p.reload({ waitUntil: "domcontentloaded" })
    await words(p).waitFor()
    await p.waitForTimeout(1500)
    check((await words(p).inputValue()) === "", "after a save, a reload starts a new card, with no draft")
    check((await notSaved(p).count()) === 0, "after a save, no line says the words are unsaved")
    const saved = p.getByRole("button", { name: new RegExp(TITLE) }).first()
    await saved.scrollIntoViewIfNeeded()
    await saved.click()
    await p.waitForTimeout(500)
    check((await words(p).inputValue()).endsWith("Et le second onglet."), "the saved card holds the words as revision 1")

    // An edit on that card, left unsaved: the card opens by itself on return
    const edited = `${await words(p).inputValue()} Une révision pas encore enregistrée.`
    await words(p).fill(edited)
    await p.waitForTimeout(400)
    const another = await context.newPage()
    await p.close()
    p = await arrive(context, another)
    check((await words(p).inputValue()) === edited, "an unsaved edit on a card: the card opens by itself with the edit")
    await notSaved(p).waitFor()

    // Another card leaves its words waiting, and the desk names them
    await p.getByRole("button", { name: "New card" }).click()
    await p.waitForTimeout(800)
    check((await words(p).inputValue()) === "", "a new card starts empty")
    await p.getByText("Unsaved words also wait on:").waitFor()
    await shot(p, "3-elsewhere", p.getByText("Unsaved words also wait on:"))
    await p.getByRole("button", { name: TITLE }).first().click()
    await p.waitForTimeout(800)
    check((await words(p).inputValue()) === edited, "pressing its name returns to the card and its unsaved edit")

    // Save as a new revision
    await p.getByRole("button", { name: "Save as a new revision" }).click()
    await p.getByText("Saved as revision 2", { exact: false }).first().waitFor()
    await p.reload({ waitUntil: "domcontentloaded" })
    await words(p).waitFor()
    await p.waitForTimeout(1500)
    check((await notSaved(p).count()) === 0 && (await words(p).inputValue()) === "", "after revision 2 nothing is unsaved")

    // The frame, on this throwaway copy only
    await p.getByRole("button", { name: "Write the frame" }).click()
    await p.getByLabel("The frame of the work").fill("T8 walk: a frame door test on a throwaway copy. Not a frame.")
    await p.waitForTimeout(400)
    await p.reload({ waitUntil: "domcontentloaded" })
    await words(p).waitFor()
    await p.waitForTimeout(1500)
    check((await p.getByLabel("The frame of the work").inputValue()).startsWith("T8 walk: a frame door"), "the frame's unsaved words come back, with the editor open")
    await shot(p, "4-frame-restored", p.getByLabel("The frame of the work"))
    await p.getByRole("button", { name: "Cancel" }).first().click()
    await p.getByText("Clear them from this device?").waitFor()
    check((await p.getByLabel("The frame of the work").count()) === 1, "cancelling the frame's unsaved words asks first")
    await shot(p, "5-frame-confirm", p.getByText("Clear them from this device?"))
    await p.getByRole("button", { name: "Keep them", exact: true }).click()
    check((await p.getByLabel("The frame of the work").inputValue()).startsWith("T8 walk: a frame door"), "keeping them leaves the words")
    // Answered by saving: the next revision of the frame opens with no question over words that are saved
    await p.getByRole("button", { name: "Cancel" }).first().click()
    await p.getByRole("button", { name: "Save the frame" }).click()
    await p.getByText("The frame is saved as revision 1", { exact: false }).first().waitFor()
    await p.getByRole("button", { name: "Revise the frame" }).click()
    check((await p.getByText("Clear them from this device?").count()) === 0, "answering the question by saving leaves no question on the next revision")
    await p.getByLabel("The frame of the work").fill("T8 walk: a frame door test, revised on a throwaway copy. Not a frame.")
    await p.waitForTimeout(300)
    await p.getByRole("button", { name: "Cancel" }).first().click()
    await p.getByRole("button", { name: "Clear them", exact: true }).click()
    await p.waitForTimeout(400)
    await p.reload({ waitUntil: "domcontentloaded" })
    await words(p).waitFor()
    await p.waitForTimeout(1500)
    check((await p.getByLabel("The frame of the work").count()) === 0, "clearing the frame forgets its words")
  } else {
    note("read-only: no save was pressed, so this walk wrote nothing to any desk")
  }

  // Clear, which asks first. In full mode this runs on fresh words.
  if ((await words(p).inputValue()) === "") {
    await words(p).fill(WORDS)
    await p.waitForTimeout(400)
    await p.reload({ waitUntil: "domcontentloaded" })
    await words(p).waitFor()
    await p.waitForTimeout(1500)
  }
  await p.getByRole("button", { name: "Clear these words" }).click()
  await p.getByText("Clear them from this device?").waitFor()
  await shot(p, "6-clear-confirm", p.getByRole("button", { name: "Keep them", exact: true }))
  check((await words(p).inputValue()) !== "", "the first press only asks")
  await p.getByRole("button", { name: "Clear them", exact: true }).click()
  await p.waitForTimeout(500)
  await p.reload({ waitUntil: "domcontentloaded" })
  await words(p).waitFor()
  await p.waitForTimeout(1500)
  check((await words(p).inputValue()) === "", "after clearing and a reload the column is empty")
  const left = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("miadi.desk.draft")).length)
  check(left === 0, `this browser holds no draft after clearing (${left})`)
} catch (error) {
  check(false, `walk stopped: ${error.message.split("\n")[0]}`)
} finally {
  await context.close().catch(() => {})
  rmSync(profile, { recursive: true, force: true })
}
console.log(failed ? `\n${failed} FAILED` : `\nPASS (${lines.filter((l) => l.startsWith("ok")).length} checks), an agent's check`)
process.exitCode = failed ? 1 : 0
