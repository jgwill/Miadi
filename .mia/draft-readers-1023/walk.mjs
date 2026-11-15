// jgwill/Miadi#1023: a draft shown to one reader, walked at 1280 and 400 px on a side dev server
// that keeps who a draft is shown to, and the sessions an approval prepares, in TEMPORARY stores
// (MIADI_TIDE_DRAFT_READERS_DIR, MIADI_TIDE_PREPARED_DIR), so the walk shows no real draft to
// anyone and prepares nothing a person would see.
//
// MODE=reader: the server's drafts author is someone else, so the signed-in person is a reader the
//   draft is shown to. Signed out, it follows the sign-in row and comes back. It reads the page,
//   opens the question's plan, asks once (ASK=1), and reads each state a question has after that.
// MODE=author: the signed-in person is the drafts' author. On the Drafts tab it opens the draft,
//   reads who it is shown to, opens the plans of showing it and of no longer showing it (SHOW=1
//   shows it to one person), opens the decision on a question (APPROVE=1 approves it, and the
//   session prepared for the answer is opened, never started), and reads the page as a preview.
//
// A draft's words are never read here: the walk answers the words route itself with a refusal.
//
// Run: TOKEN=<person token> DRAFT=<id> MODE=reader|author [ASK=1] [SHOW=1] [APPROVE=1] [OTHER=<id not shown>]
//      [SIZE=wide|phone] [ONLY=<part of a shot's name>] [ENGINE=webkit, under xvfb-run -a] node .mia/draft-readers-1023/walk.mjs <shots-dir> [base]
import { chromium, webkit } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, base = "http://127.0.0.1:3356"] = process.argv.slice(2)
const mode = process.env.MODE ?? "reader"
const ID = process.env.DRAFT
const ONLY = process.env.ONLY
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/walk-${mode}.log`, line + "\n") }
// ENGINE=webkit: the engine of every iPhone browser, headed under xvfb-run (headless WPE aborts on gaia).
const engine = process.env.ENGINE ?? "chromium"
const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()
let failures = 0
const check = (name, ok, detail = "") => { if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`) }
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const small = (p, scope) => p.evaluate((sel) => [...document.querySelectorAll(`${sel} button, ${sel} a, ${sel} select`)].filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return { what: e.getAttribute("aria-label") || e.textContent.trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) } }).filter((r) => r.h < 34 || r.w < 34), scope)
const wanted = (name) => !ONLY || name.includes(ONLY)

