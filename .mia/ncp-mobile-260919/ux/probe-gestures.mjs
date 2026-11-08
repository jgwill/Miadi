// Real touch gestures through CDP: a swipe along the graph line, a drag on the
// ask sheet's grabber, a tap on the graph card (not the node), the portal theme
// toggle, and the beats list swiped by a thumb.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const BASE = "http://127.0.0.1:3335";
const SHOTS = "/a/src/Miadi-18/.mia/ncp-mobile-260919/ux/shots";
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
const touch = () => cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
await touch();
const shot = async (n) => { const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }); writeFileSync(`${SHOTS}/g390-${n}.png`, Buffer.from(data, "base64")); };
const wait = (ms) => p.waitForTimeout(ms);
const log = (k, v) => console.log(JSON.stringify({ probe: k, ...v }));
const swipe = async (x1, y1, x2, y2, steps = 12, ms = 16) => {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: y1 }] });
  for (let i = 1; i <= steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps, y = y1 + ((y2 - y1) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    await wait(ms);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};
const caption = async () => (await p.locator("[data-ncp-scrubber] p").innerText()).replace(/\s+/g, " ");

// 1. swipe the line
await p.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await wait(1200);
const g = await p.locator(".ncp-graph-scroll").boundingBox();
const before = await caption();
await swipe(330, g.y + 240, 60, g.y + 240, 10, 20);
await wait(1400);
log("swipe-line", { before, after: await caption(), snap: await p.locator(".ncp-graph-scroll").evaluate((el) => getComputedStyle(el).scrollSnapType), scrollLeft: await p.locator(".ncp-graph-scroll").evaluate((el) => el.scrollLeft) });
await shot("after-swipe");
// a flick (fast, short)
await swipe(300, g.y + 240, 120, g.y + 240, 4, 8);
await wait(1400);
log("flick-line", { after: await caption(), scrollLeft: await p.locator(".ncp-graph-scroll").evaluate((el) => el.scrollLeft) });
// a vertical swipe on the graph: does the page scroll?
const y0 = await p.evaluate(() => window.scrollY);
await swipe(200, g.y + 300, 200, g.y + 60, 10, 16);
await wait(800);
log("vertical-swipe-on-graph", { scrollYBefore: y0, scrollYAfter: await p.evaluate(() => window.scrollY) });
await shot("after-vertical-swipe");

// 2. tap the card (not the node)
await p.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await wait(1200);
const card = await p.locator("[data-ncp-beat-focused] article, .ncp-graph-scroll article").first().boundingBox();
log("card-box", { card });
if (card) {
  await p.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2);
  await wait(900);
  log("tap-card", { url: p.url(), stillGraph: /view=graph/.test(p.url()) });
}
// tap the node ring itself: how big is it?
const node = await p.locator(".ncp-graph-scroll button[aria-label]").first().boundingBox();
log("node-box", { node: node && { w: Math.round(node.width), h: Math.round(node.height) } });

// 3. drag the ask sheet's grabber down
await p.goto(`${BASE}/ncp/studio/catalyst-of-change`, { waitUntil: "networkidle" });
await wait(800);
await p.getByRole("navigation", { name: "Studio views" }).getByRole("button", { name: /^ask/ }).tap();
await wait(600);
const handle = await p.getByRole("button", { name: /Drag down or press to close the reading positions/ }).boundingBox();
log("sheet-handle", { handle: handle && { y: Math.round(handle.y), h: Math.round(handle.height), w: Math.round(handle.width) } });
await swipe(195, handle.y + 12, 195, handle.y + 260, 14, 16);
await wait(700);
log("drag-sheet", { closed: !(await p.getByRole("dialog", { name: "the reading positions" }).isVisible().catch(() => false)) });
await shot("after-sheet-drag");
// a drag on the transcript body (not the handle): does it close, scroll, or nothing?
await p.getByRole("navigation", { name: "Studio views" }).getByRole("button", { name: /^ask/ }).tap();
await wait(600);
await swipe(195, 400, 195, 700, 14, 16);
await wait(700);
log("drag-sheet-body", { closed: !(await p.getByRole("dialog", { name: "the reading positions" }).isVisible().catch(() => false)) });
// the checkbox and Done sizes
const cb = await p.locator("dialog input[type=checkbox], [role=dialog] input[type=checkbox]").first().boundingBox().catch(() => null);
const done = await p.getByRole("button", { name: "Done" }).boundingBox().catch(() => null);
log("sheet-controls", { checkbox: cb && { w: Math.round(cb.width), h: Math.round(cb.height) }, done: done && { w: Math.round(done.width), h: Math.round(done.height) } });
// keyboard: focus the textarea and see where the input sits (no real keyboard in headless; note the dvh use)
await p.getByRole("button", { name: /Close the reading positions/ }).tap({ position: { x: 20, y: 20 } }).catch(() => {});
await wait(400);

// 4. the portal's light theme over the studio
await p.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await wait(800);
const themeBtn = p.getByRole("button", { name: /Switch to (dark|light) mode/ });
log("theme-button", { label: await themeBtn.getAttribute("aria-label") });
await themeBtn.tap();
await wait(700);
await shot("theme-toggled");
log("theme", { html: await p.evaluate(() => document.documentElement.className), navBg: await p.evaluate(() => getComputedStyle(document.querySelector('nav[aria-label="Primary"]')).backgroundColor) });
await themeBtn.tap();
await wait(400);

// 5. beats list: thumb-scroll 3 screens and read where the scrubber says we are
await p.goto(`${BASE}/ncp/studio/catalyst-of-change?view=storybeats`, { waitUntil: "networkidle" });
await wait(1000);
for (let i = 0; i < 3; i++) { await swipe(200, 700, 200, 150, 8, 12); await wait(500); }
await wait(600);
log("beats-thumb-scroll", { caption: await caption(), scrollY: await p.evaluate(() => window.scrollY) });
await shot("beats-after-thumb-scroll");
// tap the scrubber while deep in the list: does the list jump?
const s = await p.getByRole("slider").boundingBox();
await p.touchscreen.tap(s.x + s.width * 0.9, s.y + s.height / 2);
await wait(1200);
log("scrub-in-list", { caption: await caption(), scrollY: await p.evaluate(() => window.scrollY), url: p.url() });
await shot("beats-after-scrub");

// 6. the outline row and the beat-number circle: sizes
const row = await p.locator("[data-beat-id] button").first().boundingBox();
log("targets", { spineCircle: row && { w: Math.round(row.width), h: Math.round(row.height) } });
await b.close();
