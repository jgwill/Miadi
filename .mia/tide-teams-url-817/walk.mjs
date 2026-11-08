// jgwill/Miadi#817: a bookmark comes back to the view (full=1, annotate=1&part=n), the bar names
// the session's team, and the header offers a session on a team. Measured on the live :3335.
// The session it opens is a throwaway on T1, made with `mct new`, killed by the caller.
// Run: TOKEN=<person token> SESSION=<tmux session> PANE=%NN [ENGINE=webkit] node walk.mjs <shots-dir> [base]
import { chromium, webkit } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const engine = process.env.ENGINE ?? "chromium"
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/walk-${engine}.log`, line + "\n") }
const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()
let failures = 0
const check = (name, ok, detail = "") => { if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`) }
const params = (p) => Object.fromEntries(new URL(p.url()).searchParams)
const link = (extra) => `${base}/tide?mux=tmux&session=${encodeURIComponent(process.env.SESSION)}&pane=${encodeURIComponent(process.env.PANE)}${extra}`

async function signedIn(viewport) {
  const ctx = await browser.newContext({ viewport })
  const signin = await ctx.newPage()
  await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await signin.locator("input#token").fill(process.env.TOKEN)
  await signin.getByRole("button", { name: "Sign in", exact: true }).click()
  await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await signin.close()
  await ctx.setExtraHTTPHeaders({ authorization: `Bearer ${process.env.TOKEN}` })
  return ctx
}

const ctx = await signedIn({ width: 1440, height: 900 })
const p = await ctx.newPage()

// 1. full=1 comes back in full screen, and stays in the URL.
await p.goto(link("&full=1"), { waitUntil: "domcontentloaded", timeout: 120000 })
await p.locator(".tide-inspector").waitFor({ timeout: 90000 })
await p.waitForTimeout(3000)
check("full=1 opens the pane in full screen", await p.locator(".tide-inspector.is-full").count() === 1)
check("full=1 stays in the URL", params(p).full === "1", p.url())
const badge = (await p.locator("[aria-label='Team of this session']").innerText()).trim()
check("the bar names the team", /T1\s*·\s*Session continuity/.test(badge), JSON.stringify(badge))
await p.screenshot({ path: `${S}/${engine}-1-full.png` })

// 2. The team badge: leads, another session's command, the guide.
await p.locator("[aria-label='Team of this session']").click()
const menu = await p.locator("[data-tide-team-menu]").innerText()
check("the team menu says who leads it", /Led by William/.test(menu))
check("the team menu offers another session on the team", menu.includes("mct new T1 t1-"))
check("the team menu links the guide", await p.locator("[data-tide-team-menu] a[href='/docs/miadi-agent/teams#T1']").count() === 1)
await p.screenshot({ path: `${S}/${engine}-2-team-menu.png` })
await p.keyboard.press("Escape")

// 3. Leaving full screen takes full=1 out of the URL.
await p.keyboard.press("Escape")
await p.waitForTimeout(800)
check("leaving full screen clears full", !("full" in params(p)) && params(p).pane === process.env.PANE, p.url())

// 4. annotate=1&part=1 comes back annotating, part 1 selected and in view.
await p.goto(link("&annotate=1&part=1"), { waitUntil: "domcontentloaded", timeout: 120000 })
await p.locator(".tide-inspector").waitFor({ timeout: 90000 })
await p.locator("[data-annotate-block='1']").waitFor({ timeout: 60000 })
await p.waitForTimeout(1500)
check("annotate=1 opens annotating in full screen", await p.locator(".tide-inspector.is-full .tide-annotate-wrap:not([hidden])").count() === 1)
check("part=1 is selected", (await p.locator("[data-annotate-block='1']").getAttribute("aria-pressed")) === "true")
check("annotate and part stay in the URL", params(p).annotate === "1" && params(p).part === "1", p.url())
await p.screenshot({ path: `${S}/${engine}-3-annotate-part1.png` })

// 5. Tapping another part moves the bookmark.
await p.locator("[data-annotate-block='2']").click()
await p.waitForTimeout(800)
check("tapping part 2 writes part=2", params(p).part === "2", p.url())

// 6. A reload comes back to part 2.
await p.reload({ waitUntil: "domcontentloaded" })
await p.locator("[data-annotate-block='2']").waitFor({ timeout: 90000 })
await p.waitForTimeout(1500)
check("a reload comes back to part 2", (await p.locator("[data-annotate-block='2']").getAttribute("aria-pressed")) === "true" && params(p).part === "2", p.url())

// 7. Back to the conversation: full screen stays, annotate and part leave the URL.
await p.getByRole("button", { name: "← conversation" }).click()
await p.waitForTimeout(800)
const after = params(p)
check("back to the conversation keeps full screen only", after.full === "1" && !("annotate" in after) && !("part" in after), p.url())

// 8. Closing the pane leaves no view in the URL.
await p.locator("[aria-label='Close this pane']").click()
await p.waitForTimeout(800)
const closed = params(p)
check("closing the pane clears the view", !("full" in closed) && !("annotate" in closed) && !("pane" in closed), p.url())

// 9. The header's helper copies each team's command and links the guide.
await p.locator(".tide-head__start").click()
const start = await p.locator("[data-tide-team-start]").innerText()
check("the header offers a session on each team", ["T1", "T2", "T3", "T7"].every((t) => start.includes(`mct new ${t} ${t.toLowerCase()}-`)))
check("the header links the guide", await p.locator("[data-tide-team-start] a[href='/docs/miadi-agent/teams']").count() === 1)
await p.screenshot({ path: `${S}/${engine}-4-header-start.png` })

// 10. The guide reads the teams live.
await p.goto(`${base}/docs/miadi-agent/teams`, { waitUntil: "domcontentloaded", timeout: 120000 })
const cards = await Promise.all(["T1", "T2", "T3", "T4", "T5", "T6", "T7"].map((t) => p.locator(`[id='${t}']`).count()))
check("the guide lists every team", cards.every((n) => n === 1), JSON.stringify(cards))
const guide = await p.locator("main").innerText()
check("the guide says how to start for the road, from a mission, and what mct list does", ["--remote", "--mission", "--authorized-by", "mct list", "mctgo"].every((w) => guide.includes(w)))
await p.screenshot({ path: `${S}/${engine}-5-guide.png`, fullPage: true })

// 11. A phone keeps the team's id alone on the bar, and the header's helper as one glyph.
const phone = await signedIn({ width: 390, height: 844 })
const q = await phone.newPage()
await q.goto(link(""), { waitUntil: "domcontentloaded", timeout: 120000 })
await q.locator(".tide-inspector").waitFor({ timeout: 90000 })
await q.waitForTimeout(3000)
const phoneBadge = (await q.locator("[aria-label='Team of this session']").innerText()).trim()
check("a phone shows the team's id alone", phoneBadge === "T1", JSON.stringify(phoneBadge))
await q.screenshot({ path: `${S}/${engine}-6-phone.png` })

await browser.close()
log(`${failures} failed`)
process.exit(failures ? 1 : 0)
