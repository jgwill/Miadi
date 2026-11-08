// How many native replaceState calls one settled studio URL change costs.
import { BASE, logger, launch, newPage } from "./lib.mjs";
const { out } = logger("probe-writes-webkit");
const { browser, ctx } = await launch("webkit", "iPhone 14");
const { page } = await newPage(ctx, out);
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
for (const n of [12, 30, 55]) {
  const before = await page.evaluate(() => window.__hist.replace.length);
  await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
  await page.getByRole("textbox", { name: /Go to beat number/ }).fill(String(n));
  await page.getByRole("textbox", { name: /Go to beat number/ }).press("Enter");
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => window.__hist.replace.length);
  out(`typed ${n}: ${after - before} native replaceState calls; url ${await page.evaluate(() => location.search)}`);
}
await browser.close();
