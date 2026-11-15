// jgwill/Miadi#1022: prepared sessions in the cockpit's New session part, walked at 1280 and 400 px
// on a side dev server, signed in as the person the record is shown to.
//
// read mode (default): the real store, and nothing is written. It opens the first record, reads the
//   plan, folds and unfolds, renames, opens the withdraw unfold and keeps the record, leaves it.
// write mode (MODE=write): a server on a TEMPORARY store. It withdraws one record, reads the two
//   states a record has after it waited, and starts one shell-alone session named t8-walk1022-…,
//   which it kills itself by its exact name.
//
// Run: TOKEN=<person token> PREPARED=<id> [MODE=write WITHDRAW=<id> STARTED=<id> START=<id>] [ENGINE=webkit] [SIZE=wide|phone]
//      node .mia/prepared-sessions-1022/walk.mjs <shots-dir> [base]
import { chromium, webkit } from "@playwright/test"
import { execFileSync } from "node:child_process"
import { appendFileSync } from "node:fs"
const [S, base = "http://127.0.0.1:3352"] = process.argv.slice(2)
const engine = process.env.ENGINE ?? "chromium"
const mode = process.env.MODE ?? "read"
const ID = process.env.PREPARED
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/walk-${engine}-${mode}.log`, line + "\n") }
const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()
let failures = 0
const check = (name, ok, detail = "") => { if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`) }
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const params = (p) => Object.fromEntries(new URL(p.url()).searchParams)
const rect = async (p, sel) => p.locator(sel).first().boundingBox()

async function context(viewport, signIn = true) {
  const ctx = await browser.newContext({ viewport, ...(viewport.width < 700 ? { hasTouch: true, isMobile: engine !== "webkit" ? true : undefined } : {}) })
  if (!signIn) return ctx
  const signin = await ctx.newPage()
  await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await signin.locator("input#token").fill(process.env.TOKEN, { timeout: 180000 })
  await signin.locator("#main-content button[type=submit]").click()
  await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 90000 })
  await signin.close()
  return ctx
}

const SIZES = [["wide", { width: 1280, height: 800 }], ["phone", { width: 400, height: 844 }]].filter(([label]) => !process.env.SIZE || process.env.SIZE === label)

