// Visual pass over the screens the UX review named, at the widths it walked,
// with touch media emulated. Viewport captures only (a full-page capture drops
// the emulated media for the rest of the session).
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const SHOTS = process.env.SHOTS ?? ".";
const sizes = (process.env.SIZES ?? "390x844,360x740,844x390,768x1024").split(",");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = [];
for (const size of sizes) {
  const [width, height] = size.split("x").map(Number);
  const touch = width < 1024;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch });
  const page = await ctx.newPage();
  if (touch) await (await ctx.newCDPSession(page)).send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (path, name, after) => {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" }).catch(() => {});
    // Dev mode hydrates slowly; typing before hydration types into the
    // server's HTML, which React then replaces.
    await page.waitForTimeout(2500);
    if (after) await after();
    const m = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    report.push(`${size} ${name} overflow=${m.overflow}`);
    await page.screenshot({ path: `${SHOTS}/v-${size}-${name}.png` });
  };
  await go("/ncp", "list");
  await go("/ncp/studio/catalyst-of-change", "overview");
  await go("/ncp/studio/catalyst-of-change?view=graph&beat=beat_60", "graph60");
  await go("/ncp/studio/catalyst-of-change?view=storybeats&beat=beat_60", "beats60");
  await go("/ncp/studio/catalyst-of-change?view=storybeats", "beats-search", async () => {
    await page.getByPlaceholder(/Find in 90 beats/).fill("journal");
    await page.waitForTimeout(500);
  });
  await go("/ncp/studio/shawshank-redemption?view=validation", "validation");
  await go("/ncp/studio/catalyst-of-change?view=players", "players");
  await go("/ncp/studio/catalyst-of-change?view=dynamics", "dynamics");
  await go("/ncp/studio/catalyst-of-change?view=terminology", "terminology");
  if (width < 768 || height <= 500) {
    await go("/ncp/studio/catalyst-of-change", "ask-sheet", async () => {
      await page.getByRole("navigation", { name: "Studio views" }).getByRole("button", { name: /ask/ }).click();
      await page.waitForTimeout(500);
    });
    await go("/ncp/studio/catalyst-of-change", "more-sheet", async () => {
      await page.getByRole("navigation", { name: "Studio views" }).getByRole("button", { name: /more/ }).click();
      await page.waitForTimeout(500);
    });
  }
  if (errors.length) report.push(`${size} PAGE ERRORS: ${errors.join(" | ")}`);
  await ctx.close();
}
console.log(report.join("\n"));
await browser.close();
