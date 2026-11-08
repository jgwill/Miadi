// How the WebKit iPhone profile answers setViewportSize (a rotation) over time.
import { BASE, logger, launch, newPage, bar, shot, graphAtRest, graphState } from "./lib.mjs";
const { out, check, step, summary } = logger("probe-rotate");
const { browser, ctx } = await launch("webkit", "iPhone 14");
const { page } = await newPage(ctx, out);
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph&beat=beat_40`, { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
const dims = () => page.evaluate(() => ({ iw: innerWidth, ih: innerHeight, cw: document.documentElement.clientWidth, vv: visualViewport ? [Math.round(visualViewport.width), Math.round(visualViewport.height), visualViewport.scale] : null, g: document.querySelector(".ncp-graph-scroll")?.clientWidth }));
out(`portrait ${JSON.stringify(await dims())}`);
await page.evaluate(() => { window.__resizes = 0; addEventListener("resize", () => window.__resizes++); });
await page.setViewportSize({ width: 844, height: 390 });
for (const t of [50, 200, 600, 1500, 3000]) {
  await page.waitForTimeout(t);
  out(`+${t}ms ${JSON.stringify(await dims())} resizes=${await page.evaluate(() => window.__resizes)}`);
}
await graphAtRest(page);
out(`graph ${JSON.stringify(await graphState(page))}`);
await shot(page, "wk-probe-rotate-landscape");
const tab = bar(page).getByRole("button", { name: /^ask/ });
out(`ask tab box ${JSON.stringify(await tab.boundingBox())} visible=${await tab.isVisible()}`);
const hit = await page.evaluate(() => { const b = [...document.querySelectorAll('nav[aria-label="Studio views"] button')].find((x) => /ask/.test(x.textContent)); const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { r: [r.x, r.y, r.width, r.height].map(Math.round), top: e ? `${e.tagName} ${e.className?.baseVal ?? e.className}`.slice(0, 120) : null, same: b.contains(e) }; });
out(`hit test ${JSON.stringify(hit)}`);
try { await tab.tap({ timeout: 4000 }); out("tap ok"); } catch (e) { out(`tap failed: ${String(e.message).split("\n").slice(0, 12).join(" / ")}`); }
await page.waitForTimeout(500);
out(`dialogs ${await page.getByRole("dialog").count()}`);
await browser.close();
