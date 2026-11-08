// Resume the throwaway session as a signed-in person, through the page's own door, and let the
// page navigate (router.push) to the cockpit: the client-side path the review's F2 named.
import { chromium } from "@playwright/test"
import { readFileSync } from "node:fs"
const base = "http://127.0.0.1:3335"
const personToken = readFileSync("/src/.env.miadi-260919", "utf8").match(/^EH_TOKEN=["']?([^"'\n]+)/m)?.[1]
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } })
const page = await ctx.newPage()
await page.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
await page.locator("input#token").fill(personToken)
await page.getByRole("button", { name: "Sign in", exact: true }).click()
await page.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
// Visit the cockpit first so its inventory is cached before the pane exists (the F2/F4 scenario).
await page.goto(`${base}/tide`, { waitUntil: "domcontentloaded" })
await page.waitForTimeout(15000)
// A page that draws OpenInTide for the throwaway session: /missions does not list it, so mount the
// component's own fetch sequence from the browser, then follow the URL it builds with router-less nav.
const r = await page.evaluate(async () => {
  const ask = (run, expect) => fetch("/api/tide/agents/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: "812e0abf", run, ...(expect ? { expect } : {}) }) }).then(async (x) => ({ status: x.status, body: await x.json() }))
  const plan = await ask(false)
  const stale = await ask(true, "0000000000000000")
  const ran = await ask(true, plan.body.plan.fingerprint)
  return { plan: plan.body.plan.state, fingerprint: plan.body.plan.fingerprint, staleStatus: stale.status, staleChanged: stale.body.plan?.changed, ranStatus: ran.status, executed: ran.body.plan?.executed, pane: ran.body.plan?.pane_id, tmux: ran.body.plan?.tmux_session }
})
const started = Date.now()
const q = new URLSearchParams({ mux: "tmux", session: r.tmux, pane: r.pane, fresh: "1" })
await page.goto(`${base}/tide?${q}`, { waitUntil: "domcontentloaded" })
await page.locator(".tide-inspector__title").first().waitFor({ timeout: 180000 }).catch(() => {})
r.inspector = await page.locator(".tide-inspector__title").first().innerText().catch(() => null)
r.inspectorAfterMs = Date.now() - started
r.miss = await page.getByText("That pane is not here").count()
r.urlAfter = page.url().replace(base, "")
await page.screenshot({ path: "/a/src/Miadi-18/.mia/missions-open-in-tide-868/shots/tide-fresh-resume.png" })
console.log(JSON.stringify(r, null, 1))
await b.close()
