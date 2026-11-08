import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
await p.goto("http://127.0.0.1:3335/ncp/studio/catalyst-of-change?view=storybeats", { waitUntil: "networkidle" });
await p.waitForTimeout(800);
const r = await p.evaluate(() => {
  const pick = (sel) => [...document.querySelectorAll(sel)].slice(0, 3).map((el) => ({ cls: [...el.classList].filter((c) => /min-h/.test(c)).join(" "), minH: getComputedStyle(el).minHeight, h: Math.round(el.getBoundingClientRect().height), text: (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 20) }));
  return {
    bottomTabs: pick('nav[aria-label="Studio views"] button'),
    layoutBtns: pick('[aria-label="Layout"] button'),
    chips: pick('button[aria-pressed].rounded-full'),
    studioBtns: pick('button.min-h-10'),
    summary: pick('summary'),
    tw: [...document.styleSheets].map((s) => { try { return [...s.cssRules].filter((r) => /\.min-h-(9|10|11|12|14)\b/.test(r.selectorText ?? "")).map((r) => r.cssText) } catch { return [] } }).flat().slice(0, 10),
  };
});
console.log(JSON.stringify(r, null, 1));
await b.close();
