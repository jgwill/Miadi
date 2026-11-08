// C9: the chat draft lives in StudioClient, so each keystroke in the ask sheet
// re-renders the view under it. Compare keystroke event durations (Event Timing
// API) with the overview behind the sheet vs the 90-card beats list behind it.
// Dev-mode React: absolute numbers are inflated; the ratio is the signal.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.CPU ?? 4) });
async function measure(view) {
  await page.goto(`${BASE}/ncp/studio/catalyst-of-change${view ? `?view=${view}` : ""}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  await page.getByRole("navigation", { name: "Studio views" }).getByRole("button", { name: /ask/ }).click();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    window.__ev = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.name === "keydown" || e.name === "keypress" || e.name === "input" || e.name === "keyup") window.__ev.push(e.duration); })
      .observe({ type: "event", durationThreshold: 16, buffered: false });
  });
  const box = page.getByRole("dialog", { name: "the reading positions" }).locator("textarea");
  await box.click();
  await page.keyboard.type("what does the first signpost do", { delay: 60 });
  await page.waitForTimeout(800);
  const ev = await page.evaluate(() => window.__ev);
  ev.sort((a, b) => a - b);
  const p = (q) => ev.length ? Math.round(ev[Math.min(ev.length - 1, Math.floor(q * ev.length))]) : 0;
  console.log(`${view ?? "overview"} behind the sheet: ${ev.length} slow (>16ms) key events of ~93; median ${p(0.5)}ms, p90 ${p(0.9)}ms, max ${p(1)}ms`);
}
await measure(null);
await measure("storybeats");
await browser.close();
