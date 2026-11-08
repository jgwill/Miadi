// Which activity grows memory, and whether it is the page's heap or the engine.
// MODE=idle|graph|sheets|beats|full, KIND=webkit|chromium, ROUNDS=n.
// WebKit: web process RSS per round. Chromium: also JS heap after a forced GC
// and DOM counters (which count detached nodes and live listeners).
import { BASE, logger, launch, newPage, bar, graphAtRest, drag, along, historyStats, webProcessRssMb } from "./lib.mjs";

const KIND = process.env.KIND ?? "webkit";
const MODE = process.env.MODE ?? "full";
const ROUNDS = Number(process.env.ROUNDS ?? 10);
const { out, check, step, summary } = logger(`mem-${KIND}-${MODE}${process.env.LAYOUT ? `-${process.env.LAYOUT}` : ""}${process.env.NO_SIV ? `-siv-${process.env.NO_SIV}` : ""}`);
const { browser, ctx } = await launch(KIND, "iPhone 14");
const { page, events } = await newPage(ctx, out, { chromiumTouch: KIND !== "webkit" });
page.setDefaultTimeout(10000);
if (process.env.LAYOUT) await page.addInitScript((v) => { try { localStorage.setItem("ncp.beats.layout", v); } catch {} }, process.env.LAYOUT);
// NO_SIV=1 drops scrollIntoView; NO_SIV=debounce runs only the last one after 250ms of quiet (a scroll on lift)
if (process.env.NO_SIV === "1") await page.addInitScript(() => { Element.prototype.scrollIntoView = function () {}; });
if (process.env.NO_SIV === "debounce")
  await page.addInitScript(() => {
    const original = Element.prototype.scrollIntoView;
    let timer = 0;
    Element.prototype.scrollIntoView = function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => original.apply(this, args), 250);
    };
  });
const cdp = KIND === "webkit" ? null : await ctx.newCDPSession(page);
if (cdp) await cdp.send("Performance.enable");

const sweep = async (from, to, steps) => {
  const box = await page.getByRole("slider").boundingBox();
  await drag(page, along(box, from, to, steps), { stepMs: 8 });
};
const measure = async (label) => {
  const dom = await page.evaluate(() => document.getElementsByTagName("*").length).catch(() => -1);
  const extra0 = {};
  let extra = extra0;
  if (cdp) {
    const natural = await cdp.send("Runtime.getHeapUsage");
    extra.naturalMb = +(natural.usedSize / 1048576).toFixed(1);
    await cdp.send("HeapProfiler.collectGarbage");
    await cdp.send("HeapProfiler.collectGarbage");
    const heap = await cdp.send("Runtime.getHeapUsage");
    const counters = await cdp.send("Memory.getDOMCounters");
    extra = { ...extra, heapMb: +(heap.usedSize / 1048576).toFixed(1), counters };
  }
  const rss = webProcessRssMb().webMb;
  const h = await historyStats(page);
  const row = { label, dom, rss, ...extra, hist: h.replace };
  out(`  ${JSON.stringify(row)}`);
  return row;
};

const rows = [];
await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
rows.push(await measure("start"));
for (let round = 1; round <= ROUNDS; round++) {
  await step(`round ${round}`, async () => {
    const t = Date.now();
    if (MODE === "idle") await page.waitForTimeout(15000);
    if (MODE === "graph" || MODE === "full") {
      await sweep(0.02, 0.99, 45);
      await sweep(0.99, 0.02, 45);
      const scroller = page.locator(".ncp-graph-scroll");
      for (let i = 0; i < 10; i++) {
        await scroller.evaluate((el) => el.scrollBy({ left: 360, behavior: "smooth" }));
        await page.waitForTimeout(60);
      }
      await graphAtRest(page, 300);
    }
    if (MODE === "sheets" || MODE === "full") {
      for (let i = 0; i < 4; i++) {
        await bar(page).getByRole("button", { name: /^(more|storybeats|overview)/ }).last().tap();
        await page.waitForTimeout(300);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        await bar(page).getByRole("button", { name: /^ask/ }).tap();
        await page.waitForTimeout(300);
        await page.getByRole("dialog").getByRole("button", { name: "Done" }).tap();
        await page.waitForTimeout(300);
      }
    }
    if (MODE === "beats" || MODE === "full") {
      await bar(page).getByRole("button", { name: /^beats/ }).tap();
      await page.waitForTimeout(600);
      await sweep(0.02, 0.99, 30);
      await page.waitForTimeout(300);
      await sweep(0.99, 0.3, 20);
      await page.waitForTimeout(300);
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => window.scrollBy(0, 900));
        await page.waitForTimeout(80);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await bar(page).getByRole("button", { name: /^graph/ }).tap();
      await page.waitForTimeout(700);
    }
    if (MODE === "beatsMount") {
      for (let i = 0; i < 5; i++) {
        await bar(page).getByRole("button", { name: /^beats/ }).tap();
        await page.waitForTimeout(700);
        await bar(page).getByRole("button", { name: /^graph/ }).tap();
        await page.waitForTimeout(500);
      }
    }
    if (MODE === "beatsSweep" || MODE === "beatsScroll") {
      if (round === 1) {
        await bar(page).getByRole("button", { name: /^beats/ }).tap();
        await page.waitForTimeout(800);
      }
      if (MODE === "beatsSweep") {
        await sweep(0.02, 0.99, 30);
        await page.waitForTimeout(300);
        await sweep(0.99, 0.3, 20);
        await page.waitForTimeout(300);
      } else {
        await page.evaluate(() => window.scrollTo(0, 0));
        for (let i = 0; i < 30; i++) {
          await page.evaluate(() => window.scrollBy(0, 900));
          await page.waitForTimeout(60);
        }
      }
    }
    if (Date.now() - t < 3000) await page.waitForTimeout(3000);
    rows.push(await measure(`round ${round}`));
  });
}
const TAIL = Number(process.env.IDLE_TAIL ?? 0);
for (let i = 1; i <= TAIL; i++) {
  await page.waitForTimeout(15000);
  rows.push(await measure(`idle +${i * 15}s`));
}
const first = rows[1] ?? rows[0];
const last = rows[rows.length - 1];
out(`\nseries rss: ${rows.map((r) => r.rss).join(" ")}`);
if (cdp) {
  out(`series heapMb: ${rows.map((r) => r.heapMb).join(" ")}`);
  out(`series naturalMb (before forced GC): ${rows.map((r) => r.naturalMb).join(" ")}`);
  out(`series nodes: ${rows.map((r) => r.counters.nodes).join(" ")}`);
  out(`series listeners: ${rows.map((r) => r.counters.jsEventListeners).join(" ")}`);
}
check("page alive, no errors", !events.some((e) => e === "CRASH" || e.startsWith("PAGEERROR")));
out(`round1 -> last: rss ${first.rss} -> ${last.rss}; heap ${first.heapMb} -> ${last.heapMb}`);
summary();
await browser.close();
