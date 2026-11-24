// The three changes of 2026-11-24, walked at 1280 and 400 on a side dev server:
//   1. the pane panel on an address where nobody is signed in (reads trusted by the network);
//   2. /me opened with ?next= by someone already signed in;
//   3. the session a draft was written in leads to the session it became, and back.
// Reads only: it sends no key to any pane. Run: TOKEN=<person token> node shots.mjs <out-dir> <base> <drafting session> <became session>
import { chromium } from "@playwright/test"
import { appendFileSync, mkdirSync } from "node:fs"
const [out, base, drafting, becameName, olderDrafting, olderBecame] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${out}/walk.log`, line + "\n") }
let failures = 0
const check = (name, ok, detail = "") => { if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`) }
const browser = await chromium.launch()
const writes = []

async function context(viewport) {
  // A visitor the address trusts for reads by its network, as the tailnet address does: the side server
  // is started with MIADI_TRUST_TAILNET_SERVICE=127.0.0.1 and MIADI_TAILNET_LOGINS naming this login.
  const ctx = await browser.newContext({ viewport, extraHTTPHeaders: { "x-forwarded-for": "100.100.10.10", "tailscale-user-login": "jgi@jgwill.com" } })
  // A side dev server tells every new socket to restart: drop that one message (2026-11-16).
  await ctx.routeWebSocket(/hmr/, (ws) => { const s = ws.connectToServer(); s.onMessage((m) => { if (!/"type":"restart"/.test(String(m))) ws.send(m) }); ws.onMessage((m) => s.send(m)) })
  ctx.on("request", (r) => { const u = new URL(r.url()); if (r.method() !== "GET" && u.pathname.startsWith("/api/") && !u.pathname.startsWith("/api/identity/login")) writes.push(`${r.method()} ${u.pathname}`) })
  return ctx
}
async function cockpit(p, url = `${base}/tide`) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await p.goto(url, { waitUntil: "domcontentloaded", timeout: 180000 })
    if (await p.locator(".tide-find__input").waitFor({ timeout: 120000 }).then(() => true, () => false)) return
    log(`  cockpit did not come up, reload ${attempt}`)
  }
}
async function openPane(p, session) {
  if (!(await p.locator(".tide-find__input").count())) await cockpit(p)
  await p.locator(".tide-find__input").fill(session)
  const card = p.locator(".tide-card", { hasText: session }).first()
  await card.waitFor({ timeout: 90000 })
  await p.waitForTimeout(800)
  await card.click({ position: { x: 24, y: 14 } })
  await p.locator(".tide-inspector__body").waitFor({ timeout: 60000 })
  await p.waitForTimeout(6000)
}

