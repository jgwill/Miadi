// The ceremony room asks the wheel's memory at each reach and shows the answer with its closest words. #690
// Run: ADMIN_TOKEN=<an admin person's token> SHOTS=<dir> node .mia/circle-memory-260927/ask.mjs
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const ADMIN = process.env.ADMIN_TOKEN;
const SHOTS = process.env.SHOTS ?? ".";
const CEREMONY = process.env.CEREMONY ?? "2e72f4cd-794f-49ff-83c7-fcfcde805568";
if (!ADMIN) throw new Error("ADMIN_TOKEN required");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const [label, viewport] of [["desktop", { width: 1325, height: 963 }], ["phone", { width: 390, height: 844 }]]) {
    const c = await browser.newContext({ viewport });
    c.setDefaultTimeout(120000);
    const page = await c.newPage();
    page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
    await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
    await page.getByLabel("Token").fill(ADMIN);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByText("My tokens").waitFor();
    await page.goto(`${BASE}/ceremony/${encodeURIComponent(CEREMONY)}`, { waitUntil: "domcontentloaded" });
    await page.getByText("Ask the circle's memory").waitFor();
    await page.getByLabel("This ceremony").click();
    await page.getByLabel("Your question").fill("What is still unresolved?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await page.getByText(/^Reached \d+ ceremon/).waitFor();
    const reached = await page.getByText(/^Reached \d+ ceremon/).innerText();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.getByText("Ask the circle's memory").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/ask-${label}.png`, fullPage: false });
    console.log(`ok ${label}: ${reached.trim()} · horizontal overflow ${overflow}px`);
    await c.close();
  }
  console.log("PASS");
} catch (err) {
  console.log(`FAIL: ${err.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
