// A turn that says miadi-chronicle://550 shows it as a reference chip on :3335.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const GTOKEN = process.env.GTOKEN;
const ID = process.env.CEREMONY_ID;
if (!GTOKEN || !ID) throw new Error("GTOKEN and CEREMONY_ID required");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
ctx.setDefaultTimeout(60000);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log(`PAGE ERROR: ${e.message}`));
let code = 1;
try {
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(GTOKEN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("My tokens").first().waitFor();
  await page.goto(`${BASE}/ceremony/${ID}`, { waitUntil: "domcontentloaded" });
  const chip = page.locator('a.mr-ref[data-miadi-uri^="miadi-chronicle:"]').first();
  await chip.waitFor({ timeout: 30000 });
  console.log("chip href:", await chip.getAttribute("href"));
  console.log("chip text:", (await chip.innerText()).replace(/\s+/g, " "));
  console.log("chips in turns:", await page.locator('a.mr-ref[data-miadi-uri]').count());
  await chip.scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".mia/turn-refs-261004/turn-chip.png" });
  code = 0;
} finally {
  await browser.close();
  process.exit(code);
}
