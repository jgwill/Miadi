// jgwill/Miadi#1023: a draft shown to one reader, walked at 1280 and 400 px on a side dev server
// that keeps who a draft is shown to in a TEMPORARY store (MIADI_TIDE_DRAFT_READERS_DIR), so the
// walk shows no real draft to anyone.
//
// MODE=reader: the server's drafts author is someone else, so the signed-in person is a reader the
//   draft is shown to. It reads the page, opens the question's plan, asks once (ASK=1), reads the
//   answer when there is one, and reads what a link not shown to them answers.
// MODE=author: the signed-in person is the drafts' author. On the Drafts tab it opens the draft,
//   reads who it is shown to, opens the plan of showing it to a person (SHOW=1 shows it to one),
//   opens the decision on a question (APPROVE=1 approves it), and reads the page as a preview.
//
// A draft's words are never read here: the walk answers the words route itself with a refusal.
//
// Run: TOKEN=<person token> DRAFT=<id> MODE=reader|author [ASK=1] [SHOW=1] [APPROVE=1] [OTHER=<id not shown>] [SIZE=wide|phone]
//      node .mia/draft-readers-1023/walk.mjs <shots-dir> [base]
import { chromium } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, base = "http://127.0.0.1:3356"] = process.argv.slice(2)
const mode = process.env.MODE ?? "reader"
const ID = process.env.DRAFT
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/walk-${mode}.log`, line + "\n") }
const browser = await chromium.launch()
let failures = 0
const check = (name, ok, detail = "") => { if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`) }
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const small = (p, scope) => p.evaluate((sel) => [...document.querySelectorAll(`${sel} button, ${sel} a, ${sel} select`)].filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return { what: e.getAttribute("aria-label") || e.textContent.trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) } }).filter((r) => r.h < 34 || r.w < 34), scope)

async function context(viewport, signIn = true) {
  const ctx = await browser.newContext({ viewport, ...(viewport.width < 700 ? { hasTouch: true, isMobile: true } : {}) })
  // Never a draft's words: the walk answers for the route.
  await ctx.route("**/api/tide/drafts/*/words", (route) => route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "the words are not read in this walk" }) }))
  if (!signIn) return ctx
  const signin = await ctx.newPage()
  await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await signin.locator("input#token").fill(process.env.TOKEN, { timeout: 180000 })
  await signin.locator("#main-content button[type=submit]").click()
  await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 90000 })
  await signin.close()
  return ctx
}

async function open(page, url, ready, what) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180000 })
    if (await ready.waitFor({ timeout: attempt === 3 ? 120000 : 60000 }).then(() => true).catch(() => false)) return
    log(`   ${what}: the page did not come up on load ${attempt}, loading it again`)
  }
  throw new Error(`${what}: the page did not come up in three loads`)
}

const SIZES = [["wide", { width: 1280, height: 800 }], ["phone", { width: 400, height: 844 }]].filter(([label]) => !process.env.SIZE || process.env.SIZE === label)
// A capability address names its repository by design; a path, a pane, an issue and a digest never show.
const NEVER = ["/a/src/", "/workspace/", "mctgo-26", "out of view", "jgwill/Miadi#", "digest"]

