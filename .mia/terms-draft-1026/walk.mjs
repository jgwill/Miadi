// jgwill/Miadi#1026: the draft of the terms of use at /terms, walked at 1280 and 400 px on a
// side dev server. The walk only reads: it sets the identity cookie itself instead of signing
// in through /me, and fails if any request other than a GET leaves the page.
//
// It reads the page as the person the record names (TOKEN), in English and in French, then as
// a visitor (sent to sign in, nothing of the draft), then as a signed-in admin the record does
// not name (OTHER, the site's not-found page, nothing of the draft).
//
// Run: TOKEN=<the named person's token> [OTHER=<another person's token>] [ENGINE=webkit, under xvfb-run -a]
//      node .mia/terms-draft-1026/walk.mjs <shots-dir> [base]
import { chromium, webkit } from "@playwright/test"
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"

const [S, base = "http://127.0.0.1:3358"] = process.argv.slice(2)
const engine = process.env.ENGINE ?? "chromium"
const terms = JSON.parse(readFileSync(new URL("../../docs/terms/terms.json", import.meta.url), "utf8"))
const clauses = terms.sections.flatMap((section) => section.clauses)
const his = clauses.filter((clause) => clause.basis === "his_words")
const today = clauses.filter((clause) => clause.today)
const logFile = `${S}/walk${engine === "webkit" ? "-webkit" : ""}.log`
writeFileSync(logFile, `${new Date().toISOString()} ${engine} ${base}\n`)
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(logFile, line + "\n") }
let failures = 0
let checks = 0
const check = (name, ok, detail = "") => { checks++; if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`) }

const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()
const host = new URL(base).hostname
const written = []
const devTool = []
const GOLD = "rgb(212, 168, 67)"

async function context(viewport, token) {
  const ctx = await browser.newContext({ viewport, ...(viewport.width < 700 ? { hasTouch: true, ...(engine === "webkit" ? {} : { isMobile: true }) } : {}) })
  if (token) await ctx.addCookies([{ name: "miadi_identity", value: token, domain: host, path: "/" }])
  // The dev server's own overlay posts to /__nextjs_* when a page logs an error (the site's not-found page does). That is the tool, not the app.
  ctx.on("request", (request) => { if (request.method() === "GET") return; const line = `${request.method()} ${request.url()}`; if (new URL(request.url()).pathname.startsWith("/__nextjs_")) devTool.push(line); else written.push(line) })
  return ctx
}

// The side dev server answers 500 for a few seconds while another lane's save recompiles it.
async function open(page, url, ready, what) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180000 })
    if (await ready.waitFor({ timeout: attempt === 3 ? 120000 : 45000 }).then(() => true).catch(() => false)) return
    log(`   ${what}: the page did not come up on load ${attempt}, loading it again`)
  }
  throw new Error(`${what}: the page did not come up in three loads`)
}

const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Controls inside the page smaller than a 34 px touch target. */
const small = (p) => p.evaluate(() => [...document.querySelectorAll(".terms a, .terms button")].filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return { what: e.getAttribute("aria-label") || e.textContent.trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) } }).filter((b) => b.h < 34 || b.w < 34))

/** Lines of facts where a fact dropped to a second line, which then begins with the separator dot. */
const brokenFacts = (p) => p.evaluate(() => [...document.querySelectorAll(".terms .miadi-facts")].filter((line) => new Set([...line.children].map((fact) => fact.offsetTop)).size > 1).map((line) => line.textContent.trim().slice(0, 60)))

/** Whether an element is inside the viewport's height. */
const inView = (p, selector) => p.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return false; const r = el.getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight }, selector)

/** The lowest contrast of text and of icons on the page, each against the ground it sits on. */
const contrast = (p) => p.evaluate(() => {
  const rgb = (value) => { const m = value.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = "1"] = m[1].split(/[ ,/]+/).filter(Boolean); return { r: +r, g: +g, b: +b, a: +a } }
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const ground = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a === 1) return c } return { r: 255, g: 255, b: 255, a: 1 } }
  const ratio = (fg, bg) => { const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05) }
  let text = { ratio: 99, what: "" }
  let icon = { ratio: 99, what: "" }
  for (const el of document.querySelectorAll(".terms *")) {
    if (el.offsetParent === null && el.tagName !== "svg") continue
    if (el.tagName === "svg") {
      const c = rgb(getComputedStyle(el).color); if (!c) continue
      const r = ratio(c, ground(el.parentElement)); if (r < icon.ratio) icon = { ratio: r, what: el.getAttribute("class") ?? "svg" }
      continue
    }
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    if (!own) continue
    const c = rgb(getComputedStyle(el).color); if (!c) continue
    const r = ratio(c, ground(el)); if (r < text.ratio) text = { ratio: r, what: `${el.className} "${el.textContent.trim().slice(0, 30)}"` }
  }
  return { text, icon }
})

const SIZES = [["wide", { width: 1280, height: 800 }], ["phone", { width: 400, height: 844 }]]
const NEVER = [terms.mark.en, terms.mark.fr, his[0].quotes[0].excerpt, clauses[0].text.en, clauses[0].text.fr, "terms__quote"]
const outbound = [terms.issue_href, ...terms.passages.filter((passage) => passage.href).map((passage) => passage.href)]

async function readAs(label, viewport, lang) {
  log(`-- named person, ${label} ${viewport.width}x${viewport.height}, ${lang}`)
  const ctx = await context(viewport, process.env.TOKEN)
  const p = await ctx.newPage()
  const address = lang === "fr" ? "/terms?lang=fr" : "/terms"
  await open(p, `${base}${address}`, p.locator(".terms__mark"), `the page in ${lang}`)
  const shot = async (name) => p.screenshot({ path: `${S}/${label}-${lang}-${name}.png` })
  const at = async (selector, name) => { await p.locator(selector).first().scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -70)); await shot(name) }

  check(`${lang}: the mark says the draft is not in force`, (await p.locator(".terms__mark").innerText()).trim() === terms.mark[lang])
  const markGlyph = await p.locator(".terms__mark svg").evaluateAll((icons) => icons.map((icon) => Math.round(icon.getBoundingClientRect().width)))
  check(`${lang}: the mark carries its glyph, 15 to 17 px`, markGlyph.length === 1 && markGlyph[0] >= 15 && markGlyph[0] <= 17, `${markGlyph} px`)
  check(`${lang}: the title`, (await p.locator("h1").innerText()).trim() === terms.title[lang])
  check(`${lang}: the page declares its language`, (await p.locator(".terms").getAttribute("lang")) === lang)
  const shown = await p.locator(".terms__clause").count()
  check(`${lang}: every clause is drawn`, shown === clauses.length, `${shown} of ${clauses.length}`)
  const hisShown = await p.locator('.terms__clause[data-basis="his_words"]').count()
  check(`${lang}: the clauses from his words`, hisShown === his.length, `${hisShown} of ${his.length}`)
  const unquoted = await p.locator('.terms__clause[data-basis="his_words"]:not(:has(blockquote))').count()
  check(`${lang}: each clause from his words shows his words`, unquoted === 0, `${unquoted} without a quote`)
  const wronglyQuoted = await p.locator('.terms__clause[data-basis="proposed"]:has(blockquote)').count()
  check(`${lang}: no proposed clause quotes him`, wronglyQuoted === 0)
  const proposedMarks = await p.locator('.terms__basis[data-basis="proposed"]').allInnerTexts()
  check(`${lang}: each proposed clause says so`, proposedMarks.length === clauses.length - his.length && proposedMarks.every((t) => t.includes(terms.labels.proposed[lang])), `${proposedMarks.length} marks`)
  check(`${lang}: every basis mark carries its glyph`, (await p.locator(".terms__basis:not(:has(svg))").count()) === 0)
  const text = await p.locator(".terms").innerText()
  check(`${lang}: his excerpts are word for word`, his.every((clause) => clause.quotes.every((quote) => text.includes(quote.excerpt))))
  check(`${lang}: the clause count is said`, text.includes(String(clauses.length)) && text.includes(String(his.length)))
  check(`${lang}: all the passages, with where each was said`, (await p.locator(".terms__passage").count()) === terms.passages.length)
  check(`${lang}: what the draft leaves out`, (await p.locator(".terms__list li").count()) === terms.left_out.items.length)

  // U2: built and not built are two glyphs of the state set, and built is brighter than an open question.
  const states = await p.locator(".terms__note[data-state]").evaluateAll((notes) => notes.map((note) => ({ state: note.dataset.state, glyph: note.querySelector("svg")?.getAttribute("class") ?? "", color: getComputedStyle(note.querySelector("svg")).color })))
  check(`${lang}: every "today" note says built or not built with its glyph`, states.length === today.length && states.every((s) => (s.state === "built" ? s.glyph.includes("circle-check") && s.color === "rgb(208, 208, 208)" : s.glyph.includes("circle-dashed") && s.color === "rgb(149, 149, 149)")), JSON.stringify(states.map((s) => s.state)))

  // U3: one row per passage under a clause, and one outbound row per address.
  const passageRows = await p.locator('.terms__clause a[href^="#passage-"]').evaluateAll((rows) => rows.map((row) => ({ clause: row.closest(".terms__clause").id, href: row.getAttribute("href"), label: row.getAttribute("aria-label"), icons: row.querySelectorAll("svg").length })))
  const expectedRows = his.reduce((n, clause) => n + new Set(clause.quotes.map((quote) => quote.passage)).size, 0)
  check(`${lang}: each clause from his words has one row per passage it stands on`, passageRows.length === expectedRows && new Set(passageRows.map((r) => r.clause + r.href)).size === expectedRows && passageRows.every((r) => r.icons === 2 && r.label), `${passageRows.length} rows`)
  const sources = await p.locator('a.terms__row[target="_blank"]').evaluateAll((links) => links.map((a) => ({ href: a.getAttribute("href"), label: a.getAttribute("aria-label"), icons: a.querySelectorAll("svg").length })))
  check(`${lang}: one outbound row per address, each named with its kind and its icons`, sources.length === outbound.length && outbound.every((href) => sources.filter((s) => s.href === href).length === 1) && sources.every((s) => s.icons === 2) && new Set(sources.map((s) => s.label)).size === sources.length, sources.map((s) => s.label).join(" | "))
  check(`${lang}: the draft's own issue is on the page`, sources.some((s) => s.href === terms.issue_href && s.label.includes(terms.issue)))

  // U4: an issue, a path and a passage code in a sentence are drawn in the type of addresses.
  const addresses = await p.locator(".terms__address").evaluateAll((spans) => spans.map((span) => ({ text: span.textContent, mono: getComputedStyle(span).fontFamily.includes("Mono") || getComputedStyle(span).fontFamily.includes("monospace") })))
  check(`${lang}: addresses in sentences are mono`, addresses.length >= 10 && addresses.every((a) => a.mono) && addresses.some((a) => a.text.includes("AGENTS.md")) && addresses.some((a) => /^P\d+$/.test(a.text)) && addresses.some((a) => a.text.includes("#962")), `${addresses.length} addresses`)

  const over = await overflow(p)
  check(`${lang}: no horizontal overflow at ${viewport.width}`, over <= 0, `${over} px`)
  const tooSmall = await small(p)
  check(`${lang}: every control is a 34 px touch target`, tooSmall.length === 0, JSON.stringify(tooSmall))
  // U1: no line of facts wraps, so none begins with the separator.
  const broken = await brokenFacts(p)
  check(`${lang}: every line of facts stays on one line at ${viewport.width}`, broken.length === 0, broken.join(" | "))
  const c = await contrast(p)
  check(`${lang}: text contrast is 4.5:1 or more`, c.text.ratio >= 4.5, `${c.text.ratio.toFixed(2)}:1 on ${c.text.what}`)
  check(`${lang}: icon contrast is 3:1 or more`, c.icon.ratio >= 3, `${c.icon.ratio.toFixed(2)}:1 on ${c.icon.what}`)

  await shot("1-top")
  await at("#section-3", "2-mentioned-on-the-record")
  await at("#section-4", "3-drafts-who-sees-them")
  await at("#clause-4\\.6", "3b-two-excerpts-one-row")
  await at("#section-6", "4-cannot-be-taken-back")
  await at("#section-left-out", "5-left-out")
  await at("#section-passages", "6-passages")
  await at("#passage-P6", "6b-passages-p6-to-p8")
  await at("#passage-P1 a.terms__row", "7-passage-source-row")

  if (label === "phone") {
    // The narrowest phones: 360 px.
    await p.setViewportSize({ width: 360, height: 780 })
    const over360 = await overflow(p)
    const broken360 = await brokenFacts(p)
    check(`${lang}: at 360 px, no overflow and every line of facts on one line`, over360 <= 0 && broken360.length === 0, `${over360} px · ${broken360.join(" | ")}`)
    await at("#passage-P6", "6c-passages-at-360")
    await p.setViewportSize(viewport)
  }

  // U5: from an excerpt to its whole passage, and back with the browser.
  await p.evaluate(() => window.scrollTo(0, 0))
  const first = his[0]
  const toPassage = p.locator(`#clause-${first.id.replace(".", "\\.")} a[href="#passage-${first.quotes[0].passage}"]`)
  check(`${lang}: the row under an excerpt names where it goes`, (await toPassage.getAttribute("aria-label")) === terms.labels.to_passage[lang].replace("{id}", first.quotes[0].passage))
  await toPassage.click()
  await p.waitForFunction((hash) => location.hash === hash, `#passage-${first.quotes[0].passage}`, { timeout: 30000 })
  await p.waitForTimeout(400)
  check(`${lang}: pressing it shows the whole passage`, await inView(p, `#passage-${first.quotes[0].passage}`), p.url())
  await shot("9-at-the-passage")
  await p.goBack()
  await p.waitForFunction(() => location.hash === "", null, { timeout: 30000 })
  await p.waitForTimeout(400)
  check(`${lang}: the browser's back returns to the clause`, await inView(p, `#clause-${first.id.replace(".", "\\.")}`))

  // U7: both kinds of control take the keyboard and are outlined in gold.
  for (const [name, locator] of [["the language control", p.locator("a.terms__lang")], ["an outbound row", p.locator('a.terms__row[target="_blank"]').first()], ["a passage row", toPassage]]) {
    await locator.focus()
    await p.keyboard.press("Shift+Tab")
    await p.keyboard.press("Tab")
    const ring = await locator.evaluate((el) => ({ active: document.activeElement === el, style: getComputedStyle(el).outlineStyle, color: getComputedStyle(el).outlineColor }))
    check(`${lang}: ${name} takes the keyboard, outlined in gold`, ring.active && ring.style !== "none" && ring.color === GOLD, JSON.stringify(ring))
    if (name === "an outbound row") await shot("8b-outbound-row-focused")
    if (name === "the language control") await shot("8-language-focused")
  }

  // The other language is one press away.
  const other = lang === "fr" ? "en" : "fr"
  const control = p.locator("a.terms__lang")
  check(`${lang}: the language control names the other language, with its icon`, (await control.innerText()).trim() === terms.labels.other_language[lang] && (await control.locator("svg").count()) === 1 && (await control.getAttribute("aria-label")) === terms.labels.other_language_hint[lang])
  await control.click()
  await p.locator(`.terms[lang="${other}"]`).waitFor({ timeout: 120000 })
  check(`${lang}: pressing it reads the draft in ${other}`, (await p.locator("h1").innerText()).trim() === terms.title[other] && new URL(p.url()).search === (other === "fr" ? "?lang=fr" : ""), p.url())
  await ctx.close()
}

