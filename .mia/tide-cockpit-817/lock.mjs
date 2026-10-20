// jgwill/Miadi#817, second pass: dragging the agent's words scrolls them and nothing else,
// and the composer's controls stay where they are. Measured, not looked at.
// Chromium drags with raw touch events (CDP Input.dispatchTouchEvent: a finger down, twelve
// moves, up; Input.synthesizeScrollGesture scrolls nothing here, even on a plain page). WebKit
// (every iPhone browser) scrolls with the wheel, headed under xvfb-run.
// It types into the box but never sends, sets no team and makes no mark.
// Run: TOKEN=<writer token> PANE=%NN [ENGINE=webkit] node .mia/tide-cockpit-817/lock.mjs <shots-dir> [base]
import { chromium, webkit, devices } from "@playwright/test"
import { appendFileSync } from "node:fs"
const [S, base = "http://127.0.0.1:3335"] = process.argv.slice(2)
const engine = process.env.ENGINE ?? "chromium"
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/lock-${engine}.log`, line + "\n") }
const browser = engine === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch()

const rect = (p, sel) => p.evaluate((s) => {
  const r = document.querySelector(s)?.getBoundingClientRect()
  return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null
}, sel)
const scrollTop = (p, sel) => p.evaluate((s) => Math.round(document.querySelector(s)?.scrollTop ?? -1), sel)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

async function drag(p, sel, dy) {
  const r = await rect(p, sel)
  if (!r) return
  const x = r.x + r.w / 2, y = r.y + r.h / 2
  if (engine === "chromium" && p.__cdp) {
    const y0 = y - dy / 2, y1 = y + dy / 2
    await p.__cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] })
    for (let i = 1; i <= 12; i++) {
      await p.__cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 + ((y1 - y0) * i) / 12 }] })
      await new Promise((r) => setTimeout(r, 16))
    }
    await p.__cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
  } else if (engine === "webkit") {
    // Mobile WebKit takes neither a wheel nor a touch drag from Playwright: the scroll is
    // made by script, so this measures the layout around it, not the finger.
    await p.evaluate(([s, d]) => document.querySelector(s)?.scrollBy(0, -d), [sel, dy])
  } else {
    await p.mouse.move(x, y)
    await p.mouse.wheel(0, -dy)
  }
  await p.waitForTimeout(600)
}

async function run(label, ctxOptions) {
  const ctx = await browser.newContext(ctxOptions)
  const signin = await ctx.newPage()
  await signin.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await signin.locator("input#token").fill(process.env.TOKEN)
  await signin.getByRole("button", { name: "Sign in", exact: true }).click()
  await signin.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  await signin.close()
  await ctx.setExtraHTTPHeaders({ authorization: `Bearer ${process.env.TOKEN}` })
  const p = await ctx.newPage()
  if (engine === "chromium" && ctxOptions.hasTouch) p.__cdp = await ctx.newCDPSession(p)
  await p.goto(`${base}/tide?mux=tmux&pane=${encodeURIComponent(process.env.PANE)}`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator(".tide-conv .tide-scrollback").waitFor({ timeout: 90000 })
  await p.waitForTimeout(5000)
  const tag = `${engine}-${label}`
  const phone = (ctxOptions.viewport?.width ?? 1440) <= 760

  // 1. Drag the conversation: it scrolls, the composer and the sheet do not move.
  const comp0 = await rect(p, ".tide-composer")
  const head0 = await rect(p, ".tide-inspector__head")
  const top0 = await scrollTop(p, ".tide-conv .tide-scrollback")
  const sheet0 = phone ? await scrollTop(p, ".tide-detail") : null
  await drag(p, ".tide-conv .tide-scrollback", 320) // finger down the screen: toward older lines
  const top1 = await scrollTop(p, ".tide-conv .tide-scrollback")
  await drag(p, ".tide-conv .tide-scrollback", -320)
  const top2 = await scrollTop(p, ".tide-conv .tide-scrollback")
  log(tag, engine === "webkit" ? "conversation scrolled (by script):" : "conversation scrolled on drag:", top0 !== top1, `(${top0} → ${top1} → ${top2})`)
  log(tag, "composer did not move:", same(comp0, await rect(p, ".tide-composer")), "| bar did not move:", same(head0, await rect(p, ".tide-inspector__head")))
  if (phone) {
    log(tag, "sheet is not a scroller:", await p.evaluate(() => { const d = document.querySelector(".tide-detail"); return d ? d.scrollHeight <= d.clientHeight + 1 : null }),
      "| sheet scrollTop", sheet0, "→", await scrollTop(p, ".tide-detail"))
  }
  log(tag, "composer inside the viewport:", await p.evaluate(() => { const r = document.querySelector(".tide-composer")?.getBoundingClientRect(); return r ? r.top >= 0 && r.bottom <= window.innerHeight + 1 : null }))

  // 2. Typing does not move the buttons (clear is always there); nothing is sent.
  const send0 = await rect(p, ".tide-send")
  await p.locator(".tide-steer-input").fill("x")
  await p.waitForTimeout(200)
  log(tag, "send button stays while typing:", same(send0, await rect(p, ".tide-send")))
  await p.locator(".tide-steer-input").fill("")
  await p.screenshot({ path: `${S}/lock-${tag}-1-conversation.png` })

  // 3. Annotate opens full screen; the note box stays under the reply's parts.
  await p.getByRole("button", { name: /annotate/ }).click()
  await p.locator("[data-annotate-part]").first().waitFor({ timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(1200)
  log(tag, "annotate is full screen:", await p.locator(".tide-inspector.is-full").count() === 1)
  const note0 = await rect(p, ".annotate-composer")
  await drag(p, ".annotate-blocks", 200)
  log(tag, "annotate note box did not move:", same(note0, await rect(p, ".annotate-composer")), "| note box in view:",
    await p.evaluate(() => { const r = document.querySelector(".annotate-composer")?.getBoundingClientRect(); return r ? r.bottom <= window.innerHeight + 1 : null }))
  await p.screenshot({ path: `${S}/lock-${tag}-2-annotate.png` })
  await p.getByRole("button", { name: /conversation/ }).click()
  log(tag, "back from annotate restores the mode:", await p.locator(".tide-inspector.is-full").count() === 0)
  await ctx.close()
}

if (engine === "webkit") {
  await run("iphone", { ...devices["iPhone 14"] })
} else {
  await run("1440", { viewport: { width: 1440, height: 900 } })
  await run("390", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
}
await browser.close()
