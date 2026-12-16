// jgwill/Miadi#1301: the account chosen above the teams, followed into the form and the plan, at
// 1280 and 400 px. It starts nothing: a POST that carries `run` is held by the browser.
// Run: MIADI_PERSON_TOKEN=<token> node .mia/account-choice-1301/walk.mjs <shots-dir> [base] [account] [team]
import { chromium } from "@playwright/test"
import { appendFileSync, mkdirSync } from "node:fs"

const [S, base = "http://127.0.0.1:3363", ACCOUNT = "jgi@gaia", TEAM = "T8"] = process.argv.slice(2)
mkdirSync(S, { recursive: true })
const log = (...a) => { const line = a.join(" "); console.log(line); appendFileSync(`${S}/walk.log`, line + "\n") }
const browser = await chromium.launch()
const over = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
for (const [label, viewport] of [["wide", { width: 1280, height: 1000 }], ["phone", { width: 400, height: 860 }]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: label === "phone" })
  const signed = await ctx.request.post(`${base}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
  log(`-- ${label} sign-in ${signed.status()}`)
  await ctx.route("**/api/tide/**", (route) => {
    const req = route.request()
    if (req.method() === "GET" || (req.url().endsWith("/api/tide/teams/sessions") && !/"run":true/.test(req.postData() ?? ""))) return route.fallback()
    log(`HELD ${req.method()} ${req.url()}`)
    return route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"held by the walk"}' })
  })
  const p = await ctx.newPage()
  await p.goto(`${base}/tide?view=new`, { waitUntil: "domcontentloaded", timeout: 180000 })
  const panel = p.locator("#tide-panel-new")
  await panel.getByRole("button", { name: new RegExp(`Choose ${TEAM} `) }).waitFor({ timeout: 120000 })
  await p.waitForTimeout(800)
  const choices = await p.evaluate(async () => (await fetch("/api/tide/teams/sessions")).json())
  log("accounts:", JSON.stringify(choices.accounts), "own:", JSON.stringify(choices.own_accounts))
  const shot = async (name, full = true) => { log(`overflow ${name}: ${await over(p)}`); await p.screenshot({ path: `${S}/${label}-${name}.png`, fullPage: full }) }
  const ask = panel.locator(".tide-new__ask").last()
  log("ask, none chosen:", await ask.innerText())
  await shot("1-choice")
  await panel.getByRole("button", { name: `A new session in your account ${ACCOUNT}` }).click()
  await p.waitForTimeout(700)
  log("ask, chosen:", await ask.innerText(), "· rows open:", await panel.locator("[data-tide-own-start]").count())
  await shot("2-chosen")
  await panel.getByRole("button", { name: new RegExp(`Choose ${TEAM} `) }).click()
  const field = panel.locator("#tide-new-account")
  await field.waitFor()
  log("form account:", await field.inputValue(), "· offered:", JSON.stringify(await field.locator("option").allInnerTexts()))
  await panel.locator("#tide-new-name").fill(`${TEAM.toLowerCase()}-walk-account`)
  await panel.locator("[data-tide-new-account]").waitFor({ timeout: 60000 })
  await p.waitForTimeout(600)
  const plan = async () => (await panel.locator("[data-tide-new-plan]").innerText()).replace(/\s+/g, " ")
  log("plan:", await plan())
  await shot("3-form")
  await panel.locator(".tide-new__plan").evaluate((el) => el.scrollIntoView({ block: "center" }))
  await p.waitForTimeout(300)
  await shot("4-plan", false)
  await field.selectOption({ index: 0 })
  await p.waitForTimeout(1800)
  log("default chosen, plan:", await plan())
  await shot("5-default")
  await ctx.close()
}
await browser.close()
