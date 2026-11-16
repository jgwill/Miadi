import { chromium } from "@playwright/test"
const BASE = "http://127.0.0.1:3392"
const REVIEW = "https://miadi-review-service.vercel.app/review/575d122d-ccd9-4f28-b42c-3646ec2e9e04"
const browser = await chromium.launch({ channel: "chrome" })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
await ctx.request.post(`${BASE}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
const page = await ctx.newPage()
await page.goto(`${BASE}/chronicle/120?review=${encodeURIComponent(REVIEW)}`, { waitUntil: "domcontentloaded", timeout: 240000 })
await page.locator("#reviews form").waitFor({ timeout: 240000 })
for (const t of [0, 300, 1000, 3000, 6000]) {
  await page.waitForTimeout(t)
  console.log(t, await page.evaluate(() => {
    const f = document.querySelector("#reviews form")
    let el = f.parentElement, scroller = null
    while (el) { const s = getComputedStyle(el); if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight) { scroller = `${el.tagName}.${el.className}`.slice(0, 80); break } el = el.parentElement }
    return { scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, formTop: Math.round(f.getBoundingClientRect().top), scroller, anchor: getComputedStyle(document.documentElement).overflowAnchor }
  }))
}
await browser.close()
