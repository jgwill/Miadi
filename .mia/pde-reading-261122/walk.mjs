// Walk /pde/<uuid> on :3335 (dev), signed in with MIADI_PERSON_TOKEN, at 1280 and 400, dark and
// light. Read only: every non-GET request but the sign-in is refused here. jgwill/Miadi#1081.
import { chromium } from "@playwright/test"
import { appendFileSync, mkdirSync } from "node:fs"
const BASE = process.env.BASE || "http://127.0.0.1:3335"
const UUID = process.env.PDE || "53973b5a-682b-43e5-8ed9-6a243289bb33"
const OUT = new URL(process.env.OUT || "./shots/", import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const LOG = `${OUT}walk.log`
const log = (s) => appendFileSync(LOG, `${new Date().toISOString()} ${s}\n`)
const browser = await chromium.launch({ channel: "chrome" })

async function open(page, url) {
  for (let i = 0; i < 4; i++) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 240000 })
      await page.waitForSelector(".pde-wheel", { timeout: 180000 })
      await page.waitForFunction(() => [...document.querySelectorAll(".pde-dir")].some((b) => Object.keys(b).some((k) => k.startsWith("__reactProps"))), null, { timeout: 90000 })
      await page.waitForTimeout(1000)
      return true
    } catch (e) { log(`retry ${i + 1} ${url}: ${String(e).split("\n")[0]}`) }
  }
  return false
}

for (const theme of (process.env.THEMES || "dark,light").split(",")) {
  for (const width of (process.env.WIDTHS || "1280,400").split(",").map(Number)) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1, colorScheme: theme })
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme)
    const signed = await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
    log(`sign-in ${theme} ${width} ${signed.status()}`)
    await ctx.route("**/*", (route) => {
      const req = route.request()
      if (req.method() === "GET" || req.url().includes("/api/identity/login")) return route.fallback()
      log(`HELD ${req.method()} ${req.url()}`)
      return route.fulfill({ status: 204, body: "" })
    })
    const page = await ctx.newPage()
    page.on("pageerror", (e) => log(`pageerror ${e.message}`))
    page.on("console", (m) => { if (m.type() === "error") log(`console ${m.text().slice(0, 300)}`) })
    if (!(await open(page, `${BASE}/pde/${UUID}`))) { log(`FAILED to open ${theme} ${width}`); await ctx.close(); continue }
    // The Next dev indicator is not part of the page; hide it so every line of the shot can be read.
    await page.addStyleTag({ content: "nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; }" })

    const m = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      height: document.documentElement.scrollHeight,
      dark: document.documentElement.classList.contains("dark"),
      pressed: [...document.querySelectorAll(".pde-dir")].map((b) => `${b.className.match(/pde-dir--(\w+)/)?.[1]}:${b.getAttribute("aria-checked")}`),
      questions: document.querySelectorAll(".pde-question").length,
      actions: document.querySelectorAll(".pde-action").length,
      smallTargets: [...document.querySelectorAll(".pde-dir, a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.width < 34 || r.height < 34) }).map((el) => el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 30)),
    }))
    log(`${theme} ${width}: ${JSON.stringify(m)}`)
    await page.screenshot({ path: `${OUT}${theme}-${width}-top.png` })
    await page.screenshot({ path: `${OUT}${theme}-${width}-full.png`, fullPage: true })
    await page.locator(".pde-wheel-card").screenshot({ path: `${OUT}${theme}-${width}-wheel-east.png` })
    // The lower cards, as sections a reader can see (critic pass 2 asked for them).
    await page.locator("section.pde-card", { hasText: "Settled from evidence" }).screenshot({ path: `${OUT}${theme}-${width}-settled.png` })
    await page.locator(".pde-actions").screenshot({ path: `${OUT}${theme}-${width}-actions.png` })
    await page.locator("section.pde-card", { hasText: "What the work needs" }).screenshot({ path: `${OUT}${theme}-${width}-needs.png` })
    const cut = await page.evaluate(() => [...document.querySelectorAll(".pde-chip__cut")].filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent?.slice(-24)))
    log(`${theme} ${width}: chips cut ${cut.length} ${JSON.stringify(cut.slice(0, 3))}`)

    // Keyboard: the arrows move to the side drawn (Up north, Left west, Down south), Home back east.
    await page.locator(".pde-dir--east").focus()
    const keys = []
    for (const k of ["ArrowUp", "ArrowLeft", "ArrowDown", "Home"]) {
      await page.keyboard.press(k)
      await page.waitForTimeout(250)
      keys.push(k + "->" + (await page.evaluate(() => document.activeElement?.className.match(/pde-dir--(\w+)/)?.[1] + ":" + document.activeElement?.getAttribute("aria-checked"))))
    }
    log(`${theme} ${width}: keys ${keys.join(" ")}`)
    const links = await page.evaluate(() => ({ evidenceLinks: document.querySelectorAll(".pde-evidence a").length, answer: document.querySelector(".pde-row-link")?.getAttribute("href") }))
    log(`${theme} ${width}: ${JSON.stringify(links)}`)

    await page.locator(".pde-dir--west").click()
    await page.waitForTimeout(400)
    await page.locator(".pde-wheel-card").screenshot({ path: `${OUT}${theme}-${width}-wheel-west.png` })
    await ctx.close()
  }
}
await browser.close()
log("done")
