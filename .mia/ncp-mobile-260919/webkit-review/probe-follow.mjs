// Where the line goes after a scrub and after a typed jump, sampled every 100ms
// for 5s, in either engine (KIND). Tells a slow arrival from a stop mid-way.
import { BASE, logger, launch, newPage, drag, along } from "./lib.mjs";
const KIND = process.env.KIND ?? "webkit";
const { out, check, summary } = logger(`probe-follow-${KIND}`);
const { browser, ctx } = await launch(KIND, "iPhone 14");
const { page } = await newPage(ctx, out, { chromiumTouch: KIND !== "webkit" });
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const trace = async (label) => {
  const rows = [];
  for (let i = 0; i < 50; i++) {
    rows.push(await page.evaluate(() => {
      const el = document.querySelector(".ncp-graph-scroll");
      return `${Math.round(el.scrollLeft)}/${document.querySelectorAll("[data-ncp-beat]").length}`;
    }));
    await page.waitForTimeout(100);
  }
  const target = await page.evaluate(() => {
    const n = Number(document.querySelector('[role="slider"]').getAttribute("aria-valuenow"));
    return { n, left: 200 + (n - 1) * 360 - 195 };
  });
  out(`${label}: slider ${target.n}, expected scrollLeft ${target.left}\n  ${rows.join(" ")}`);
  check(`${label}: the line arrives`, Math.abs(Number(rows[rows.length - 1].split("/")[0]) - target.left) < 3, rows[rows.length - 1]);
};
const box = await page.getByRole("slider").boundingBox();
await drag(page, along(box, 0.1, 0.605, 16));
await trace("scrub to 60%");
await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
await page.getByRole("textbox", { name: /Go to beat number/ }).fill("80");
await page.getByRole("textbox", { name: /Go to beat number/ }).press("Enter");
await trace("typed 80");
summary();
await browser.close();