async function refused(label, viewport) {
  log(`-- not shown, ${label} ${viewport.width}x${viewport.height}`)
  // A visitor: sent to sign in, with the way back.
  const out = await context(viewport, null)
  const o = await out.newPage()
  await open(o, `${base}/terms?lang=fr`, o.locator("input#token"), "the page, signed out")
  const landed = new URL(o.url())
  check("signed out: sent to sign in, with the way back", landed.pathname === "/me" && landed.searchParams.get("next") === "/terms?lang=fr", o.url())
  const outHtml = await o.content()
  check("signed out: nothing of the draft", NEVER.every((words) => !outHtml.includes(words)))
  await o.screenshot({ path: `${S}/${label}-signed-out.png` })
  await out.close()

  if (!process.env.OTHER) return log("   OTHER is not set: the signed-in person the record does not name was not walked")
  const ctx = await context(viewport, process.env.OTHER)
  const p = await ctx.newPage()
  const answer = await p.goto(`${base}/terms`, { waitUntil: "domcontentloaded", timeout: 180000 })
  check("an admin the record does not name: not found", answer.status() === 404, `HTTP ${answer.status()}`)
  // U6: the shot waits for the site's not-found page to be painted.
  const painted = await p.getByText(/page not found/i).first().waitFor({ timeout: 60000 }).then(() => true).catch(() => false)
  check("an admin the record does not name: the site's not-found page is drawn", painted)
  const html = await p.content()
  check("an admin the record does not name: nothing of the draft", NEVER.every((words) => !html.includes(words)) && (await p.locator(".terms").count()) === 0)
  await p.screenshot({ path: `${S}/${label}-not-named.png` })
  await ctx.close()
}

for (const [label, viewport] of SIZES) {
  await readAs(label, viewport, "en")
  await readAs(label, viewport, "fr")
  await refused(label, viewport)
}
check("the walk only read: no request other than a GET reached the app", written.length === 0, written.slice(0, 3).join(" | "))
if (devTool.length) log(`   ${devTool.length} request(s) of the dev server's own overlay (/__nextjs_*), from the site's not-found page`)
await browser.close()
log(`${checks} checks, ${failures} failed`)
process.exit(failures ? 1 : 0)
