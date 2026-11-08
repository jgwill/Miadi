// The phone report of 2026-09-19 09:20: scrub the graph to the end, then back
// left, and the page dies. Reproduced in WebKit (the engine under every iOS
// browser) with an iPhone profile: counts history.replaceState calls, catches
// page errors and renderer crashes.
import { webkit, devices } from "@playwright/test";
import { appendFileSync } from "node:fs";
const LOG = process.env.WK_LOG ?? "webkit-repro.log";
const out = (m) => appendFileSync(LOG, m + "\n");
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
// Headed under xvfb-run: headless WPE needs an EGL display this host lacks.
const browser = await webkit.launch({ headless: false });
const ctx = await browser.newContext({ ...devices["iPhone 14"] });
const page = await ctx.newPage();
const events = [];
page.on("pageerror", (e) => events.push(`PAGEERROR ${e.message}`));
page.on("crash", () => events.push("CRASH"));
page.on("console", (m) => { if (m.type() === "error") events.push(`CONSOLE ${m.text().slice(0, 160)}`); });
await page.addInitScript(() => {
  window.__rs = { calls: 0, errors: [] };
  const original = History.prototype.replaceState;
  History.prototype.replaceState = function (...args) {
    window.__rs.calls += 1;
    try { return original.apply(this, args); } catch (e) { window.__rs.errors.push(String(e)); throw e; }
  };
});
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const strip = page.getByRole("slider");
const box = await strip.boundingBox();
const y = box.y + box.height / 2;
const sweep = async (from, to, steps) => {
  await page.mouse.move(box.x + box.width * from, y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(box.x + box.width * (from + ((to - from) * i) / steps), y);
  await page.mouse.up();
};
for (let round = 0; round < 3; round++) {
  out(`round ${round}`);
  await sweep(0.02, 0.99, 45);
  await page.waitForTimeout(600);
  await sweep(0.99, 0.02, 45);
  await page.waitForTimeout(600);
}
// then the other gesture from the report: swipe the line back left, beat by beat, from the end
const scroller = page.locator(".ncp-graph-scroll");
await scroller.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: "auto" }));
await page.waitForTimeout(500);
for (let i = 0; i < 40; i++) {
  await scroller.evaluate((el) => el.scrollBy({ left: -360, behavior: "auto" }));
  await page.waitForTimeout(40);
}
await page.waitForTimeout(800);
const state = await page
  .evaluate(() => ({
    ...window.__rs,
    url: location.search,
    marksDrawn: document.querySelectorAll("[data-ncp-beat]").length,
    slider: document.querySelector('[role="slider"]')?.getAttribute("aria-valuenow"),
    alive: !!document.querySelector('nav[aria-label="Studio views"]'),
  }))
  .catch((e) => ({ dead: String(e) }));
await page.screenshot({ path: process.env.WK_SHOT ?? "webkit-after.png" });
out(JSON.stringify(state).slice(0, 400));
out(events.length ? events.join("\n") : "no errors, no crash");
await browser.close();
