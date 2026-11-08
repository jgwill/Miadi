// Desktop regression look: the phone work must leave 1280x900 as it was, with
// the tab bar, the chat column, and no bottom bar.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const SHOTS = process.env.SHOTS ?? ".";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let failed = 0;
const check = (n, ok, d = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${n}${d ? `  — ${d}` : ""}`); };
for (const view of ["overview", "graph", "storybeats", "players"]) {
  await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=${view}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/desktop-${view}.png` });
}
check("no bottom bar on desktop", !(await page.getByRole("navigation", { name: "Studio views" }).isVisible()));
check("tab bar visible", await page.getByRole("button", { name: /^terminology$/ }).first().isVisible());
check("chat column visible", await page.getByText("Reading positions").first().isVisible());
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph&beat=beat_40`, { waitUntil: "networkidle" });
// The follow runs after hydration, which dev mode can take seconds to reach.
await page.waitForFunction(() => (document.querySelector(".ncp-graph-scroll")?.scrollLeft ?? 0) > 0, null, { timeout: 15000 }).catch(() => {});
const ring = await page.locator('[data-ncp-beat-focused="true"]').boundingBox();
const port = await page.locator(".ncp-graph-scroll").boundingBox();
check("a linked beat opens centred in the graph", !!ring && Math.abs(ring.x + ring.width / 2 - (port.x + port.width / 2)) < 30, ring && `ring centre ${Math.round(ring.x + ring.width / 2)} vs view centre ${Math.round(port.x + port.width / 2)}`);
check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
process.exitCode = failed ? 1 : 0;
