// Console errors and results on /search?q=… after hydration.
import { chromium } from "@playwright/test";
const BASE = "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`${m.type()}: ${m.text().slice(0, 400)}`); });
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 400)}`));
await page.goto(`${BASE}/me`); await page.getByLabel("Token").fill(process.env.GTOKEN); await page.getByRole("button", { name: "Sign in", exact: true }).click(); await page.getByText("Profile").first().waitFor({ timeout: 90000 });
await page.goto(`${BASE}/search?q=Quinless`, { waitUntil: "networkidle", timeout: 120000 });
await page.getByText("In your research", { exact: true }).waitFor({ timeout: 60000 });
await page.waitForTimeout(3000);
await page.screenshot({ path: process.env.OUT, fullPage: true });
console.log(errors.filter((e) => !/Failed to load resource|Download the React DevTools/.test(e)).join("\n") || "no console errors");
await browser.close();
