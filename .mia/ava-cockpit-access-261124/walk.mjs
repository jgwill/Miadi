// Does a person signed in by cookie alone reach a pane's screen and conversation in the cockpit?
// Signs in at /me as a browser does (no Authorization header afterwards), opens /tide, opens one
// pane and reports every /api/tide/* and /api/identity/* answer that was not 200.
// Run: TOKEN=<person token> [ENGINE=webkit] node .mia/ava-cockpit-access-261124/walk.mjs <out-dir> <base> [session]
import { chromium, webkit, devices } from "@playwright/test"
import { appendFileSync, mkdirSync } from "node:fs"
const [out, base = "http://127.0.0.1:3335", session = "episode-580-mia-companion"] = process.argv.slice(2)
const engine = process.env.ENGINE ?? "chromium"
mkdirSync(out, { recursive: true })
const tag = `${engine}-${new URL(base).host.replace(/[^a-z0-9]+/gi, "-")}`
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${out}/walk-${tag}.log`, line + "\n") }
const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()
const ctx = await browser.newContext(engine === "webkit" ? { ...devices["iPhone 14"] } : { viewport: { width: 400, height: 844 } })
const p = await ctx.newPage()
const seen = []
p.on("response", (r) => {
  const u = new URL(r.url())
  if (!u.pathname.startsWith("/api/")) return
  seen.push({ status: r.status(), path: u.pathname, cookie: Boolean(r.request().headers()["cookie"]?.includes("miadi_identity")) })
})
await p.goto(`${base}/me?next=%2F`, { waitUntil: "domcontentloaded", timeout: 120000 })
await p.locator("input#token").fill(process.env.TOKEN)
await p.locator("#main-content button[type=submit]").click()
await p.waitForURL((u) => new URL(u).pathname !== "/me", { timeout: 60000 }).catch(() => {})
log(`after sign-in the browser is at ${new URL(p.url()).pathname}${new URL(p.url()).search}`)
const cookies = await ctx.cookies()
const c = cookies.find((k) => k.name === "miadi_identity")
log(`cookie: ${c ? JSON.stringify({ domain: c.domain, path: c.path, secure: c.secure, sameSite: c.sameSite, httpOnly: c.httpOnly, expires: c.expires > 0 ? new Date(c.expires * 1000).toISOString().slice(0, 10) : "session" }) : "none"}`)
await p.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
await p.waitForTimeout(2500)
log(`/me opened directly shows the "came here from" card: ${await p.getByText("You came here from").count() > 0}`)
await p.goto(`${base}/me?next=%2F`, { waitUntil: "domcontentloaded", timeout: 120000 })
await p.waitForTimeout(2500)
log(`/me?next=/ opened while signed in shows the card: ${await p.getByText("You came here from").count() > 0}`)
await p.screenshot({ path: `${out}/me-next-${tag}.png` })
seen.length = 0
await p.goto(`${base}/tide`, { waitUntil: "domcontentloaded", timeout: 120000 })
await p.locator(".tide-find__input").waitFor({ timeout: 90000 })
await p.locator(".tide-find__input").fill(session)
await p.waitForTimeout(2000)
const card = p.getByText(session, { exact: false }).first()
await card.click({ timeout: 30000 })
await p.waitForTimeout(9000)
await p.screenshot({ path: `${out}/pane-${tag}.png` })
const bad = seen.filter((s) => s.status !== 200 && s.status !== 304)
const by = {}
for (const s of seen) { const k = `${s.status} ${s.path} cookie=${s.cookie}`; by[k] = (by[k] ?? 0) + 1 }
for (const [k, n] of Object.entries(by).sort()) log(`  ${n}x ${k}`)
log(`"Unauthorized" on the screen: ${await p.getByText("Unauthorized", { exact: true }).count()}`)
log(bad.length ? `NOT 200: ${bad.length}` : "every API answer was 200")
await browser.close()
