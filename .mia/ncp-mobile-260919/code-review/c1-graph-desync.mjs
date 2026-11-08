// C1: after a swipe moves the reading position off the focused beat, a jump back
// to the focused beat (Previous, or the scrubber) leaves the graph where it was.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const STORY = process.env.STORY ?? "catalyst-of-change";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });

await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const scroller = page.locator(".ncp-graph-scroll");
const strip = page.getByRole("slider");
const centredIndex = () => scroller.evaluate((el) => {
  const mid = el.scrollLeft + el.clientWidth / 2;
  const marks = [...el.querySelectorAll("[data-ncp-beat]")];
  let best = 0;
  marks.forEach((m, i) => { if (Math.abs(parseFloat(m.style.left) - mid) < Math.abs(parseFloat(marks[best].style.left) - mid)) best = i; });
  return best + 1;
});
// Focus beat 10 through the Next button path: tap the scrubber at beat 10.
await strip.focus();
await page.keyboard.press("Home");
for (let i = 0; i < 9; i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(80); }
await page.waitForTimeout(1500);
console.log("focus set; slider =", await strip.getAttribute("aria-valuenow"), "graph centred =", await centredIndex(), "url", page.url().split("?")[1]);
// The reader swipes the line one beat right.
await scroller.evaluate((el) => el.scrollBy({ left: 360, behavior: "auto" }));
await page.waitForTimeout(700);
console.log("after swipe; slider =", await strip.getAttribute("aria-valuenow"), "graph centred =", await centredIndex());
// …and taps Previous, back to the focused beat.
await page.getByRole("button", { name: "Previous beat" }).click();
await page.waitForTimeout(1500);
const slider = await strip.getAttribute("aria-valuenow");
const graph = await centredIndex();
console.log("after Previous; slider =", slider, "graph centred =", graph);
console.log(slider === String(graph) ? "PASS graph follows" : "FAIL graph and scrubber disagree");
await browser.close();
