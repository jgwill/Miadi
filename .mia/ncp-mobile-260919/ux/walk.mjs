// Walks the NCP studio the way a person would on a phone or tablet, one viewport
// per run, and leaves a screenshot at every point where a judgement is needed
// plus a JSON line of measurements. Read-only: the browser holds no credential.
//
//   VIEWPORT=390x844 TAG=p390 node .mia/ncp-mobile-260919/ux/walk.mjs
//   TASKS=list,overview,... limits the walk.  LIVE=1 sends a real chat turn.
import { chromium } from "@playwright/test";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";

const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const DIR = "/a/src/Miadi-18/.mia/ncp-mobile-260919/ux";
const SHOTS = `${DIR}/shots`;
mkdirSync(SHOTS, { recursive: true });
const [W, H] = (process.env.VIEWPORT ?? "390x844").split("x").map(Number);
const TAG = process.env.TAG ?? `p${W}`;
const ONLY = process.env.TASKS ? new Set(process.env.TASKS.split(",")) : null;
const LIVE = process.env.LIVE === "1";
const LOG = `${DIR}/walk-${TAG}.jsonl`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
// Playwright re-applies its own media emulation after a full-page capture,
// which drops these features (measured 2026-09-19); they are sent again after
// every screenshot and at the start of every task.
const touch = () => cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }, { name: "hover", value: "none" }] });
await touch();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

const note = (task, data) => {
  const line = JSON.stringify({ tag: TAG, task, ...data });
  console.log(line);
  appendFileSync(LOG, line + "\n");
};
// Captures go through CDP and never beyond the viewport: a full-page capture
// (Playwright's or CDP's captureBeyondViewport) kills the pointer/hover
// emulation for the rest of the session, and no re-send brings it back
// (measured 2026-09-19). A "full" shot is the top and the bottom of the page.
const capture = async (path) => {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(path, Buffer.from(data, "base64"));
};
const shot = async (name, full = false) => {
  const path = `${SHOTS}/${TAG}-${name}.png`;
  if (!full) {
    await capture(path);
    return path;
  }
  const y = await page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  await capture(`${SHOTS}/${TAG}-${name}-top.png`);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(250);
  await capture(`${SHOTS}/${TAG}-${name}-end.png`);
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.waitForTimeout(150);
  return path;
};
const bar = () => page.getByRole("navigation", { name: "Studio views" });
const settle = (ms = 600) => page.waitForTimeout(ms);
const phone = async () => bar().isVisible();

/** Change view the way the current chrome offers it: bottom bar + sheet, or the top tabs. */
const goView = async (name) => {
  if (await phone()) {
    if (["overview", "graph", "storybeats"].includes(name)) {
      const label = name === "storybeats" ? "beats" : name;
      await bar().getByRole("button", { name: new RegExp(`^${label}`) }).tap();
    } else {
      await bar().locator("button").last().tap();
      await settle(500);
      await page.getByRole("dialog", { name: "the story's views" }).getByRole("button", { name: new RegExp(`^${name}`) }).tap();
    }
  } else {
    await page.locator("nav.md\\:flex button", { hasText: new RegExp(`^${name}`) }).first().tap();
  }
  await settle(800);
};
const openAsk = async () => {
  if (await phone()) await bar().getByRole("button", { name: /^ask/ }).tap();
  else await page.getByRole("button", { name: "Open the reading positions" }).tap();
  await settle(500);
};

