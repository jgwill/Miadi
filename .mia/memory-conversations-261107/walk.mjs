// Conversations with the circles' memory in a real browser (jgwill/Miadi#690, jgwill/medicine-wheel#174).
//   EH_TOKEN=… BASE=https://miadi.tail3b11eb.ts.net CEREMONY=<id> CONV=<memory-conversation id> EPISODE=<desk episode> node walk.mjs <out dir>
// Signs in as the token's person, opens the ceremony room on a conversation, starts and continues one
// through the box, opens the share plan and the delete plan, the home sheet and phone drawer, and the desk.
import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
import { mkdirSync } from "node:fs"

const BASE = process.env.BASE
const TOKEN = process.env.EH_TOKEN
const CEREMONY = process.env.CEREMONY
const CONV = process.env.CONV
const EPISODE = process.env.EPISODE
const OUT = process.argv[2]
const THEME = process.env.THEME ?? "dark"
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ channel: "chrome", headless: true })
const notes = []
const note = (s) => { notes.push(s); console.log(s) }

async function contextFor(width) {
  const context = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 860 }, colorScheme: THEME, hasTouch: width <= 500 })
  context.setDefaultTimeout(120000)
  await context.addInitScript((t) => localStorage.setItem("theme", t), THEME)
  const res = await context.request.post(`${BASE}/api/identity/login`, { data: { token: TOKEN } })
  if (!res.ok()) throw new Error(`sign-in refused: ${res.status()}`)
  return context
}

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

