import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const BASE = "http://127.0.0.1:3335";
const SHOTS = "/a/src/Miadi-18/.mia/ncp-mobile-260919/ux/shots";
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
const touch = (extra = []) => cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }, ...extra] });
await touch();
const shot = async (n) => { const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }); writeFileSync(`${SHOTS}/g390-${n}.png`, Buffer.from(data, "base64")); };
const wait = (ms) => p.waitForTimeout(ms);
const log = (k, v) => console.log(JSON.stringify({ probe: k, ...v }));
const caption = async () => (await p.locator("[data-ncp-scrubber] p").innerText()).replace(/\s+/g, " ");

// 1. scrub in the list, then wait long enough for the smooth scroll to land
await p.goto(`${BASE}/ncp/studio/catalyst-of-change?view=storybeats`, { waitUntil: "networkidle" });
await wait(1000);
const s = await p.getByRole("slider").boundingBox();
await p.touchscreen.tap(s.x + s.width * 0.9, s.y + s.height / 2);
await wait(3500);
const id = new URL(p.url()).searchParams.get("beat");
const rect = await p.locator(`[data-beat-id="${id}"]`).evaluate((el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }; });
log("scrub-in-list-settled", { url: id, caption: await caption(), focusedRect: rect });
await shot("beats-after-scrub-settled");

// 2. a fling on the line with real velocity (synthetic touch, fast, long)
await p.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await wait(1200);
const g = await p.locator(".ncp-graph-scroll").boundingBox();
const y = g.y + 240;
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 360, y }] });
for (let i = 1; i <= 6; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 360 - i * 55, y }] }); await wait(8); }
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await wait(1800);
log("fling-line", { caption: await caption(), scrollLeft: await p.locator(".ncp-graph-scroll").evaluate((el) => el.scrollLeft) });
// synthesize a real gesture via Input.synthesizeScrollGesture (has velocity)
await cdp.send("Input.synthesizeScrollGesture", { x: 300, y, xDistance: -900, yDistance: 0, gestureSourceType: "touch", speed: 3000 });
await wait(1800);
log("synth-fling-line", { caption: await caption(), scrollLeft: await p.locator(".ncp-graph-scroll").evaluate((el) => el.scrollLeft) });
await shot("after-synth-fling");

// 3. the portal in light mode over the studio
await touch([{ name: "prefers-color-scheme", value: "light" }]);
await p.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await wait(1000);
log("light", { html: await p.evaluate(() => document.documentElement.className), navBg: await p.evaluate(() => getComputedStyle(document.querySelector('nav[aria-label="Primary"]')).backgroundColor) });
await shot("light-scheme");
// force the theme class the portal uses, if it is class-based
await p.evaluate(() => { document.documentElement.classList.remove("dark"); document.documentElement.classList.add("light"); document.documentElement.style.colorScheme = "light"; });
await wait(400);
log("light-forced", { navBg: await p.evaluate(() => getComputedStyle(document.querySelector('nav[aria-label="Primary"]')).backgroundColor) });
await shot("light-forced");
await b.close();