/** Chrome heights, small targets, small text, overflow — the numbers behind the eye. */
const measure = () =>
  page.evaluate(() => {
    const rect = (el) => (el ? el.getBoundingClientRect() : null);
    const h = (el) => (el ? Math.round(rect(el).height) : 0);
    const shown = (el) => el && getComputedStyle(el).display !== "none";
    const portal = document.querySelector('nav[aria-label="Primary"]');
    const header = document.querySelector("main > div.border-b");
    const tabs = document.querySelector("nav.md\\:flex");
    const sticky = document.querySelector(".sticky.top-0");
    const bottom = document.querySelector('nav[aria-label="Studio views"]');
    const vh = window.innerHeight;
    const chrome = h(portal) + h(header) + (shown(tabs) ? h(tabs) : 0) + h(sticky) + (shown(bottom) ? h(bottom) : 0);
    const small = [];
    for (const el of document.querySelectorAll("button, a, [role=button], input, select, textarea, summary, [role=slider]")) {
      const r = rect(el);
      if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > vh) continue;
      if (getComputedStyle(el).visibility === "hidden") continue;
      if (r.height < 40 || r.width < 40) {
        small.push({ tag: el.tagName.toLowerCase(), text: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.top) });
      }
    }
    const tiny = new Map();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const t = walker.currentNode;
      if (!t.textContent.trim()) continue;
      const el = t.parentElement;
      const r = rect(el);
      if (!r || r.width === 0 || r.bottom < 0 || r.top > vh) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 11) tiny.set(`${fs}px`, (tiny.get(`${fs}px`) ?? 0) + 1);
    }
    const tab = document.querySelector('nav[aria-label="Studio views"] button');
    return {
      coarse: matchMedia("(pointer: coarse)").matches,
      cssFresh: tab ? getComputedStyle(tab).minHeight : null,
      vh,
      portalNav: h(portal),
      studioHeader: h(header),
      topTabs: shown(tabs) ? h(tabs) : 0,
      stickyBar: h(sticky),
      bottomBar: shown(bottom) ? h(bottom) : 0,
      chrome,
      contentShare: Math.round(((vh - chrome) / vh) * 100),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      docHeight: document.documentElement.scrollHeight,
      smallTargets: small.filter((s) => !/Skip to Content/.test(s.text)).slice(0, 40),
      smallTargetCount: small.length,
      tinyText: Object.fromEntries(tiny),
    };
  });

