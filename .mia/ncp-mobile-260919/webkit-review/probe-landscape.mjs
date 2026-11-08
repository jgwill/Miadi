// On a phone on its side, how much of the line is on the first screen.
import { BASE, logger, launch, newPage, shot } from "./lib.mjs";
const KIND = process.env.KIND ?? "webkit";
const { out, check, summary } = logger(`probe-landscape-${KIND}`);
const { browser, ctx } = await launch(KIND, "iPhone 14 landscape");
const { page } = await newPage(ctx, out, { chromiumTouch: KIND !== "webkit" });
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph&beat=beat_40`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const r = await page.evaluate(() => {
  const el = document.querySelector(".ncp-graph-scroll");
  const b = el.getBoundingClientRect();
  const nav = document.querySelector('nav[aria-label="Studio views"]').getBoundingClientRect();
  const mark = document.querySelector('[data-ncp-beat="beat_40"]').getBoundingClientRect();
  return { vh: innerHeight, graphTop: Math.round(b.top), graphHeight: Math.round(b.height), navTop: Math.round(nav.top), ringY: Math.round(mark.top), visiblePx: Math.max(0, Math.round(Math.min(nav.top, b.bottom) - Math.max(0, b.top))) };
});
out(JSON.stringify(r));
check("the beat's ring is on the first landscape screen", r.ringY > 0 && r.ringY < r.navTop, r);
await shot(page, `${KIND === "webkit" ? "wk" : "cr"}-landscape-first-screen`);
summary();
await browser.close();
