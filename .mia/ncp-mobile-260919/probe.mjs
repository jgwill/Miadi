// Phone-width probe of the NCP studio: horizontal overflow, tap targets under 40px,
// and a viewport screenshot per view. BASE defaults to the live 3335 surface.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const SHOTS = process.env.SHOTS ?? ".";
const TAG = process.env.TAG ?? "before";
const STORY = process.env.STORY ?? "catalyst-of-change";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log(`PAGE ERROR: ${e.message}`));
const report = [];
async function measure(path, name, { full = false } = {}) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(800);
  const m = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const small = [];
    for (const el of document.querySelectorAll("button, a, input, select, textarea, summary")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.opacity === "0") continue;
      if (r.height < 40 || r.width < 40) small.push(`${el.tagName.toLowerCase()}:${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}(${Math.round(r.width)}x${Math.round(r.height)})`);
    }
    const docH = document.documentElement.scrollHeight;
    return { overflow, small: small.length, smallSample: small.slice(0, 8), docH };
  });
  report.push({ path, ...m });
  console.log(`${path}  overflow=${m.overflow}px  small-targets=${m.small}  height=${m.docH}  e.g. ${m.smallSample.join(" · ")}`);
  await page.screenshot({ path: `${SHOTS}/${TAG}-${name}.png`, fullPage: full });
}
await measure("/ncp", "01-index", { full: true });
await measure("/ncp/terminology", "02-terminology");
for (const [i, view] of ["overview", "graph", "storybeats", "perspectives", "players", "dynamics", "storypoints", "validation", "terminology"].entries()) {
  await measure(`/ncp/studio/${STORY}${view === "overview" ? "" : `?view=${view}`}`, `${String(i + 3).padStart(2, "0")}-${view}`);
}
await browser.close();
