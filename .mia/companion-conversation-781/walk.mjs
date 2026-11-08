// Walk of the companion conversation on :3335 (jgwill/Miadi#781): the room of Episode 120
// and its conversation page, signed out and signed in, at desktop and phone width. The
// opener is asked for its plan only; nothing is opened.
// Run: GTOKEN=<admin person token> node .mia/companion-conversation-781/walk.mjs <shots-dir> [base] [engine]
import { chromium, webkit } from "@playwright/test"
const [S, base = "http://127.0.0.1:3335", engine = "chromium"] = process.argv.slice(2)
const EP = "2026-07-10-episode-120-relational-film-production-media-editor"
const room = `${base}/chronicle/${EP}`
const conversation = `${room}/companion`
const out = (...a) => console.log(...a)
const browser = await (engine === "webkit" ? webkit : chromium).launch({ args: engine === "chromium" ? ["--autoplay-policy=no-user-gesture-required"] : [] })

async function look(ctx, label, width) {
  const page = await ctx.newPage()
  await page.goto(room, { waitUntil: "domcontentloaded", timeout: 120000 }); await page.locator("[data-companion-card]").waitFor({ timeout: 60000 })
  const voiceTracks = await page.locator("text=Voice").locator("xpath=ancestor::div[1]").locator("button").count()
  const card = page.locator("[data-companion-card]")
  out(label, width, "room: voice buttons", voiceTracks, "| companion card", await card.count(), "turns", await card.locator("[data-turn]").count())
  out(label, width, "room: card says", (await card.locator("div").first().innerText()).replace(/\s+/g, " ").slice(0, 120))
  const html = await page.content()
  out(label, width, "room: session name in html", html.includes("episode-120-mia-companion"), "| opener", await page.locator("[data-companion-opener]").count())
  await page.screenshot({ path: `${S}/${engine}-${label}-${width}-room.png`, fullPage: true })
  await card.getByRole("link", { name: /whole conversation/ }).click()
  await page.waitForURL(/\/companion$/, { timeout: 60000 })
  await page.locator("[data-companion-dialogue]").waitFor({ timeout: 60000 })
  const dialogue = page.locator("[data-companion-dialogue]")
  out(label, width, "conversation: total", await dialogue.getAttribute("data-companion-dialogue"), "shown", await page.locator("[data-turn]").count(),
    "takes shown", await page.locator('[data-turn="take"]').count(), "| earlier:", await page.getByRole("button", { name: /earlier turn/ }).textContent().catch(() => "none"))
  out(label, width, "conversation: forks", (await page.getByText("Forks the seat drove").count()) ? (await page.getByText("Forks the seat drove").locator("xpath=..").innerText()).replace(/\s+/g, " ") : "none")
  out(label, width, "conversation: session name in html", (await page.content()).includes("episode-120-mia-companion"), "| take play buttons", await page.getByRole("button", { name: /^Play William/ }).count(), "| reply play buttons", await page.getByRole("button", { name: /^Play Mia/ }).count())
  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  out(label, width, "conversation: horizontal overflow px", scrollW)
  await page.screenshot({ path: `${S}/${engine}-${label}-${width}-conversation.png`, fullPage: true })
  return page
}

for (const width of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } })
  const page = await look(ctx, "signed-out", width)
  // The earlier turns open, and a reply plays its voice.
  await page.getByRole("button", { name: /earlier turn/ }).click()
  out("signed-out", width, "after show earlier:", await page.locator("[data-turn]").count())
  const play = page.getByRole("button", { name: /^Play Mia/ }).last()
  await play.click()
  await page.waitForTimeout(2500)
  out("signed-out", width, "audio:", JSON.stringify(await page.evaluate(() => { const a = document.querySelector("[data-companion-dialogue] audio"); return a && { src: a.currentSrc.replace(/^.*\/api/, "/api"), paused: a.paused, t: Math.round(a.currentTime * 10) / 10, err: a.error?.code ?? null } })))
  await ctx.close()
}

if (process.env.GTOKEN) {
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } })
    const signin = await ctx.newPage()
    await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded" })
    await signin.getByLabel("Token").fill(process.env.GTOKEN)
    await signin.getByRole("button", { name: "Sign in", exact: true }).click()
    await signin.getByText("My tokens").first().waitFor({ timeout: 30000 })
    await signin.close()
    const page = await look(ctx, "signed-in", width)
    out("signed-in", width, "links:", (await page.locator("aside a").allInnerTexts()).join(" | "))
    const take = page.getByRole("button", { name: /^Play William/ }).last()
    await take.click()
    await page.waitForTimeout(2500)
    out("signed-in", width, "take audio:", JSON.stringify(await page.evaluate(() => { const a = document.querySelector("[data-companion-dialogue] audio"); return a && { src: a.currentSrc.replace(/^.*\/api/, "/api"), paused: a.paused, t: Math.round(a.currentTime * 10) / 10, err: a.error?.code ?? null } })))
    // Ask the opener for its plan, nothing more.
    await page.getByRole("button", { name: /show plan/ }).first().click()
    const said = page.getByText(/already listens|Creates tmux|bare shell|Sign in|observer|HTTP \d|refused|not listening/).first()
    await said.waitFor({ timeout: 60000 })
    out("signed-in", width, "plan:", await said.innerText())
    await page.screenshot({ path: `${S}/${engine}-signed-in-${width}-conversation-plan.png`, fullPage: true })
    const tide = await ctx.newPage()
    await tide.goto(`${base}/tide`, { waitUntil: "domcontentloaded" })
    await tide.getByLabel("episode number").waitFor({ timeout: 60000 })
    out("signed-in", width, "/tide opener:", (await tide.locator("[data-companion-opener]").innerText()).replace(/\s+/g, " ").slice(0, 80))
    await ctx.close()
  }
}
await browser.close()
