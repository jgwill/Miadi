// The belt views in a browser: the Episode 57 room's Belt card (signed in), and the desk's three ways in (demonstration desk). Reads only.
import { readFileSync, mkdirSync } from "node:fs"
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const env = readFileSync("/a/src/Miadi/.env", "utf8")
const writer = /^MIADI_API_TOKEN_WRITER=(.*)$/m.exec(env)[1].replace(/^["']|["']$/g, "")
const admin = /^EH_TOKEN=["']?([^"'\s#]+)/m.exec(readFileSync("/src/.env.miadi-260919", "utf8"))[1]
const OUT = "/a/src/Miadi/.mia/authors-desk-mvp-261016/belt"
mkdirSync(OUT, { recursive: true })
const B = "http://127.0.0.1:3335"
const browser = await chromium.launch({ channel: "chrome", headless: true })
const out = []
const errors = []
try {
  // 1. The room, signed in at /me (a reader's visit; nothing is written)
  const room = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  room.setDefaultTimeout(180000)
  const p = await room.newPage()
  p.on("pageerror", (e) => errors.push(`room: ${e.message}`))
  await room.addCookies([{ name: "miadi_identity", value: encodeURIComponent(admin), url: B }])
  await p.goto(`${B}/chronicle/2026-06-15-episode-057-miadi-wampum-narrative-engine-foundations`, { waitUntil: "domcontentloaded" })
  const card = p.locator("#belt")
  await card.getByRole("button", { name: "Open the belt" }).click()
  await card.getByText("As the bridge draws it").waitFor()
  await card.getByText(/Unwoven\. A weave is authored/).waitFor()
  out.push(`room: belt card open, ${await card.locator(".mw-bead").count()} beads as drawn`)
  await card.getByRole("button", { name: "PT3", exact: true }).click()
  out.push(`room: PT3 lights ${await card.locator(".mw-bead[data-lit]").count()} beads`)
  await card.locator(".mw-bead[data-lit]").first().click()
  await card.getByText("No reading. Nobody with standing has written one.").first().waitFor()
  await card.getByText("No machine writes here.").waitFor()
  out.push("room: a bead opens its readings, the Elder column says no machine writes there")
  await card.screenshot({ path: `${OUT}/1-room-as-drawn-PT3-lit.png` })
  await card.getByRole("tab", { name: /By thread/ }).click()
  await card.getByText(/A reading view: the same beads arranged one row per thread/).waitFor()
  await card.screenshot({ path: `${OUT}/2-room-by-thread.png` })
  out.push("room: by thread, labelled a reading view")

  // 2. The desk (the demonstration desk, browser enabled with the writer token; opening belts only reads)
  const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  deskCtx.setDefaultTimeout(180000)
  await deskCtx.addCookies([{ name: "miadi_ncp_token", value: writer, domain: "127.0.0.1", path: "/", httpOnly: true }])
  const d = await deskCtx.newPage()
  d.on("pageerror", (e) => errors.push(`desk: ${e.message}`))
  await d.goto(`${B}/ncp/desk/57?author=agent-authors-desk-seat-demonstration`, { waitUntil: "domcontentloaded" })
  await d.getByRole("button", { name: "Open it in the belt views" }).click()
  const dialog = d.getByRole("dialog")
  await dialog.getByText("As the bridge draws it").waitFor()
  await dialog.getByRole("tab", { name: /By act/ }).click()
  await dialog.getByText(/one row per act/).waitFor()
  await dialog.screenshot({ path: `${OUT}/3-desk-own-by-act.png` })
  out.push("desk: its own crossing opens by act")
  await dialog.getByRole("button", { name: "Back to the desk" }).click()
  await d.getByRole("button", { name: "Open the belt" }).first().click()
  await dialog.getByText("As the bridge draws it").waitFor()
  out.push(`desk: Backstage crossing opens ${await dialog.locator(".mw-bead").count()} beads`)
  await dialog.getByRole("button", { name: "Back to the desk" }).click()
  await d.getByRole("tab", { name: "A Scene" }).click()
  await d.getByRole("button", { name: /Two belts/ }).first().click()
  await d.getByRole("button", { name: "belt", exact: true }).first().click()
  await dialog.getByText(/one row per thread/).waitFor()
  out.push(`desk: a cited thread (PT8) opens by thread with ${await dialog.locator(".mw-bead[data-lit]").count()} beads lit`)
  await dialog.screenshot({ path: `${OUT}/4-desk-cited-thread-PT8.png` })
  out.push(errors.length ? `PAGE ERRORS: ${errors.join(" | ")}` : "no page errors")
  console.log(out.join("\n") + "\nPASS")
} catch (e) {
  console.log(out.join("\n") + `\n${errors.join("\n")}\nFAIL: ${e.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
