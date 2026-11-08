// C1b: read down the beats list by hand (reading position moves, focus does not),
// then open the graph: the scrubber and "read it" name the reading position, the
// graph is centred on the old focus.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=storybeats&beat=beat_05`, { waitUntil: "networkidle" });
await page.waitForFunction(() => scrollY > 200, null, { timeout: 15000 });
await page.waitForTimeout(1000);
// The reader scrolls the list by hand, well past beat 5.
await page.evaluate(() => window.scrollBy(0, 9000));
await page.waitForTimeout(1000);
const strip = page.getByRole("slider");
console.log("after reading down: scrubber =", await strip.getAttribute("aria-valuenow"), page.url().split("?")[1]);
await page.evaluate(() => {
  window.__trace = [];
  const t0 = performance.now();
  const orig = Element.prototype.scrollTo;
  Element.prototype.scrollTo = function (...args) {
    if (this.classList?.contains("ncp-graph-scroll")) window.__trace.push({ t: Math.round(performance.now() - t0), scrollTo: JSON.stringify(args), clientWidth: this.clientWidth });
    return orig.apply(this, args);
  };
  let last = null, lastSlider = null;
  const poll = () => {
    const el = document.querySelector(".ncp-graph-scroll");
    const slider = document.querySelector("[role=slider]")?.getAttribute("aria-valuenow");
    const sl = el ? Math.round(el.scrollLeft) : null;
    if (sl !== last || slider !== lastSlider) { window.__trace.push({ t: Math.round(performance.now() - t0), scrollLeft: sl, slider }); last = sl; lastSlider = slider; }
    if (performance.now() - t0 < 4000) requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
});
await page.getByRole("navigation", { name: "Studio views" }).getByRole("button", { name: /graph/ }).click();
await page.waitForTimeout(3000);
for (const row of await page.evaluate(() => window.__trace)) console.log(JSON.stringify(row));
const centred = await page.locator(".ncp-graph-scroll").evaluate((el) => {
  const mid = el.scrollLeft + el.clientWidth / 2;
  const marks = [...el.querySelectorAll("[data-ncp-beat]")];
  let best = 0;
  marks.forEach((m, i) => { if (Math.abs(parseFloat(m.style.left) - mid) < Math.abs(parseFloat(marks[best].style.left) - mid)) best = i; });
  return best + 1;
});
const slider = await strip.getAttribute("aria-valuenow");
const readIt = await page.getByRole("button", { name: /read it/ }).innerText();
console.log("graph opened: scrubber =", slider, "graph centre = beat", centred, "| read-it:", readIt.replace(/\s+/g, " "));
console.log(String(centred) === slider ? "PASS" : "FAIL graph and scrubber disagree on entry");
await browser.close();
