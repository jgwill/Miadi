// jgwill/Miadi#838: on a phone, typing to an agent leaves the conversation in view.
// Measures the sheet at 390x844, then focuses the composer and shrinks the window to the
// height the keyboard leaves (410px, an iPhone with Safari's address bar on top), and
// reports what the conversation keeps. Chromium gets (pointer: coarse) over CDP; WebKit
// (ENGINE=webkit, under xvfb-run) runs as an iPhone. It types into the box but never sends.
// Run: TOKEN=<token> PANE=%NN [ENGINE=webkit] node .mia/tide-phone-838/typing.mjs <out-dir> <label> [base]
import { chromium, webkit, devices } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, label, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const engine = process.env.ENGINE ?? "chromium"
const tag = `${engine}-${label}`
const log = (...a) => { const line = [tag, ...a].join(" "); console.log(line); appendFileSync(`${S}/typing.log`, line + "\n") }
const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()
const ctxOptions = engine === "webkit"
  ? { ...devices["iPhone 14"], viewport: { width: 390, height: 844 } }
  : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }
const ctx = await browser.newContext(ctxOptions)
const signin = await ctx.newPage()
await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
await signin.locator("input#token").fill(process.env.TOKEN)
await signin.getByRole("button", { name: "Sign in", exact: true }).click()
await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
await signin.close()
const p = await ctx.newPage()
if (engine === "chromium") {
  const cdp = await ctx.newCDPSession(p)
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] })
}
await p.goto(`${base}/tide?mux=tmux&pane=${encodeURIComponent(process.env.PANE)}`, { waitUntil: "domcontentloaded", timeout: 120000 })
await p.locator(".tide-conv .tide-scrollback").waitFor({ timeout: 90000 })
await p.waitForTimeout(4000)

const parts = () => p.evaluate(() => {
  const h = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && r.height ? Math.round(r.height) : 0 }
  const sheet = h(".tide-detail")
  const conv = h(".tide-conv .tide-scrollback")
  const comp = document.querySelector(".tide-composer")?.getBoundingClientRect()
  return {
    sheet, handle: h(".tide-sheet-handle"), head: h(".tide-inspector__head"), viewrow: h(".tide-viewrow"),
    conversation: conv, composer: comp ? Math.round(comp.height) : 0,
    composerBottomGap: comp ? Math.round(window.innerHeight - comp.bottom) : null,
    conversationShare: sheet ? Math.round((conv / sheet) * 100) : 0,
    keyboardFlag: document.documentElement.hasAttribute("data-tide-keyboard"),
  }
})
log("resting", JSON.stringify(await parts()))
await p.screenshot({ path: `${S}/${tag}-1-resting.png` })

await p.locator(".tide-steer-input").focus()
await p.locator(".tide-steer-input").fill("I am dictating a message to the agent while I read what it said")
await p.setViewportSize({ width: 390, height: 410 })
await p.waitForTimeout(800)
const typing = await parts()
log("typing", JSON.stringify(typing))
log("conversation keeps >= 45% while typing:", typing.conversationShare >= 45)
const top0 = await p.evaluate(() => document.querySelector(".tide-conv .tide-scrollback")?.scrollTop ?? -1)
await p.evaluate(() => document.querySelector(".tide-conv .tide-scrollback")?.scrollBy(0, -200))
await p.waitForTimeout(300)
const top1 = await p.evaluate(() => document.querySelector(".tide-conv .tide-scrollback")?.scrollTop ?? -1)
log("conversation scrolls while typing:", top0 !== top1, `(${Math.round(top0)} → ${Math.round(top1)})`,
  "| field still focused:", await p.evaluate(() => document.activeElement?.classList.contains("tide-steer-input") ?? false))
await p.screenshot({ path: `${S}/${tag}-2-typing.png` })
// The text box: one line empty, three at most however long the message (second pass).
const box = () => p.evaluate(() => {
  const t = document.querySelector(".tide-steer-input")
  return t ? { h: Math.round(t.getBoundingClientRect().height), scrolls: getComputedStyle(t).overflowY } : null
})
await p.locator(".tide-steer-input").fill("")
const empty = await box()
await p.locator(".tide-steer-input").fill("line one of a long dictated message to the agent ".repeat(8))
await p.waitForTimeout(200)
const long = await box()
log("text box empty:", JSON.stringify(empty), "| long:", JSON.stringify(long), "| one line empty, at most three:", (empty?.h ?? 99) <= 46 && (long?.h ?? 999) <= 92 && long?.scrolls === "auto")
await p.screenshot({ path: `${S}/${tag}-3-long-text.png` })
await p.locator(".tide-steer-input").fill("")
await browser.close()
