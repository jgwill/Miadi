// C4: trace what happens to the graph's scroller on a deep link
// (?view=graph&beat=beat_60): every scrollTo call, and scrollLeft over time.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const TOUCH = process.env.TOUCH === "1";
const BEAT = process.env.BEAT ?? "beat_60";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext(TOUCH
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => {
  window.__trace = [];
  const t0 = performance.now();
  const orig = Element.prototype.scrollTo;
  Element.prototype.scrollTo = function (...args) {
    if (this.classList?.contains("ncp-graph-scroll")) {
      window.__trace.push({ t: Math.round(performance.now() - t0), call: JSON.stringify(args), clientWidth: this.clientWidth, scrollWidth: this.scrollWidth, connected: this.isConnected, display: getComputedStyle(this).display });
    }
    return orig.apply(this, args);
  };
  let last = null, lastEl = null;
  const poll = () => {
    const el = document.querySelector(".ncp-graph-scroll");
    if (el && (el !== lastEl || Math.round(el.scrollLeft) !== last)) {
      window.__trace.push({ t: Math.round(performance.now() - t0), scrollLeft: Math.round(el.scrollLeft), sameElement: el === lastEl });
      last = Math.round(el.scrollLeft); lastEl = el;
    }
    if (performance.now() - t0 < 6000) requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
});
const page = await ctx.newPage();
if (TOUCH) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
}
const logs = [];
page.on("console", (m) => { if (/hydrat|mismatch|error/i.test(m.text())) logs.push(m.type() + ": " + m.text().slice(0, 200)); });
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph&beat=${BEAT}`, { waitUntil: "networkidle" });
await page.waitForTimeout(3000);
for (const row of await page.evaluate(() => window.__trace)) console.log(JSON.stringify(row));
console.log("final scrollLeft", await page.locator(".ncp-graph-scroll").evaluate((el) => el.scrollLeft));
console.log(logs.join("\n"));
await browser.close();
