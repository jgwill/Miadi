// The cockpit froze on Guillaume's iPhone while he marked a reply (2026-10-30, session
// t3-t5-connector-and-related-dev-review-2610301434, pane %120). Walks the same steps in
// WebKit as an iPhone 14: open annotate, tap parts, reply beside a part, type a note, mark.
// Writes are intercepted (mark, deliver), so his document gets no test marks. A heartbeat
// in the page records every main-thread stall over 200ms, and history writes are counted.
// Run: TOKEN=<token> PANE=%NN xvfb-run -a node .mia/tide-annotate-freeze-261030/walk.mjs <out-dir> <label> [base]
import { webkit, devices } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, label, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const log = (...a) => { const line = [label, ...a].join(" "); console.log(line); appendFileSync(`${S}/walk.log`, line + "\n") }
const browser = await webkit.launch({ headless: false })
const ctx = await browser.newContext({ ...devices["iPhone 14"], viewport: { width: 390, height: 664 } })
await ctx.addInitScript(() => {
  const w = window
  w.__stalls = []; w.__history = 0; w.__errors = []
  let last = performance.now()
  setInterval(() => { const now = performance.now(); if (now - last > 300) w.__stalls.push(Math.round(now - last - 100)); last = now }, 100)
  for (const k of ["replaceState", "pushState"]) {
    const orig = History.prototype[k]
    History.prototype[k] = function (...args) { w.__history++; return orig.apply(this, args) }
  }
  w.addEventListener("error", (e) => w.__errors.push(String(e.message)))
  w.addEventListener("unhandledrejection", (e) => w.__errors.push(String(e.reason)))
})
let fakeMarks = 0
await ctx.route("**/api/tide/annotate/mark", (route) => {
  fakeMarks++
  route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ count: 2 + fakeMarks, review: `probe review ${fakeMarks}`, stamped: 1 }) })
})
await ctx.route("**/api/tide/annotate/deliver", (route) => route.fulfill({ status: 500, body: "{}" }))
const signin = await ctx.newPage()
await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
await signin.locator("input#token").fill(process.env.TOKEN)
await signin.getByRole("button", { name: "Sign in", exact: true }).click()
await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
await signin.close()
const p = await ctx.newPage()
p.on("pageerror", (e) => log("pageerror", e.message))
p.on("console", (m) => { if (m.type() === "error") log("console.error", m.text().slice(0, 300)) })
const state = async (tag) => {
  const t0 = Date.now()
  const s = await p.evaluate(() => ({
    stalls: window.__stalls.splice(0), history: window.__history, errors: window.__errors.splice(0),
    blocks: document.querySelectorAll("[data-annotate-block]").length,
    // How much of the annotate area the reply's parts keep, and where the note box is.
    partsShare: (() => {
      const wrap = document.querySelector(".tide-annotate")?.getBoundingClientRect()
      const parts = document.querySelector("[data-annotate-blocks]")?.getBoundingClientRect()
      return wrap && parts && wrap.height ? Math.round((parts.height / wrap.height) * 100) : null
    })(),
    noteIn: document.querySelector("textarea.annotate-note")?.closest("[data-annotate-part]")?.getAttribute("data-annotate-part") ?? "bottom",
    deliverVisible: (() => {
      const b = document.querySelector("[data-annotate-action=deliver]")?.getBoundingClientRect()
      return b ? b.bottom <= window.innerHeight && b.height > 0 : false
    })(),
    marks: document.querySelectorAll(".annotate-thread-mark").length,
    nodes: document.getElementsByTagName("*").length,
  }))
  log(tag, `evalMs=${Date.now() - t0}`, JSON.stringify(s))
}
await p.goto(`${base}/tide?mux=tmux&pane=${encodeURIComponent(process.env.PANE)}&full=1&annotate=1`, { waitUntil: "domcontentloaded", timeout: 120000 })
await p.locator("[data-annotate-block]").first().waitFor({ timeout: 90000 })
await p.waitForTimeout(3000)
await state("opened")
await p.screenshot({ path: `${S}/${label}-1-opened.png` })
for (const i of [0, 1, 2, 3]) {
  await p.locator(`[data-annotate-block="${i}"]`).tap()
  await p.waitForTimeout(400)
}
await state("tapped 4 parts")
await p.locator(`[data-annotate-reply-block="2"]`).tap()
await p.waitForTimeout(500)
await state("reply beside #2")
await p.locator("textarea.annotate-note").pressSequentially("a probe note typed like a phone would, letter by letter", { delay: 30 })
await state("typed")
await p.screenshot({ path: `${S}/${label}-2-typed.png` })
await p.locator("[data-annotate-action=mark]").tap()
await p.waitForTimeout(2000)
await state("marked")
await p.screenshot({ path: `${S}/${label}-3-marked.png` })
for (const i of [4, 5, 6]) {
  const t = Date.now()
  await p.locator(`[data-annotate-block="${i}"]`).tap({ timeout: 15000 }).catch((e) => log("tap failed", i, e.message.split("\n")[0]))
  log(`tap #${i} took ${Date.now() - t}ms`)
}
await p.waitForTimeout(20000)
await state("idle 20s")
await p.screenshot({ path: `${S}/${label}-4-after.png` })
await browser.close()
