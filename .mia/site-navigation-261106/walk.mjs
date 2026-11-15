// Walks the site's navigation as a visitor, a person with grants and an admin, wide and on a phone,
// dark and light, and checks that every destination a viewer is offered lets them in.
//
//   Admin: MIADI_PERSON_TOKEN (Guillaume, account mia), else EH_TOKEN from /src/.env.miadi-260919. Both answered as Guillaume on 2026-11-14.
//   set -a; . /src/.env.miadi-260919; set +a
//   MIADI_BASE=http://127.0.0.1:3399 SHOTS=.mia/site-navigation-261106/shots node .mia/site-navigation-261106/walk.mjs [--doors]
//
// Ref: jgwill/Miadi#318
import { chromium } from "@playwright/test"

const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335"
const SHOTS = process.env.SHOTS ?? "."
const DOORS = process.argv.includes("--doors")
const THEMES = ["dark", "light"]
const VIEWERS = [
  { name: "visitor", token: null },
  { name: "person", token: process.env.MIADI_ACCOUNT_TOKEN },
  { name: "reader", token: process.env.READER_TOKEN },
  { name: "admin", token: process.env.MIADI_PERSON_TOKEN ?? process.env.EH_TOKEN },
]
const REFUSED = /For admins|is for the people who run|is for admins|Sign in to|needs a role|has no API access|Forbidden|reader token, or a person holding|My Research belongs to a person|is for people signed in/i