try {
  for (const width of [1280, 400]) {
    const context = await contextFor(width)
    const page = await context.newPage()
    const errors = []
    page.on("pageerror", (e) => errors.push(e.message))

    // 1. The ceremony room, opened on a conversation by its address.
    await page.goto(`${BASE}/ceremony/${encodeURIComponent(CEREMONY)}?conversation=${encodeURIComponent(CONV)}`, { waitUntil: "domcontentloaded" })
    const card = page.locator("section[aria-label]", { has: page.locator('[data-mw-part="thread"]') }).first()
    await page.locator('[data-mw-part="thread"]').first().waitFor()
    await page.locator('[data-mw-part="group"]').first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    const groups = await page.locator('[data-mw-part="group"]').count()
    note(`${width}: ceremony room opened on the conversation, ${groups} question groups, pager ${await page.getByText(/Answer \d of \d/).count()}`)
    await page.locator('[data-mw-part="thread"]').first().screenshot({ path: `${OUT}/1-thread-${width}.png` }).catch(() => {})
    await page.screenshot({ path: `${OUT}/1-room-${width}.png`, fullPage: false })

    // 2. Reply through the box with Enter.
    const box = page.getByLabel("Your question to the memory")
    await box.scrollIntoViewIfNeeded()
    await box.fill("Which of those four steps did the circle say an agent may do without the person?")
    await box.press("Enter")
    await page.locator('[data-mw-part="pending"]').waitFor({ timeout: 15000 }).catch(() => note(`${width}: no working state seen`))
    await page.screenshot({ path: `${OUT}/2-asking-${width}.png` })
    await page.locator('[data-mw-part="pending"]').waitFor({ state: "detached", timeout: 180000 })
    await page.waitForTimeout(400)
    note(`${width}: reply answered, now ${await page.locator('[data-mw-part="group"]').count()} groups; error: ${await page.locator('[data-mw-part="error"]').count()}`)
    await page.locator('[data-mw-part="composer"]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/3-replied-${width}.png` })

    // 3. The share plan (unshared first, so the plan shows), then cancel.
    const unshare = page.getByRole("button", { name: "Stop sharing this conversation" })
    if (await unshare.count()) { await unshare.click(); await page.getByRole("button", { name: /^Share in / }).waitFor({ timeout: 60000 }).catch(() => {}) }
    const share = page.getByRole("button", { name: /^Share in / })
    if (await share.count()) {
      await share.click()
      await page.getByRole("group", { name: "Share plan" }).waitFor()
      await page.getByRole("group", { name: "Share plan" }).scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${OUT}/4-share-plan-${width}.png` })
      note(`${width}: share plan unfolds`)
      if (width > 500) {
        // Share it, see the shared state and the plan to stop sharing, then stop sharing.
        await page.getByRole("group", { name: "Share plan" }).getByRole("button", { name: "Share" }).click()
        await page.getByText("shared here").waitFor({ timeout: 60000 })
        await page.getByRole("button", { name: "Stop sharing this conversation" }).click()
        await page.getByRole("group", { name: "Plan to stop sharing" }).waitFor()
        await page.getByRole("group", { name: "Plan to stop sharing" }).scrollIntoViewIfNeeded()
        await page.screenshot({ path: `${OUT}/4b-shared-unshare-plan-${width}.png` })
        await page.getByRole("group", { name: "Plan to stop sharing" }).getByRole("button", { name: "Stop sharing" }).click()
        await page.getByRole("button", { name: /^Share in / }).waitFor({ timeout: 60000 })
        note(`${width}: shared, then the stop-sharing plan, then unshared`)
      } else {
        await page.getByRole("button", { name: "Close the share plan" }).click()
      }
    } else note(`${width}: no share button`)

    // 4. The delete plan in the list, then cancel.
    const del = page.getByRole("button", { name: /^Delete: / }).first()
    if (width <= 500) {
      const fold = page.getByRole("button", { name: /Your conversations|How a cycle|What did/ }).first()
      if (await fold.count() && !(await del.isVisible().catch(() => false))) await fold.click().catch(() => {})
    }
    if (await del.count() && (await del.isVisible().catch(() => false))) {
      await del.click()
      await page.locator('[data-mw-part="listUnfold"]').first().scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${OUT}/5-delete-plan-${width}.png` })
      note(`${width}: delete plan: ${(await page.locator('[data-mw-part="listUnfold"]').first().innerText()).replace(/\s+/g, " ").slice(0, 160)}`)
      await page.getByRole("button", { name: "Cancel" }).first().click()
    } else note(`${width}: delete button not visible`)

    // 4c. Rename in place, then cancel.
    const rename = page.getByRole("button", { name: /^Rename: / }).first()
    if (await rename.isVisible().catch(() => false)) {
      await rename.click()
      await page.getByRole("textbox", { name: "Rename" }).waitFor()
      await page.screenshot({ path: `${OUT}/5b-rename-${width}.png` })
      await page.getByRole("textbox", { name: "Rename" }).press("Escape")
      note(`${width}: rename opens in place`)
    }

    // 5. A new conversation: the reach chooser comes back.
    await page.getByRole("button", { name: "New conversation" }).first().click()
    await page.waitForTimeout(400)
    note(`${width}: new conversation shows the reach chooser: ${await page.getByRole("radiogroup", { name: "How far a new conversation reaches" }).count()}`)
    await page.locator('[data-mw-part="composer"]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/6-new-${width}.png` })
    note(`${width}: horizontal overflow ${await overflow(page)}px`)

    // 5c. Two states that need another person or a failure, drawn by changing what the doors answer in this browser only:
    // the conversation as another reader of the ceremony sees it, and an ask that fails.
    await page.route("**/api/circles/memory/conversations/**", async (route) => {
      if (route.request().method() !== "GET") return route.continue()
      const res = await route.fetch()
      const body = await res.json()
      if (Array.isArray(body.turns) && body.turns.length) {
        const t = body.turns[body.turns.length - 1]
        t.asked_by = "node:human:0:another"; t.asked_by_name = "Ava"
        body.can = { reply: false, reply_refused: "Asking the memory is a permission given in /admin; you can read this conversation.", rename: false, share: false, remove: false }
        body.held_by = "node:human:0:another"
      }
      await route.fulfill({ response: res, json: body })
    })
    await page.goto(`${BASE}/ceremony/${encodeURIComponent(CEREMONY)}?conversation=${encodeURIComponent(CONV)}`, { waitUntil: "domcontentloaded" })
    await page.locator('[data-mw-part="thread"]').first().waitFor()
    await page.locator('[data-mw-part="composer"]').scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${OUT}/5c-other-reader-${width}.png` })
    note(`${width}: as another reader: asker named ${await page.locator('[data-mw-part="asker"]').count()}, ask again ${await page.getByRole("button", { name: "Ask again" }).count()}`)
    await page.unroute("**/api/circles/memory/conversations/**")
    await page.route(`**/api/ceremony/${CEREMONY}/memory`, (route) => route.request().method() === "POST" ? route.fulfill({ status: 503, json: { error: "The memory could not be reached. Try again in a moment." } }) : route.continue())
    await page.goto(`${BASE}/ceremony/${encodeURIComponent(CEREMONY)}?conversation=${encodeURIComponent(CONV)}`, { waitUntil: "domcontentloaded" })
    const box2 = page.getByLabel("Your question to the memory")
    await box2.waitFor()
    await box2.fill("Does this fail?")
    await box2.press("Enter")
    await page.locator('[data-mw-part="error"]').waitFor({ timeout: 60000 }).catch(() => note(`${width}: no error shown`))
    await page.locator('[data-mw-part="error"]').scrollIntoViewIfNeeded().catch(() => {})
    await page.screenshot({ path: `${OUT}/5d-error-${width}.png` })
    await page.unroute(`**/api/ceremony/${CEREMONY}/memory`)

    // 6. Home: the sheet (wide) or the drawer (phone), with every conversation listed.
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" })
    const launcher = page.getByRole("button", { name: /Ask your circles. memory, or continue a conversation/ }).filter({ visible: true }).first()
    await launcher.waitFor()
    await launcher.click()
    await page.getByRole("dialog").waitFor()
    await page.getByRole("dialog").locator('[data-mw-part="listItem"]').first().waitFor({ timeout: 90000 }).catch(() => note(`${width}: home list never showed a row`))
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${OUT}/7-home-${width}.png` })
    note(`${width}: home lists ${await page.getByRole("dialog").locator('[data-mw-part="listItem"]').count()} conversations`)

    // 6b. Home opened on the ceremony's conversation: it is read here, continued where it was opened.
    await page.goto(`${BASE}/?conversation=${encodeURIComponent(CONV)}`, { waitUntil: "domcontentloaded" })
    await page.getByRole("dialog").locator('[data-mw-part="thread"]').waitFor({ timeout: 120000 }).catch(() => note(`${width}: home did not open the conversation`))
    await page.getByRole("dialog").locator('[data-mw-part="composer"]').scrollIntoViewIfNeeded().catch(() => {})
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${OUT}/7b-home-refused-${width}.png` })
    note(`${width}: home on a ceremony conversation: ${(await page.getByRole("dialog").locator('[data-mw-part="composerFoot"]').innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 120)}; dialogs open ${await page.getByRole("dialog").count()}`)

    // 6c. The Search Center: the memory answer links the conversation it kept.
    await page.goto(`${BASE}/search?q=${encodeURIComponent("how a cycle of work closes")}`, { waitUntil: "domcontentloaded" })
    const askCircles = page.getByRole("button", { name: /Ask your circles:/ })
    if (await askCircles.waitFor({ timeout: 90000 }).then(() => true).catch(() => false)) {
      await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {})
      // Clicked before the page hydrates, the button does nothing: click until it is asking.
      for (let i = 0; i < 10; i++) {
        await askCircles.click().catch(() => {})
        await page.waitForTimeout(1500)
        if (!(await askCircles.isVisible().catch(() => false)) || /thinking/.test(await askCircles.innerText().catch(() => ""))) break
      }
      await page.getByRole("link", { name: /kept as a conversation/ }).waitFor({ timeout: 240000 }).catch(() => note(`${width}: no kept-conversation link`))
      await page.getByRole("link", { name: /kept as a conversation/ }).scrollIntoViewIfNeeded().catch(() => {})
      await page.screenshot({ path: `${OUT}/8-search-${width}.png` })
      note(`${width}: search center links the kept conversation: ${await page.getByRole("link", { name: /kept as a conversation/ }).count()}`)
    } else note(`${width}: search center offered no memory question`)

    // 7. The desk's memory tab.
    if (EPISODE) {
      await page.goto(`${BASE}/ncp/desk/${encodeURIComponent(EPISODE)}`, { waitUntil: "domcontentloaded" })
      const tab = page.getByRole("tab", { name: "Circle memory" })
      await tab.waitFor({ timeout: 90000 }).catch(() => {})
      await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {})
      if (await tab.count().catch(() => 0)) {
        await tab.click()
        await page.getByLabel("Your question to the memory").waitFor({ timeout: 60000 }).catch(() => {})
        await page.waitForTimeout(800)
        await page.screenshot({ path: `${OUT}/8-desk-${width}.png` })
        note(`${width}: desk memory tab shows the composer: ${await page.getByLabel("Your question to the memory").count()}`)
      } else note(`${width}: desk has no Circle memory tab here`)
    }
    note(`${width}: page errors: ${errors.length ? errors.join(" | ").slice(0, 300) : "none"}`)
    await context.close()
  }
} finally {
  await browser.close()
}
