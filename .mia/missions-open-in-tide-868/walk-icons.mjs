// The redesign on :3335 (jgwill/Miadi#868): seats, glyphs, the unfold, the pill, full screen arrival.
// Signed in at /me with Guillaume's admin person token (EH_TOKEN, never printed). Presses no Resume.
import { chromium } from "@playwright/test"
import { readFileSync, writeFileSync } from "node:fs"
const base = process.argv[2] || "http://127.0.0.1:3335"
const out = new URL("./shots-icons/", import.meta.url).pathname
const token = readFileSync("/src/.env.miadi-260919", "utf8").match(/^EH_TOKEN=["']?([^"'\n]+)/m)?.[1]
const b = await chromium.launch()
const r = {}
async function person(width, height = 900) {
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  await p.goto(`${base}/me`, { waitUntil: "domcontentloaded", timeout: 120000 })
  await p.locator("input#token").fill(token)
  await p.getByRole("button", { name: "Sign in", exact: true }).click()
  await p.getByRole("button", { name: /^Signed in as/ }).waitFor({ timeout: 60000 })
  return { ctx, p }
}
for (const width of [1280, 400]) {
  const { ctx, p } = await person(width)
  const errors = []
  p.on("pageerror", (e) => errors.push(e.message))
  await p.goto(`${base}/missions`, { waitUntil: "domcontentloaded" })
  await p.waitForSelector("[data-open-in-tide]", { timeout: 60000 })
  r[`w${width}`] = {
    seats: await p.locator("[data-open-in-tide]").count(),
    live: await p.locator('[data-open-in-tide][data-live="true"]').count(),
    notLive: await p.locator('[data-open-in-tide][data-live="false"]').count(),
    textButtons: await p.locator("[data-open-in-tide] button").evaluateAll((bs) => bs.filter((b) => !b.querySelector("svg")).length),
    overflow: (await p.evaluate(() => document.documentElement.scrollWidth)) > width,
    errors,
  }
  await p.screenshot({ path: `${out}missions-${width}.png` })
  // the unfold: the first seat that does not run shows its plan; Resume is never pressed
  const idle = p.locator('[data-open-in-tide][data-live="false"]').first()
  if (await idle.count()) {
    await idle.scrollIntoViewIfNeeded()
    await idle.getByRole("button", { name: /Resume in tide/ }).click()
    await Promise.race([idle.locator("[data-open-plan]").waitFor({ timeout: 60000 }), idle.locator("[data-open-refused]").waitFor({ timeout: 60000 })]).catch(() => {})
    r[`w${width}`].unfold = (await idle.locator("[data-open-plan]").count()) ? "plan" : (await idle.locator("[data-open-refused]").count()) ? "refused" : "none"
    await idle.screenshot({ path: `${out}seat-unfold-${width}.png` })
  }
  {
    // the arrival and the pill at both widths: the phone takes its own path (the sheet), U40
    const running = p.locator('[data-open-in-tide][data-live="true"]').first()
    if (await running.count()) {
      await running.scrollIntoViewIfNeeded()
      await running.screenshot({ path: `${out}seat-live-${width}.png` })
      await running.getByRole("button", { name: /Open its pane in tide/ }).click()
      await p.waitForURL(/\/tide\?/, { timeout: 90000 })
      await p.locator(".tide-inspector__title").first().waitFor({ timeout: 120000 }).catch(() => {})
      r[`arrival${width}`] = { url: p.url().replace(base, ""), inspector: await p.locator(".tide-inspector__title").first().innerText().catch(() => null), full: await p.locator(".tide-detail.is-full, .is-full").count() }
      await p.waitForTimeout(1500)
      await p.screenshot({ path: `${out}tide-full-arrival-${width}.png` })
      const pill = p.getByRole("button", { name: "Missions of this session" })
      if (await pill.count()) {
        await pill.click()
        await p.waitForTimeout(400)
        r[`pill${width}`] = { items: await p.locator("[data-mission-link]").count() }
        await p.screenshot({ path: `${out}tide-pill-${width}.png` })
      }
    }
  }
  await ctx.close()
}
await b.close()
writeFileSync(new URL("./walk-icons-result.json", import.meta.url), JSON.stringify(r, null, 2))
console.log(JSON.stringify(r, null, 2))
