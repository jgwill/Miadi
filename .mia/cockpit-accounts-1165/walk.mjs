// Walk of jgwill/Miadi#1165 (B4) on a preview: the cockpit's rows name their account, and two
// accounts that each hold a session of one name and a pane of one id are two rows.
//
// Signed in as Guillaume (EH_TOKEN in /src/.env.miadi-260919, never printed), who holds
// guillaume@gaia and jgi@gaia beside the factory's mia@gaia. The build's reader of other
// accounts answers "unreachable until H8", so the second half of the walk adds two rows of
// guillaume@gaia to the answers of /api/tide/context and /api/tide/terminals in the browser,
// the way the reader will once H8 is answered. Nothing is written to the server.
//
//   node .mia/cockpit-accounts-1165/walk.mjs [base] [shots dir]
import { chromium } from "@playwright/test"
import { readFileSync, mkdirSync, writeFileSync } from "node:fs"

const base = process.argv[2] || "http://127.0.0.1:3363"
const out = (process.argv[3] || new URL("./shots/", import.meta.url).pathname).replace(/\/?$/, "/")
mkdirSync(out, { recursive: true })
const personToken = readFileSync("/src/.env.miadi-260919", "utf8").match(/^EH_TOKEN=["']?([^"'\n]+)/m)?.[1]
if (!personToken) throw new Error("EH_TOKEN missing from /src/.env.miadi-260919")

const result = {}
const b = await chromium.launch()

async function personContext(width) {
  const ctx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 })
  // The cookie signing in at /me sets (lib/identity.ts IDENTITY_COOKIE).
  await ctx.addCookies([{ name: "miadi_identity", value: encodeURIComponent(personToken), url: base, httpOnly: true, sameSite: "Lax" }])
  const me = await ctx.request.get(`${base}/api/identity/me`)
  if (!me.ok()) throw new Error(`not signed in: /api/identity/me answered ${me.status()}`)
  result.viewer = (await me.json()).person?.name ?? null
  return ctx
}

const OTHER = { host: "gaia", user: "guillaume" }

/** Two rows of guillaume@gaia: one with the name and pane id of a row of the factory's account, one of its own. */
function withOtherAccount(route, shape) {
  return async (r) => {
    const res = await r.fetch()
    const body = await res.json()
    const rows = shape === "context" ? body.terminals : body
    const paneKey = shape === "context" ? "tmux_pane" : "pane_id"
    // The same row in both answers: the one chosen before the page loads.
    const twin = rows.find((t) => t.account && t.session_name === result.twin.session && t[paneKey] === result.twin.pane)
    if (!twin) return r.fulfill({ response: res })
    const added = [
      { ...twin, account: OTHER, cwd: "/home/guillaume", agent: null, recent_commands: ["bash"], command: "bash" },
      { ...twin, account: OTHER, session_name: "l5-m3a-plain-shell-261202", window_name: "bash", [paneKey]: "%1", cwd: "/home/guillaume", agent: null, recent_commands: ["bash"], command: "bash", is_active: false, pane_active: false },
    ]
    if (shape === "context") {
      body.terminals = [...rows, ...added]
      // The reader of that account answers here, so its "unreachable" entry is replaced, not kept beside it.
      body.accounts = [...(body.accounts ?? []).filter((a) => a.address !== "guillaume@gaia"), { address: "guillaume@gaia", account: OTHER, factory: false, capability: "own", reachable: true, listed: added.length }]
      return r.fulfill({ response: res, json: body })
    }
    return r.fulfill({ response: res, json: [...rows, ...added] })
  }
}

// The row of the factory's account the other account's row repeats: a session in a known domain, so both are in view.
{
  const ctx = await personContext(1280)
  const body = await (await ctx.request.get(`${base}/api/tide/context`)).json()
  const twin = body.terminals.find((t) => t.account && t.session_name && t.domain_id && t.is_active) ?? body.terminals.find((t) => t.account && t.session_name && t.domain_id)
  result.twin = { session: twin.session_name, pane: twin.tmux_pane }
  await ctx.close()
}

