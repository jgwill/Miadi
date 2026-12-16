// jgwill/Miadi#1301, criterion 3: start a real session on a team in the account chosen above the
// teams, from the page, and follow where it lands. It starts one agent session, so it is run once
// by hand and the session is closed after.
// Run: MIADI_PERSON_TOKEN=<token> node .mia/account-choice-1301/start.mjs <shots-dir> <base> <account|-> <team> <name> <folder> <model> <prompt-file>
import { chromium } from "@playwright/test"
import { readFileSync, mkdirSync } from "node:fs"

const [S, base, ACCOUNT, TEAM, NAME, FOLDER, MODEL, PROMPT] = process.argv.slice(2)
mkdirSync(S, { recursive: true })
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1100 } })
const signed = await ctx.request.post(`${base}/api/identity/login`, { data: { token: process.env.MIADI_PERSON_TOKEN } })
console.log("sign-in", signed.status())
const p = await ctx.newPage()
await p.goto(`${base}/tide?view=new`, { waitUntil: "domcontentloaded", timeout: 180000 })
const panel = p.locator("#tide-panel-new")
await panel.getByRole("button", { name: new RegExp(`Choose ${TEAM} `) }).waitFor({ timeout: 120000 })
if (ACCOUNT !== "-") await panel.getByRole("button", { name: `A new session in your account ${ACCOUNT}` }).click()
await panel.getByRole("button", { name: new RegExp(`Choose ${TEAM} `) }).click()
await panel.locator("#tide-new-name").fill(NAME)
await panel.locator("#tide-new-folder").fill(FOLDER)
await panel.locator("#tide-new-model").selectOption(MODEL)
const remote = panel.getByRole("switch", { name: /^Remote Control/ })
if ((await remote.getAttribute("aria-checked")) === "true") await remote.click()
await panel.locator("#tide-new-prompt").fill(readFileSync(PROMPT, "utf8").trim())
await p.waitForTimeout(1200)
const startButton = panel.getByRole("button", { name: "Start this plan, then open its pane" })
await startButton.and(p.locator(":enabled")).waitFor({ timeout: 60000 })
console.log("form account:", await panel.locator("#tide-new-account").inputValue())
console.log("plan:", (await panel.locator("[data-tide-new-plan]").innerText()).replace(/\s+/g, " "))
await p.screenshot({ path: `${S}/start-1-plan.png`, fullPage: true })
const at = Date.now()
const answered = p.waitForResponse((r) => r.request().method() === "POST" && /"run":true/.test(r.request().postData() ?? ""), { timeout: 120000 })
await startButton.click()
await p.waitForTimeout(1500)
await p.screenshot({ path: `${S}/start-2-starting.png`, fullPage: true })
const r = await answered
console.log("answered", r.status(), Date.now() - at, "ms", await r.text().catch(() => "(page left)"))
await p.waitForURL(/mux=tmux/, { timeout: 60000 }).catch(() => {})
await p.waitForTimeout(9000)
console.log("landed:", p.url().replace(base, ""))
await p.screenshot({ path: `${S}/start-3-landed.png` })
await browser.close()
