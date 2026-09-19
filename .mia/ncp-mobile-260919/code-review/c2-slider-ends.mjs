// C2: on the beats view the slider's value is the IntersectionObserver's reading
// position, so a jump the list cannot centre (first/last beats) is overwritten
// by whichever beat sits on the screen's midline.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const STORY = process.env.STORY ?? "catalyst-of-change";
const LAYOUT = process.env.LAYOUT ?? "cards";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript((layout) => { try { localStorage.setItem("ncp.beats.layout", layout) } catch {} }, LAYOUT);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
await page.goto(`${BASE}/ncp/studio/${STORY}?view=storybeats`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const strip = page.getByRole("slider");
const state = async (label) => {
  const v = await strip.getAttribute("aria-valuenow");
  const url = page.url().split("?")[1];
  console.log(`${label}: aria-valuenow=${v}  ${url}  scrollY=${await page.evaluate(() => Math.round(scrollY))}`);
  return Number(v);
};
await strip.focus();
await page.keyboard.press("End");
await page.waitForTimeout(2500);
const end = await state("End");
await page.keyboard.press("ArrowLeft");
await page.waitForTimeout(2500);
await state("End, ArrowLeft");
await page.keyboard.press("Home");
await page.waitForTimeout(2500);
const home = await state("Home");
await page.keyboard.press("ArrowRight");
await page.waitForTimeout(2500);
await state("Home, ArrowRight");
await page.keyboard.press("ArrowLeft");
await page.waitForTimeout(2500);
await state("Home, ArrowRight, ArrowLeft");
console.log(end === 90 ? "PASS End" : `FAIL End reads ${end}, not 90`);
console.log(home === 1 ? "PASS Home" : `FAIL Home reads ${home}, not 1`);
await browser.close();
