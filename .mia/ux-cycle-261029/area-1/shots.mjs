// Area 1 look: the "Where you sit" rail on desktop (rows, hover card) and the phone strip (cards, drawer).
// Run from the repo root: GTOKEN=<admin person token> SHOTS=<dir> node .mia/ux-cycle-261029/area-1/shots.mjs
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const SHOTS = process.env.SHOTS ?? ".";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const problems = [];
async function signIn(page) {
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(process.env.GTOKEN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Profile").first().waitFor({ timeout: 60000 });
}

// Desktop
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await signIn(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  const rail = page.getByRole("navigation", { name: "Where you sit" }).first();
  await rail.getByRole("link").first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/desktop-rail.png` });
  const third = rail.getByRole("listitem").nth(2).getByRole("link");
  await third.hover();
  await page.waitForTimeout(900);
  const card = page.locator("[data-radix-popper-content-wrapper]").first();
  if (!(await card.isVisible())) problems.push("hover card did not open on desktop");
  await page.screenshot({ path: `${SHOTS}/desktop-hover.png` });
  const first = rail.getByRole("listitem").first().getByRole("link");
  await first.hover();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/desktop-hover-first.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (overflow) problems.push("desktop has horizontal scroll");
  await ctx.close();
}

// Phone
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await signIn(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  const strip = page.getByRole("navigation", { name: "Where you sit" }).first();
  await strip.getByRole("button").first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/phone-strip.png` });
  const railVisible = await page.locator('aside[aria-label="Where you sit"]').isVisible();
  if (railVisible) problems.push("the desktop rail still shows on the phone");
  await strip.getByRole("button").nth(2).tap();
  await page.getByRole("dialog").waitFor({ timeout: 10000 }).catch(() => problems.push("drawer did not open on tap"));
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/phone-drawer.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (overflow) problems.push("phone has horizontal scroll");
  await ctx.close();
}
await browser.close();
console.log(problems.length ? `PROBLEMS:\n- ${problems.join("\n- ")}` : "ok: no problems found");
process.exit(problems.length ? 1 : 0);