async function readWalk(label, viewport) {
  log(`-- ${label} ${viewport.width}x${viewport.height} (${engine})`)
  const ctx = await context(viewport)
  const p = await ctx.newPage()
  const writes = []
  p.on("request", (r) => { if (r.url().includes("/api/tide/prepared") && r.method() !== "GET") writes.push(`${r.method()} ${r.url()}`) })
  const shot = (name) => p.screenshot({ path: `${S}/${engine}-${label}-${name}.png` })

  // 1. The New session tab: what waits for the person is first.
  await p.goto(`${base}/tide?view=new`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await p.locator(".tide-new__pcard").first().waitFor({ timeout: 120000 })
  await p.locator(".tide-new__team").first().waitFor({ timeout: 60000 })
  await p.waitForTimeout(600)
  const row = p.locator(`.tide-new__pcard`, { hasText: "t2-jerry-handle-events" }).first()
  check("the prepared session is listed by its name", await row.count() === 1)
  const listTop = (await rect(p, ".tide-new__waiting")).y
  const teamsTop = (await rect(p, ".tide-new__team")).y
  check("the prepared list is above the teams", listTop < teamsTop, `list y=${Math.round(listTop)} teams y=${Math.round(teamsTop)}`)
  const main = await row.locator(".tide-new__pmain").boundingBox()
  check("its row is a touch target", main.height >= 34 && main.width >= 200, `${Math.round(main.width)}x${Math.round(main.height)}`)
  check("the list does not show the prompt", !(await p.locator(".tide-new__waiting").innerText()).includes("Read /srv"))
  check("the row carries the record's note (U2)", /T2 handle for Gérico/.test(await row.locator(".tide-new__prow-note").innerText()))
  const factsInk = await row.locator(".tide-new__pfacts").evaluate((e) => getComputedStyle(e).color)
  check("the row's facts are in the dim ink, not the faint (U10)", factsInk === "rgb(208, 208, 208)", factsInk)
  check("no sideways scroll on the list", (await overflow(p)) <= 0, String(await overflow(p)))
  await shot("1-prepared-list")

  // 1b. Withdrawing unfolds what it does first. The record is kept.
  const bin = row.locator(".tide-new__prow .tide-new__icon")
  check("a person who may withdraw has the control", await bin.count() === 1)
  await bin.click()
  await row.locator(".tide-new__act").waitFor({ timeout: 10000 })
  check("the withdraw control says it is open, in its label and its title (U6)", (await bin.getAttribute("aria-expanded")) === "true" && /^Keep /.test(await bin.getAttribute("aria-label")) && (await bin.getAttribute("title")) === (await bin.getAttribute("aria-label")))
  const unfold = await row.locator(".tide-new__act").innerText()
  check("the unfold does not repeat the name or the verb (U5)", !/t2-jerry-handle-events/.test(unfold.replace(/Withdraw\s*$/, "")) && (unfold.match(/[Ww]ithdr/g) ?? []).length <= 2, unfold.replace(/\s+/g, " "))
  check("two bins in the card, not three (U5)", await row.locator("svg.lucide-trash-2").count() === 2, String(await row.locator("svg.lucide-trash-2").count()))
  const confirm = await row.locator(".tide-new__act .tide-new__start").boundingBox()
  check("the confirm is a touch target", confirm.height >= 34, `${Math.round(confirm.height)} px`)
  await shot("6-withdraw-unfold")
  await row.locator(".tide-new__act .tide-new__icon").click()
  check("keeping it closes the unfold", await row.locator(".tide-new__act").count() === 0)

  // 2. One tap fills the form. Nothing starts.
  await row.locator(".tide-new__pmain").click()
  await p.locator("[data-tide-new-from]").waitFor({ timeout: 60000 })
  // Read at once: in dev, a route compiled later makes Next put its own URL back.
  const q = await p.waitForFunction(() => { const u = new URL(location.href).searchParams; return u.has("prepared") && u.has("team") ? Object.fromEntries(u) : null }, null, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => params(p))
  check("the URL names the record and its team", q.view === "new" && q.prepared === ID && q.team === "T2", JSON.stringify(q))
  check("the URL holds no prompt, name or folder", !/Read|jerry|srv/.test(JSON.stringify(q)), JSON.stringify(q))
  await p.locator("[data-tide-new-plan] .tide-new__mono").first().waitFor({ timeout: 90000 })
  await p.waitForTimeout(900)
  check("the record that fills the form leaves the list", await p.locator(".tide-new__pcard").count() === 0)
  check("the name is the one prepared", (await p.locator("#tide-new-name").inputValue()) === "t2-jerry-handle-events")
  check("the prompt is the one prepared", (await p.locator("#tide-new-prompt").inputValue()).startsWith("Read /srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/who-reads-a-session-before-it-exists-261114/t2-handle-payload.md"))
  const planText = await p.locator("[data-tide-new-plan]").innerText()
  check("the plan names the session with its minute", /t2-jerry-handle-events-\d{10}/.test(planText))
  check("the plan runs the launcher on the chosen model", /miadia2\s*--model\s*claude-fable-5-2/.test(planText.replace(/\n/g, " ")), planText.replace(/\s+/g, " ").slice(0, 200))
  check("the plan's folder is the record's", planText.includes("who-reads-a-session-before-it-exists-261114"))
  check("the banner says who prepared it and its note", /Prepared by the factory/.test(await p.locator("[data-tide-new-from]").innerText()) && /T2 handle for Gérico/.test(await p.locator("[data-tide-new-from]").innerText()))
  check("Start can be pressed", await p.locator(".tide-new__start").last().isEnabled())
  check("no sideways scroll on the filled form", (await overflow(p)) <= 0, String(await overflow(p)))
  await shot("2-filled-from-the-list")

  // 3. The link alone does the same, on a fresh page.
  const link = await ctx.newPage()
  await link.goto(`${base}/tide?view=new&prepared=${ID}`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await link.locator("[data-tide-new-from]").waitFor({ timeout: 120000 })
  await link.locator("[data-tide-new-plan] .tide-new__mono").first().waitFor({ timeout: 90000 })
  await link.waitForTimeout(900)
  check("the link fills the name", (await link.locator("#tide-new-name").inputValue()) === "t2-jerry-handle-events")
  await link.waitForFunction(() => new URL(location.href).searchParams.has("team"), null, { timeout: 90000 }).catch(() => {})
  check("the link keeps the record in the URL", params(link).prepared === ID && params(link).team === "T2", JSON.stringify(params(link)))
  check("opened by its link, the record is not listed a second time", await link.locator(".tide-new__pcard").count() === 0)
  const start = await link.locator("[data-tide-new-form] .tide-new__start").boundingBox()
  const go = await link.locator(".tide-new__go").boundingBox()
  const lines = await link.locator("[data-tide-new-plan] .tide-new__line").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)))
  const visible = lines.filter((b) => b <= go.y + 1).length
  log(`   at first paint: Start y=${Math.round(start.y)} of ${viewport.height}, bar ${Math.round(go.height)} px tall, ${visible} of ${lines.length} plan lines above the bar, page ${await link.evaluate(() => document.documentElement.scrollHeight)} px`)
  if (label === "wide") check("Start is on the first screen", start.y + start.height <= viewport.height, `y=${Math.round(start.y)}`)
  const planNow = (await link.locator("[data-tide-new-plan]").innerText()).replace(/\s+/g, " ")
  check("the plan has a line for the model (U7)", /on Fable 5\.2 claude-fable-5-2/.test(planNow), planNow.slice(0, 260))
  const banner = await link.locator("[data-tide-new-from]").evaluate((e) => { const n = e.querySelector(".tide-new__pnote"), w = e.querySelector(".tide-new__from-who"); return { noteFirst: n.getBoundingClientRect().top < w.getBoundingClientRect().top, gap: Math.round(w.getBoundingClientRect().top - n.getBoundingClientRect().bottom), note: getComputedStyle(n).color } })
  check("the banner reads the note first, apart from who prepared it (U11)", banner.noteFirst && banner.gap >= 4 && banner.note === "rgb(249, 249, 249)", JSON.stringify(banner))
  const fold = await link.locator(".tide-new__more").evaluate((e) => { const c = getComputedStyle(e), r = e.querySelector(".tide-new__more-rest"); return { border: c.borderTopWidth, fill: c.backgroundColor, kind: e.querySelector(".tide-new__kind")?.textContent, restFits: r.scrollWidth <= r.clientWidth, rest: r.textContent, label: e.getAttribute("aria-label") } })
  check("the closed fold is a row with an edge, and its folder has its kind (U8)", fold.border === "1px" && fold.kind === "folder", JSON.stringify(fold))
  check("every fact of the closed fold is whole (U4)", fold.restFits && /Remote Control on/.test(fold.rest), fold.rest)
  check("the fold's label says its facts (U9)", /miadia2/.test(fold.label) && /Fable 5\.2/.test(fold.label) && /Remote Control on/.test(fold.label), fold.label)
  if (label === "phone") {
    const last = Math.max(...lines)
    const warn = await link.locator(".tide-new__go .tide-new__line").boundingBox()
    check("on a phone the warning is read before Start", warn.y + warn.height <= start.y + 1, `warning y=${Math.round(warn.y)} Start y=${Math.round(start.y)}`)
    check("on a phone Start comes after the whole plan and never covers it", (await link.locator(".tide-new__go").evaluate((e) => getComputedStyle(e).position)) === "static" && go.y >= last - 1, `plan ends y=${last}, bar y=${Math.round(go.y)}`)
    log(`   Start is ${Math.max(0, Math.round(start.y + start.height - viewport.height))} px below the first screen`)
    check("the folder, agent and model are folded into their facts", await link.locator("#tide-new-more").isHidden())
    const facts = await link.locator("[data-tide-new-facts]").innerText()
    check("the facts name the folder, the launcher, the model and Remote Control", /261114/.test(facts) && /miadia2/.test(facts) && /Fable 5\.2/.test(facts) && /Remote Control on/.test(facts), facts.replace(/\s+/g, " "))
  } else {
    check("a prepared session's fields are folded on a wide screen too", await link.locator("#tide-new-more").isHidden())
    check("the whole plan is above the bar at first paint", visible === lines.length, `${visible}/${lines.length}`)
  }
  await link.screenshot({ path: `${S}/${engine}-${label}-3-opened-by-the-link.png` })

  // 4. Every field stays the person's: the fold opens, the model is one of a list.
  if (await link.locator("#tide-new-more").isHidden()) await link.locator(".tide-new__more").click()
  await link.locator("#tide-new-model").waitFor({ timeout: 10000 })
  check("the open fold says what it holds and does not repeat the facts (U3)", await link.locator("[data-tide-new-facts]").count() === 0 && /The folder, the agent, the model and Remote Control/.test(await link.locator(".tide-new__more").innerText()))
  check("the model chosen is the record's", (await link.locator("#tide-new-model").inputValue()) === "claude-fable-5-2")
  const options = await link.locator("#tide-new-model option").evaluateAll((os) => os.map((o) => o.value))
  check("the model is chosen from a list", options.length === 5 && options[0] === "" && options.every((o) => o === "" || /^claude-[a-z0-9-]+$/.test(o)), options.join(","))
  check("the folder is the record's", (await link.locator("#tide-new-folder").inputValue()).endsWith("who-reads-a-session-before-it-exists-261114"))
  for (const sel of ["#tide-new-folder", "#tide-new-agent", "#tide-new-model", ".tide-new__switch", ".tide-new__more"]) {
    const b = await rect(link, sel)
    check(`${sel} is a touch target`, b.height >= 34, `${Math.round(b.height)} px`)
  }
  check("no sideways scroll with the fold open", (await overflow(link)) <= 0, String(await overflow(link)))
  await link.screenshot({ path: `${S}/${engine}-${label}-4-fold-open.png` })

  // 5. The name is changed before the start, and the plan follows.
  await link.locator("#tide-new-name").fill("t2-gerico-handle")
  await link.locator("[data-tide-new-plan] .tide-new__mono", { hasText: /t2-gerico-handle-\d{10}/ }).first().waitFor({ timeout: 60000 })
  check("a changed name is the plan's name", true)
  await link.locator("#tide-new-model").selectOption("")
  await link.waitForFunction(() => !/--model/.test(document.querySelector("[data-tide-new-plan]")?.textContent ?? "x --model"), null, { timeout: 60000 })
  check("the launcher's own model takes --model off the plan", true)
  check("the plan then says the launcher's own model, in the words of the field (U7, U9)", /on the launcher's own model/.test(await link.locator("[data-tide-new-plan]").innerText()) && (await link.locator("#tide-new-model option").first().innerText()) === "the launcher's own model")
  await link.screenshot({ path: `${S}/${engine}-${label}-5-renamed.png` })

  // 6. Leaving the record keeps the form and takes the id off the URL.
  await link.locator("[data-tide-new-from] .tide-new__icon").click()
  await link.waitForTimeout(600)
  await link.waitForFunction(() => !new URL(location.href).searchParams.has("prepared"), null, { timeout: 90000 }).catch(() => {})
  check("leaving takes the record off the URL", params(link).prepared === undefined && params(link).team === "T2", JSON.stringify(params(link)))
  check("leaving keeps what the form holds", (await link.locator("#tide-new-name").inputValue()) === "t2-gerico-handle")
  check("the banner is gone", await link.locator("[data-tide-new-from]").count() === 0)

  // 6b. The row is back in the list. The form holds a changed name, so the row says what it would replace first.
  const back = link.locator(".tide-new__pcard", { hasText: "t2-jerry-handle-events" }).first()
  await back.waitFor({ timeout: 30000 })
  await back.locator(".tide-new__pmain").click()
  await back.locator(".tide-new__act").waitFor({ timeout: 10000 })
  check("a form that holds something is not replaced on one tap (U2)", /The form holds\s*t2-gerico-handle/.test((await back.locator(".tide-new__act").innerText()).replace(/\s+/g, " ")) && (await link.locator("#tide-new-name").inputValue()) === "t2-gerico-handle")
  await back.scrollIntoViewIfNeeded()
  await link.screenshot({ path: `${S}/${engine}-${label}-12-replace-unfold.png` })
  await back.locator(".tide-new__act .tide-new__icon").click()
  check("keeping the form closes the unfold and changes nothing", await back.locator(".tide-new__act").count() === 0 && (await link.locator("#tide-new-name").inputValue()) === "t2-gerico-handle")
  await back.locator(".tide-new__pmain").click()
  await back.locator(".tide-new__act .tide-new__start").click()
  await link.locator("[data-tide-new-from]").waitFor({ timeout: 30000 })
  check("confirmed, the record fills the form again", (await link.locator("#tide-new-name").inputValue()) === "t2-jerry-handle-events")
  // The plan and Start, which no first-screen shot reaches on a phone.
  await link.locator("[data-tide-new-plan] .tide-new__mono").first().waitFor({ timeout: 90000 })
  await link.locator("[data-tide-new-form] .tide-new__start").scrollIntoViewIfNeeded()
  await link.waitForTimeout(500)
  await link.screenshot({ path: `${S}/${engine}-${label}-13-plan-and-start.png` })
  await link.close()

  // 8. A link to a record that is not shown to this person, or does not exist.
  // A page of its own: in dev, Next puts its own URL back on the first page while another navigation starts.
  const unknown = await ctx.newPage()
  await unknown.goto(`${base}/tide?view=new&prepared=${"f".repeat(32)}`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await unknown.getByText("No prepared session with this link is shown to you.").waitFor({ timeout: 120000 }).catch(async (err) => {
    log(`   the unknown link did not answer: ${JSON.stringify(await unknown.evaluate(() => ({ search: location.search, tab: document.querySelector("[role=tab][aria-selected=true]")?.id ?? null, panel: document.querySelector("#tide-panel-new")?.innerText.slice(0, 200) ?? null, body: document.body.innerText.slice(0, 200) })))}`)
    await unknown.screenshot({ path: `${S}/${engine}-${label}-7-not-shown-FAILED.png` })
    throw err
  })
  check("an unknown link says so and fills nothing", await unknown.locator("[data-tide-new-from]").count() === 0)
  await unknown.locator(".tide-new__waiting").waitFor({ timeout: 60000 })
  const tops = await unknown.evaluate(() => [document.querySelector("[data-tide-new-outcome]").getBoundingClientRect().bottom, document.querySelector(".tide-new__waiting").getBoundingClientRect().top])
  check("the link's outcome is its own block above the records that wait (U1)", tops[0] <= tops[1], tops.map(Math.round).join(" < "))
  await unknown.screenshot({ path: `${S}/${engine}-${label}-7-not-shown.png` })
  await unknown.close()

  check("nothing was written", writes.length === 0, writes.join(" | "))
  await ctx.close()
}

async function signedOut() {
  const ctx = await context({ width: 400, height: 844 }, false)
  const p = await ctx.newPage()
  await p.goto(`${base}/tide?view=new&prepared=${ID}`, { waitUntil: "domcontentloaded", timeout: 180000 })
  await p.waitForTimeout(6000)
  const text = await p.locator("body").innerText()
  log(`   signed out, the page says: ${text.replace(/\s+/g, " ").slice(0, 400)}`)
  check("signed out, nothing of the record is on the page", !/jerry|Read \/srv|Gérico/.test(text))
  await p.screenshot({ path: `${S}/${engine}-phone-8-signed-out.png` })
  await ctx.close()
}

async function writeWalk(label, viewport) {
  log(`-- ${label} ${viewport.width}x${viewport.height} (${engine}), temporary store`)
  const ctx = await context(viewport)
  const p = await ctx.newPage()
  const shot = (name) => p.screenshot({ path: `${S}/${engine}-${label}-${name}.png` })
  const { WITHDRAW, STARTED, START } = process.env

  if (label === "phone") {
    // Withdraw one, after reading what it does.
    await p.goto(`${base}/tide?view=new`, { waitUntil: "domcontentloaded", timeout: 180000 })
    const row = p.locator(".tide-new__pcard", { hasText: "t8-walk1022-to-withdraw" }).first()
    await row.waitFor({ timeout: 120000 })
    await row.locator(".tide-new__prow .tide-new__icon").click()
    await row.locator(".tide-new__act .tide-new__start").click()
    await row.waitFor({ state: "detached", timeout: 30000 })
    check("a withdrawn record leaves the list", true)
    await p.goto(`${base}/tide?view=new&prepared=${WITHDRAW}`, { waitUntil: "domcontentloaded", timeout: 180000 })
    await p.locator('[data-tide-new-outcome="gone"]').waitFor({ timeout: 120000 })
    const gone = (await p.locator("[data-tide-new-outcome]").innerText()).replace(/\s+/g, " ")
    check("its link names the session and who withdrew it (U1)", /The prepared session of this link, t8-walk1022-to-withdraw\S*, was withdrawn by Guillaume/.test(gone), gone)
    await shot("9-withdrawn")
    await p.goto(`${base}/tide?view=new&prepared=${STARTED}`, { waitUntil: "domcontentloaded", timeout: 180000 })
    await p.locator('[data-tide-new-outcome="gone"]').waitFor({ timeout: 120000 })
    const was = (await p.locator("[data-tide-new-outcome]").innerText()).replace(/\s+/g, " ")
    check("a started record's link names it and opens its pane (U1)", /The prepared session of this link, t8-walk1022-was-started, was started as t8-walk1022-was-started-2611142230 by Guillaume/.test(was) && await p.locator("[data-tide-new-outcome] .tide-new__open").count() === 1, was)
    const open = await p.locator("[data-tide-new-outcome] .tide-new__open").boundingBox()
    check("its link is one line at 400 px", open.height <= 36, `${Math.round(open.height)} px`)
    await shot("10-started")
  }

  if (label === "wide" && START) {
    // One real start, a shell alone, from the link. The session is killed by its exact name.
    await p.goto(`${base}/tide?view=new&prepared=${START}`, { waitUntil: "domcontentloaded", timeout: 180000 })
    await p.locator("[data-tide-new-from]").waitFor({ timeout: 120000 })
    await p.locator("[data-tide-new-plan] .tide-new__mono").first().waitFor({ timeout: 90000 })
    await p.waitForTimeout(800)
    const name = (await p.locator("[data-tide-new-plan] .tide-new__mono").first().innerText()).trim()
    check("the session to start is the walk's own", /^t8-walk1022-start-\d{10}$/.test(name), name)
    check("it is a shell alone", /a shell alone, no agent/.test(await p.locator("[data-tide-new-plan]").innerText()))
    await shot("11-before-start")
    if (/^t8-walk1022-start-\d{10}$/.test(name)) {
      await p.locator("[data-tide-new-form] .tide-new__start").click()
      await p.waitForURL(/mux=tmux/, { timeout: 60000 })
      check("Start arrives in the session's pane", params(p).session === name, JSON.stringify(params(p)))
      const has = () => { try { execFileSync("tmux", ["has-session", "-t", `=${name}`], { stdio: "ignore" }); return true } catch { return false } }
      check("the tmux session exists", has())
      const answer = await (await ctx.request.get(`${base}/api/tide/prepared/${START}`)).json()
      check("the record says it was started, by whom and as which session", answer.prepared?.state === "started" && answer.prepared?.started?.session === name && answer.prepared?.started?.by?.kind === "person", JSON.stringify(answer.prepared?.started))
      execFileSync("tmux", ["kill-session", "-t", `=${name}`])
      check("the walk's session is gone", !has())
    }
  }
  await ctx.close()
}

for (const [label, viewport] of SIZES) {
  if (mode === "read") await readWalk(label, viewport)
  else await writeWalk(label, viewport)
}
if (mode === "read") await signedOut()
log(`${failures} failed`)
await browser.close()
process.exit(failures ? 1 : 0)
