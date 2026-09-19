// Opens the writer-token field on a phone (no token is submitted) and measures it.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(`${BASE}/ncp/studio/catalyst-of-change`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /enable editing/ }).first().click();
await page.waitForTimeout(400);
const r = await page.evaluate(() => {
  const input = document.querySelector('input[placeholder="writer token"]');
  const b = input.getBoundingClientRect();
  return { input: { x: Math.round(b.x), w: Math.round(b.width) }, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
console.log(JSON.stringify(r));
await page.screenshot({ path: ".mia/ncp-mobile-260919/code-review/c5-credential-open.png" });
await browser.close();
