// C3: the focus effect re-runs on a new layout (cards <-> compact) but returns
// early because the focused beat is already `centered`, so the old scrollLeft is
// kept on a canvas whose beats moved: the view lands on a different beat.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const STORY = process.env.STORY ?? "catalyst-of-change";
const TOUCH = process.env.TOUCH === "1";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext(TOUCH
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
if (TOUCH) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
}
await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_60`, { waitUntil: "networkidle" });
// Dev-mode hydration can take seconds; wait for the deep link's own scroll.
await page.waitForFunction(() => (document.querySelector(".ncp-graph-scroll")?.scrollLeft ?? 0) > 0, null, { timeout: 15000 });
await page.waitForTimeout(800);
const scroller = page.locator(".ncp-graph-scroll");
const strip = page.getByRole("slider");
const read = async (label) => {
  const r = await scroller.evaluate((el) => {
    const mid = el.scrollLeft + el.clientWidth / 2;
    const marks = [...el.querySelectorAll("[data-ncp-beat]")];
    let best = 0;
    marks.forEach((m, i) => { if (Math.abs(parseFloat(m.style.left) - mid) < Math.abs(parseFloat(marks[best].style.left) - mid)) best = i; });
    const focused = marks.findIndex((m) => m.getAttribute("data-ncp-beat-focused") === "true");
    return { centred: best + 1, focused: focused + 1, scrollLeft: Math.round(el.scrollLeft) };
  });
  console.log(`${label}: graph centre = beat ${r.centred}, ringed = beat ${r.focused}, scrubber = ${await strip.getAttribute("aria-valuenow")}, scrollLeft=${r.scrollLeft}`);
  return r;
};
await read("loaded ?beat=beat_60 (cards)");
await page.getByRole("button", { name: "compact", exact: true }).click();
await page.waitForTimeout(1200);
const after = await read("after compact");
await page.getByRole("button", { name: "cards", exact: true }).click();
await page.waitForTimeout(1200);
const back = await read("after cards again");
console.log(after.centred === 60 && back.centred === 60 ? "PASS" : "FAIL the line leaves the focused beat when the density changes");
await browser.close();
