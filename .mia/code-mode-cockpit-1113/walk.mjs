// jgwill/Miadi#1113: a Code Mode session in the cockpit, at 1280 and 400 px. Read only: every
// request that is not a GET is held by the browser, so nothing is sent to a pane.
// Run: MIADI_PERSON_TOKEN=<token> node .mia/code-mode-cockpit-1113/walk.mjs <shots-dir> [base]
import { chromium } from "@playwright/test"
import { appendFileSync, mkdirSync } from "node:fs"

const [S, base = "http://127.0.0.1:3363"] = process.argv.slice(2)
mkdirSync(S, { recursive: true })
const SEAT = { session: "t8-ensure-codemode-session-observable-cockpit-2611280637", pane: "%258" }
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/walk.log`, line + "\n") }
const browser = await chromium.launch()
const href = `${base}/tide?${new URLSearchParams({ mux: "tmux", session: SEAT.session, pane: SEAT.pane })}`
for (const [label, viewport] of [["wide", { width: 1280, height: 860 }], ["phone", { width: 400, height: 860 }]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const signed = await ctx.request.post(`${base}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  log(`-- ${label} sign-in ${signed.status()}`)
  await ctx.route("**/*", (route) => {
    const req = route.request()
    if (req.method() === "GET" || req.url().includes("/api/identity/login")) return route.fallback()
    log(`HELD ${req.method()} ${req.url()}`)
    return route.fulfill({ status: 204, body: "" })
  })
  const p = await ctx.newPage()
  for (let i = 0; i < 3; i++) {
    const ok = await p.goto(href, { waitUntil: "domcontentloaded", timeout: 180000 }).then(() => true).catch(() => false)
    if (ok && await p.locator(".tide-scrollback--dialogue").waitFor({ timeout: 120000 }).then(() => true).catch(() => false)) break
    log(`   not up on load ${i + 1}`)
  }
  await p.waitForTimeout(1500)
  const lines = await p.locator(".tide-dlg__tools").allInnerTexts()
  log(`script lines: ${lines.filter((t) => /REPL #\d+/.test(t)).length} · first: ${(lines.find((t) => /REPL #/.test(t)) ?? "none").replace(/\s+/g, " ").slice(0, 140)}`)
  log(`frame: ${await p.locator(".tide-frame").innerText().catch(() => "none")}`.replace(/\s+/g, " ").slice(0, 220))
  log(`overflow: ${await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)}`)
  await p.screenshot({ path: `${S}/${label}-1-dialogue.png` })
  // A search stands on a group of scripts: each script's line, then its own calls (critic U3).
  await p.getByPlaceholder(/Find in the conversation/).fill("Fix critic findings")
  await p.waitForTimeout(1500)
  await p.locator('[data-hit="current"]').first().evaluate((el) => el.scrollIntoView({ block: "center" })).catch(() => {})
  await p.waitForTimeout(500)
  log(`search: ${await p.locator('[data-hit="current"] .tide-dlg__script-call').count()} call lines open under the current entry`)
  await p.screenshot({ path: `${S}/${label}-3-search.png` })
  await p.getByPlaceholder(/Find in the conversation/).fill("")
  await p.waitForTimeout(500)
  await p.getByRole("button", { name: "View and copy" }).click()
  await p.waitForTimeout(300)
  await p.getByText(/tool inputs and results: hidden/).click()
  await p.waitForResponse((r) => r.url().includes("/api/tide/transcript") && r.url().includes("verbatim=1"), { timeout: 120000 }).catch(() => null)
  await p.locator(".tide-dlg__call").first().waitFor({ state: "attached", timeout: 120000 }).catch(() => {})
  await p.waitForTimeout(1500)
  // The menu closes on a press outside it.
  await p.locator(".tide-frame").click({ position: { x: 4, y: 4 } }).catch(() => {})
  await p.waitForTimeout(400)
  log(`menu still open: ${await p.getByText("tool inputs and results: shown").isVisible().catch(() => false)}`)
  // A script that ended, with its calls under its head, in view.
  const ended = p.locator(".tide-dlg__call:has(.tide-dlg__tool-line):not(:has([data-pending]))")
  const n = await ended.count()
  if (n > 1) await ended.nth(n - 2).evaluate((el) => el.scrollIntoView({ block: "nearest" }))
  await p.waitForTimeout(600)
  const callLines = await p.locator(".tide-dlg__call .tide-dlg__tool-line").count()
  log(`verbatim: ${await p.locator(".tide-dlg__call").count()} calls shown, ${callLines} script call lines`)
  log(`overflow verbatim: ${await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)}`)
  await p.screenshot({ path: `${S}/${label}-2-verbatim.png` })
  await ctx.close()
}
await browser.close()
