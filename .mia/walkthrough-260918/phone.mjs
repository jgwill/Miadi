// Phone-width look at the community pages: no horizontal scroll, the bar's menu reaches Circles and Me.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const SHOTS = process.env.SHOTS ?? ".";
const GTOKEN = process.env.GTOKEN;
const CID = process.env.CEREMONY_ID;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const problems = [];
async function check(path, name) {
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 2) problems.push(`${path}: horizontal overflow ${overflow}px`);
  await page.screenshot({ path: `${SHOTS}/phone${name}.png`, fullPage: true });
  console.log(`${path}: overflow=${overflow}px`);
}
await check("/me", "-01-me-anon");
await check("/register", "-02-register");
// the section menu on a phone lists Circles
await page.goto(`${BASE}/circles`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: /section menu/i }).click();
const hasCircles = await page.locator("#nav-section-menu").getByRole("link", { name: /circles/i }).isVisible().catch(() => false);
if (!hasCircles) problems.push("phone section menu has no Circles link");
await page.screenshot({ path: `${SHOTS}/phone-03-menu.png`, fullPage: false });
console.log(`section menu lists Circles: ${hasCircles}`);
if (GTOKEN) {
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(GTOKEN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("My tokens").waitFor({ timeout: 15000 });
  await check("/me", "-04-me-signed-in");
  await check("/circles", "-05-circles");
  await check("/admin", "-06-admin");
  if (CID) await check(`/ceremony/${CID}`, "-07-ceremony");
}
console.log(problems.length ? `PHONE PROBLEMS:\n- ${problems.join("\n- ")}` : "PHONE OK");
await browser.close();
process.exitCode = problems.length ? 1 : 0;
