// Walk the episode room's file address on a running Miadi, as a person would (jgwill/Miadi#687).
// MIADI_BASE defaults to prod on 3335. TOKEN (optional) adds a signed-in pass with edit rights;
// it is never printed.
import { chromium } from "@playwright/test"

const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335"
const TOKEN_BASE = process.env.TOKEN_BASE ?? BASE
const TOKEN = process.env.TOKEN
const SHOTS = process.env.SHOTS ?? "."
const EP = process.env.EP ?? "2026-09-24-episode-547-from-ai-factory-video-to-miadi-factory-review-and-page-practice"
const redact = (s) => (TOKEN ? s.split(TOKEN).join("<token>") : s)
const q = (url) => redact(decodeURIComponent(new URL(url).search))

let failures = 0
function check(ok, label) {
  console.log(`${ok ? "✔" : "✖"} ${label}`)
  if (!ok) failures++
}

const browser = await chromium.launch({ channel: "chrome", headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const room = `${BASE}/chronicle/${encodeURIComponent(EP)}`
const name = () => page.locator(".episode-files-name").textContent()
const previewShown = () => page.locator(".episode-files-preview").isVisible()
const editorShown = () => page.locator(".episode-files-editor").isVisible()
const historyLength = () => page.evaluate(() => history.length)
const inView = () =>
  page.locator(".episode-files-viewer").evaluate((node) => {
    const r = node.getBoundingClientRect()
    return r.top < window.innerHeight && r.bottom > 0
  })
const settle = () => page.waitForTimeout(400)

await page.goto(room, { waitUntil: "networkidle" })
check(!new URL(page.url()).searchParams.has("file"), `room opens with no file: ${q(page.url()) || "(no query)"}`)

await page.getByRole("button", { name: /script\.md/ }).click()
await page.locator(".episode-files-preview").waitFor({ state: "visible" })
await settle()
check(q(page.url()) === "?file=script.md&mode=preview", `click script.md → ${q(page.url())}`)
const afterFirst = await historyLength()

await page.getByRole("button", { name: "Source", exact: true }).click()
await settle()
check(q(page.url()) === "?file=script.md&mode=source", `Source → ${q(page.url())}`)
check((await historyLength()) === afterFirst, "a mode switch replaces the history entry")

await page.getByRole("button", { name: /images\/prompt\.md/ }).click()
await page.locator(".episode-files-preview").waitFor({ state: "visible" })
await settle()
check(q(page.url()) === "?file=images/prompt.md&mode=preview", `click images/prompt.md → ${q(page.url())}`)
check((await historyLength()) === afterFirst + 1, "opening another file adds a history entry")

await page.reload({ waitUntil: "networkidle" })
await page.locator(".episode-files-preview").waitFor({ state: "visible" })
await settle()
check((await name()) === "images/prompt.md" && (await previewShown()), `reload lands on ${await name()} in preview`)
check(await inView(), "the viewer is scrolled into view after reload")
await page.screenshot({ path: `${SHOTS}/reload-prompt-preview.png` })

await page.goBack()
await page.locator(".episode-files-editor .cm-editor").waitFor({ state: "visible" })
await settle()
check((await name()) === "script.md" && (await editorShown()) && !(await previewShown()), `Back → ${await name()} in source`)
check(q(page.url()) === "?file=script.md&mode=source", `Back address → ${q(page.url())}`)

await page.goForward()
await page.locator(".episode-files-preview").waitFor({ state: "visible" })
await settle()
check((await name()) === "images/prompt.md", `Forward → ${await name()}`)

const fresh = await browser.newPage({ viewport: { width: 390, height: 844 } })
await fresh.goto(`${room}?file=source-ledger.md&mode=source`, { waitUntil: "networkidle" })
await fresh.locator(".episode-files-editor .cm-editor").waitFor({ state: "visible" })
check((await fresh.locator(".episode-files-name").textContent()) === "source-ledger.md", "a shared link opens source-ledger.md on a phone-width page")
check(!(await fresh.locator(".episode-files-preview").isVisible()), "…in source mode")
await fresh.screenshot({ path: `${SHOTS}/shared-link-phone.png` })
await fresh.close()

if (TOKEN) {
  const signed = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const url = `${TOKEN_BASE}/chronicle/${encodeURIComponent(EP)}?token=${encodeURIComponent(TOKEN)}&file=script.md&mode=source`
  await signed.goto(url, { waitUntil: "networkidle" })
  await signed.locator(".episode-files-editor .cm-content").waitFor({ state: "visible" })
  const editable = await signed.locator(".episode-files-editor .cm-content").getAttribute("contenteditable")
  check(editable === "true", `signed in, script.md opens editable in source (contenteditable=${editable})`)
  await signed.getByRole("button", { name: "Preview", exact: true }).click()
  await signed.waitForTimeout(400)
  const params = new URL(signed.url()).searchParams
  check(params.get("token") === TOKEN && params.get("mode") === "preview", `token kept beside mode: ${q(signed.url())}`)

  // Back with an unsaved draft, refused: the draft stays, and Back's own entry is kept.
  // The draft is never saved; the last step discards it.
  await signed.getByRole("button", { name: /source-ledger\.md/ }).click()
  await signed.locator(".episode-files-preview").waitFor({ state: "visible" })
  await signed.getByRole("button", { name: "Source", exact: true }).click()
  await signed.locator(".episode-files-editor .cm-content").click()
  await signed.keyboard.type(" walk-draft")
  let answer = false
  signed.on("dialog", (dialog) => (answer ? dialog.accept() : dialog.dismiss()))
  const before = await signed.evaluate(() => history.length)
  await signed.goBack()
  await signed.waitForTimeout(600)
  const kept = await signed.locator(".episode-files-name").textContent()
  const draftKept = (await signed.locator(".episode-files-editor .cm-content").textContent()).includes("walk-draft")
  check(kept === "source-ledger.md" && draftKept, `Back refused: ${kept} still open with the draft`)
  check(new URL(signed.url()).searchParams.get("file") === "source-ledger.md", `Back refused: address → ${q(signed.url())}`)
  check((await signed.evaluate(() => history.length)) === before, "Back refused: script.md's entry is kept (new entry after it)")
  answer = true
  await signed.goBack()
  await signed.locator(".episode-files-preview").waitFor({ state: "visible" })
  await signed.waitForTimeout(400)
  check((await signed.locator(".episode-files-name").textContent()) === "script.md", "Back accepted: script.md, draft dropped")
  await signed.close()
}

await browser.close()
console.log(failures ? `${failures} check(s) failed` : "all checks passed")
process.exit(failures ? 1 : 0)
