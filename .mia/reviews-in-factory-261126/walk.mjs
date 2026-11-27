// Walks /reviews and /reviews/<id> at 1280 and 400 px against a preview whose connector is an isolated copy of the
// ledger, so asking and declining here reach nobody. Tokens come from the environment and are never printed.
//   BASE=http://127.0.0.1:3364 ADMIN_TOKEN=… [READER_TOKEN=… BELOW_TOKEN=…] node walk.mjs
// jgwill/Miadi#961
import { chromium } from "@playwright/test"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BASE = process.env.BASE ?? "http://127.0.0.1:3364"
const HERE = dirname(fileURLToPath(import.meta.url))
const SHOTS = process.env.SHOTS ?? join(HERE, "shots")
const REVIEW = "e98004f1-1172-463b-be44-702538bf9aaa"
// A review an episode holds and a circle met about.
const HELD = "4c59843a-6d11-4f79-9d84-e31aacac4fc8"
const ASK_ON = process.env.ASK_ON !== "0"
mkdirSync(SHOTS, { recursive: true })

const log = []
const note = (line) => {
  log.push(line)
  console.log(line)
}
const browser = await chromium.launch({ channel: "chrome", headless: true })

async function session(token, width, name) {
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 860 : 900 }, colorScheme: "dark" })
  if (token) await context.addCookies([{ name: "miadi_identity", value: token, url: BASE, httpOnly: true, sameSite: "Lax" }])
  const page = await context.newPage()
  const errors = []
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)))
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)))
  return { context, page, errors, name: `${name}-${width}` }
}

const shot = (page, name, full = false) => page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full })

/** Nothing wider than the screen, and nothing that ends past the card that holds it. */
async function fits(page, label) {
  const found = await page.evaluate(() => {
    const out = []
    const wide = document.documentElement.scrollWidth - window.innerWidth
    if (wide > 0) out.push(`page ${wide}px wider than the screen`)
    for (const card of document.querySelectorAll("main section, main li")) {
      const c = card.getBoundingClientRect()
      if (!c.width) continue
      for (const el of card.querySelectorAll("a, button, span, code, input, select, textarea")) {
        // A block that scrolls inside itself (a table, a code block) is allowed to.
        if (el.closest("pre, table, .prose")) continue
        const r = el.getBoundingClientRect()
        if (r.width && r.right > c.right + 1) out.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}" ends ${Math.round(r.right - c.right)}px past its card`)
      }
    }
    return [...new Set(out)].slice(0, 8)
  })
  note(`${found.length ? "FAIL" : "ok  "} ${label}: ${found.length ? found.join("; ") : "fits"}`)
}

/** Every visible control: at least 34 px tall, and named. */
async function controls(page, label) {
  const found = await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll("main button, main a.miadi-press, main select, main input:not([type=file])")) {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const name = el.getAttribute("aria-label") || el.textContent?.trim() || el.getAttribute("placeholder") || el.closest("label")?.textContent?.trim()
      if (!name) out.push(`${el.tagName.toLowerCase()} has no name`)
      if (r.height < 33.5) out.push(`${el.tagName.toLowerCase()} "${String(name).slice(0, 30)}" is ${Math.round(r.height)}px tall`)
    }
    return [...new Set(out)].slice(0, 10)
  })
  note(`${found.length ? "LOOK" : "ok  "} ${label} controls: ${found.length ? found.join("; ") : "named, 34px or more"}`)
}

/** Text contrast against the nearest painted ground, for every text node shown in main. */
async function contrast(page, label) {
  const found = await page.evaluate(() => {
    const rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number)
    const lum = ([r, g, b]) => {
      const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const ground = (el) => {
      const layers = []
      for (let n = el; n; n = n.parentElement) {
        const c = rgb(getComputedStyle(n).backgroundColor)
        if (c.length && (c.length < 4 || c[3] > 0)) {
          layers.push(c)
          if (c.length < 4 || c[3] === 1) break
        }
      }
      let base = [21, 21, 21]
      for (const c of layers.reverse()) {
        const a = c.length < 4 ? 1 : c[3]
        base = base.map((v, i) => c[i] * a + v * (1 - a))
      }
      return base
    }
    const out = new Map()
    const walker = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT)
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement
      if (!t.textContent.trim() || !el.getClientRects().length || el.closest("option, [disabled]")) continue
      const fg = rgb(getComputedStyle(el).color).slice(0, 3)
      const bg = ground(el)
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x)
      const ratio = (a + 0.05) / (b + 0.05)
      if (ratio < 4.5) out.set(`${ratio.toFixed(2)} "${t.textContent.trim().slice(0, 30)}" rgb(${fg}) on rgb(${bg.map(Math.round)})`, 1)
    }
    return [...out.keys()].slice(0, 8)
  })
  note(`${found.length ? "LOOK" : "ok  "} ${label} contrast: ${found.length ? found.join("; ") : "4.5:1 or more"}`)
}

