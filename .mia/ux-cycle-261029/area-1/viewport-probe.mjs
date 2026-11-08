// Which pages widen the phone's layout viewport past 390px.
import { chromium } from "@playwright/test";
const BASE = "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(`${BASE}/me`); await page.getByLabel("Token").fill(process.env.GTOKEN); await page.getByRole("button", { name: "Sign in", exact: true }).click(); await page.getByText("Profile").first().waitFor({ timeout: 60000 });
for (const path of ["/me", "/circles", "/"]) {
  await page.goto(`${BASE}${path}`); await page.waitForTimeout(path === "/" ? 9000 : 3000);
  const d = await page.evaluate(() => ({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth, body: document.body.scrollWidth, meta: document.querySelector('meta[name=viewport]')?.content }));
  console.log(path, JSON.stringify(d));
}
await browser.close();