const only = process.env.ONLY_WIDTH
for (const [w, viewport] of [["1280", { width: 1280, height: 800 }], ["400", { width: 400, height: 844 }]]) {
  if (only && only !== w) continue
  log(`-- ${w}`)
  if (process.env.ONLY_STEP === "4") {
    const ctx = await context(viewport)
    const p = await ctx.newPage()
    await p.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 180000 })
    await p.locator("input#token").fill(process.env.TOKEN)
    await p.locator("#main-content button[type=submit]").click()
    await p.locator("input#name").waitFor({ timeout: 120000 })
    await cockpit(p)
    await openPane(p, olderBecame)
    const back = p.locator(".tide-inspector .tide-card__draft--from").first()
    await back.click()
    await p.locator('[data-became="true"][data-open="true"]').waitFor({ timeout: 60000 }).catch(() => {})
    await p.waitForTimeout(1500)
    check("older than a day: the way back shows that draft's row in Drafts", await p.getByText("Became a session earlier").count() === 1 && await p.locator('[data-became="true"][data-open="true"]').count() >= 1)
    await p.screenshot({ path: `${out}/4-drafts-earlier-row-${w}.png` })
    await ctx.close()
    continue
  }
  // 1. Nobody signed in on this address.
  let ctx = await context(viewport)
  let p = await ctx.newPage()
  await cockpit(p)
  await openPane(p, drafting)
  const notice = p.locator(".tide-signin")
  check("signed out: one notice says nobody is signed in on this address", await notice.count() === 1, (await notice.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 120))
  check("signed out: no bare Unauthorized", await p.getByText("Unauthorized", { exact: true }).count() === 0)
  const door = notice.locator("a.tide-signin__door")
  const href = await door.getAttribute("href")
  check("signed out: the door carries the way back to this pane", /^\/me\?next=%2Ftide/.test(href ?? ""), href ?? "")
  check("signed out: no sideways scroll", await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0)
  check("signed out: nothing to send with", await p.locator(".tide-composer").isHidden())
  await p.screenshot({ path: `${out}/1-signed-out-pane-${w}.png` })
  // Under the pointer the door keeps its gold fill and its dark label (critic U1).
  await door.hover()
  await p.waitForTimeout(400)
  const fill = await door.evaluate((el) => getComputedStyle(el).backgroundColor)
  check("signed out: under the pointer the door is the gold of a hover, never the wash", fill === "rgb(232, 196, 113)", fill)
  check("signed out: the state glyph is the refusal's, not a draft's dashed ring", await notice.locator("svg.lucide-circle-slash").count() === 1)
  await p.screenshot({ path: `${out}/1-signed-out-door-hover-${w}.png` })
  // The door, then the token: back at the pane, read.
  await door.click()
  await p.locator("input#token").waitFor({ timeout: 120000 })
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${out}/1-sign-in-page-from-door-${w}.png` })
  await p.locator("input#token").fill(process.env.TOKEN)
  await p.locator("#main-content button[type=submit]").click()
  await p.waitForURL((u) => new URL(u).pathname === "/tide", { timeout: 120000 })
  await p.locator(".tide-inspector__body").waitFor({ timeout: 120000 }).catch(() => {})
  await p.waitForTimeout(7000)
  check("signed in through the door: back in the cockpit with the pane open", await p.locator(".tide-inspector__body").count() === 1, new URL(p.url()).search.slice(0, 90))
  check("signed in through the door: the notice is gone", await p.locator(".tide-signin").count() === 0)
  check("signed in through the door: the message box is back", await p.locator(".tide-composer").isVisible())
  await p.screenshot({ path: `${out}/1-back-at-the-pane-signed-in-${w}.png` })
  await p.goBack({ waitUntil: "domcontentloaded" }).catch(() => {})
  await p.waitForTimeout(1500)
  check("Back after signing in does not land on /me?next=", !/\/me\?next=/.test(p.url()), new URL(p.url()).pathname + new URL(p.url()).search.slice(0, 40))

  // 2. /me with ?next= while signed in.
  await p.goto(`${base}/me?next=%2F`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await p.locator("input#name").waitFor({ timeout: 120000 })
  await p.waitForTimeout(1200)
  check("/me?next=/ signed in: no card about coming from /", await p.getByText("sent you here").count() === 0 && await p.getByText("You came here from").count() === 0)
  check("/me?next=/ signed in: the address loses next", !new URL(p.url()).searchParams.has("next"), new URL(p.url()).search || "(no query)")
  await p.screenshot({ path: `${out}/2-me-next-root-${w}.png` })
  await p.goto(`${base}/me?next=%2Fcircles`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await p.locator("input#name").waitFor({ timeout: 120000 })
  await p.waitForTimeout(1200)
  check("/me?next=/circles signed in: the way back is offered once", await p.getByRole("link", { name: "Go back there" }).count() === 1)
  check("/me?next=/circles signed in: the address loses next", !new URL(p.url()).searchParams.has("next"))
  await p.screenshot({ path: `${out}/2-me-next-page-${w}.png` })
  await p.reload({ waitUntil: "domcontentloaded" })
  await p.locator("input#name").waitFor({ timeout: 120000 })
  await p.waitForTimeout(800)
  check("after a reload the offer is gone", await p.getByRole("link", { name: "Go back there" }).count() === 0)

  // 3. From the drafting session to the session its draft became, and back.
  await cockpit(p)
  await p.locator(".tide-find__input").fill(drafting)
  const card = p.locator(".tide-card", { hasText: drafting }).first()
  await card.waitFor({ timeout: 90000 })
  const chip = card.locator(".tide-card__draft--became")
  await chip.waitFor({ timeout: 90000 }).catch(() => {})
  check("the drafting session's card says what its draft became", await chip.count() === 1, (await chip.innerText().catch(() => "")).replace(/\s+/g, " "))
  // At rest: no focus ring, no pointer over it.
  await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined))
  await p.mouse.move(2, 2)
  await p.waitForTimeout(300)
  await p.screenshot({ path: `${out}/3-card-became-${w}.png` })
  await card.click({ position: { x: 24, y: 14 } })
  const row = p.locator("button.tide-became")
  await row.waitFor({ timeout: 90000 }).catch(() => {})
  await p.waitForTimeout(5000)
  check("the drafting pane has the row to the session it became", await row.count() === 1, (await row.innerText().catch(() => "")).replace(/\s+/g, " "))
  check("the row is 34px tall or more", ((await row.boundingBox())?.height ?? 0) >= 34)
  check("no sideways scroll with the row", await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 0)
  await p.screenshot({ path: `${out}/3-pane-became-row-${w}.png` })
  await row.click()
  await p.waitForTimeout(7000)
  const title = (await p.locator(".tide-inspector__bar, .tide-inspector__head").first().innerText().catch(() => "")).replace(/\s+/g, " ")
  check("pressing it opens the session the draft became", title.includes(becameName.slice(0, 18)), title.slice(0, 90))
  check("that session leads back to the draft", await p.locator(".tide-inspector__bar .tide-card__draft--from, .tide-inspector__head .tide-card__draft--from").count() >= 1 || await p.locator(".tide-card__draft--from").count() >= 1)
  await p.screenshot({ path: `${out}/3-became-session-open-${w}.png` })

  // 4. A draft that became its session more than a day ago: the two sessions still lead to each other.
  if (olderDrafting && olderBecame) {
    await cockpit(p)
    await p.locator(".tide-find__input").fill(olderDrafting)
    const olderCard = p.locator(".tide-card", { hasText: olderDrafting }).first()
    await olderCard.waitFor({ timeout: 90000 })
    const olderChip = olderCard.locator(".tide-card__draft--became")
    await olderChip.waitFor({ timeout: 90000 }).catch(() => {})
    check("older than a day: the drafting session still says what its draft became", await olderChip.count() === 1, (await olderChip.innerText().catch(() => "")).replace(/\s+/g, " "))
    await olderChip.click()
    await p.waitForTimeout(6000)
    const bar = (await p.locator(".tide-inspector__bar, .tide-inspector__head").first().innerText().catch(() => "")).replace(/\s+/g, " ")
    check("older than a day: the chip opens the session it became", bar.includes(olderBecame.slice(0, 18)), bar.slice(0, 80))
    // In the pane's own bar: on a phone the sheet covers the cards behind it.
    const back = p.locator(".tide-inspector .tide-card__draft--from").first()
    await back.click()
    await p.locator('[data-became="true"][data-open="true"]').waitFor({ timeout: 60000 }).catch(() => {})
    await p.waitForTimeout(1500)
    check("older than a day: the way back shows that draft's row in Drafts", await p.getByText("Became a session earlier").count() === 1 && await p.locator('[data-became="true"][data-open="true"]').count() >= 1)
    await p.screenshot({ path: `${out}/4-drafts-earlier-row-${w}.png` })
  }
  await ctx.close()
}
check("the walk wrote nothing", writes.length === 0, writes.join(", "))
log(failures ? `${failures} FAILED` : "all passed")
await browser.close()
process.exit(failures ? 1 : 0)
