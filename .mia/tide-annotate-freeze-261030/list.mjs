// The pane list on an iPhone jumped back to the top while Guillaume dragged it, for
// 15-20s after opening /tide (2026-10-30). Opens /tide in WebKit as an iPhone 14, scrolls
// the list by small steps as a drag would, and logs every 250ms: the scroller's top, the
// header's condensed flag and height, main-thread stalls, and the page's height.
// Run: TOKEN=<token> xvfb-run -a node .mia/tide-annotate-freeze-261030/list.mjs <out-dir> <label> [base]
import { webkit, devices } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, label, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const log = (...a) => { const line = [label, ...a].join(" "); console.log(line); appendFileSync(`${S}/list.log`, line + "\n") }
const browser = await webkit.launch({ headless: false })
const ctx = await browser.newContext({ ...devices["iPhone 14"], viewport: { width: 390, height: 664 } })
await ctx.addInitScript(() => {
  const w = window
  w.__stalls = []; w.__flips = 0
  let last = performance.now()
  setInterval(() => { const now = performance.now(); if (now - last > 300) w.__stalls.push(Math.round(now - last - 100)); last = now }, 100)
})
const signin = await ctx.newPage()
await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
await signin.locator("input#token").fill(process.env.TOKEN)
await signin.getByRole("button", { name: "Sign in", exact: true }).click()
await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
await signin.close()
const p = await ctx.newPage()
p.on("pageerror", (e) => log("pageerror", e.message))
const t0 = Date.now()
await p.goto(`${base}/tide`, { waitUntil: "domcontentloaded", timeout: 120000 })
const probe = () => p.evaluate(() => {
  const head = document.querySelector(".tide-head")
  const root = document.querySelector(".tide-root")
  let sc = root?.parentElement
  while (sc && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement
  const se = document.scrollingElement
  return {
    top: sc ? Math.round(sc.scrollTop) : null, docTop: Math.round(se.scrollTop),
    scrollH: sc ? sc.scrollHeight : se.scrollHeight,
    condensed: head?.classList.contains("is-condensed") ?? null, headH: head ? Math.round(head.getBoundingClientRect().height) : 0,
    cards: document.querySelectorAll(".tide-card, [data-pane-card], .pane-card").length,
    stalls: window.__stalls.splice(0),
  }
})
let prev = ""
for (let i = 0; i < 100; i++) {
  // Mobile WebKit has no wheel: scroll the document 15px a step, as a slow drag does.
  if (i >= 4 && i < 40) await p.evaluate(() => window.scrollBy(0, 15))
  await p.waitForTimeout(250)
  const s = await probe().catch((e) => ({ err: e.message }))
  const key = JSON.stringify({ ...s, stalls: undefined })
  if (key !== prev || (s.stalls && s.stalls.length)) log(`${Date.now() - t0}ms`, JSON.stringify(s))
  prev = key
}
await p.screenshot({ path: `${S}/${label}-list.png` })
await browser.close()
