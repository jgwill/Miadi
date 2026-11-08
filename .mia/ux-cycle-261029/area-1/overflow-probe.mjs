// At 390px without mobile emulation the layout viewport cannot grow, so the element that overflows shows itself.
import { chromium } from "@playwright/test";
const BASE = "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/me`); await page.getByLabel("Token").fill(process.env.GTOKEN); await page.getByRole("button", { name: "Sign in", exact: true }).click(); await page.getByText("Profile").first().waitFor({ timeout: 60000 });
for (const path of ["/circles", "/"]) {
  await page.goto(`${BASE}${path}`); await page.waitForTimeout(path === "/" ? 8000 : 3000);
  const r = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const scrollers = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== "visible") return p; } return null; };
    const out = [];
    for (const e of document.querySelectorAll("body *")) {
      const b = e.getBoundingClientRect();
      if (b.width === 0 || b.right <= W + 1) continue;
      const s = scrollers(e);
      if (s && s !== document.documentElement && s !== document.body && s.getBoundingClientRect().right <= W + 1) continue;
      out.push(`${e.tagName}.${String(e.className).slice(0, 70)} right=${Math.round(b.right)} pos=${getComputedStyle(e).position}`);
    }
    return { W, scroll: document.documentElement.scrollWidth, out: out.slice(0, 8) };
  });
  console.log(path, r.W, r.scroll, "\n  " + r.out.join("\n  "));
  if (path === "/") {
    const steps = await page.evaluate(() => {
      const out = [];
      const strip = [...document.querySelectorAll('nav[aria-label="Where you sit"]')].pop();
      const ul = strip.querySelector("ul");
      out.push(`ul scrollWidth=${ul.scrollWidth} clientWidth=${ul.clientWidth} ox=${getComputedStyle(ul).overflowX}`);
      const times = strip.querySelectorAll("time");
      times.forEach((t) => (t.style.display = "none"));
      out.push(`times hidden: doc=${document.documentElement.scrollWidth}`);
      times.forEach((t) => (t.style.display = ""));
      strip.style.display = "none";
      out.push(`strip hidden: doc=${document.documentElement.scrollWidth}`);
      return out;
    });
    console.log(steps.join("\n"));
  }
}
await browser.close();
