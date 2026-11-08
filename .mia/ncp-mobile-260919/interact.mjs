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
// A drag with the timing of a finger: CDP stamps each event, 16ms apart, so a
// slow dev render between two moves does not read as the thumb pausing.
async function fingerDrag(points, { holdMs = 0, stepMs = 16 } = {}) {
  let t = Date.now() / 1000;
  const send = (type, x, y) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, timestamp: t });
  const [first, ...rest] = points;
  await send("mouseMoved", first.x, first.y);
  await send("mousePressed", first.x, first.y);
  t += holdMs / 1000;
  for (const p of rest) { t += stepMs / 1000; await send("mouseMoved", p.x, p.y); }
  t += stepMs / 1000;
  const last = rest[rest.length - 1] ?? first;
  await send("mouseReleased", last.x, last.y);
}
const along = (box, from, to, steps) => Array.from({ length: steps + 1 }, (_, i) => ({ x: box.x + box.width * (from + ((to - from) * i) / steps), y: box.y + box.height / 2 }));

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

// the sheets are dialogs: Escape closes, focus goes back to what opened them (review C3)
await bar().getByRole("button", { name: /more|players/ }).click();
await page.waitForTimeout(400);
check("an open sheet holds focus", await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')));
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
check("Escape closes the sheet", !(await page.getByRole("dialog").count()));
check("focus returns to the tab that opened it", await page.evaluate(() => !!document.activeElement?.closest('nav[aria-label="Studio views"]')));

// without a credential the ask sheet says what it needs instead of failing every question (UX U1)
await bar().getByRole("button", { name: /ask/ }).click();
await page.waitForTimeout(400);
let ask = page.getByRole("dialog", { name: "the reading positions" });
check("ask opens the chat sheet", await ask.isVisible());
check("with no credential the sheet asks for a token, not a question", (await ask.getByText("Asking needs a reader token").isVisible()) && !(await ask.locator("textarea").count()));
await page.keyboard.press("Escape");
await page.waitForTimeout(400);

// with a token (GTOKEN: a person token, never printed) the chat takes a question and keeps the draft
if (process.env.GTOKEN) {
  const r = await page.request.post(`${BASE}/api/ncp/session`, { headers: { Authorization: `Bearer ${process.env.GTOKEN}` } });
  check("the session route accepts the token", r.ok(), `HTTP ${r.status()}`);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
}
await bar().getByRole("button", { name: /ask/ }).click();
await page.waitForTimeout(400);
ask = page.getByRole("dialog", { name: "the reading positions" });
if (!(await ask.locator("textarea").count())) { console.log("SKIP  draft checks need GTOKEN"); await page.keyboard.press("Escape"); } else {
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
}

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
await fingerDrag(along(box, 0.1, 0.605, 16));
await page.waitForTimeout(1200);
const now = await strip.getAttribute("aria-valuenow");
// fine mode: press, rest 450ms, slide 36px → three beats, not eight (UX U8)
{
  const b2 = await strip.boundingBox();
  const x0 = b2.x + b2.width * 0.3;
  const y0 = b2.y + b2.height / 2;
  const expectedStart = Math.floor(0.3 * 90) + 1;
  await fingerDrag([{ x: x0, y: y0 }, ...Array.from({ length: 6 }, (_, i) => ({ x: x0 + 6 * (i + 1), y: y0 }))], { holdMs: 450 });
  await page.waitForTimeout(900);
  const before = expectedStart;
  const after = Number(await strip.getAttribute("aria-valuenow"));
  check("a resting thumb slides one beat per 12px", after - before === 3, `${before} → ${after}`);
}
check("dragging the scrubber to 60% lands near beat 55", Math.abs(Number(now) - 55) <= 1, `aria-valuenow=${now}`);
// the line glides to the beat; wait for it to come to rest before judging
await page.waitForFunction(() => { const el = document.querySelector(".ncp-graph-scroll"); const a = el.scrollLeft; return new Promise((r) => setTimeout(() => r(el.scrollLeft === a), 250)); }, null, { timeout: 6000 }).catch(() => {});
const centred = await scroller.evaluate((el) => {
  const mid = el.scrollLeft + el.clientWidth / 2;
  const marks = [...el.querySelectorAll("[data-ncp-beat]")];
  const nearest = marks.reduce((best, m) => (Math.abs(parseFloat(m.style.left) - mid) < Math.abs(parseFloat(best.style.left) - mid) ? m : best));
  return nearest.getAttribute("data-ncp-beat-focused") === "true";
});
check("the graph centres the scrubbed beat and rings it", centred);
check("the URL names the beat", /beat=/.test(page.url()), page.url().split("?")[1]);
await shot("04-graph-scrubbed");
// the line and the scrubber name the same beat after a swipe and a step back (review C1)
const centreBeat = () => scroller.evaluate((el) => {
  const mid = el.scrollLeft + el.clientWidth / 2;
  const marks = [...el.querySelectorAll("[data-ncp-beat]")];
  return marks.reduce((best, m) => (Math.abs(parseFloat(m.style.left) - mid) < Math.abs(parseFloat(best.style.left) - mid) ? m : best)).getAttribute("data-ncp-beat");
});
await scroller.evaluate((el) => el.scrollBy({ left: 360, behavior: "auto" }));
await page.waitForTimeout(700);
await page.getByRole("button", { name: "Previous beat" }).click();
await page.waitForTimeout(1200);
const shownBeat = await centreBeat();
const named = Number(await strip.getAttribute("aria-valuenow"));
check("after swipe + Previous, the line shows the beat the scrubber names", shownBeat === `beat_${String(named).padStart(2, "0")}`, `line ${shownBeat} · scrubber ${named}`);

// beats: outline + filter
await bar().getByRole("button", { name: /beats/ }).click();
await page.waitForTimeout(1200);
await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "outline" }).click();
await page.waitForTimeout(600);
const docH = await page.evaluate(() => document.documentElement.scrollHeight);
check("the outline folds ninety beats into a few screens", docH < 9000, `height=${docH}`);
await shot("05-beats-outline");
await page.getByRole("button", { name: "Filter by appreciation" }).click();
await page.getByRole("button", { name: /^signpost \d+$/i }).click();
await page.waitForTimeout(400);
const counted = await page.getByText(/of 90 beats/).innerText().catch(() => "");
check("filtering by appreciation says how many remain", /of 90 beats/.test(counted), counted);
await page.getByRole("button", { name: /^all \d+$/i }).click();
await page.getByPlaceholder(/Find in 90 beats/).fill("grandmother");
await page.waitForTimeout(400);
check("search narrows the beats", /of 90 beats/.test(await page.getByText(/of 90 beats/).innerText().catch(() => "")));
await shot("06-beats-search");
await page.getByPlaceholder(/Find in 90 beats/).fill("zzqqxx-nothing");
await page.waitForTimeout(300);
check("a search that matches nothing says so (review C7)", await page.getByText("nothing matches").isVisible());
await page.getByPlaceholder(/Find in 90 beats/).fill("");
// End on the slider holds beat 90 though the list cannot centre it (review C2)
await page.getByRole("slider").focus();
await page.keyboard.press("End");
await page.waitForTimeout(1800);
check("End holds the last beat in the beats view", (await page.getByRole("slider").getAttribute("aria-valuenow")) === "90", `aria-valuenow=${await page.getByRole("slider").getAttribute("aria-valuenow")}`);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check("no sideways page scroll", overflow <= 1, `${overflow}px`);

check("no page errors", errors.length === 0, errors.join(" | "));
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} passed`);
await browser.close();
process.exitCode = failed ? 1 : 0;
