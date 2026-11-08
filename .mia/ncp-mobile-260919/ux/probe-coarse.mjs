import { chromium } from "@playwright/test";
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
await p.goto("http://127.0.0.1:3335/ncp/studio/catalyst-of-change?view=graph", { waitUntil: "networkidle" });
await p.waitForTimeout(1500);
console.log(await p.evaluate(() => ({
  coarse: matchMedia("(pointer: coarse)").matches, hover: matchMedia("(hover: none)").matches,
  hint: document.querySelector("p.font-mono.text-xs.text-slate-500")?.textContent,
  scrubH: document.querySelector("[role=slider]")?.getBoundingClientRect().height,
  snap: getComputedStyle(document.querySelector(".ncp-graph-scroll")).scrollSnapType,
})));
await p.waitForTimeout(2000);
console.log(await p.evaluate(() => ({ hint: document.querySelector("p.font-mono.text-xs.text-slate-500")?.textContent, scrubH: document.querySelector("[role=slider]")?.getBoundingClientRect().height })));
await b.close();
