// jgwill/Miadi#936: the cockpit's tabs, the drafts rows, the sticky inspector, and a session on a team
// started from the page. Measured on the live :3335. The sessions it starts are named t8-walk936-…
// and it kills them itself.
// Run: TOKEN=<person token> [ENGINE=webkit] node .mia/tide-tabs-936/walk.mjs <shots-dir> [base]
import { chromium, webkit } from "@playwright/test"
import { execFileSync } from "node:child_process"
import { appendFileSync } from "node:fs"
const [S, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const engine = process.env.ENGINE ?? "chromium"
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/walk-${engine}.log`, line + "\n") }
const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()
let failures = 0
const check = (name, ok, detail = "") => { if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`) }
const params = (p) => Object.fromEntries(new URL(p.url()).searchParams)
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const kill = (name) => { try { execFileSync("tmux", ["kill-session", "-t", `=${name}`]) } catch {} }

async function signedIn(viewport, extra = {}) {
  const ctx = await browser.newContext({ viewport, ...extra })
  const signin = await ctx.newPage()
  await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await signin.locator("input#token").fill(process.env.TOKEN)
  await signin.getByRole("button", { name: "Sign in", exact: true }).click()
  await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await signin.close()
  await ctx.setExtraHTTPHeaders({ authorization: `Bearer ${process.env.TOKEN}` })
  return ctx
}