async function readerWalk(label, viewport) {
  log(`-- reader ${label} ${viewport.width}x${viewport.height}`)
  if (label === "phone") {
    const out = await context(viewport, false)
    const o = await out.newPage()
    await open(o, `${base}/drafts/${ID}`, o.locator("a.draft-reader__row"), "the page, signed out")
    check("signed out: the page asks for a sign-in and shows nothing of the draft", !(await o.locator(".draft-reader__session").count()))
    await o.screenshot({ path: `${S}/reader-${label}-0-signed-out.png` })
    await out.close()
  }
  const ctx = await context(viewport)
  const p = await ctx.newPage()
  const shot = (name) => p.screenshot({ path: `${S}/reader-${label}-${name}.png`, fullPage: true })
  await open(p, `${base}/drafts/${ID}`, p.locator(".draft-reader__session"), "the reader's page")
  // The chips resolve as this reader; the side dev server compiles the resolver on its first call.
  await p.locator(".draft-reader__chips a").first().waitFor({ timeout: 120000 }).catch(() => {})
  await p.waitForTimeout(1500)
  const text = await p.locator("main").innerText()
  check("the session it would start is named", /t8-loomino-cockpit-2611130417/.test(text))
  check("its state is a glyph and words", (await p.locator(".draft-reader__row svg").count()) >= 1 && /ready to start/.test(text))
  const chips = await p.locator(".draft-reader__chips > *").count()
  check("its relations are drawn as chips", chips >= 5, `${chips} chips`)
  const links = await p.locator(".draft-reader__chips a").count()
  check("chips this reader can open are links", links >= 1, `${links} links`)
  for (const never of NEVER) check(`the page carries no "${never}"`, !text.includes(never))
  check("it says the words stay with the author", /Its words stay with its author/.test(text))
  check("no sideways scroll", (await overflow(p)) <= 0, String(await overflow(p)))
  check("every control is a touch target", (await small(p, "main")).length === 0, JSON.stringify(await small(p, "main")))
  await shot("1-view")

  const asked = /You asked/.test(text)
  if (!asked) {
    const toggle = p.locator('button[aria-label^="Ask what this draft implies"]')
    check("the question is one icon button that says what it does", (await toggle.count()) === 1)
    await toggle.click()
    await p.locator("#draft-reader-ask").waitFor({ timeout: 10000 })
    check("the plan unfolds before anything is sent", (await p.locator("#draft-reader-ask .draft-reader__fact").count()) === 3)
    check("the card turns gold while the plan is open", (await p.locator('.draft-reader__card[data-open="true"]').count()) === 1)
    check("no sideways scroll with the plan open", (await overflow(p)) <= 0)
    await shot("2-ask-plan")
    if (process.env.ASK === "1") {
      const posted = p.waitForResponse((r) => r.url().includes("/implication") && r.request().method() === "POST")
      await p.locator("button.draft-reader__go").click()
      check("Ask answered 200", (await posted).status() === 200)
      await p.getByText(/Your question waits on the author's side/).waitFor({ timeout: 20000 })
      check("after asking, no second question is offered", (await p.locator('button[aria-label^="Ask what this draft implies"]').count()) === 0)
      await shot("3-asked")
    } else {
      await p.locator('button[aria-label="Close without asking"]').first().click()
    }
  } else {
    check("the question's state is a glyph and words", (await p.locator('.draft-reader__fact[role="status"] svg').count()) === 1)
    const answered = await p.locator(".draft-reader__wording").count()
    if (answered) {
      check("the answer is shown as wording about the draft", /wording about the draft, not its words/.test(text))
      check("after an answer the reader may ask again", (await p.locator('button[aria-label^="Ask what this draft implies"]').count()) === 1)
    }
    await shot(answered ? "5-answered" : "3-asked")
  }

  if (process.env.OTHER) {
    await open(p, `${base}/drafts/${process.env.OTHER}`, p.getByText("No draft with this link is shown to you."), "a link not shown to this reader")
    check("a draft not shown to them shows nothing of itself", !(await p.locator(".draft-reader__session").count()))
    await shot("4-not-shown")
  }
  await ctx.close()
}

async function authorWalk(label, viewport) {
  log(`-- author ${label} ${viewport.width}x${viewport.height}`)
  const ctx = await context(viewport)
  const p = await ctx.newPage()
  const writes = []
  p.on("request", (r) => { if (r.url().includes("/api/tide/drafts") && r.method() !== "GET") writes.push(`${r.method()} ${new URL(r.url()).pathname}`) })
  const shot = (name) => p.screenshot({ path: `${S}/author-${label}-${name}.png` })
  const row = p.locator(`.tide-draft[data-draft="${ID}"]`)
  await open(p, `${base}/tide?view=drafts`, row, "the Drafts tab")
  await p.waitForTimeout(800)
  const mark = row.locator(".tide-draft__mark")
  check("the row carries a mark for its readers", (await mark.count()) === 1, await mark.getAttribute("title").catch(() => ""))
  await row.scrollIntoViewIfNeeded()
  await shot("1-row")

  await row.locator(".tide-draft__open").click()
  const block = p.locator(`[data-draft-readers="${ID}"]`)
  await block.waitFor({ timeout: 30000 })
  await p.waitForTimeout(1500)
  check("the words were not read in this walk", /the words are not read in this walk/.test(await row.innerText()))
  check("who it is shown to is listed", (await block.locator(".tide-draft__seat").count()) >= 2)
  check("its page is a link, in gold", (await block.locator("a.tide-draft__seat-link").getAttribute("href")) === `/drafts/${ID}`)
  check("no sideways scroll with the draft open", (await overflow(p)) <= 0, String(await overflow(p)))
  check("every control of the block is a touch target", (await small(p, `[data-draft-readers="${ID}"]`)).length === 0, JSON.stringify(await small(p, `[data-draft-readers="${ID}"]`)))
  await block.scrollIntoViewIfNeeded()
  await shot("2-readers")

  await block.locator('button[aria-label^="Show this draft to a person"]').click()
  const select = block.locator(".tide-draft__select")
  await select.waitFor({ timeout: 10000 })
  await p.waitForFunction(() => document.querySelectorAll(".tide-draft__select option").length > 1, null, { timeout: 30000 })
  const options = await select.locator("option").allInnerTexts()
  const pick = options.findIndex((o) => /^Miadi Factory/.test(o))
  await select.selectOption({ index: pick > 0 ? pick : 1 })
  check("the plan names who will see it and what", /will see: its state, its team/.test(await block.innerText()) && /Never its words/.test(await block.innerText()))
  check("the plan says nothing is sent", /Nothing is sent to them/.test(await block.innerText()))
  check("nothing was written by opening the plan", writes.length === 0, writes.join(", "))
  await block.locator(".tide-draft__go", { hasText: "Show" }).scrollIntoViewIfNeeded()
  await shot("3-show-plan")
  if (process.env.SHOW === "1") {
    const posted = p.waitForResponse((r) => r.url().endsWith(`/drafts/${ID}/readers`) && r.request().method() === "POST")
    await block.locator(".tide-draft__go", { hasText: "Show" }).click()
    check("Show answered 200", (await posted).status() === 200)
    await p.locator(".tide-drafts__notice").waitFor({ timeout: 20000 })
    await p.locator(".tide-drafts__notice").scrollIntoViewIfNeeded()
    await shot("4-shown")
    await block.scrollIntoViewIfNeeded()
  } else {
    await block.locator('button[aria-label="Close without showing it to anyone"]').first().click()
  }

  const waiting = block.locator('[data-request][data-state="asked"]')
  if (await waiting.count()) {
    await waiting.first().locator('button[aria-label^="Decide on"]').click()
    await block.locator('button[aria-label^="Approve"]').waitFor({ timeout: 10000 })
    check("a decision unfolds what each choice does", /Approve: an agent on this host reads your words/.test(await block.innerText()) && /Decline:/.test(await block.innerText()))
    check("no sideways scroll with the decision open", (await overflow(p)) <= 0, String(await overflow(p)))
    await block.locator('button[aria-label^="Approve"]').scrollIntoViewIfNeeded()
    await shot("5-decide")
    if (process.env.APPROVE === "1") {
      const posted = p.waitForResponse((r) => r.url().includes("/implication/") && r.request().method() === "POST")
      await block.locator('button[aria-label^="Approve"]').click()
      check("Approve answered 200", (await posted).status() === 200)
      await block.locator('[data-request][data-state="approved"]').waitFor({ timeout: 20000 })
      await block.scrollIntoViewIfNeeded()
      await shot("6-approved")
    } else {
      await block.locator('button[aria-label="Leave it waiting"]').first().click()
    }
  } else if (await block.locator('[data-request][data-state="answered"]').count()) {
    check("an answered question shows its wording to the author", (await block.locator(".tide-draft__wording").count()) >= 1)
    await block.locator(".tide-draft__wording").first().scrollIntoViewIfNeeded()
    await shot("7-answered")
  } else if (await block.locator('[data-request][data-state="approved"]').count()) {
    await block.scrollIntoViewIfNeeded()
    await shot("6-approved")
  }

  await open(p, `${base}/drafts/${ID}`, p.locator(".draft-reader__session"), "the page as its author's preview")
  await p.waitForTimeout(2000)
  check("the author's preview says whose view it is", /You are its author/.test(await p.locator("main").innerText()))
  check("the preview offers no question", (await p.locator('button[aria-label^="Ask what this draft implies"]').count()) === 0)
  await p.screenshot({ path: `${S}/author-${label}-8-preview.png`, fullPage: true })
  await ctx.close()
}

for (const [label, viewport] of SIZES) await (mode === "author" ? authorWalk : readerWalk)(label, viewport)
await browser.close()
log(failures ? `${failures} FAILED` : "0 failed")
process.exit(failures ? 1 : 0)
