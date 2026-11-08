// Confirms the live CSS carries the classes only commit 91c7b259 introduced.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=storybeats`, { waitUntil: "networkidle" });
const r = await page.evaluate(() => {
  const pad = [...document.querySelectorAll("div")].find((d) => d.className.includes?.("pb-28"));
  const tab = [...document.querySelectorAll("button")].find((b) => b.className.includes?.("min-h-14"));
  return { pb28: pad ? getComputedStyle(pad).paddingBottom : "none", minh14: tab ? getComputedStyle(tab).minHeight : "none" };
});
console.log(new Date().toISOString(), JSON.stringify(r));
await browser.close();