const minute = String(Date.now()).slice(-6)
for (const [label, viewport] of [["wide", { width: 1280, height: 800 }], ["phone", { width: 400, height: 844 }]]) {
  log(`-- ${label}`)
  const ctx = await signedIn(viewport)
  const p = await ctx.newPage()

  // The panes are first. Drafts take no room until asked for.
  await p.goto(`${base}/tide`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator(".tide-find__input").waitFor({ timeout: 90000 })
  await p.waitForTimeout(1500)
  check("Panes is the tab a bare URL opens", await p.locator("#tide-tab-panes").getAttribute("aria-selected") === "true")
  check("the drafts take no room on Panes", await p.locator("#tide-panel-drafts").isHidden())
  const findTop = (await p.locator(".tide-find__input").boundingBox()).y
  check("the find box is near the top of the page", findTop < 360, `y=${Math.round(findTop)}`)
  check("no sideways scroll on Panes", (await overflow(p)) <= 0, String(await overflow(p)))
  if (label === "phone") {
    const tabsTop = (await p.locator(".tide-tabs").boundingBox()).y
    const docsTop = (await p.locator(".tide-head__docs").boundingBox()).y
    check("the phone's tabs sit directly above the panel", tabsTop > docsTop, `tabs y=${Math.round(tabsTop)} docs y=${Math.round(docsTop)}`)
  }
  const tabH = (await p.locator("#tide-tab-drafts").boundingBox()).height
  check("a tab is at least 34 px tall", tabH >= 34, String(tabH))
  await p.screenshot({ path: `${S}/${engine}-${label}-1-panes.png` })

  // The refresh shares the phone's first line with the name.
  if (label === "phone") {
    const title = await p.locator(".tide-head__title").boundingBox()
    const refresh = await p.locator(".tide-head__refresh").boundingBox()
    check("refresh is on the title's line", Math.abs((refresh.y + refresh.height / 2) - (title.y + title.height / 2)) < 14, `title y=${Math.round(title.y)} refresh y=${Math.round(refresh.y)}`)
  }

  // The sticky inspector: a pane picked at the bottom of the list opens in view.
  await p.evaluate(() => { document.querySelector("button.tide-chip:last-of-type")?.click() })
  await p.waitForTimeout(800)
  const cards = p.locator("#tide-panel-panes [data-pane], #tide-panel-panes .tide-pane-card, #tide-panel-panes .tide-card")
  const count = await cards.count()
  log(`   ${count} pane cards found`)
  if (count > 3) {
    await cards.nth(count - 1).scrollIntoViewIfNeeded()
    const scrolled = await p.evaluate(() => Math.round(window.scrollY))
    log(`   scrolled to ${scrolled} before the press`)
    await cards.nth(count - 1).click()
    await p.locator(".tide-inspector").waitFor({ timeout: 60000 })
    await p.waitForTimeout(1200)
    const box = await p.locator(".tide-inspector").boundingBox()
    check("the inspector of a pane low in the list is in view", box.y >= 0 && box.y < viewport.height - 200, `y=${Math.round(box.y)} scrollY=${await p.evaluate(() => Math.round(window.scrollY))}`)
    await p.screenshot({ path: `${S}/${engine}-${label}-2-inspector-low.png` })
    if (label === "wide") {
      const headBox = await p.locator(".tide-head").boundingBox()
      check("the tabs stay on screen low in the list", headBox.y === 0, `y=${headBox.y}`)
      check("the inspector sits under the header", box.y >= headBox.height, `inspector y=${Math.round(box.y)} header ${headBox.height}px`)
      const low = await p.evaluate(() => Math.round(window.scrollY))
      await p.locator("#tide-tab-drafts").click()
      await p.waitForTimeout(200)
      await p.locator("#tide-tab-panes").click()
      await p.waitForTimeout(300)
      check("Panes comes back to where it was", Math.abs((await p.evaluate(() => Math.round(window.scrollY))) - low) < 4, `was ${low}`)
    }

    // The team badge sends a person to the New session tab on that team, when the session has one.
    const badge = p.locator("[aria-label='Team of this session']")
    if (await badge.count()) {
      await badge.click()
      await p.screenshot({ path: `${S}/${engine}-${label}-2b-team-menu.png` })
      await p.keyboard.press("Escape")
    }
  }

  // The Drafts tab, in its URL.
  await p.goto(`${base}/tide?view=drafts`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator(".tide-draft").first().waitFor({ timeout: 60000 })
  await p.waitForTimeout(500)
  check("view=drafts opens the Drafts tab", await p.locator("#tide-tab-drafts").getAttribute("aria-selected") === "true")
  check("the panes are hidden on Drafts", await p.locator("#tide-panel-panes").isHidden())
  const rows = p.locator(".tide-draft")
  const drafts = await rows.count()
  log(`   ${drafts} drafts`)
  const names = await p.locator(".tide-draft__name").allInnerTexts()
  const repeated = names.filter((n, i) => names.indexOf(n) !== i)
  if (repeated.length) check("a repeated name shows its id on the row", (await p.locator(".tide-draft__id").count()) === repeated.length * 2, `${repeated.length} repeated`)
  if (drafts) {
    const h = (await rows.first().boundingBox()).height
    check("a draft is one row", h <= 44, `${h}px`)
    check("the tab counts them", /\d+/.test(await p.locator("#tide-tab-drafts").innerText()), await p.locator("#tide-tab-drafts").innerText())
    check("no sideways scroll on Drafts", (await overflow(p)) <= 0, String(await overflow(p)))
    await p.screenshot({ path: `${S}/${engine}-${label}-3-drafts.png` })
    await rows.first().locator(".tide-draft__open").click()
    await p.waitForTimeout(1500)
    check("a row unfolds its details", await rows.first().locator(".tide-draft__unfold").count() === 1)
    await p.screenshot({ path: `${S}/${engine}-${label}-4-draft-open.png` })
    const act = rows.first().locator("button[aria-label^='Choose when draft']")
    if (await act.count()) {
      await act.click()
      await p.waitForTimeout(200)
      await p.screenshot({ path: `${S}/${engine}-${label}-4b-draft-ready.png` })
      await act.click().catch(() => {})
    }
    const withdraw = rows.first().locator("button[aria-label^='Withdraw draft']")
    if (await withdraw.count()) {
      await withdraw.click()
      await p.waitForTimeout(200)
      const reason = await rows.first().locator(".tide-draft__reason").boundingBox()
      check("the withdraw reason is a full field", reason.height >= 34, `${reason.height}px`)
      check("withdraw does not take the keyboard before the warning is read", !(await rows.first().locator(".tide-draft__reason").evaluate((el) => el === document.activeElement)))
      await p.screenshot({ path: `${S}/${engine}-${label}-4c-draft-withdraw.png` })
      await p.keyboard.press("Escape")
    }
  }

  // The New session tab.
  await p.locator("#tide-tab-new").click()
  await p.locator(".tide-new__team").first().waitFor({ timeout: 60000 })
  check("the tab is in the URL", params(p).view === "new", p.url())
  check("no sideways scroll on New session", (await overflow(p)) <= 0, String(await overflow(p)))
  await p.waitForTimeout(300)
  await p.screenshot({ path: `${S}/${engine}-${label}-5-teams.png` })
  await p.locator(".tide-new__team", { hasText: "Software development" }).click()
  await p.locator("[data-tide-new-form]").waitFor({ timeout: 10000 })
  check("the chosen team is in the URL", params(p).team === "T8", p.url())
  check("no Start before a name", await p.locator(".tide-new__start").count() === 0)
  await p.screenshot({ path: `${S}/${engine}-${label}-6-form.png` })

  // A refusal is said in words, and offers no Start.
  await p.locator("#tide-new-name").fill(`t8-walk936-${minute}${label}`)
  await p.locator("#tide-new-folder").fill("/no/such/folder")
  await p.locator(".tide-new__line[data-warn='true']").waitFor({ timeout: 20000 })
  check("a missing folder is refused in words", /Not a folder/.test(await p.locator("[data-tide-new-plan]").innerText()))
  check("a refused plan cannot start", await p.locator(".tide-new__start").isDisabled())

  // The plan of an agent says what it bypasses.
  await p.locator("#tide-new-folder").fill("/tmp")
  await p.locator(".tide-new__start:not(:disabled)").waitFor({ timeout: 20000 })
  const planWords = await p.locator("[data-tide-new-plan]").innerText()
  check("the plan names the session and the folder", planWords.includes(`t8-walk936-${minute}${label}-`) && planWords.includes("/tmp"), JSON.stringify(planWords.slice(0, 120)))
  check("the warning of bypassed permissions stands with Start", /permissions bypassed/.test(await p.locator(".tide-new__go").innerText()))
  check("no sideways scroll with the plan", (await overflow(p)) <= 0, String(await overflow(p)))
  await p.screenshot({ path: `${S}/${engine}-${label}-7-plan.png`, fullPage: label === "phone" })

  // A real start: a shell alone, then the page arrives in its pane.
  await p.locator("#tide-new-agent").selectOption({ label: "a shell alone" })
  await p.waitForTimeout(200)
  check("a shell alone has no Remote Control or prompt", await p.locator("#tide-new-prompt").count() === 0)
  await p.locator(".tide-new__start:not(:disabled)").waitFor({ timeout: 20000 })
  await p.waitForFunction(() => /a shell alone/.test(document.querySelector("[data-tide-new-plan]")?.textContent ?? ""), null, { timeout: 15000 })
  await p.locator(".tide-new__start:not(:disabled)").click()
  await p.waitForURL(/mux=tmux/, { timeout: 30000 })
  log(`   arrived at ${p.url()}`)
  await p.locator(".tide-inspector").waitFor({ timeout: 120000 }).catch(async (e) => {
    await p.screenshot({ path: `${S}/${engine}-${label}-8-not-arrived.png` })
    log(`   not arrived: ${await p.evaluate(() => document.querySelector(".tide-root")?.innerText.slice(0, 300))}`)
    throw e
  })
  await p.waitForTimeout(1500)
  const started = params(p).session
  check("Start arrives in the new session's pane", started?.startsWith(`t8-walk936-${minute}${label}-`), p.url())
  const team = execFileSync("tmux", ["show-options", "-v", "-t", `=${started}:`, "@miadi-team"], { encoding: "utf8" }).trim()
  check("the session is declared on the team", team === "T8", team)
  check("fresh left the URL", params(p).fresh === undefined, p.url())
  await p.screenshot({ path: `${S}/${engine}-${label}-8-started.png` })

  // Full screen covers the header: its bar is pressable (a sticky header once sat over it).
  if (label === "wide") {
    await p.goto(`${p.url()}&full=1`, { waitUntil: "domcontentloaded", timeout: 120000 })
    await p.locator(".tide-inspector.is-full").waitFor({ timeout: 120000 })
    await p.waitForTimeout(800)
    const hit = await p.evaluate(() => {
      const close = document.querySelector(".tide-inspector.is-full .tide-inspector__head button[aria-label*='lose' i], .tide-inspector.is-full .tide-inspector__head button:last-of-type")
      const r = close.getBoundingClientRect()
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return Boolean(at && (at === close || close.contains(at)))
    })
    check("in full screen the bar's buttons are on top of the header", hit)
    await p.screenshot({ path: `${S}/${engine}-${label}-8a-full.png` })
    await p.goto(p.url().replace("&full=1", ""), { waitUntil: "domcontentloaded", timeout: 120000 })
    await p.locator(".tide-inspector").waitFor({ timeout: 120000 })
    await p.waitForTimeout(800)

    // A folded list comes back when a tab is pressed.
    await p.locator(".tide-inspector__head button[aria-label*='list' i]").first().click()
    await p.waitForTimeout(200)
    check("the list folds", await p.locator(".tide-list").isHidden())
    await p.locator("#tide-tab-drafts").click()
    await p.waitForTimeout(200)
    check("a tab unfolds the list it shows in", await p.locator("#tide-panel-drafts").isVisible())
    await p.locator("#tide-tab-panes").click()
    await p.waitForTimeout(200)
  }

  // The badge of a session on a team opens its New session tab, and what was typed is kept across teams.
  await p.locator("[aria-label='Team of this session']").click()
  await p.waitForTimeout(200)
  await p.screenshot({ path: `${S}/${engine}-${label}-8b-team-menu-new.png` })
  await p.locator("[data-tide-team-menu] button", { hasText: "another session on T8" }).click()
  await p.locator("[data-tide-new-form]").waitFor({ timeout: 90000 })
  check("the badge opens the New session tab on its team", params(p).view === "new" && params(p).team === "T8", p.url())
  if (label === "wide") check("the inspector stays beside the tab", await p.locator(".tide-inspector").isVisible())
  check("a team with no folders starts in the checkout", (await p.locator("#tide-new-folder").inputValue()) === "/a/src/Miadi-18", await p.locator("#tide-new-folder").inputValue())
  await p.locator("#tide-new-name").fill("t8-keep-this")
  await p.locator("#tide-new-prompt").fill("Keep these words.")
  await p.waitForTimeout(600)
  await p.screenshot({ path: `${S}/${engine}-${label}-8c-tab-beside-pane.png` })
  await p.locator(".tide-new__team[data-chosen='true']").click()
  await p.locator(".tide-new__team", { hasText: "Session continuity" }).click()
  await p.locator("#tide-new-name").waitFor({ timeout: 10000 })
  check("another team keeps what was typed", (await p.locator("#tide-new-name").inputValue()) === "t1-keep-this" && (await p.locator("#tide-new-prompt").inputValue()) === "Keep these words.")

  // The name now exists: the same name is refused.
  await p.goto(`${base}/tide?view=new&team=T8`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator("#tide-new-name").waitFor({ timeout: 60000 })
  await p.locator("#tide-new-name").fill(started)
  await p.locator("#tide-new-folder").fill("/tmp")
  await p.locator(".tide-new__line[data-warn='true']", { hasText: "already exists" }).waitFor({ timeout: 20000 })
  check("view=new&team=T8 opens the form, and a name in use is refused", true)
  check("a name in use offers the session", await p.locator("a.tide-new__open").count() === 1)
  await p.screenshot({ path: `${S}/${engine}-${label}-9-exists.png` })
  kill(started)
  await ctx.close()
}
await browser.close()
log(failures ? `${failures} FAILED` : "ALL PASS")
process.exit(failures ? 1 : 0)