const measure = async (page, label) => {
  await fits(page, label)
  await controls(page, label)
  await contrast(page, label)
}

for (const width of [1280, 400]) {
  // A visitor: the door, with the way to the public page.
  const visitor = await session(null, width, "visitor")
  await visitor.page.goto(`${BASE}/reviews/${REVIEW}`, { waitUntil: "networkidle" })
  const link = await visitor.page.getByRole("link", { name: "Read this review on the review service" }).getAttribute("href")
  note(`ok   ${visitor.name}: door links to ${link}`)
  await shot(visitor.page, `01-visitor-door-${width}`)
  const anon = await visitor.page.request.get(`${BASE}/api/reviews`)
  note(`${anon.status() === 401 ? "ok  " : "FAIL"} ${visitor.name}: GET /api/reviews → ${anon.status()}`)
  await visitor.context.close()

  const admin = await session(process.env.ADMIN_TOKEN, width, "admin")
  const p = admin.page
  const began = Date.now()
  await p.goto(`${BASE}/reviews`, { waitUntil: "domcontentloaded" })
  await p.locator('ul[aria-label="Reviews, newest first"] > li').first().waitFor({ timeout: 60_000 })
  note(`ok   ${admin.name}: list read in ${((Date.now() - began) / 1000).toFixed(1)}s, header "${(await p.locator("main header").innerText()).replace(/\n/g, " ")}"`)
  await shot(p, `02-list-${width}`)
  await measure(p, `${admin.name} list`)
  await p.getByRole("button", { name: "A decision waits", exact: true }).click()
  await p.waitForTimeout(300)
  note(`ok   ${admin.name}: "a decision waits" shows ${await p.locator('ul[aria-label="Reviews, newest first"] > li').count()} rows, address ${new URL(p.url()).search}`)
  await shot(p, `03-list-waits-${width}`)
  await measure(p, `${admin.name} list filtered`)
  await p.getByRole("button", { name: "A decision waits", exact: true }).click()
  await p.getByRole("textbox", { name: "Search reviews" }).fill("Subtext")
  await p.getByRole("button", { name: "Search the review service" }).click()
  await p.waitForFunction(() => document.querySelector('ul[aria-label="Reviews, newest first"]')?.getAttribute("aria-busy") === "false" && location.search.includes("q=Subtext"), null, { timeout: 60_000 })
  await p.waitForTimeout(500)
  note(`ok   ${admin.name}: search "Subtext" → ${await p.locator('ul[aria-label="Reviews, newest first"] > li').count()} rows`)
  await shot(p, `04-list-search-${width}`)
  const header = (await p.locator("main header").innerText()).replace(/\n/g, " ")
  note(`${/[1-9]\d* of all with a decision waiting/.test(header) ? "ok  " : "FAIL"} ${admin.name}: searched header "${header}"`)
  await p.getByRole("button", { name: /reviews a decision waits on/ }).click()
  await p.waitForFunction(() => document.querySelector('ul[aria-label="Reviews, newest first"]')?.getAttribute("aria-busy") === "false" && location.search === "?waits=1", null, { timeout: 60_000 })
  await p.waitForTimeout(400)
  note(`ok   ${admin.name}: its link shows ${await p.locator('ul[aria-label="Reviews, newest first"] > li').count()} waiting reviews`)
  await p.goto(`${BASE}/reviews?kind=ui-screenwalk&q=Subtext`, { waitUntil: "domcontentloaded" })
  await p.getByRole("combobox", { name: "Kind" }).waitFor({ timeout: 60_000 })
  await p.waitForTimeout(600)
  const chosen = await p.getByRole("combobox", { name: "Kind" }).evaluate((el) => el.options[el.selectedIndex].text)
  note(`${chosen === "ui-screenwalk" ? "ok  " : "FAIL"} ${admin.name}: a filter on no row reads "${chosen}"`)

  // The proof review.
  await p.goto(`${BASE}/reviews/${REVIEW}`, { waitUntil: "domcontentloaded" })
  await p.locator("#records li").first().waitFor({ timeout: 60_000 })
  const records = await p.locator("#records li").allInnerTexts()
  const iris = records.find((t) => /asked by Iris/.test(t) && /review request/i.test(t) && /Approved/.test(t))
  note(`${iris && /Approved/.test(iris) && /decided by Ava/.test(iris) ? "ok  " : "FAIL"} ${admin.name}: review request by Iris, approved by Ava, among ${records.length} records: ${iris?.replace(/\s+/g, " ").slice(0, 200)}`)
  const versions = await p.locator('ul[aria-label="Versions, newest first"] > li').allInnerTexts()
  note(`${versions.length === 2 ? "ok  " : "FAIL"} ${admin.name}: versions ${versions.map((v) => v.replace(/\s+/g, " ")).join(" | ")}`)
  note(`ok   ${admin.name}: transcript "${(await p.locator("#transcript").innerText()).replace(/\n/g, " ").slice(0, 200)}"`)
  note(`ok   ${admin.name}: episodes and circles "${(await p.locator("#episodes").innerText()).replace(/\n/g, " ").slice(0, 260)}"`)
  note(`ok   ${admin.name}: capabilities "${(await p.locator("#capabilities").innerText()).replace(/\n/g, " ").slice(0, 420)}"`)
  await shot(p, `05-review-top-${width}`)
  await shot(p, `06-review-full-${width}`, true)
  await measure(p, `${admin.name} review`)
  await p.locator("#records").screenshot({ path: join(SHOTS, `07-records-${width}.png`) })
  await p.locator("#capabilities").screenshot({ path: join(SHOTS, `08-capabilities-${width}.png`) })
  await p.getByRole("button", { name: "Changes from v1" }).click()
  await p.locator("#text").screenshot({ path: join(SHOTS, `09-changes-${width}.png`) })
  await measure(p, `${admin.name} changes`)
  await p.getByRole("button", { name: "Text of v2" }).click()
  await p.getByRole("button", { name: /^Version 1,/ }).click()
  await p.getByRole("button", { name: "Text of v1" }).waitFor({ timeout: 60_000 })
  note(`${p.url().endsWith("?v=1") ? "ok  " : "FAIL"} ${admin.name}: choosing version 1 → ${new URL(p.url()).search}, changes button ${await p.getByRole("button", { name: /^Changes from/ }).count()}`)

  // Each ask unfolds its plan before it runs.
  for (const [i, label] of ["New version", "Import a version", "Get the transcript", "Deep Diver", "Link to an episode"].entries()) {
    await p.locator("#ask").getByRole("button", { name: label, exact: true }).click()
    await p.waitForTimeout(150)
    await p.locator("#ask").screenshot({ path: join(SHOTS, `10-ask-${i + 1}-${width}.png`) })
    if (label === "Get the transcript") {
      const confirms = await p.locator("#ask").getByRole("button", { name: "Get the transcript", exact: true }).count()
      note(`${confirms === 0 ? "ok  " : "FAIL"} ${admin.name}: a stored transcript offers no confirm (${confirms})`)
    }
    const past = await p.locator("#ask").evaluate((card) => {
      const bottom = card.getBoundingClientRect().bottom
      return [...card.querySelectorAll("button, input, textarea, select")].filter((el) => el.getBoundingClientRect().bottom > bottom + 1).length
    })
    note(`${past ? "FAIL" : "ok  "} ${admin.name} ask ${label}: ${past} controls end below their card`)
    await measure(p, `${admin.name} ask ${label}`)
    await p.locator("#ask").getByRole("button", { name: `Close: ${label}`, exact: true }).click()
  }

  if (ASK_ON && width === 400) {
    const ask = p.locator("#ask")
    await ask.getByRole("button", { name: "New version", exact: true }).click()
    const confirm = ask.getByRole("button", { name: "Ask for a new version" })
    await confirm.hover()
    const paint = await confirm.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor])
    note(`ok   ${admin.name}: hovered confirm paints ${paint.join(" on ")}`)
    // Reached by keyboard, its outline is seen on the dark panel (U15).
    await ask.getByRole("textbox", { name: "Why (optional)" }).focus()
    await p.keyboard.press("Tab")
    const outline = await p.evaluate(() => [document.activeElement?.getAttribute("aria-label"), getComputedStyle(document.activeElement).outlineColor, getComputedStyle(document.activeElement).outlineStyle])
    note(`${outline[0] === "Ask for a new version" && outline[1] === "rgb(249, 249, 249)" ? "ok  " : "FAIL"} ${admin.name}: focused ${outline.join(" ")}`)
    await ask.screenshot({ path: join(SHOTS, `11-confirm-focus-${width}.png`) })
    await confirm.click()
    await p.locator("#decisions").waitFor({ timeout: 60_000 })
    await ask.getByText("is recorded").waitFor({ timeout: 60_000 })
    await ask.screenshot({ path: join(SHOTS, `12-asked-result-${width}.png`) })
    // The same again has nothing to confirm, whatever the reason given (U2).
    await ask.getByRole("button", { name: "New version", exact: true }).click()
    await ask.getByText("Exactly this has waited for a decision").waitFor({ timeout: 60_000 })
    const offered = await ask.getByRole("button", { name: "Ask for a new version" }).count()
    note(`${offered === 0 ? "ok  " : "FAIL"} ${admin.name}: a request that already waits offers no confirm and no reason field (${offered}, ${await ask.getByRole("textbox", { name: "Why (optional)" }).count()})`)
    await ask.screenshot({ path: join(SHOTS, `13-ask-already-waits-${width}.png`) })
    await ask.getByRole("button", { name: "Close: New version", exact: true }).click()
    await p.goto(`${BASE}/reviews/${REVIEW}#decisions`, { waitUntil: "domcontentloaded" })
    const decisions = p.locator("#decisions")
    await decisions.getByRole("radio", { name: "Decline" }).waitFor({ timeout: 60_000 })
    await shot(p, `15-arrived-at-decision-${width}`)
    await decisions.screenshot({ path: join(SHOTS, `16-decision-open-${width}.png`) })
    await measure(p, `${admin.name} decision`)
    await decisions.getByRole("radio", { name: "Decline" }).click()
    await decisions.locator("textarea").fill("Walk of the review page on an isolated copy of the ledger.")
    const waitedOn = await decisions.locator("h2").innerText()
    // The page reads the review again after a decision: the row is judged after that reading.
    const reread = p.waitForResponse((r) => r.url().endsWith(`/api/reviews/${REVIEW}`) && r.request().method() === "GET", { timeout: 90_000 })
    await decisions.getByRole("button", { name: "Decline", exact: true }).last().click()
    await reread
    await p.waitForTimeout(800)
    note(`ok   ${admin.name}: the card read "${waitedOn.replace(/\s+/g, " ")}" before, "${(await decisions.locator("h2").innerText()).replace(/\s+/g, " ")}" after`)
    const kept = (await decisions.innerText()).replace(/\s+/g, " ")
    note(`${/Declined/.test(kept) ? "ok  " : "FAIL"} ${admin.name}: the decided row stays with its outcome → ${kept.slice(0, 260)}`)
    await decisions.screenshot({ path: join(SHOTS, `17-decided-stays-${width}.png`) })
    await p.locator("#records").screenshot({ path: join(SHOTS, `18-declined-record-${width}.png`) })
    // A request sent back has been decided: the person can ask again (U29).
    await ask.getByRole("button", { name: "New version", exact: true }).click()
    await ask.getByRole("button", { name: "Ask for a new version" }).click()
    await ask.getByText("is recorded").waitFor({ timeout: 60_000 })
    // The address is the one already open, so the page is read again for the new request to open on arrival.
    await p.reload({ waitUntil: "domcontentloaded" })
    await decisions.getByRole("radio", { name: "Send back" }).waitFor({ timeout: 60_000 })
    await decisions.getByRole("radio", { name: "Send back" }).click()
    await decisions.locator("textarea").fill("Walk: say which part to write again.")
    await decisions.getByRole("button", { name: "Send back", exact: true }).last().click()
    await p.locator("#records li", { hasText: "say which part to write again" }).first().waitFor({ timeout: 90_000 })
    await ask.getByRole("button", { name: "New version", exact: true }).click()
    const again = await ask.getByRole("button", { name: "Ask for a new version" }).count()
    note(`${again === 1 && (await ask.getByText("Exactly this has waited").count()) === 0 ? "ok  " : "FAIL"} ${admin.name}: after a request is sent back, asking again is offered (${again})`)
    await ask.screenshot({ path: join(SHOTS, `19-ask-after-send-back-${width}.png`) })
    await p.locator("#records li", { hasText: "say which part to write again" }).first().screenshot({ path: join(SHOTS, `19-sent-back-record-${width}.png`) })
    await ask.getByRole("button", { name: "Close: New version", exact: true }).click()
  }

  // A review an episode holds, with a circle about it.
  await p.goto(`${BASE}/reviews/${HELD}`, { waitUntil: "domcontentloaded" })
  await p.locator("#records li").first().waitFor({ timeout: 90_000 })
  note(`ok   ${admin.name}: held review "${(await p.locator("#episodes").innerText()).replace(/\n/g, " ").slice(0, 220)}"`)
  await shot(p, `19-held-top-${width}`)
  await p.locator("#episodes").screenshot({ path: join(SHOTS, `20-held-episodes-${width}.png`) })
  await measure(p, `${admin.name} held review`)

  // /research draws the same row it drew before the move.
  await p.goto(`${BASE}/research#decisions`, { waitUntil: "domcontentloaded" })
  await p.locator("#panel-decisions, [role=tabpanel]").first().waitFor({ timeout: 60_000 })
  await p.waitForTimeout(1200)
  const first = p.locator('main button[aria-label^="Open:"]').first()
  if (await first.count()) await first.click()
  await shot(p, `21-research-decisions-${width}`)
  await fits(p, `${admin.name} research`)
  note(`${admin.errors.length ? "LOOK" : "ok  "} ${admin.name} console: ${admin.errors.length ? [...new Set(admin.errors)].join(" | ") : "no error"}`)
  await admin.context.close()

  if (process.env.READER_TOKEN) {
    const reader = await session(process.env.READER_TOKEN, width, "reader")
    await reader.page.goto(`${BASE}/reviews/${REVIEW}`, { waitUntil: "domcontentloaded" })
    await reader.page.locator("#records li").first().waitFor({ timeout: 60_000 })
    const radios = await reader.page.getByRole("radio").count()
    note(`${radios === 0 ? "ok  " : "FAIL"} ${reader.name}: no decision controls for the read tier (${radios}); capabilities "${(await reader.page.locator("#capabilities").innerText()).replace(/\n/g, " ").slice(-220)}"`)
    await shot(reader.page, `22-reader-${width}`)
    await reader.context.close()
  }
  if (process.env.BELOW_TOKEN) {
    const below = await session(process.env.BELOW_TOKEN, width, "below")
    await below.page.goto(`${BASE}/reviews/${REVIEW}`, { waitUntil: "networkidle" })
    note(`ok   ${below.name}: "${(await below.page.locator("main").last().innerText()).replace(/\n/g, " ").slice(0, 200)}"`)
    await shot(below.page, `23-below-tier-${width}`)
    const api = await below.page.request.get(`${BASE}/api/reviews`)
    note(`${api.status() === 403 ? "ok  " : "FAIL"} ${below.name}: GET /api/reviews → ${api.status()}`)
    await below.context.close()
  }
}

await browser.close()
writeFileSync(join(HERE, "walk.log"), log.join("\n") + "\n")
const bad = log.filter((l) => l.startsWith("FAIL")).length
console.log(`${bad} FAIL, ${log.filter((l) => l.startsWith("LOOK")).length} LOOK`)
process.exit(bad ? 1 : 0)
