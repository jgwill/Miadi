import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
for (const path of ["/me", "/register", "/circles"]) {
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const report = await page.evaluate(() => {
    const cw = document.documentElement.clientWidth;
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      if (r.right > cw + 1 || r.left < -1) {
        const cls = (el.getAttribute("class") || "").slice(0, 70);
        out.push(`${el.tagName.toLowerCase()}#${el.id || ""}.${cls} right=${Math.round(r.right)} left=${Math.round(r.left)} w=${Math.round(r.width)}`);
      }
    }
    return { cw, sw: document.documentElement.scrollWidth, offenders: out.slice(0, 12) };
  });
  console.log(`== ${path} cw=${report.cw} sw=${report.sw}`);
  for (const o of report.offenders) console.log("  " + o);
}
await browser.close();
