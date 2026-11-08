// C6: the views sheet is announced as a dialog, but focus stays behind it,
// Escape does not close it, and Tab walks the page underneath.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(`${BASE}/ncp/studio/catalyst-of-change`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const more = page.getByRole("navigation", { name: "Studio views" }).getByRole("button", { name: /more/ });
await more.focus();
await page.keyboard.press("Enter");
await page.waitForTimeout(500);
const dialog = page.getByRole("dialog", { name: "the story's views" });
const describe = () => page.evaluate(() => {
  const a = document.activeElement;
  const inSheet = !!a?.closest(".ncp-sheet");
  return `${a?.tagName} "${(a?.getAttribute("aria-label") || a?.textContent || "").trim().slice(0, 40)}" inSheet=${inSheet}`;
});
console.log("open:", await dialog.isVisible(), "aria-modal:", await dialog.getAttribute("aria-modal"), "| focus:", await describe());
for (let i = 0; i < 3; i++) { await page.keyboard.press("Shift+Tab"); console.log("Shift+Tab ->", await describe()); }
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
console.log("after Escape, still open:", await dialog.isVisible());
await browser.close();