async function context(viewport, signIn = true) {
  const ctx = await browser.newContext({ viewport, ...(viewport.width < 700 ? { hasTouch: true, ...(engine === "webkit" ? {} : { isMobile: true }) } : {}) })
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
const ASK = "button.draft-reader__ask"

async function readerWalk(label, viewport) {
  log(`-- reader ${label} ${viewport.width}x${viewport.height}`)
  if (label === "phone" && !ONLY && process.env.SIGNED_OUT === "1") {
    const out = await context(viewport, false)
    const o = await out.newPage()
    await open(o, `${base}/drafts/${ID}`, o.locator("a.draft-reader__row"), "the page, signed out")
    check("signed out: the page asks for a sign-in and shows nothing of the draft", !(await o.locator(".draft-reader__session").count()))
    const row = await o.locator("a.draft-reader__row").boundingBox()
    check("signed out: the row is one line", row.height <= 44, `${Math.round(row.height)} px`)
    await o.screenshot({ path: `${S}/reader-${label}-0-signed-out.png` })
    await o.locator("a.draft-reader__row").click()
    await o.locator("input#token").waitFor({ timeout: 120000 })
    check("the sign-in keeps the way back", new URL(o.url()).searchParams.get("next") === `/drafts/${ID}`, o.url())
    await o.screenshot({ path: `${S}/reader-${label}-0b-sign-in.png` })
    await o.locator("input#token").fill(process.env.TOKEN)
    await o.locator("#main-content button[type=submit]").click()
    await o.locator(".draft-reader__session").waitFor({ timeout: 120000 })
    check("after signing in the reader is back on the draft", new URL(o.url()).pathname === `/drafts/${ID}`, o.url())
    await out.close()
  }
  const ctx = await context(viewport)
  const p = await ctx.newPage()
  const shot = async (name) => { if (wanted(name)) await p.screenshot({ path: `${S}/reader-${label}-${name}.png`, fullPage: true }) }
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
  const inks = await p.locator(".draft-reader__chips a").evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).color))])
  check("the chips that open are in the page's one accent (U6)", inks.length === 1 && inks[0] === "rgb(212, 168, 67)", inks.join(" "))
  for (const never of NEVER) check(`the page carries no "${never}"`, !text.includes(never))
  check("it says the words stay with the author", /Its words stay with its author/.test(text))
  check("no sideways scroll", (await overflow(p)) <= 0, String(await overflow(p)))
  check("every control is a touch target", (await small(p, "main")).length === 0, JSON.stringify(await small(p, "main")))

  if (await p.locator(ASK).count()) {
    const strokes = await p.locator(`${ASK} svg`).evaluateAll((els) => els.map((e) => getComputedStyle(e).stroke))
    check("the question is one row to press, with gold on what is pressed (U4)", (await p.locator(ASK).count()) === 1 && strokes.length === 2 && strokes.every((c) => c === "rgb(212, 168, 67)"), strokes.join(" "))
  }
  const state = /Its answer is not written yet/.test(text) ? "approved" : /did not take this question/.test(text) ? "declined" : (await p.locator(".draft-reader__wording").count()) ? "answered" : /You asked/.test(text) ? "asked" : "none"
  if (state === "none") {
    await shot("1-view")
    const toggle = p.locator(ASK)
    await toggle.click()
    await p.locator("#draft-reader-ask").waitFor({ timeout: 10000 })
    check("the plan unfolds before anything is sent", (await p.locator("#draft-reader-ask .draft-reader__fact").count()) === 3)
    check("the row and its plan share one border, gold while open (U7)", (await p.locator('.draft-reader__group[data-open="true"]').count()) === 1)
    check("the plan has one close (U7)", (await p.locator('#draft-reader-ask button[aria-label="Close without asking"]').count()) === 1)
    check("no sideways scroll with the plan open", (await overflow(p)) <= 0)
    await shot("2-ask-plan")
    if (process.env.ASK === "1") {
      const posted = p.waitForResponse((r) => r.url().includes("/implication") && r.request().method() === "POST")
      await p.locator("button.draft-reader__go").click()
      check("Ask answered 200", (await posted).status() === 200)
      await p.getByText(/Your question waits on the author's side/).waitFor({ timeout: 20000 })
      check("after asking, no second question is offered", (await p.locator(ASK).count()) === 0)
      await shot("3-asked")
    } else {
      await p.locator('button[aria-label="Close without asking"]').click()
    }
  } else {
    check("the question's state is a glyph and words", (await p.locator('.draft-reader__fact[role="status"] svg').count()) >= 1)
    if (state === "answered") {
      check("the answer is shown as wording about the draft", /wording about the draft, not its words/.test(text))
      check("after an answer the reader may ask again", (await p.locator(ASK).count()) === 1)
      const stale = /The draft changed since this answer/.test(text)
      check("the question's row is named by the words on it (N4)", (await p.locator(ASK).getAttribute("aria-label")).startsWith((await p.locator(`${ASK} .draft-reader__act`).innerText()).trim()))
      const tall = await p.locator(".draft-reader__facts > span").evaluateAll((els) => els.filter((e) => e.getClientRects().length > 1).length)
      check("no fact breaks inside itself (N2)", tall === 0, `${tall} facts on two lines`)
      check(stale ? "an answer about an earlier version says so, with a glyph (U5)" : "an answer about this version offers a plain Ask again (U5)", stale ? /Ask again, about the draft as it is now/.test(text) : /Ask again\s*$/m.test(await p.locator(ASK).innerText()))
      await shot(stale ? "6-stale" : "5-answered")
    } else if (state === "declined") {
      check("a declined question may be asked again", (await p.locator(ASK).count()) === 1)
      await shot("7-declined")
    } else if (state === "approved") {
      check("an approved question does not say an answer is being written (U1)", !/being written/.test(text))
      await shot("3b-approved")
    } else {
      await shot("3-asked")
    }
  }

  if (process.env.OTHER && !ONLY) {
    await open(p, `${base}/drafts/${process.env.OTHER}`, p.getByText("No draft with this link is shown to you."), "a link not shown to this reader")
    check("a draft not shown to them shows nothing of itself", !(await p.locator(".draft-reader__session").count()))
    check("its title does not say a session is being prepared (U17)", !/A session being prepared/.test(await p.locator("main").innerText()))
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
  const shot = async (name) => { if (wanted(name)) await p.screenshot({ path: `${S}/author-${label}-${name}.png` }) }
  if (process.env.PREPARED) {
    // The session an approval prepared, opened by its link alone. Start is never pressed.
    p.on("request", (r) => { if (r.url().includes("/teams/sessions") && r.method() !== "GET" && /"run":\s*true/.test(r.postData() ?? "")) writes.push("a start") })
    await open(p, `${base}/tide?view=new&prepared=${process.env.PREPARED}`, p.locator(`input[value^="t8-draft-implication-${ID.slice(0, 8)}"]`).first(), "the session prepared for the answer")
    await p.waitForTimeout(2500)
    const body = await p.locator("body").innerText()
    check("the prepared session opens filled in, for the author to start", !/Something went wrong/.test(body) && /Answers .* question about what draft/.test(body), body.slice(0, 80).replace(/\n/g, " "))
    check("nothing was started", !writes.includes("a start"))
    check("no sideways scroll on the prepared session", (await overflow(p)) <= 0, String(await overflow(p)))
    await p.screenshot({ path: `${S}/author-${label}-6b-prepared.png` })
    await ctx.close()
    return
  }
  const row = p.locator(`.tide-draft[data-draft="${ID}"]`)
  await open(p, `${base}/tide?view=drafts`, row, "the Drafts tab")
  await p.waitForTimeout(800)
  const mark = row.locator(".tide-draft__mark")
  check("the row carries a mark for its readers", (await mark.count()) === 1, await mark.getAttribute("title").catch(() => ""))
  const markBox = await mark.boundingBox()
  const whenBox = await row.locator(".tide-draft__when").boundingBox()
  check("the mark sits with the state, away from the schedule's word (U3)", whenBox.x - (markBox.x + markBox.width) > 60, `${Math.round(whenBox.x - (markBox.x + markBox.width))} px apart`)
  await row.scrollIntoViewIfNeeded()
  await shot("1-row")

  await row.locator(".tide-draft__open").click()
  const block = p.locator(`[data-draft-readers="${ID}"]`)
  await block.waitFor({ timeout: 30000 })
  await p.waitForTimeout(1500)
  check("the words were not read in this walk", /the words are not read in this walk/.test(await row.innerText()))
  check("who it is shown to is listed", (await block.locator(".tide-draft__group").count()) >= 3)
  check("its page is a link, in gold, with the icon of a link that opens elsewhere (U8)", (await block.locator("a.tide-draft__seat-link").getAttribute("href")) === `/drafts/${ID}` && (await block.locator('a[aria-label^="Open the reader\'s page"]').count()) === 1)
  check("no sideways scroll with the draft open", (await overflow(p)) <= 0, String(await overflow(p)))
  check("every control of the block is a touch target", (await small(p, `[data-draft-readers="${ID}"]`)).length === 0, JSON.stringify(await small(p, `[data-draft-readers="${ID}"]`)))
  const ages = await block.locator(".tide-draft__seat-when").evaluateAll((els) => els.filter((e) => e.offsetParent !== null).length)
  check("each row keeps its age at this width (U14)", ages >= 1, `${ages} ages shown`)
  await block.scrollIntoViewIfNeeded()
  await shot("2-readers")

  // The plan of showing it to a person.
  check("the row that opens the plan is named by the words on it (N4)", (await block.locator('button[aria-label^="Show it to a person: read"]').count()) === 1)
  await block.locator('button[aria-label^="Show it to a person: read"]').click()
  const select = block.locator(".tide-draft__select")
  await select.waitFor({ timeout: 10000 })
  await p.waitForFunction(() => document.querySelectorAll(".tide-draft__select option").length > 1, null, { timeout: 30000 })
  const options = await select.locator("option").allInnerTexts()
  const pick = options.findIndex((o) => /^Miadi Factory/.test(o))
  await select.selectOption({ index: pick > 0 ? pick : 1 })
  const plan = await block.innerText()
  check("the plan names who will see it and what", /will see its state, its team/.test(plan) && /Never its words or its pane/.test(plan))
  check("the plan counts the chips the author sees above it (U2)", /at most 6 of the chips above: every one except its paths, its\s+repositories and its issues/.test(plan))
  check("the plan says nothing is sent", /Nothing is sent to them/.test(plan))
  check("the row and its plan share one border, gold while open (U7)", (await block.locator('.tide-draft__group[data-open="true"]').count()) === 1)
  check("the plan has one close (U7)", (await block.locator('button[aria-label="Close without doing it"]').count()) === 1)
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
    await block.locator('button[aria-label="Close without doing it"]').click()
  }

  // The plan of no longer showing it: opened, read, closed. The walk stops showing it to nobody.
  await block.locator('button[aria-label^="Stop showing this draft to"]').first().click()
  check("no longer showing it unfolds what happens first (U10)", /link then opens nothing/.test(await block.innerText()) && (await block.locator(".tide-draft__go", { hasText: "Stop" }).count()) === 1)
  await block.locator(".tide-draft__go", { hasText: "Stop" }).scrollIntoViewIfNeeded()
  await shot("4b-stop-plan")
  await block.locator('button[aria-label="Close without doing it"]').click()

  // The session prepared for an answer is read from its record: waiting, or started under its name (N1).
  for (const [state, words] of [["waiting", /Not started\. Open it and press Start/], ["started", /Started\. The agent reads the draft on this host/]]) {
    const agent = block.locator(`a[data-agent="${state}"]`)
    if (await agent.count()) {
      const group = agent.first().locator("xpath=ancestor::div[contains(@class,'tide-draft__group')]")
      check(`a session that is ${state} says so from its record (N1)`, words.test(await group.innerText()), (await agent.first().innerText()).replace(/\n/g, " "))
    }
  }
  const rights = await block.locator("[data-request] .tide-draft__seat-when").evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().right)))])
  check("the ages of the questions line up down the list (N3)", rights.length <= 1, rights.join(" "))
  if ((await block.locator("[data-request]").count()) > 1) {
    await block.locator("[data-request]").first().scrollIntoViewIfNeeded()
    await shot("6c-questions")
  }
  const waiting = block.locator('[data-request][data-state="asked"]')
  if (await waiting.count()) {
    const asked = await waiting.first().getAttribute("data-request")
    await waiting.first().locator('button[aria-label^="Decide on"]').click()
    await block.locator('button[aria-label^="Approve"]').waitFor({ timeout: 10000 })
    const decision = await block.innerText()
    check("a decision unfolds what each choice does, and says who starts the agent (U1)", /Approve: a session is prepared for an agent/.test(decision) && /You start it yourself/.test(decision) && /Decline:/.test(decision))
    check("no sideways scroll with the decision open", (await overflow(p)) <= 0, String(await overflow(p)))
    await block.locator('button[aria-label^="Approve"]').scrollIntoViewIfNeeded()
    await shot("5-decide")
    if (process.env.APPROVE === "1") {
      const posted = p.waitForResponse((r) => r.url().includes("/implication/") && r.request().method() === "POST")
      await block.locator('button[aria-label^="Approve"]').click()
      check("Approve answered 200", (await posted).status() === 200)
      const approved = block.locator(`[data-request="${asked}"][data-state="approved"]`)
      await approved.waitFor({ timeout: 20000 })
      const agent = approved.locator('a[href^="/tide?view=new&prepared="]')
      check("an approved question carries the session of the agent that answers, to start (U1)", (await agent.count()) === 1 && /Not started/.test(await approved.innerText()))
      await approved.scrollIntoViewIfNeeded()
      await shot("6-approved")
      log(`   the prepared session: ${await agent.getAttribute("href")}`)
    } else {
      await block.locator('button[aria-label="Close without doing it"]').click()
    }
  } else if (await block.locator('[data-request][data-state="answered"]').count()) {
    const answered = block.locator('[data-request][data-state="answered"]').first()
    check("an answered question shows its wording, its version and when (U14)", (await answered.locator(".tide-draft__wording").count()) === 1 && /about v5/.test(await answered.innerText()) && /answered /.test(await answered.innerText()))
    await answered.scrollIntoViewIfNeeded()
    await shot("7-answered")
  }

  if (process.env.OTHER && !ONLY) {
    const other = p.locator(`.tide-draft[data-draft="${process.env.OTHER}"]`)
    await open(p, `${base}/tide?view=drafts`, other, "the Drafts tab, for a draft shown to nobody")
    await other.locator(".tide-draft__open").click()
    const none = p.locator(`[data-draft-readers="${process.env.OTHER}"]`)
    await none.waitFor({ timeout: 30000 })
    check("a draft shown to nobody says so, and carries no mark", /Nobody\. Only you read this draft\./.test(await none.innerText()) && (await other.locator(".tide-draft__mark").count()) === 0)
    await none.scrollIntoViewIfNeeded()
    await shot("9-nobody")
  }

  if (!ONLY || ONLY === "8-preview") {
    await open(p, `${base}/drafts/${ID}`, p.locator(".draft-reader__session"), "the page as its author's preview")
    await p.waitForTimeout(2000)
    check("the author's preview says whose view it is, first", /You are its author/.test(await p.locator("main").innerText()))
    check("the preview offers no question", (await p.locator(ASK).count()) === 0)
    if (wanted("8-preview")) await p.screenshot({ path: `${S}/author-${label}-8-preview.png`, fullPage: true })
  }
  await ctx.close()
}

for (const [label, viewport] of SIZES) await (mode === "author" ? authorWalk : readerWalk)(label, viewport)
await browser.close()
log(failures ? `${failures} FAILED` : "0 failed")
process.exit(failures ? 1 : 0)
