// Drives the phone studio as a thumb would: bottom bar, views sheet, chat sheet
// (its draft survives a close), scrubber drag, graph swipe settling on a beat,
// beats outline + filter. Touch media (pointer: coarse, hover: none) is emulated
// through CDP, because Playwright's isMobile alone does not flip those features.
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const SHOTS = process.env.SHOTS ?? ".";
const TAG = process.env.TAG ?? "i";
const STORY = process.env.STORY ?? "catalyst-of-change";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
const shot = (n) => page.screenshot({ path: `${SHOTS}/${TAG}-${n}.png` });
const bar = () => page.getByRole("navigation", { name: "Studio views" });

await page.goto(`${BASE}/ncp/studio/${STORY}`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
check("bottom bar is visible on a phone", await bar().isVisible());
check("top tab bar is hidden on a phone", !(await page.locator("nav:not([aria-label])").filter({ hasText: "perspectives" }).first().isVisible()));

// views sheet
await bar().getByRole("button", { name: /more/ }).click();
await page.waitForTimeout(400);
const sheet = page.getByRole("dialog", { name: "the story's views" });
check("more opens the views sheet", await sheet.isVisible());
await shot("01-views-sheet");
await page.evaluate(() => window.scrollTo(0, 400));
await sheet.getByRole("button", { name: /players/ }).click();
await page.waitForTimeout(500);
check("choosing players closes the sheet and shows players", !(await sheet.isVisible()) && (await page.getByText("PROTAGONIST", { exact: false }).first().isVisible()));
check("a view change starts at the top", (await page.evaluate(() => window.scrollY)) < 5, `scrollY=${await page.evaluate(() => window.scrollY)}`);
check("the more tab names the view it holds", await bar().getByRole("button", { name: /players/ }).isVisible());
check("page scroll is unlocked after the sheet closes", !(await page.evaluate(() => document.documentElement.classList.contains("ncp-sheet-open"))));

// chat sheet keeps its draft across a close
await bar().getByRole("button", { name: /ask/ }).click();
await page.waitForTimeout(400);
const ask = page.getByRole("dialog", { name: "the reading positions" });
check("ask opens the chat sheet", await ask.isVisible());
await ask.locator("textarea").fill("What does the first signpost do?");
await shot("02-ask-sheet");
const inputBox = await ask.locator("textarea").boundingBox();
check("the chat input sits inside the screen", !!inputBox && inputBox.y + inputBox.height < 844, JSON.stringify(inputBox));
await ask.getByRole("button", { name: "Done" }).click();
await page.waitForTimeout(400);
await bar().getByRole("button", { name: /ask/ }).click();
await page.waitForTimeout(400);
check("the half-typed question survives closing the sheet", (await page.getByRole("dialog", { name: "the reading positions" }).locator("textarea").inputValue()) === "What does the first signpost do?");
await page.getByRole("button", { name: "Close the reading positions", exact: true }).click({ position: { x: 20, y: 20 } });
await page.waitForTimeout(400);

// graph: carousel + scrubber
await bar().getByRole("button", { name: /graph/ }).click();
await page.waitForTimeout(800);
const scroller = page.locator(".ncp-graph-scroll");
check("the graph snaps on touch", (await scroller.evaluate((el) => getComputedStyle(el).scrollSnapType)).includes("mandatory"));
check("a vertical swipe on the graph can scroll the page", (await scroller.evaluate((el) => getComputedStyle(el).touchAction)).includes("pan-y"));
await scroller.evaluate((el) => el.scrollTo({ left: 360 * 5, behavior: "auto" }));
await page.waitForTimeout(700);
const caption1 = await page.locator("[data-ncp-scrubber] p").innerText();
check("swiping the line moves the scrubber to the centred beat", /^6\/90/.test(caption1), caption1.replace(/\s+/g, " "));
await shot("03-graph-swiped");
const strip = page.getByRole("slider");
const box = await strip.boundingBox();
await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2, { steps: 12 });
await page.mouse.move(box.x + box.width * 0.605, box.y + box.height / 2, { steps: 4 });
await page.mouse.up();
await page.waitForTimeout(1200);
const now = await strip.getAttribute("aria-valuenow");
check("dragging the scrubber to 60% lands near beat 55", Math.abs(Number(now) - 55) <= 1, `aria-valuenow=${now}`);
const centred = await scroller.evaluate((el) => {
  const mid = el.scrollLeft + el.clientWidth / 2;
  const marks = [...el.querySelectorAll("[data-ncp-beat]")];
  const nearest = marks.reduce((best, m) => (Math.abs(parseFloat(m.style.left) - mid) < Math.abs(parseFloat(best.style.left) - mid) ? m : best));
  return nearest.getAttribute("data-ncp-beat-focused") === "true";
});
check("the graph centres the scrubbed beat and rings it", centred);
check("the URL names the beat", /beat=/.test(page.url()), page.url().split("?")[1]);
await shot("04-graph-scrubbed");

// beats: outline + filter
await bar().getByRole("button", { name: /beats/ }).click();
await page.waitForTimeout(1200);
await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "outline" }).click();
await page.waitForTimeout(600);
const docH = await page.evaluate(() => document.documentElement.scrollHeight);
check("the outline folds ninety beats into a few screens", docH < 9000, `height=${docH}`);
await shot("05-beats-outline");
await page.getByRole("button", { name: /^signpost \d+$/i }).click();
await page.waitForTimeout(400);
const counted = await page.getByText(/of 90 beats/).innerText().catch(() => "");
check("filtering by appreciation says how many remain", /of 90 beats/.test(counted), counted);
await page.getByRole("button", { name: /^all \d+$/i }).click();
await page.getByPlaceholder(/Find in 90 beats/).fill("grandmother");
await page.waitForTimeout(400);
check("search narrows the beats", /of 90 beats/.test(await page.getByText(/of 90 beats/).innerText().catch(() => "")));
await shot("06-beats-search");
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check("no sideways page scroll", overflow <= 1, `${overflow}px`);

check("no page errors", errors.length === 0, errors.join(" | "));
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} passed`);
await browser.close();
process.exitCode = failed ? 1 : 0;
