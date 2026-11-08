// What the Playwright WebKit iPhone 14 profile reports about itself: media
// features, scroll APIs, UA. Tells us which of the studio's branches run.
import { webkit, devices } from "@playwright/test";
import { appendFileSync, writeFileSync } from "node:fs";
const LOG = new URL("./probe-env.log", import.meta.url).pathname;
writeFileSync(LOG, "");
const out = (m) => appendFileSync(LOG, m + "\n");
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await webkit.launch({ headless: false });
out(`webkit ${browser.version()}`);
const ctx = await browser.newContext({ ...devices["iPhone 14"] });
const page = await ctx.newPage();
page.on("pageerror", (e) => out(`PAGEERROR ${e.message}`));
await page.goto(`${BASE}/ncp`, { waitUntil: "networkidle" });
const env = await page.evaluate(() => ({
  ua: navigator.userAgent,
  coarse: matchMedia("(pointer: coarse)").matches,
  hoverNone: matchMedia("(hover: none)").matches,
  w: innerWidth, h: innerHeight, dpr: devicePixelRatio,
  scrollend: "onscrollend" in document.createElement("div"),
  touch: "ontouchstart" in window,
  maxTouch: navigator.maxTouchPoints,
  dvh: CSS.supports("height: 100dvh"),
  clip: CSS.supports("overflow: clip"),
  links: [...document.querySelectorAll('a[href^="/ncp/studio/"]')].map((a) => a.getAttribute("href")).slice(0, 20),
}));
out(JSON.stringify(env, null, 1));
await browser.close();