const tasks = {
  async list() {
    await page.goto(`${BASE}/ncp`, { waitUntil: "networkidle" });
    await settle();
    await shot("list-top");
    const m = await measure();
    const firstCard = await page.locator("main li.group").first().boundingBox();
    const projectsHeading = await page.getByRole("heading", { name: /Projects/ }).boundingBox();
    note("list", { ...m, firstCardY: firstCard && Math.round(firstCard.y), projectsHeadingY: projectsHeading && Math.round(projectsHeading.y) });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await settle(300);
    await shot("list-bottom");
    await shot("list-full", true);
    const card = page.locator("main li.group", { hasText: "catalyst-of-change" }).first();
    await card.scrollIntoViewIfNeeded();
    const box = await card.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 20);
    const navigated = await page.waitForURL(/\/ncp\/studio\/catalyst-of-change/, { timeout: 40000 }).then(() => true).catch(() => false);
    await settle(800);
    note("list", { openedFromCardBody: navigated, url: page.url() });
    await shot("list-after-tap");
  },

  async overview() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change`, { waitUntil: "networkidle" });
    await settle(800);
    await shot("overview-top");
    note("overview", await measure());
    await page.evaluate(() => window.scrollTo(0, 700));
    await settle(300);
    await shot("overview-scrolled");
    await shot("overview-full", true);
  },

  async grandmother() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=storybeats`, { waitUntil: "networkidle" });
    await settle(1000);
    await shot("beats-top");
    note("beats", await measure());
    const search = page.getByPlaceholder(/Find in \d+ beats/);
    await search.tap();
    await settle(300);
    await search.fill("grandmother");
    await settle(600);
    await shot("beats-search-grandmother");
    const count = await page.getByText(/of \d+ beats/).innerText().catch(() => "n/a");
    const hits = await page.locator("[data-beat-id]").count();
    const journalHits = await page.locator("[data-beat-id]", { hasText: /journal/i }).count();
    note("grandmother", { count, hits, journalHits });
    await search.fill("journal");
    await settle(600);
    await shot("beats-search-journal");
    note("grandmother", { journalCount: await page.getByText(/of \d+ beats/).innerText().catch(() => "n/a") });
    const first = page.locator("[data-beat-id]").first();
    await first.locator("h4, .line-clamp-2").first().tap();
    await settle(800);
    await shot("beats-journal-focused");
    note("grandmother", { url: page.url(), focusedInList: await page.locator("[data-beat-id] .border-indigo-500").count() });
    await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "outline" }).tap();
    await settle(600);
    await shot("beats-journal-outline");
    await page.getByRole("button", { name: "Clear the search" }).tap();
    await settle(400);
    await shot("beats-outline-all");
    note("outline", await measure());
    await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "cards" }).tap();
    await settle(300);
    // the filter row: does it say it scrolls?
    const chips = await page.locator("button[aria-pressed].rounded-full").evaluateAll((els) => els.map((e) => ({ t: e.textContent.trim(), r: Math.round(e.getBoundingClientRect().right) })));
    note("filters", { chips, vw: W });
  },

  async beat60() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
    await settle(1200);
    await shot("graph-top");
    const m = await measure();
    const strip = page.getByRole("slider");
    const box = await strip.boundingBox();
    const readRow = await page.getByRole("button", { name: /read it/ }).boundingBox();
    const legend = await page.locator("summary, .hidden.space-y-3").filter({ hasText: /colours mean|abstraction/ }).first().boundingBox().catch(() => null);
    const graphBox = await page.locator(".ncp-graph-scroll").boundingBox();
    note("graph", { ...m, scrubber: box && { y: Math.round(box.y), h: Math.round(box.height), w: Math.round(box.width), pxPerBeat: +(box.width / 90).toFixed(2) }, readRowY: readRow && Math.round(readRow.y), readRowBottom: readRow && Math.round(readRow.y + readRow.height), graphBox: graphBox && { y: Math.round(graphBox.y), h: Math.round(graphBox.height) }, legendY: legend && Math.round(legend.y) });
    // a thumb aiming for beat 60 of 90, then a thumb that is 12px off
    await page.touchscreen.tap(box.x + box.width * (59.5 / 90), box.y + box.height / 2);
    await settle(900);
    const exact = await strip.getAttribute("aria-valuenow");
    await page.touchscreen.tap(box.x + box.width * (59.5 / 90) + 12, box.y + box.height / 2);
    await settle(900);
    const off12 = await strip.getAttribute("aria-valuenow");
    note("beat60", { exactTap: exact, tap12pxRight: off12, caption: (await page.locator("[data-ncp-scrubber] p").innerText()).replace(/\s+/g, " ") });
    let guard = 0;
    while (Number(await strip.getAttribute("aria-valuenow")) !== 60 && guard++ < 8) {
      const n = Number(await strip.getAttribute("aria-valuenow"));
      const btn = page.getByRole("button", { name: n < 60 ? "Next beat" : "Previous beat" });
      await btn.scrollIntoViewIfNeeded();
      await btn.tap();
      await settle(400);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle(300);
    note("beat60", { afterNudges: await strip.getAttribute("aria-valuenow"), nudges: guard });
    await shot("graph-beat60");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await settle(300);
    await shot("graph-beat60-bottom");
    const read = page.getByRole("button", { name: /read it/ });
    await read.scrollIntoViewIfNeeded();
    await read.tap();
    await settle(1200);
    await shot("beats-beat60-read");
    const focused = await page.locator("[data-beat-id]").evaluateAll((els, id) => {
      const el = els.find((e) => e.getAttribute("data-beat-id") === id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight };
    }, new URL(page.url()).searchParams.get("beat"));
    note("beat60", { url: page.url(), focusedCardRect: focused });
    // compact density; then a swipe along the line and a tap on the centred beat
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
    await settle(800);
    await page.getByRole("button", { name: "compact", exact: true }).tap();
    await settle(600);
    await shot("graph-compact");
    await page.getByRole("button", { name: "cards", exact: true }).tap();
    await settle(400);
    const scroller = page.locator(".ncp-graph-scroll");
    const sb = await scroller.boundingBox();
    await page.touchscreen.tap(sb.x + sb.width * 0.5, sb.y + sb.height * 0.5);
    await settle(1000);
    note("graph", { afterTapOnLine: page.url() });
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph&beat=beat_45`, { waitUntil: "networkidle" });
    await settle(1200);
    await shot("graph-deeplink-45");
    note("graph", { deeplinkCaption: (await page.locator("[data-ncp-scrubber] p").innerText()).replace(/\s+/g, " ") });
  },

  async players() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change`, { waitUntil: "networkidle" });
    await settle(800);
    if (await phone()) {
      await bar().locator("button").last().tap();
      await settle(500);
      await shot("more-sheet");
      note("more", await measure());
      await page.getByRole("dialog", { name: "the story's views" }).getByRole("button", { name: /^players/ }).tap();
      await settle(800);
    } else {
      await goView("players");
    }
    await shot("players-top");
    const cards = await page.locator("main .group.relative.overflow-hidden").count();
    const heights = await page.locator("main .group.relative.overflow-hidden").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    note("players", { cards, heights, ...(await measure()) });
    await shot("players-full", true);
    await goView("perspectives");
    await shot("perspectives-top");
    await goView("dynamics");
    await shot("dynamics-top");
    await goView("storypoints");
    await shot("storypoints-top");
    await shot("storypoints-full", true);
  },

  async tones() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=graph`, { waitUntil: "networkidle" });
    await settle(1000);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await settle(500);
    await shot("tones-closed");
    const summary = page.locator("summary", { hasText: "What the colours mean" });
    if (await summary.count()) {
      await summary.evaluate((el) => el.click());
      await settle(600);
      await summary.scrollIntoViewIfNeeded();
      await settle(200);
    }
    await shot("tones-open");
    await page.evaluate(() => window.scrollBy(0, 320));
    await settle(200);
    await shot("tones-open-2");
    await shot("tones-full", true);
  },

  async validation() {
    await page.goto(`${BASE}/ncp/studio/shawshank-redemption`, { waitUntil: "networkidle" });
    await settle(1000);
    await shot("shawshank-overview");
    if (await phone()) {
      note("validation", { moreTabText: (await bar().locator("button").last().innerText()).replace(/\s+/g, " ") });
      await bar().locator("button").last().tap();
      await settle(500);
      await shot("shawshank-more");
      await page.getByRole("dialog", { name: "the story's views" }).getByRole("button", { name: /^validation/ }).tap();
      await settle(900);
    } else {
      await goView("validation");
    }
    await shot("validation-top");
    note("validation", await measure());
    await page.evaluate(() => window.scrollBy(0, 560));
    await settle(300);
    await shot("validation-scrolled");
    const places = page.getByText(/\d+ places/).first();
    if (await places.count()) {
      await places.scrollIntoViewIfNeeded();
      await places.tap();
      await settle(400);
      await shot("validation-places-open");
    }
    await shot("validation-full", true);
    // the graph of a story with no tones: what does the reader see?
    await goView("graph");
    await settle(800);
    await shot("shawshank-graph");
  },

  async ask() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change`, { waitUntil: "networkidle" });
    await settle(800);
    await openAsk();
    await shot("ask-open");
    const sheet = page.getByRole("dialog", { name: "the reading positions" });
    note("ask", { ...(await measure()), sheetBox: await sheet.boundingBox() });
    const ta = sheet.locator("textarea");
    await ta.tap();
    await ta.fill("Which beat is about the grandmother's journal, and what does it do?");
    await settle(300);
    await shot("ask-typed");
    if (!LIVE) await sheet.getByRole("checkbox").check();
    const t0 = Date.now();
    await sheet.getByRole("button", { name: LIVE ? "Ask" : "Show the prompt" }).tap();
    await settle(800);
    await shot("ask-busy");
    await sheet.locator("text=reading the lattice…").waitFor({ state: "detached", timeout: 120000 }).catch(() => {});
    await settle(800);
    note("ask", { answerMs: Date.now() - t0, live: LIVE });
    await shot("ask-answer");
    const links = sheet.locator("button.mx-0\\.5");
    const n = await links.count();
    const labels = [];
    for (let i = 0; i < Math.min(n, 8); i++) labels.push(await links.nth(i).innerText());
    const errText = await sheet.locator(".text-rose-400").first().innerText().catch(() => "");
    note("ask", { linkCount: n, labels, error: errText.slice(0, 200) });
    if (n > 0) {
      await links.first().tap();
      await settle(1200);
      await shot("ask-followed-link");
      note("ask", { afterLink: page.url(), sheetStillOpen: await sheet.isVisible().catch(() => false) });
    }
    await sheet.locator(".overflow-y-auto").first().evaluate((el) => el.scrollTo(0, 0)).catch(() => {});
    await settle(200);
    await shot("ask-transcript-top");
    // close by the grabber and reopen: the draft/answer survive?
    await page.getByRole("button", { name: /Drag down or press to close the reading positions/ }).tap().catch(() => {});
    await settle(500);
    await openAsk();
    note("ask", { turnsAfterReopen: await page.getByRole("dialog", { name: "the reading positions" }).locator(".rounded-xl.px-3").count() });
    await shot("ask-reopened");
  },

  async terminology() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=terminology`, { waitUntil: "networkidle" });
    await settle(1000);
    await shot("terminology-view");
    note("terminology-view", await measure());
    const input = page.getByPlaceholder(/sense of self/);
    await input.tap();
    await input.fill("holistic");
    await settle(900);
    await shot("terminology-view-search");
    await page.goto(`${BASE}/ncp/terminology`, { waitUntil: "networkidle" });
    await settle(1000);
    await shot("terminology-page");
    note("terminology-page", await measure());
    await page.evaluate(() => window.scrollTo(0, 500));
    await settle(300);
    await shot("terminology-page-scrolled");
    const input2 = page.getByPlaceholder(/Search every section/);
    await input2.fill("story goal");
    await settle(900);
    await input2.scrollIntoViewIfNeeded();
    await shot("terminology-page-search");
    await shot("terminology-page-full", true);
  },

  async portalnav() {
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change`, { waitUntil: "networkidle" });
    await settle(800);
    await page.getByRole("button", { name: "Section menu" }).tap();
    await settle(500);
    await shot("portal-menu-open");
    await page.getByRole("button", { name: "Section menu" }).tap();
    await settle(300);
    await page.getByRole("button", { name: "enable editing" }).tap().catch(() => {});
    await settle(500);
    await shot("enable-editing-open");
    const cred = page.locator("main > div.border-b");
    note("portalnav", { header: await cred.innerText().catch(() => ""), ...(await measure()) });
    // scroll down the beats: does the header leave, does the sticky bar stay?
    await page.goto(`${BASE}/ncp/studio/catalyst-of-change?view=storybeats`, { waitUntil: "networkidle" });
    await settle(1000);
    await page.evaluate(() => window.scrollTo(0, 2200));
    await settle(400);
    await shot("beats-mid-scroll");
    note("scrolled", await measure());
  },
};

/** The dev server restarts under the walk; wait for it rather than record its absence. */
const up = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/ncp`, { method: "HEAD" });
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 5000));
  }
  return false;
};

const order = ["list", "overview", "grandmother", "beat60", "players", "tones", "validation", "ask", "terminology", "portalnav"];
for (const name of order) {
  if (ONLY && !ONLY.has(name)) continue;
  for (let attempt = 1; attempt <= 3; attempt++) {
    await up();
    try {
      await touch();
      await tasks[name]();
      break;
    } catch (e) {
      const msg = String(e);
      if (/ERR_CONNECTION_REFUSED|ERR_EMPTY_RESPONSE|net::ERR/.test(msg) && attempt < 3) {
        note(name, { retry: attempt, reason: msg.slice(0, 80) });
        await new Promise((r) => setTimeout(r, 8000));
        continue;
      }
      note(name, { error: msg.slice(0, 400) });
      await shot(`${name}-error`).catch(() => {});
      break;
    }
  }
}
note("errors", { pageErrors: errors });
await browser.close();
