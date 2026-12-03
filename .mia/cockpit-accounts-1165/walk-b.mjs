// Walk of jgwill/Miadi#1165, second part (the E2 steer): the cockpit says whose a session is and
// what the viewer may do with it, a person starts a session in their own account, and /me lists
// and gives relations. On the lane's preview, at 1280 and 400.
//
// Signed in as Guillaume (MIADI_PERSON_TOKEN) and as Mia (MIADI_ACCOUNT_TOKEN), read from the
// environment and never printed. No token of a witnessing person is on this host, so the witness
// rendering is drawn from the listing Mia is answered, with the capability of Guillaume's rows
// rewritten to witness in the browser. A witness on the cockpit's own account and a relation after
// End are rendered the same way, and named "-rendered". The server's refusal of a witness's write is
// tests/session-gate.test.mjs. One act writes, and only with WALK_START=1: Start, once, at 1280, a
// shell in guillaume@gaia. Without it the walk writes nothing and keeps the earlier run's record of it.
//
//   node .mia/cockpit-accounts-1165/walk-b.mjs [base] [shots dir]
import { chromium } from "@playwright/test"
import { mkdirSync, writeFileSync, appendFileSync, existsSync, readFileSync } from "node:fs"

const base = process.argv[2] || "http://127.0.0.1:3363"
const out = (process.argv[3] || new URL("./shots-b/", import.meta.url).pathname).replace(/\/?$/, "/")
mkdirSync(out, { recursive: true })
const TOKENS = { Guillaume: process.env.MIADI_PERSON_TOKEN, Mia: process.env.MIADI_ACCOUNT_TOKEN }
const log = (line) => appendFileSync(out + "walk-b.log", line + "\n")
const before = existsSync(out + "walk-b.json") ? JSON.parse(readFileSync(out + "walk-b.json", "utf8")) : {}
const result = { base, at: new Date().toISOString() }
/** The rows of one account, found by pressing its button in the accounts line: they may sit in the domain the list folds away. */
async function findAccount(p, address) {
  const button = p.locator(".tide-accounts-held__one", { hasText: address })
  const has = (await button.count()) > 0
  if (has) await button.first().click()
  else await p.locator("#tide-find").fill(address)
  await p.waitForTimeout(900)
  const flat = async (loc) => [...new Set(await loc.allInnerTexts())].map((t) => t.replace(/\s+/g, " ").trim())
  return { by: has ? "the account's button" : "typed in FIND", pressed: has ? await button.first().getAttribute("aria-pressed") : null, find: await p.locator("#tide-find").inputValue(), cards: await p.locator(".tide-card").count(), accountChips: await flat(p.locator(".tide-card__account")), reachChips: await flat(p.locator(".tide-card__reach")) }
}
/** The pane's screen or its dialogue is on the page: a shot taken before shows an empty pane (critic U28). */
async function screenArrived(p, R, name) {
  // The screen's own text, not its container: the container is there before anything is read.
  const got = await p.waitForFunction(() => (document.querySelector(".tide-peek")?.textContent ?? "").trim().length > 0, null, { timeout: 45000 }).then(() => true).catch(() => false)
  await p.waitForTimeout(700)
  ;(R.screens ??= {})[name] = got
}
const b = await chromium.launch()