let failed = 0
const ok = (cond, what) => {
  console.log(`${cond ? "ok  " : "FAIL"} ${what}`)
  if (!cond) failed += 1
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const bar = (page) => page.locator('nav[aria-label="Primary"]')
// Past the 150ms panel animation, so a shot shows what a person sees.
const settle = (page) => page.waitForTimeout(250)

const browser = await chromium.launch({ channel: "chrome", headless: true })

async function contextFor(viewer, width, theme) {
  const context = await browser.newContext({ viewport: { width, height: width > 500 ? 860 : 800 }, colorScheme: theme, hasTouch: width <= 500 })
  context.setDefaultTimeout(90000)
  await context.addInitScript((t) => localStorage.setItem("theme", t), theme)
  if (viewer.token) {
    const res = await context.request.post(`${BASE}/api/identity/login`, { data: { token: viewer.token } })
    if (!res.ok()) throw new Error(`${viewer.name} could not sign in: ${res.status()}`)
  }
  return context
}

try {
  for (const viewer of VIEWERS) {
    for (const theme of THEMES) {
      const tag = `${viewer.name}-${theme}`
      // wide
      let context = await contextFor(viewer, 1280, theme)
      let page = await context.newPage()
      const errors = []
      page.on("pageerror", (e) => errors.push(e.message))
      await page.goto(`${BASE}/docs`, { waitUntil: "domcontentloaded" })
      await bar(page).waitFor()
      await page.waitForLoadState("load")
      await page.waitForTimeout(800)
      const triggers = await bar(page).locator("ul:not(.nav-panel ul) > li > button.nav-section").allInnerTexts()
      const links = await bar(page).locator("ul:not(.nav-panel ul) > li > a.nav-section").allInnerTexts()
      console.log(`\n== ${tag} @1280: menus [${triggers.join(", ")}] links [${links.join(", ")}]`)
      ok((await overflow(page)) <= 0, `${tag} no horizontal overflow at 1280`)
      const barBox = await bar(page).boundingBox()
      ok(Math.round(barBox.height) === 57, `${tag} bar is 57px (${barBox.height})`)
      await page.screenshot({ path: `${SHOTS}/${tag}-1280-bar.png`, clip: { x: 0, y: 0, width: 1280, height: 120 } })
      const offered = new Set(await bar(page).locator("ul > li > a.nav-section").evaluateAll((els) => els.map((e) => e.getAttribute("href"))))
      for (const trigger of await bar(page).locator("button.nav-section").all()) {
        const word = (await trigger.innerText()).trim()
        await trigger.click()
        const panel = bar(page).locator(".nav-panel")
        await panel.waitFor()
        await page.waitForTimeout(200)
        const box = await panel.boundingBox()
        ok(box.x >= 0 && box.x + box.width <= 1280, `${tag} ${word} menu stays on screen (${Math.round(box.x)}..${Math.round(box.x + box.width)})`)
        for (const href of await panel.locator("a").evaluateAll((els) => els.map((e) => e.getAttribute("href")))) offered.add(href)
        await page.screenshot({ path: `${SHOTS}/${tag}-1280-${word.toLowerCase()}.png` })
        await page.keyboard.press("Escape")
        await panel.waitFor({ state: "detached" })
      }
      ok(errors.length === 0, `${tag} no page errors ${errors.join(" | ")}`)

      // The person's own panel.
      const who = viewer.token ? bar(page).getByRole("button", { name: /(Open|Close) your menu/ }) : bar(page).getByRole("button", { name: "Sign in" })
      await who.click()
      await bar(page).locator(".nav-panel--bar").waitFor()
      await settle(page)
      await page.screenshot({ path: `${SHOTS}/${tag}-1280-identity.png` })
      await page.keyboard.press("Escape")

      // Over a page in this theme's own ground, /docs being black in both.
      await page.goto(`${BASE}/search`, { waitUntil: "domcontentloaded" })
      await page.waitForLoadState("load")
      await page.waitForTimeout(600)
      ok((await bar(page).locator('a.nav-search[aria-current="page"]').count()) === 1, `${tag} /search marks the search link`)
      await page.screenshot({ path: `${SHOTS}/${tag}-1280-search-current.png` })

      // The fire: a press unfolds the plan and sends nothing. The lit state is answered in this browser
      // alone, so nothing here touches the real fire. Nothing in this walk presses the confirm.
      if (viewer.token && viewer.name !== "reader") {
        const posts = []
        page.on("request", (req) => { if (req.url().includes("/api/forge-state") && req.method() !== "GET") posts.push(req.method()) })
        const flame = bar(page).getByRole("button", { name: /^The fire is (lit|banked)/ })
        ok((await flame.count()) === 1, `${tag} the flame is in the bar for who tends it`)
        await flame.click()
        await bar(page).getByRole("button", { name: /^(Bank|Light)$/ }).waitFor()
        await settle(page)
        await page.screenshot({ path: `${SHOTS}/${tag}-1280-fire-real.png` })
        await bar(page).getByRole("button", { name: "Leave the fire as it is" }).click()
        ok(posts.length === 0, `${tag} opening and leaving the plan changes nothing`)
        await page.route("**/api/forge-state", (route) => route.request().method() === "GET" ? route.fulfill({ json: { isOpen: true, canToggle: true } }) : route.abort())
        await page.goto(`${BASE}/forge`, { waitUntil: "domcontentloaded" })
        await page.waitForLoadState("load")
        await bar(page).getByRole("button", { name: "The fire is lit: bank it" }).click()
        await bar(page).getByRole("button", { name: "Bank", exact: true }).waitFor()
        ok((await bar(page).getByRole("button", { name: /Reload this thread/ }).count()) === 1, `${tag} on /forge with the fire lit the reload switch shows`)
        await settle(page)
        await page.screenshot({ path: `${SHOTS}/${tag}-1280-fire-lit.png` })
        await page.keyboard.press("Escape")
        await bar(page).getByRole("button", { name: "Community" }).click()
        // The pointer moved by hand: hover() would scroll the bar away.
        const forgeRow = await bar(page).locator('.nav-panel a[href="/forge"]').boundingBox()
        await page.mouse.move(forgeRow.x + forgeRow.width / 2, forgeRow.y + forgeRow.height / 2)
        await page.waitForTimeout(250)
        await page.screenshot({ path: `${SHOTS}/${tag}-1280-row-hover-lit.png` })
        await page.keyboard.press("Escape")
        // The confirm, working then refused, with its request stopped in this browser: the route above
        // answers every call to the fire here, so the press never reaches the server.
        if (viewer.name === "admin") {
          await bar(page).getByRole("button", { name: "The fire is lit: bank it" }).click()
          const confirm = bar(page).getByRole("button", { name: "Bank", exact: true })
          await confirm.waitFor()
          await page.unroute("**/api/forge-state")
          let release
          const held = new Promise((resolve) => { release = resolve })
          await page.route("**/api/forge-state", async (route) => {
            if (route.request().method() === "GET") return route.fulfill({ json: { isOpen: true, canToggle: true } })
            await held
            return route.fulfill({ status: 403, json: { error: "Refused in this walk: the fire was not touched." } })
          })
          await confirm.focus()
          await page.keyboard.press("Tab")
          await page.keyboard.press("Shift+Tab")
          await page.waitForTimeout(100)
          await page.screenshot({ path: `${SHOTS}/${tag}-1280-confirm-focus.png` })
          await confirm.click()
          await page.waitForTimeout(200)
          await page.screenshot({ path: `${SHOTS}/${tag}-1280-confirm-busy.png` })
          await page.keyboard.press("Escape")
          await page.waitForTimeout(150)
          ok((await confirm.count()) === 1, `${tag} a request on its way holds the plan open, so its answer has a place`)
          release()
          await bar(page).getByText("Refused in this walk").waitFor()
          await page.screenshot({ path: `${SHOTS}/${tag}-1280-confirm-refused.png` })
          await page.keyboard.press("Escape")
        }
        await page.unroute("**/api/forge-state")
        await page.goto(`${BASE}/search`, { waitUntil: "domcontentloaded" })
        await page.waitForLoadState("load")
      }
      // The focus ring, on a page that does not take focus for itself.
      await page.goto(`${BASE}/circles`, { waitUntil: "domcontentloaded" })
      await page.waitForLoadState("load")
      await page.keyboard.press("Tab")
      await bar(page).locator("button.nav-section").first().focus()
      await page.waitForTimeout(100)
      await page.screenshot({ path: `${SHOTS}/${tag}-1280-focus.png`, clip: { x: 0, y: 0, width: 1280, height: 120 } })

      // Sweep and keyboard, once.
      if (viewer.name === "admin" && theme === "dark") {
        const all = bar(page).locator("button.nav-section")
        await all.nth(0).click()
        await bar(page).locator(".nav-panel").waitFor()
        await all.nth(3).hover()
        await page.waitForTimeout(250)
        ok(await all.nth(3).getAttribute("data-state") === "open", "with a menu open, the pointer carries it across the bar")
        await page.keyboard.press("Escape")
        await all.nth(0).focus()
        await page.keyboard.press("Enter")
        await bar(page).locator(".nav-panel").waitFor()
        await page.keyboard.press("ArrowDown")
        await page.waitForTimeout(100)
        const focused = await page.evaluate(() => document.activeElement?.getAttribute("href"))
        ok(focused === "/circles", `ArrowDown enters the menu (${focused})`)
        await page.keyboard.press("Escape")
        await page.waitForTimeout(100)
        const back = await page.evaluate(() => document.activeElement?.textContent?.trim())
        ok(back === "Community", `Escape returns to the trigger (${back})`)
        // The current page lights its group and its row.
        await page.goto(`${BASE}/chronicle`, { waitUntil: "domcontentloaded" })
        await page.waitForLoadState("load")
        const stories = bar(page).getByRole("button", { name: "Stories" })
        ok((await stories.getAttribute("aria-current")) === "true", "/chronicle lights the Stories group")
        await stories.click()
        ok((await bar(page).locator('.nav-panel a[aria-current="page"]').getAttribute("href")) === "/chronicle", "and its Chronicle row")
        await settle(page)
        await page.screenshot({ path: `${SHOTS}/${tag}-1280-current.png` })
        await page.keyboard.press("Escape")
        // The menus open above what a page draws of its own.
        for (const href of ["/ncp", "/circles", "/missions"]) {
          await page.goto(`${BASE}${href}`, { waitUntil: "domcontentloaded" })
          await page.waitForLoadState("load")
          await page.waitForTimeout(1500)
          await bar(page).getByRole("button", { name: "Factory" }).click()
          const first = bar(page).locator(".nav-panel a").first()
          await first.waitFor()
          const on = await first.evaluate((el) => {
            const box = el.getBoundingClientRect()
            const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
            return el.contains(top)
          })
          ok(on, `on ${href} the menu is on top`)
          await settle(page)
          await page.screenshot({ path: `${SHOTS}/${tag}-1280-over${href.replace("/", "-")}.png` })
          await page.keyboard.press("Escape")
        }
      }

      // Every destination this viewer is offered lets them in.
      if (DOORS && theme === "dark") {
        console.log(`-- doors for ${viewer.name}: ${offered.size} offered`)
        for (const href of offered) {
          const response = await page.goto(`${BASE}${href}`, { waitUntil: "domcontentloaded" }).catch((e) => ({ status: () => `error ${e.message.slice(0, 60)}` }))
          await page.waitForTimeout(1200)
          const text = await page.locator("#main-content").innerText().catch(() => "")
          const refused = REFUSED.exec(text.slice(0, 3000))
          const status = response.status()
          ok(status === 200 && !refused, `${viewer.name} offered ${href}: ${status}${refused ? ` refused: "${refused[0]}"` : ""}`)
        }
      }
      await context.close()

      // phone
      context = await contextFor(viewer, 400, theme)
      page = await context.newPage()
      await page.goto(`${BASE}/docs`, { waitUntil: "domcontentloaded" })
      await bar(page).waitFor()
      await page.waitForLoadState("load")
      await page.waitForTimeout(800)
      console.log(`== ${tag} @400`)
      ok((await overflow(page)) <= 0, `${tag} no horizontal overflow at 400`)
      await page.screenshot({ path: `${SHOTS}/${tag}-400-bar.png`, clip: { x: 0, y: 0, width: 400, height: 120 } })
      const open = bar(page).getByRole("button", { name: "Open the menu" })
      await open.tap()
      const sheet = bar(page).locator("#nav-sheet")
      await sheet.waitFor()
      await page.waitForTimeout(250)
      const rows = await sheet.locator("a").count()
      console.log(`     sheet rows: ${rows}`)
      ok((await overflow(page)) <= 0, `${tag} sheet does not widen the page`)
      for (const box of await sheet.locator("a, button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) ok(box >= 34, `${tag} target ${box}px`)
      await page.screenshot({ path: `${SHOTS}/${tag}-400-sheet.png` })
      await sheet.evaluate((el) => el.scrollTo(0, el.scrollHeight))
      await page.waitForTimeout(150)
      await page.screenshot({ path: `${SHOTS}/${tag}-400-sheet-end.png` })
      // The bar's own controls stay live over the sheet, and what they open draws above it.
      const overSheet = viewer.token ? bar(page).getByRole("button", { name: /(Open|Close) your menu/ }) : bar(page).getByRole("button", { name: "Sign in" })
      await overSheet.tap()
      const overPanel = bar(page).locator(".nav-panel--bar")
      await overPanel.waitFor()
      await settle(page)
      const onTop = await overPanel.locator("a, button").first().evaluate((el) => {
        const box = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      })
      ok(onTop, `${tag} a panel opened over the sheet is on top`)
      await page.screenshot({ path: `${SHOTS}/${tag}-400-panel-over-sheet.png` })
      await overSheet.tap()
      await overPanel.waitFor({ state: "detached" })
      await page.keyboard.press("Escape")
      await sheet.waitFor({ state: "detached" })
      const whoPhone = viewer.token ? bar(page).getByRole("button", { name: /(Open|Close) your menu/ }) : bar(page).getByRole("button", { name: "Sign in" })
      await whoPhone.tap()
      const whoPanel = bar(page).locator(".nav-panel--bar")
      await whoPanel.waitFor()
      const whoBox = await whoPanel.boundingBox()
      ok(whoBox.x >= 0 && whoBox.x + whoBox.width <= 400, `${tag} identity panel stays on a phone screen (${Math.round(whoBox.x)}..${Math.round(whoBox.x + whoBox.width)})`)
      await settle(page)
      await page.screenshot({ path: `${SHOTS}/${tag}-400-identity.png` })
      await page.keyboard.press("Escape")
      if (viewer.token && viewer.name !== "reader") {
        await bar(page).getByRole("button", { name: /^The fire is (lit|banked)/ }).tap()
        await bar(page).getByRole("button", { name: /^(Bank|Light)$/ }).waitFor()
        await settle(page)
        await page.screenshot({ path: `${SHOTS}/${tag}-400-fire-plan.png` })
      }
      await context.close()
    }
  }
} finally {
  await browser.close()
}
console.log(failed ? `\nFAILED ${failed}` : "\nPASS")
process.exit(failed ? 1 : 0)