for (const width of [1280, 400]) {
  // 1. The build as it answers today: every row of the factory's account names its account.
  {
    const ctx = await personContext(width)
    const p = await ctx.newPage()
    const errors = []
    p.on("pageerror", (e) => errors.push(e.message))
    const terminals = p.waitForResponse((r) => r.url().includes("/api/tide/terminals"), { timeout: 180000 })
    const context = p.waitForResponse((r) => r.url().includes("/api/tide/context"), { timeout: 180000 })
    await p.goto(`${base}/tide`, { waitUntil: "domcontentloaded", timeout: 120000 })
    const t = await terminals
    const c = await (await context).json()
    await p.waitForSelector(".tide-card", { timeout: 120000 })
    await p.waitForTimeout(1500)
    const chips = p.locator(".tide-card__account")
    result[`today${width}`] = {
      cards: await p.locator(".tide-card").count(),
      accountChips: await chips.count(),
      chipTexts: [...new Set(await chips.allInnerTexts())],
      accountsHeader: t.headers()["x-tide-inventory-accounts"],
      contextAccounts: (c.accounts ?? []).map((a) => `${a.address}: ${a.factory ? "factory, " : ""}${a.reachable ? `${a.listed} listed` : a.reason}`),
      notListed: (await p.locator(".tide-accounts-held").count()) ? await p.locator(".tide-accounts-held").innerText() : null,
      overflow: (await p.evaluate(() => document.documentElement.scrollWidth)) > width,
      errors,
    }
    await p.screenshot({ path: `${out}cockpit-today-${width}.png`, fullPage: false })
    // The rows of no known domain are drawn dimmer: the account must still read on them.
    const unknown = p.getByText("show unknown", { exact: true })
    if (await unknown.count()) {
      await unknown.first().click()
      await p.waitForTimeout(800)
      await p.evaluate(() => document.querySelector('.tide-group:last-of-type')?.scrollIntoView({ block: "start" }))
      await p.waitForTimeout(400)
      await p.screenshot({ path: `${out}cockpit-today-unknown-${width}.png`, fullPage: false })
    }
    await ctx.close()
  }

  // 2. Two accounts, one session name, one pane id: two rows, and only the factory's opens.
  {
    const ctx = await personContext(width)
    const p = await ctx.newPage()
    const errors = []
    p.on("pageerror", (e) => errors.push(e.message))
    await p.route("**/api/tide/context", withOtherAccount(p, "context"))
    await p.route("**/api/tide/terminals*", withOtherAccount(p, "terminals"))
    await p.goto(`${base}/tide`, { waitUntil: "domcontentloaded", timeout: 120000 })
    await p.waitForSelector(".tide-card", { timeout: 120000 })
    await p.waitForFunction(() => [...document.querySelectorAll(".tide-card__account")].some((e) => e.textContent.includes("guillaume@gaia")), null, { timeout: 120000 })
    const { session, pane } = result.twin
    await p.locator(".tide-find__input").fill(session)
    await p.waitForTimeout(600)
    const mine = p.locator(`.tide-card[data-row="${CSS_ESC(`mia@gaia/${session}#${pane}`)}"]`)
    const theirs = p.locator(`.tide-card[data-row="${CSS_ESC(`guillaume@gaia/${session}#${pane}`)}"]`)
    const r = { twin: result.twin, mine: await mine.count(), theirs: await theirs.count(), samePaneIdCards: await p.locator(`.tide-card[data-pane="${CSS_ESC(pane)}"]`).count() }
    r.chips = [await mine.locator(".tide-card__account").innerText(), await theirs.locator(".tide-card__account").innerText()]
    r.overflow = (await p.evaluate(() => document.documentElement.scrollWidth)) > width
    await theirs.scrollIntoViewIfNeeded()
    // Its details say why it has no way in.
    await theirs.getByRole("button", { name: "Show the session's details" }).click()
    r.otherRowMark = await theirs.locator(".tide-card__closed").innerText()
    r.otherRowFact = await theirs.locator(".tide-card__fact", { hasText: "opens" }).innerText()
    await p.screenshot({ path: `${out}cockpit-two-accounts-${width}.png`, fullPage: false })
    // The other account's row: a press opens nothing and the address does not change.
    const before = p.url()
    await theirs.click({ position: { x: 40, y: 12 } })
    await p.waitForTimeout(800)
    r.otherRowOpens = p.url() !== before || (await p.locator(".tide-detail").count()) > 0
    // The find box by account: only that account's rows remain.
    await p.locator(".tide-find__input").fill("guillaume@gaia")
    await p.waitForTimeout(600)
    r.foundByAccount = { cards: await p.locator(".tide-card").count(), chips: [...new Set(await p.locator(".tide-card__account").allInnerTexts())] }
    await p.screenshot({ path: `${out}cockpit-find-by-account-${width}.png`, fullPage: false })
    // The factory's row of the same name and pane id opens, and it alone is selected.
    await p.locator(".tide-find__input").fill(session)
    await p.waitForTimeout(600)
    await mine.click({ position: { x: 40, y: 12 } })
    await p.waitForFunction(() => new URL(location.href).searchParams.get("pane") !== null, null, { timeout: 30000 })
    const q = new URL(p.url()).searchParams
    r.opened = { session: q.get("session"), pane: q.get("pane"), account: q.get("account") }
    await p.waitForTimeout(1200)
    if (width === 1280) r.openedHeaderId = await p.locator(".tide-inspector__id").first().innerText().catch(() => null)
    await p.screenshot({ path: `${out}cockpit-two-accounts-opened-${width}.png`, fullPage: false })
    r.errors = errors
    result[`two${width}`] = r
    await ctx.close()
  }
}

// 3. A link that names the other account never opens the factory's pane of the same id: the list is
//    narrowed to that account's session, and the page says nothing was opened.
for (const width of [1280, 400]) {
  const ctx = await personContext(width)
  const p = await ctx.newPage()
  await p.route("**/api/tide/context", withOtherAccount(p, "context"))
  await p.route("**/api/tide/terminals*", withOtherAccount(p, "terminals"))
  const { session, pane } = result.twin
  await p.goto(`${base}/tide?mux=tmux&session=${encodeURIComponent(session)}&pane=${encodeURIComponent(pane)}&account=${encodeURIComponent("guillaume@gaia")}`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.waitForSelector(".tide-card", { timeout: 120000 })
  await p.waitForFunction(() => document.querySelector(".tide-find__input")?.value.includes("@"), null, { timeout: 60000 })
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `${out}cockpit-link-to-other-account-${width}.png`, fullPage: false })
  result[`linkToOther${width}`] = {
    inspectorOpen: (await p.locator(".tide-inspector__head").count()) > 0,
    find: await p.locator(".tide-find__input").inputValue(),
    cards: await p.locator(".tide-card").count(),
    chips: [...new Set(await p.locator(".tide-card__account").allInnerTexts())],
    rowsThatOpen: await p.locator(".tide-card .tide-card__closed").count() === await p.locator(".tide-card").count() ? 0 : "some",
    notice: (await p.getByRole("status").filter({ hasText: "another account" }).innerText().catch(() => null))?.replace(/\s+/g, " ") ?? null,
    overflow: (await p.evaluate(() => document.documentElement.scrollWidth)) > width,
  }
  await ctx.close()
}

// 4. A link that names an account this cockpit holds no row of (today's answer, no fixture): the
//    session is not called gone, and the factory's session of that name is not left in the list.
for (const width of [1280, 400]) {
  const ctx = await personContext(width)
  const p = await ctx.newPage()
  const { session, pane } = result.twin
  await p.goto(`${base}/tide?mux=tmux&session=${encodeURIComponent(session)}&pane=${encodeURIComponent(pane)}&account=${encodeURIComponent("jgi@gaia")}`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.waitForFunction(() => document.querySelector(".tide-find__input")?.value.includes("@"), null, { timeout: 120000 })
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `${out}cockpit-link-to-unread-account-${width}.png`, fullPage: false })
  result[`linkToUnread${width}`] = {
    inspectorOpen: (await p.locator(".tide-inspector__head").count()) > 0,
    find: await p.locator(".tide-find__input").inputValue(),
    cards: await p.locator(".tide-card").count(),
    notice: (await p.getByRole("status").filter({ hasText: "does not list" }).innerText().catch(() => null))?.replace(/\s+/g, " ") ?? null,
    noMatchBox: await p.getByRole("status").filter({ hasText: "No pane matches" }).count(),
    overflow: (await p.evaluate(() => document.documentElement.scrollWidth)) > width,
  }
  await ctx.close()
}

// 5. A link to a pane the cockpit's own account does not hold: the notice that was there before,
//    whose reload control this change gave an icon.
for (const width of [1280, 400]) {
  const ctx = await personContext(width)
  const p = await ctx.newPage()
  await p.goto(`${base}/tide?mux=tmux&session=no-such-session-1165&pane=${encodeURIComponent("%99999")}`, { waitUntil: "domcontentloaded", timeout: 120000 })
  const gone = p.getByRole("status").filter({ hasText: "That pane is not here" })
  await gone.waitFor({ timeout: 120000 })
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${out}cockpit-link-gone-${width}.png`, fullPage: false })
  const reload = gone.getByRole("button", { name: "Reload the inventory" })
  result[`linkGone${width}`] = { reloadButton: await reload.count(), reloadIcon: await reload.locator("svg").count(), overflow: (await p.evaluate(() => document.documentElement.scrollWidth)) > width }
  await ctx.close()
}

await b.close()
writeFileSync(`${out}walk.json`, JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))

function CSS_ESC(s) {
  return s.replace(/["\\]/g, "\\$&")
}