async function personContext(who, width) {
  const ctx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 })
  await ctx.addCookies([{ name: "miadi_identity", value: encodeURIComponent(TOKENS[who]), url: base, httpOnly: true, sameSite: "Lax" }])
  const me = await ctx.request.get(base + "/api/identity/me")
  const name = me.ok() ? (await me.json()).person?.name : null
  if (name !== who) throw new Error("expected " + who + ", the door answered " + me.status() + " " + name)
  return ctx
}
const overflow = (p, width) => p.evaluate((w) => document.documentElement.scrollWidth > w, width)
/** The smallest box among the controls a selector matches that are on screen. */
const smallest = (p, selector) => p.evaluate((sel) => {
  let min = null
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) continue
    const box = { w: Math.round(r.width), h: Math.round(r.height), label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 50) }
    if (!min || Math.min(box.w, box.h) < Math.min(min.w, min.h)) min = box
  }
  return min
}, selector)
const text = async (loc) => ((await loc.count()) ? (await loc.first().innerText()).replace(/\s+/g, " ").trim() : null)
const shot = async (p, name) => { await p.screenshot({ path: out + name + ".png" }); log("shot " + name) }
async function cockpit(p, url) {
  await p.goto(base + url, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.waitForSelector(".tide-card", { timeout: 120000 })
  await p.waitForTimeout(1800)
}
async function openNew(p) {
  await p.goto(base + "/tide", { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.waitForSelector(".tide-card", { timeout: 120000 })
  const tab = p.locator('[aria-controls="tide-panel-new"]')
  if (await tab.count()) await tab.first().click()
  else await p.getByRole("tab", { name: /new/i }).first().click()
  await p.waitForSelector("#tide-panel-new.tide-new", { timeout: 60000 })
  await p.waitForSelector('[aria-label^="A new session in your account"]', { timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(800)
}
/** Guillaume's rows read as witnessed: what a witnessing person is answered. */
/** The relation door's own failure answer, drawn in the browser for a GET. Nothing else is touched. */
const REACH_DOOR = "**/api/identity/session-reach"
const failReach = (r) => (r.request().method() === "GET" ? r.fulfill({ status: 502, json: { error: "The wheel did not answer: rendered by the walk" } }) : r.continue())

/** Every account of the person witnessed: a relation covers them all. */
const asWitness = (shape, users = ["guillaume", "jgi"]) => async (r) => {
  const res = await r.fetch()
  const body = await res.json()
  const rows = shape === "context" ? body.terminals : body
  for (const t of rows ?? []) if (t.account && users.includes(t.account.user) && t.reach) t.reach = { ...t.reach, capability: "session_witness", source: "relation" }
  if (shape === "context") for (const a of body.accounts ?? []) if (users.includes(a.account?.user) && a.capability) a.capability = "session_witness"
  return r.fulfill({ response: res, json: body })
}
const PROOF_MIA = "/tide?mux=tmux&session=cockpit-1165-proof-mia-261202&full=1"
const PROOF_G = "/tide?mux=tmux&session=cockpit-1165-proof-261202&full=1&account=guillaume%40gaia"

for (const width of [1280, 400]) {
  const R = (result[width] = {})
  // ── Guillaume ────────────────────────────────────────────────────────────
  {
    const ctx = await personContext("Guillaume", width)
    const p = await ctx.newPage()
    const errors = []
    p.on("pageerror", (e) => errors.push(e.message))
    await cockpit(p, "/tide")
    R.guillaumeCockpit = { cards: await p.locator(".tide-card").count(), reachChips: [...new Set(await p.locator(".tide-card__reach").allInnerTexts())].map((t) => t.replace(/\s+/g, " ").trim()), accountsNote: await text(p.locator(".tide-accounts-held--list")), overflow: await overflow(p, width) }
    await shot(p, "b-cockpit-guillaume-" + width)
    R.guillaumeOwnRows = { ...(await findAccount(p, "guillaume@gaia")), overflow: await overflow(p, width) }
    await shot(p, "b-cockpit-guillaume-own-rows-" + width)

    await cockpit(p, PROOF_MIA)
    await p.waitForSelector(".tide-reach", { timeout: 60000 }).catch(() => {})
    await screenArrived(p, R, "guillaumeOnMia")
    R.guillaumeOnMia = { note: await text(p.locator(".tide-reach")), composerRows: await p.locator(".tide-composer__row").count(), textareas: await p.locator(".tide-composer textarea").count(), overflow: await overflow(p, width), smallest: await smallest(p, ".tide-composer button") }
    await shot(p, "b-inspector-full-" + width)

    await cockpit(p, PROOF_G)
    await p.waitForSelector(".tide-inspector__head", { timeout: 60000 }).catch(() => {})
    await screenArrived(p, R, "guillaumeOnOwn")
    R.guillaumeOnOwn = { note: await text(p.locator(".tide-reach")), composerRows: await p.locator(".tide-composer__row").count(), head: await text(p.locator(".tide-inspector__head")), overflow: await overflow(p, width) }
    await shot(p, "b-inspector-own-" + width)

    await openNew(p)
    R.newTab = { ask: await p.locator(".tide-new__ask").allInnerTexts(), ownRows: await p.locator('[aria-label^="A new session in your account"]').count(), overflow: await overflow(p, width) }
    await shot(p, "b-new-" + width)
    await p.locator('[aria-label="A new session in your account guillaume@gaia"]').click()
    await p.waitForSelector('[data-tide-own-start="guillaume@gaia"] input', { timeout: 30000 })
    await shot(p, "b-new-own-open-" + width)
    await p.locator('[data-tide-own-start="guillaume@gaia"] input').fill("own start proof " + width)
    await p.waitForTimeout(1500)
    R.ownStart = { plan: await text(p.locator('[data-tide-own-start="guillaume@gaia"] .tide-new__plan')), smallest: await smallest(p, '[data-tide-own-start="guillaume@gaia"] button, [data-tide-own-start="guillaume@gaia"] input'), overflow: await overflow(p, width) }
    await p.locator('[data-tide-own-start="guillaume@gaia"] .tide-new__start').scrollIntoViewIfNeeded()
    await shot(p, "b-new-own-plan-" + width)
    // The same plan when who may see the sessions cannot be read, then read again.
    {
      const own = '[data-tide-own-start="guillaume@gaia"]'
      await p.route(REACH_DOOR, failReach)
      await p.locator('[aria-label="Close the new session in your account guillaume@gaia"]').click()
      await p.locator('[aria-label="A new session in your account guillaume@gaia"]').click()
      await p.waitForSelector(own + " [data-tide-own-unread]", { timeout: 30000 }).catch(() => {})
      R.ownUnread = { plan: await text(p.locator(own + " .tide-new__plan")), startDisabled: await p.locator(own + " .tide-new__start").isDisabled(), smallest: await smallest(p, own + " button, " + own + " input"), overflow: await overflow(p, width) }
      await p.locator(own + " .tide-new__start").scrollIntoViewIfNeeded()
      await shot(p, "b-new-own-unread-rendered-" + width)
      await p.unroute(REACH_DOOR, failReach)
      await p.locator(own + ' [aria-label="Read again who may see your sessions"]').click()
      await p.waitForFunction((sel) => !document.querySelector(sel + " [data-tide-own-unread]") && !document.querySelector(sel + " .tide-new__spin"), own, { timeout: 30000 }).catch(() => {})
      R.ownUnread.readAgain = { plan: await text(p.locator(own + " .tide-new__plan")), startDisabled: await p.locator(own + " .tide-new__start").isDisabled() }
    }
    if (width === 1280 && process.env.WALK_START !== "1") R.ownStarted = before["1280"]?.ownStarted ? { ...before["1280"].ownStarted, walkedAt: before["1280"].ownStarted.walkedAt ?? before.at } : null
    if (width === 1280 && process.env.WALK_START === "1") {
      await Promise.all([p.waitForURL(/session=own-start-proof-1280-\d{10}/, { timeout: 60000 }), p.locator('[data-tide-own-start="guillaume@gaia"] .tide-new__start').click()])
      await p.waitForSelector(".tide-card", { timeout: 120000 })
      await p.waitForSelector(".tide-inspector__head", { timeout: 60000 }).catch(() => {})
      await p.waitForTimeout(2500)
      R.ownStarted = { url: p.url().replace(base, ""), head: await text(p.locator(".tide-inspector__head")), note: await text(p.locator(".tide-reach")) }
      await shot(p, "b-new-own-started-" + width)
    }

    // The pane Start opened, at this width too: the address the 1280 Start arrived at.
    const startedUrl = (result[1280]?.ownStarted ?? before["1280"]?.ownStarted)?.url
    // At 1280 too when this run does not press Start, so every shot is of the build that is walked.
    if (startedUrl && !(width === 1280 && process.env.WALK_START === "1")) {
      await cockpit(p, startedUrl)
      await p.waitForSelector(".tide-inspector__head", { timeout: 60000 }).catch(() => {})
      await screenArrived(p, R, "ownStarted")
      R.ownStartedHere = { url: startedUrl, note: await text(p.locator(".tide-reach")), composerRows: await p.locator(".tide-composer__row").count(), overflow: await overflow(p, width) }
      await shot(p, "b-new-own-started-" + width)
    }
    // A witness on a session of the cockpit's own account (Ava on mia@gaia), rendered: Guillaume's
    // listing with what he holds on Mia's rows rewritten to witness in the browser.
    await p.route("**/api/tide/context*", asWitness("context", ["mia"]))
    await p.route("**/api/tide/terminals*", asWitness("terminals", ["mia"]))
    await cockpit(p, PROOF_MIA)
    await p.waitForSelector(".tide-reach", { timeout: 60000 }).catch(() => {})
    await screenArrived(p, R, "witnessOnFactory")
    R.witnessOnFactory = { note: await text(p.locator(".tide-reach")), composerRows: await p.locator(".tide-composer__row").count(), textareas: await p.locator(".tide-composer textarea").count(), buttonsInComposer: await p.locator(".tide-composer button").count(), headControls: await p.locator(".tide-inspector__head button").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent.trim().slice(0, 30))), overflow: await overflow(p, width) }
    await shot(p, "b-inspector-witness-on-factory-rendered-" + width)
    await p.unroute("**/api/tide/context*")
    await p.unroute("**/api/tide/terminals*")

    await p.goto(base + "/me", { waitUntil: "domcontentloaded", timeout: 120000 })
    await p.waitForSelector("#sessions", { timeout: 60000 })
    await p.locator("#sessions").scrollIntoViewIfNeeded()
    await p.evaluate(() => document.querySelector("#sessions").scrollIntoView({ block: "start" }))
    await p.waitForTimeout(500)
    R.guillaumeMe = { towardMe: await p.locator('[data-reach-row="toward-me"]').allInnerTexts(), fromMe: await p.locator('[data-reach-row="from-me"]').allInnerTexts(), overflow: await overflow(p, width), smallest: await smallest(p, "#sessions button, #sessions a.miadi-press") }
    R.guillaumeMe.towardMe = R.guillaumeMe.towardMe.map((t) => t.replace(/\s+/g, " ").trim().slice(0, 200))
    R.guillaumeMe.fromMe = R.guillaumeMe.fromMe.map((t) => t.replace(/\s+/g, " ").trim().slice(0, 200))
    await shot(p, "b-me-guillaume-" + width)
    const endButton = p.locator('[data-reach-row="toward-me"] button[aria-label^="End what"]').first()
    await endButton.click()
    await p.waitForTimeout(300)
    R.endUnfold = await text(p.locator('[data-reach-row="toward-me"] [id^="reach-toward-me-"]'))
    await shot(p, "b-me-end-unfold-" + width)
    await p.locator('[data-reach-row="toward-me"] button[aria-label^="Keep the relation"]').first().click()
    await p.evaluate(() => document.querySelector("[data-reach-form]").scrollIntoView({ block: "start" }))
    await p.locator("#reach-person").click()
    await p.getByRole("option", { name: /Ava/ }).click()
    await p.locator("#reach-kind-session_full").click()
    await p.locator("#reach-words").fill("Ava holds full trust in my sessions for the walk. Not said: this form is not sent.")
    await p.waitForTimeout(300)
    R.giveForm = { plan: await text(p.locator('[data-reach-form] ul[aria-label="What saying it does"]')), overflow: await overflow(p, width) }
    await p.evaluate(() => document.querySelector("[data-reach-form]").scrollIntoView({ block: "start" }))
    await shot(p, "b-me-give-" + width)
    // The words of one relation read in full.
    await p.evaluate(() => document.querySelector("#sessions").scrollIntoView({ block: "start" }))
    const whole = p.locator('#sessions button[aria-label^="Read in full"]').first()
    if (await whole.count()) {
      await whole.click()
      await p.waitForTimeout(300)
      R.wordsWhole = { expanded: await p.locator('#sessions button[aria-label^="Fold the words"]').count(), overflow: await overflow(p, width) }
      await shot(p, "b-me-words-whole-" + width)
    }
    // A relation after End, rendered: the door's answer with Ava's relation rewritten to ended in
    // the browser. Nothing is ended on the wheel.
    await p.route("**/api/identity/session-reach", async (r) => {
      if (r.request().method() !== "GET") return r.continue()
      const res = await r.fetch()
      const body = await res.json()
      const ava = (body.reached_by ?? []).find((l) => l.person?.name === "Ava")
      if (ava) { ava.state = "ended"; ava.state_set_by = body.me ? { id: body.me.id, name: body.me.name } : undefined }
      return r.fulfill({ response: res, json: body })
    })
    await p.goto(base + "/me", { waitUntil: "domcontentloaded", timeout: 120000 })
    await p.waitForSelector('#sessions [data-reach-state="ended"]', { timeout: 60000 }).catch(() => {})
    await p.evaluate(() => document.querySelector("#sessions").scrollIntoView({ block: "start" }))
    await p.waitForTimeout(400)
    R.endedRendered = { rows: (await p.locator('[data-reach-row="toward-me"]').allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim().slice(0, 160)), endedRows: await p.locator('#sessions [data-reach-state="ended"]').count(), overflow: await overflow(p, width) }
    await p.locator('#sessions [data-reach-state="ended"]').first().scrollIntoViewIfNeeded().catch(() => {})
    await shot(p, "b-me-ended-rendered-" + width)
    // The card when the door does not answer.
    await p.unroute(REACH_DOOR)
    await p.route(REACH_DOOR, failReach)
    await p.goto(base + "/me", { waitUntil: "domcontentloaded", timeout: 120000 })
    await p.waitForSelector('#sessions[data-reach-read="failed"]', { timeout: 60000 }).catch(() => {})
    await p.evaluate(() => document.querySelector("#sessions")?.scrollIntoView({ block: "center" }))
    await p.waitForTimeout(300)
    R.meUnread = { card: await text(p.locator("#sessions")), smallest: await smallest(p, "#sessions button"), overflow: await overflow(p, width) }
    await shot(p, "b-me-unread-rendered-" + width)
    R.errorsGuillaume = errors
    await ctx.close()
  }
  // ── Mia ──────────────────────────────────────────────────────────────────
  {
    const ctx = await personContext("Mia", width)
    const p = await ctx.newPage()
    const errors = []
    p.on("pageerror", (e) => errors.push(e.message))
    await cockpit(p, PROOF_G)
    await p.waitForSelector(".tide-reach", { timeout: 60000 }).catch(() => {})
    await screenArrived(p, R, "miaOnGuillaume")
    R.miaOnGuillaume = { note: await text(p.locator(".tide-reach")), composerRows: await p.locator(".tide-composer__row").count(), reachChips: [...new Set(await p.locator(".tide-card__reach").allInnerTexts())].map((t) => t.replace(/\s+/g, " ").trim()), accountsNote: await text(p.locator(".tide-accounts-held--list")), overflow: await overflow(p, width) }
    await shot(p, "b-inspector-mia-on-guillaume-" + width)
    // The same pane while the phone keyboard is up: the page's own mark for it is set by hand, since no keyboard rises here.
    if (width === 400) {
      await p.locator(".tide-steer-input").first().focus().catch(() => {})
      await p.waitForTimeout(400)
      await p.evaluate(() => document.documentElement.setAttribute("data-tide-keyboard", ""))
      await p.waitForTimeout(200)
      R.miaOnGuillaumeTyping = { mark: await p.evaluate(() => document.documentElement.hasAttribute("data-tide-keyboard")), note: await p.evaluate(() => [...document.querySelectorAll(".tide-reach span")].filter((s) => s.offsetParent !== null && /tide-reach__/.test(s.className)).map((s) => s.innerText).join(" | ")), overflow: await overflow(p, width) }
      await shot(p, "b-inspector-full-typing-rendered-" + width)
      await p.evaluate(() => document.documentElement.removeAttribute("data-tide-keyboard"))
    }
    await cockpit(p, "/tide")
    R.miaFindsGuillaume = { ...(await findAccount(p, "guillaume@gaia")), overflow: await overflow(p, width) }
    await shot(p, "b-cockpit-mia-full-rows-" + width)
    await p.goto(base + "/me", { waitUntil: "domcontentloaded", timeout: 120000 })
    await p.waitForSelector("#sessions", { timeout: 60000 })
    await p.evaluate(() => document.querySelector("#sessions").scrollIntoView({ block: "start" }))
    await p.waitForTimeout(500)
    R.miaMe = { towardMe: (await p.locator('[data-reach-row="toward-me"]').allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim().slice(0, 200)), fromMe: (await p.locator('[data-reach-row="from-me"]').allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim().slice(0, 200)), overflow: await overflow(p, width) }
    await shot(p, "b-me-mia-" + width)
    // the witness rendering
    await p.route("**/api/tide/context*", asWitness("context"))
    await p.route("**/api/tide/terminals*", asWitness("terminals"))
    await cockpit(p, "/tide")
    R.witnessRows = await findAccount(p, "guillaume@gaia")
    R.witnessCockpit = { reachChips: [...new Set(await p.locator(".tide-card__reach").allInnerTexts())].map((t) => t.replace(/\s+/g, " ").trim()), accountsNote: await text(p.locator(".tide-accounts-held--list")), overflow: await overflow(p, width) }
    await shot(p, "b-cockpit-witness-rendered-" + width)
    await cockpit(p, PROOF_G)
    await p.waitForSelector(".tide-reach", { timeout: 60000 }).catch(() => {})
    await screenArrived(p, R, "witnessInspector")
    R.witnessInspector = { note: await text(p.locator(".tide-reach")), composerRows: await p.locator(".tide-composer__row").count(), textareas: await p.locator(".tide-composer textarea").count(), buttonsInComposer: await p.locator(".tide-composer button").count(), overflow: await overflow(p, width) }
    await shot(p, "b-inspector-witness-rendered-" + width)
    R.errorsMia = errors
    await ctx.close()
  }
  writeFileSync(out + "walk-b.json", JSON.stringify(result, null, 2))
}
await b.close()
writeFileSync(out + "walk-b.json", JSON.stringify(result, null, 2))
console.log("walk done")
