// Walk of jgwill/Miadi#868 on :3335: /missions opens a session in /tide, and /tide links back.
// As a writer (MIADI_API_TOKEN_WRITER from .env, a Bearer header). Resumes only the throwaway
// session named by RESUME_SESSION (a headless call made for the walk), never a mission's own.
//   RESUME_SESSION=<id> node .mia/missions-open-in-tide-868/walk.mjs [base]
import { chromium } from "@playwright/test"
import { readFileSync, mkdirSync, writeFileSync } from "node:fs"

const base = process.argv[2] || "http://127.0.0.1:3335"
const here = new URL("./", import.meta.url).pathname
const out = `${here}shots/`
mkdirSync(out, { recursive: true })
const env = readFileSync("/a/src/Miadi-18/.env", "utf8")
const token = env.match(/^MIADI_API_TOKEN_WRITER=["']?([^"'\n]+)/m)?.[1]
if (!token) throw new Error("MIADI_API_TOKEN_WRITER missing from .env")
const result = {}
const b = await chromium.launch()
const ctxOf = (width) => b.newContext({ viewport: { width, height: 900 }, extraHTTPHeaders: { Authorization: `Bearer ${token}` } })
// The cockpit's door wants a signed-in person: sign in at /me with Guillaume's admin person token
// (EH_TOKEN in /src/.env.miadi-260919, never printed), in a context that carries no writer header,
// so the person path of the resume gate is the one walked.
const personToken = readFileSync("/src/.env.miadi-260919", "utf8").match(/^EH_TOKEN=["']?([^"'\n]+)/m)?.[1]
async function personContext(width) {
  if (!personToken) throw new Error("EH_TOKEN missing from /src/.env.miadi-260919")
  const ctx = await b.newContext({ viewport: { width, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await page.locator("input#token").fill(personToken)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await page.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await page.close()
  return ctx
}

// 1. the door: signed out it refuses; a running session answers its pane
{
  const anon = await b.newContext()
  result.signedOut = (await anon.request.post(`${base}/api/tide/agents/open`, { data: { session: "bcaea62d" } })).status()
  await anon.close()
  const ctx = await ctxOf(1280)
  const r = await ctx.request.post(`${base}/api/tide/agents/open`, { data: { session: "bcaea62d" } })
  const body = await r.json()
  result.running = { status: r.status(), state: body.plan?.state, tmux: body.plan?.tmux_session, pane: body.plan?.pane_id }
  result.badKey = (await ctx.request.post(`${base}/api/tide/agents/open`, { data: { session: "t8; ls" } })).status()
  await ctx.close()
}

// 2. /missions at two widths: every Claude session has "open in tide"; the first one opens
for (const width of [1280, 400]) {
  const ctx = await ctxOf(width)
  const p = await ctx.newPage()
  const errors = []
  p.on("pageerror", (e) => errors.push(e.message))
  await p.goto(`${base}/missions`, { waitUntil: "domcontentloaded" })
  await p.waitForSelector("[data-mission]", { timeout: 60000 })
  const doors = p.locator("[data-open-in-tide] button", { hasText: "open in tide" })
  result[`missions${width}`] = {
    missions: await p.locator("[data-mission]").count(),
    doors: await doors.count(),
    overflow: (await p.evaluate(() => document.documentElement.scrollWidth)) > width,
  }
  await p.screenshot({ path: `${out}missions-${width}.png`, fullPage: false })
  if (width === 1280 && (await doors.count())) {
    const first = p.locator("[data-open-in-tide]").first()
    const session = await first.getAttribute("data-open-in-tide")
    await doors.first().click()
    // it navigates (running), or shows the plan (resume) or a refusal: wait for any of the three
    const outcome = await Promise.race([
      p.waitForURL(/\/tide\?/, { timeout: 90000 }).then(() => "navigated"),
      first.locator("[data-open-plan]").waitFor({ timeout: 90000 }).then(() => "plan"),
      first.locator("[data-open-refused]").waitFor({ timeout: 90000 }).then(() => "refused"),
    ]).catch((e) => `none: ${e.message.split("\n")[0]}`)
    result.firstDoor = { session, outcome, url: p.url() }
    await p.screenshot({ path: `${out}first-door-${outcome.split(":")[0]}.png` })
  }
  result[`errors${width}`] = errors
  await ctx.close()
}

// 3. /tide at a session that works on a mission: the bar's pill lists it and links back
{
  const ctx = await personContext(1280)
  const listing = await (await ctx.request.get(`${base}/api/missions`)).json()
  const live = new Set((await (await ctx.request.get(`${base}/api/tide/terminals`)).json()).map((t) => t.session_name))
  const named = listing.missions.flatMap((m) => m.sessions.map((s) => ({ m, s }))).find(({ s }) => s.tmux && live.has(s.tmux))
  result.pill = { candidate: named ? `${named.s.tmux} → ${named.m.id}` : null }
  if (named) {
    const p = await ctx.newPage()
    await p.goto(`${base}/tide?mux=tmux&session=${encodeURIComponent(named.s.tmux)}`, { waitUntil: "domcontentloaded" })
    const pill = p.getByRole("button", { name: "Missions of this session" })
    await pill.waitFor({ timeout: 120000 }).catch(() => {})
    result.pill.shown = await pill.count()
    if (result.pill.shown) {
      await pill.click()
      const links = p.locator("[data-mission-link]")
      result.pill.links = await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")))
      await p.screenshot({ path: `${out}tide-pill.png` })
      await links.first().click()
      await p.waitForURL(/\/missions\?mission=/, { timeout: 30000 })
      await p.waitForSelector("[data-mission]", { timeout: 60000 })
      result.pill.back = p.url().replace(base, "")
      result.pill.outlined = await p.locator(`[data-mission="${named.m.id}"]`).evaluate((el) => getComputedStyle(el.parentElement).outlineStyle)
      await p.screenshot({ path: `${out}missions-focused.png` })
    }
  }
  await ctx.close()
}

// 4. resume the throwaway session through the page's own door, then the cockpit opens its new pane
if (process.env.RESUME_SESSION) {
  const ctx = await personContext(1280)
  const p = await ctx.newPage()
  const r = await ctx.request.post(`${base}/api/tide/agents/open`, { data: { session: process.env.RESUME_SESSION } })
  const plan = (await r.json()).plan
  result.resumePlan = { status: r.status(), state: plan?.state, tmux: plan?.tmux_session, target: plan?.target, command: plan?.command?.join(" ") }
  const run = await ctx.request.post(`${base}/api/tide/agents/open`, { data: { session: process.env.RESUME_SESSION, run: true } })
  const ran = (await run.json()).plan
  result.resumed = { status: run.status(), executed: ran?.executed, pane: ran?.pane_id, tmux: ran?.tmux_session }
  if (ran?.pane_id) {
    const q = new URLSearchParams({ mux: "tmux", session: ran.tmux_session, pane: ran.pane_id, fresh: "1" })
    await p.goto(`${base}/tide?${q}`, { waitUntil: "domcontentloaded" })
    await p.locator(".tide-inspector__title").first().waitFor({ timeout: 120000 }).catch(() => {})
    result.resumed.inspector = await p.locator(".tide-inspector__title").first().innerText().catch(() => null)
    result.resumed.miss = await p.getByText("That pane is not here").count()
    result.resumed.urlAfter = p.url().replace(base, "")
    await p.screenshot({ path: `${out}tide-resumed.png` })
  }
  await ctx.close()
}

await b.close()
writeFileSync(`${here}walk-result.json`, JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
