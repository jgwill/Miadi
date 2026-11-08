// C7: the scrubber shows nothing when it takes keyboard focus.
// C8: a search that matches nothing reports "1 of 90 beats" (the kept focused beat).
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=storybeats&beat=beat_05`, { waitUntil: "networkidle" });
await page.waitForTimeout(2000);
const strip = page.getByRole("slider");
const styleOf = () => strip.evaluate((el) => { const s = getComputedStyle(el); return `outline=${s.outlineStyle} ${s.outlineWidth}; box-shadow=${s.boxShadow}; bg=${s.backgroundColor}`; });
const before = await styleOf();
await page.keyboard.press("Tab");
await strip.focus();
const focused = await strip.evaluate((el) => el === document.activeElement && el.matches(":focus-visible"));
const after = await styleOf();
console.log("unfocused:", before);
console.log("focus-visible:", focused, "->", after);
console.log(before === after ? "FAIL no visible change when the slider takes keyboard focus" : "PASS");
await page.getByPlaceholder(/Find in 90 beats/).fill("zzzz-no-such-words");
await page.waitForTimeout(500);
const count = await page.getByText(/of 90 beats/).innerText();
console.log("search 'zzzz-no-such-words':", count);
await browser.close();
