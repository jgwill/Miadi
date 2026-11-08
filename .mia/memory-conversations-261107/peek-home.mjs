import { chromium } from "/a/src/Miadi/node_modules/@playwright/test/index.mjs"
const browser = await chromium.launch({ channel: "chrome", headless: true })
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" })
await context.request.post(`${process.env.BASE}/api/identity/login`, { data: { token: process.env.EH_TOKEN } })
const page = await context.newPage()
const errors = []
page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
await page.goto(`${process.env.BASE}/`, { waitUntil: "domcontentloaded", timeout: 180000 })
await page.waitForTimeout(25000)
await page.screenshot({ path: "peek-home.png" })
console.log("launchers", await page.getByRole("button", { name: /continue a conversation/ }).count(), "errors", errors.slice(0, 5).join(" | ").slice(0, 600))
await browser.close()
