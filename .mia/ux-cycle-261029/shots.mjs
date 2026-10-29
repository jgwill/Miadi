// Areas 2-5 look: home memory panel (desktop sheet, phone drawer), Search Center, /research, ceremony room and desk Record.
// Run from the repo root: GTOKEN=<admin person token> SHOTS=<dir> [ASK=1] node .mia/ux-cycle-261029/shots.mjs
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const SHOTS = process.env.SHOTS ?? ".";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const problems = [];
const signIn = async (page) => {
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(process.env.GTOKEN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Profile").first().waitFor({ timeout: 90000 });
};
const overflow = async (page, where) => { if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) problems.push(`${where}: horizontal scroll`); };

{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await signIn(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-memory-question]:visible").waitFor({ timeout: 90000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/1-home-desktop.png` });
  await overflow(page, "home desktop");
  if (process.env.ASK) {
    await page.locator("[data-memory-question]:visible").fill("What did we decide about Jev and the Factory?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await page.getByText("You asked:").waitFor({ timeout: 120000 }).catch(() => problems.push("home: no answer sheet"));
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/2-home-answer-sheet.png` });
    await page.keyboard.press("Escape");
  }
  await page.goto(`${BASE}/search`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Search Center" }).waitFor({ timeout: 90000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/3-search-empty.png` });
  await page.locator("#search-center-q").fill("Quinless");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByText("In your research", { exact: true }).waitFor({ timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/4-search-quinless.png`, fullPage: true });
  await page.goto(`${BASE}/search?q=${encodeURIComponent("miadi-chronicle://564")}`, { waitUntil: "domcontentloaded" });
  await page.getByText(/Open Episode 564/).waitFor({ timeout: 60000 }).catch(() => problems.push("search: address did not resolve"));
  await page.screenshot({ path: `${SHOTS}/5-search-address.png` });
  await page.goto(`${BASE}/research`, { waitUntil: "domcontentloaded" });
  await page.getByText("Run it again").first().waitFor({ timeout: 90000 }).catch(() => problems.push("research: no Run it again"));
  await page.getByText("Run it again").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/6-research-rerun.png` });
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  const room = page.getByRole("link", { name: /Open the ceremony/ }).first();
  await room.waitFor({ timeout: 60000 });
  await page.goto(`${BASE}${await room.getAttribute("href")}`, { waitUntil: "domcontentloaded" });
  await page.getByText("Ask the circle").first().waitFor({ timeout: 90000 }).catch(() => problems.push("ceremony: no memory box"));
  await page.getByText("Ask the circle").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/7-ceremony-record.png` });
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark" });
  const page = await ctx.newPage();
  await signIn(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await page.getByRole("navigation", { name: "Where you sit" }).last().getByRole("button").first().waitFor({ timeout: 90000 }).catch(() => problems.push("phone: no strip"));
  const line = page.getByRole("button", { name: /Ask your circles/ });
  await line.waitFor({ timeout: 90000 }).catch(() => problems.push("phone: no memory line"));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/8-phone-home.png` });
  await overflow(page, "phone home");
  await line.tap().catch(() => {});
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/9-phone-memory-drawer.png` });
  await page.goto(`${BASE}/search?q=Quinless`, { waitUntil: "domcontentloaded" });
  await page.getByText("In your research", { exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/10-phone-search.png`, fullPage: true });
  await overflow(page, "phone search");
  await ctx.close();
}
await browser.close();
console.log(problems.length ? `PROBLEMS:\n- ${problems.join("\n- ")}` : "ok: no problems found");
