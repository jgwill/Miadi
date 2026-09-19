// A long session in one document, WebKit iPhone 14: sweeps, swipes, typed
// jumps, sheets, the beats list and its scrubber, round after round. Samples
// the DOM, the drawn window, the web process RSS and the history write rate.
import { BASE, logger, launch, newPage, bar, shot, graphAtRest, graphState, drag, along, historyStats, webProcessRssMb } from "./lib.mjs";

const KIND = process.env.KIND ?? "webkit";
const ROUNDS = Number(process.env.ROUNDS ?? 20);
const { out, check, step, summary } = logger(`long-${KIND}`);
const { browser, ctx } = await launch(KIND, "iPhone 14");
const { page, events } = await newPage(ctx, out, { chromiumTouch: KIND !== "webkit" });
page.setDefaultTimeout(10000);
const STORY = "catalyst-of-change";

const sample = async (label) => {
  const s = await page
    .evaluate(() => ({
      nodes: document.getElementsByTagName("*").length,
      marks: document.querySelectorAll("[data-ncp-beat]").length,
      styles: document.querySelectorAll("style").length,
      y: Math.round(scrollY),
    }))
    .catch((e) => ({ dead: String(e).slice(0, 120) }));
  const h = await historyStats(page);
  const mem = webProcessRssMb();
  out(`  [${label}] ${JSON.stringify(s)} hist=${JSON.stringify({ r: h.replace, p: h.push, max10: h.maxReplaceIn10s, err: h.errors?.length })} rss=${JSON.stringify(mem)}`);
  return { ...s, ...h, mem };
};

const sweep = async (from, to, steps) => {
  const box = await page.getByRole("slider").boundingBox();
  await drag(page, along(box, from, to, steps), { stepMs: 8 });
};
const typeBeat = async (n) => {
  await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
  const f = page.getByRole("textbox", { name: /Go to beat number/ });
  await f.fill(String(n));
  await f.press("Enter");
};

const samples = [];
await step("warm up: open the graph", async () => {
  await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  samples.push(await sample("start graph"));
});

const t0 = Date.now();
for (let round = 1; round <= ROUNDS; round++) {
  await step(`round ${round}`, async () => {
    await bar(page).getByRole("button", { name: /^graph/ }).tap();
    await page.waitForTimeout(400);
    await sweep(0.02, 0.99, 45);
    await sweep(0.99, 0.02, 45);
    const scroller = page.locator(".ncp-graph-scroll");
    for (let i = 0; i < 10; i++) {
      await scroller.evaluate((el) => el.scrollBy({ left: 360, behavior: "smooth" }));
      await page.waitForTimeout(60);
    }
    await typeBeat(1 + ((round * 37) % 90));
    await page.waitForTimeout(500);
    await graphAtRest(page, 300);
    const g = await graphState(page);
    if (g.centre !== `beat_${String(g.slider).padStart(2, "0")}` || !g.visibleMarks) out(`  !! graph out of step ${JSON.stringify(g)}`);
    await bar(page).getByRole("button", { name: /^more/ }).tap();
    await page.waitForTimeout(350);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(350);
    await bar(page).getByRole("button", { name: /^ask/ }).tap();
    await page.waitForTimeout(350);
    await page.getByRole("dialog").getByRole("button", { name: "Done" }).tap();
    await page.waitForTimeout(350);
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
    const search = page.getByPlaceholder(/Find in 90 beats/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await search.fill(round % 2 ? "the" : "grandmother");
    await page.waitForTimeout(200);
    await search.fill("");
    await page.waitForTimeout(200);
    if (round % 3 === 0) {
      await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "outline" }).tap();
      await page.waitForTimeout(400);
      await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "cards" }).tap();
      await page.waitForTimeout(400);
    }
    await bar(page).getByRole("button", { name: /^graph/ }).tap();
    await page.waitForTimeout(700);
    samples.push(await sample(`round ${round} graph t=${Math.round((Date.now() - t0) / 1000)}s`));
  });
  if (events.includes("CRASH")) break;
}

await step("verdict", async () => {
  const first = samples[0];
  const last = samples[samples.length - 1];
  const alive = await page.evaluate(() => !!document.querySelector('nav[aria-label="Studio views"]')).catch(() => false);
  check("L1 the page is alive after the session", alive && !events.includes("CRASH"));
  check("L2 no page errors", !events.some((e) => e.startsWith("PAGEERROR")), events.filter((e) => e.startsWith("PAGEERROR")).slice(0, 5));
  check("L3 no history write threw", !(last.errors?.length), last.errors);
  const peak = Math.max(...samples.map((s) => s.maxReplaceIn10s ?? 0));
  check("L4 history writes stay well under WebKit's 100 per 10s", peak < 60, `peak ${peak} replaceState in a 10s window; ${last.replace} in total`);
  check("L5 the DOM in the graph view does not grow over the session", last.nodes <= first.nodes * 1.1, `${first.nodes} -> ${last.nodes} elements; marks ${first.marks} -> ${last.marks}; <style> ${first.styles} -> ${last.styles}`);
  const mems = samples.map((s) => s.mem?.webMb).filter((m) => typeof m === "number");
  out(`  rss series (MB): ${mems.join(" ")}`);
  if (mems.length > 4) {
    const early = Math.max(...mems.slice(1, 4));
    const late = Math.max(...mems.slice(-3));
    check("L6 web process memory levels off (last three rounds within 25% of rounds 1-3)", late <= early * 1.25, `${early}MB -> ${late}MB`);
  }
  await shot(page, `${KIND === "webkit" ? "wk" : "cr"}-L-end`);
});
summary();
await browser.close();
