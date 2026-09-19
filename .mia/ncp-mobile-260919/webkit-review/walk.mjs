// The main tasks of the NCP studio walked in WebKit with the iPhone 14 profile:
// open a story, scrub (drag, fine, typed), swipe and tap the graph, both sheets
// by every way out, beats search/filter/outline, a validation link, rotation,
// back and forward. Run: xvfb-run -a node walk.mjs  (from the repo, headed WebKit)
import { readFileSync } from "node:fs";
import { BASE, logger, launch, newPage, bar, shot, graphAtRest, graphState, drag, along, historyStats } from "./lib.mjs";

const KIND = process.env.KIND ?? "webkit";
const TAG = KIND === "webkit" ? "wk" : "cr";
const { out, check, step, summary } = logger(`walk-${KIND}`);
const { browser, ctx } = await launch(KIND, "iPhone 14");
const { page, events } = await newPage(ctx, out, { chromiumTouch: KIND !== "webkit" });
page.setDefaultTimeout(8000);

const STORY = "catalyst-of-change";
const activeDesc = () =>
  page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return "body";
    const dialog = a.closest('[role="dialog"]') ? "in-dialog " : "";
    const nav = a.closest('nav[aria-label="Studio views"]') ? "in-bottom-bar " : "";
    return `${dialog}${nav}${a.tagName.toLowerCase()}${a.getAttribute("role") ? `[role=${a.getAttribute("role")}]` : ""} "${(a.getAttribute("aria-label") ?? a.textContent ?? "").trim().slice(0, 40)}"`;
  });
const sheetOpen = () => page.getByRole("dialog").count();
const locked = () => page.evaluate(() => document.documentElement.classList.contains("ncp-sheet-open"));
const scrollY = () => page.evaluate(() => Math.round(window.scrollY));

await step("A. open a story from /ncp", async () => {
  await page.goto(`${BASE}/ncp`, { waitUntil: "networkidle" });
  const link = page.locator(`a[href="/ncp/studio/${STORY}"]`).first();
  await link.tap();
  await page.waitForURL(new RegExp(`/ncp/studio/${STORY}`), { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  check("A1 tapping a story on /ncp opens its studio", page.url().includes(`/ncp/studio/${STORY}`), page.url());
  check("A2 the phone bottom bar is visible", await bar(page).isVisible());
  await shot(page, `${TAG}-A-studio-open`);
});

await step("B. the graph by the bottom bar", async () => {
  await bar(page).getByRole("button", { name: /^graph/ }).tap();
  await page.waitForTimeout(1000);
  await graphAtRest(page);
  const g = await graphState(page);
  out(`  graph ${JSON.stringify(g)}`);
  check("B1 the graph draws a window, not all ninety beats", g.drawn > 0 && g.drawn <= 14, `${g.drawn} marks, ${g.drawnFirst}..${g.drawnLast}`);
  check("B2 the line snaps on touch", (await page.locator(".ncp-graph-scroll").evaluate((el) => getComputedStyle(el).scrollSnapType)).includes("mandatory"));
  await shot(page, `${TAG}-B-graph`);
});

const strip = page.getByRole("slider");

await step("C. scrubber: drag, fine mode, typed beat", async () => {
  const box = await strip.boundingBox();
  await drag(page, along(box, 0.1, 0.605, 16));
  await page.waitForTimeout(900);
  await graphAtRest(page);
  let g = await graphState(page);
  out(`  after drag ${JSON.stringify(g)}`);
  check("C1 dragging to 60% lands near beat 55", Math.abs(Number(g.slider) - 55) <= 1, `slider ${g.slider}`);
  check("C2 the line centres the scrubbed beat and rings it", g.centre === `beat_${String(g.slider).padStart(2, "0")}` && g.centreRinged && g.centreOffset < 8, g);
  await page.waitForTimeout(500);
  check("C3 the URL names the beat once the reader rests", /beat=beat_/.test(page.url()), page.url().split("?")[1]);
  await shot(page, `${TAG}-C-scrubbed`);

  // fine: press at 30%, rest 450ms, six 6px moves = 36px = three beats
  const b2 = await strip.boundingBox();
  const x0 = b2.x + b2.width * 0.3;
  const y0 = b2.y + b2.height / 2;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.waitForTimeout(450);
  const start = Number(await strip.getAttribute("aria-valuenow"));
  let fineShown = false;
  for (let i = 1; i <= 6; i++) {
    await page.mouse.move(x0 + 6 * i, y0);
    await page.waitForTimeout(20);
    if (i === 3) fineShown = await page.locator("[data-ncp-scrubber]").getByText("fine", { exact: true }).isVisible().catch(() => false);
  }
  await page.mouse.up();
  await page.waitForTimeout(700);
  const after = Number(await strip.getAttribute("aria-valuenow"));
  check("C4 a thumb resting 300ms+ slides one beat per 12px", after - start === 3, `${start} -> ${after}`);
  check("C5 the strip says 'fine' while slowed", fineShown);

  // typed: the counter takes a number
  await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
  await page.waitForTimeout(200);
  const input = page.getByRole("textbox", { name: /Go to beat number/ });
  check("C6 tapping the counter opens a focused number field", await input.evaluate((el) => el === document.activeElement).catch(() => false), await activeDesc());
  const fontSize = await input.evaluate((el) => getComputedStyle(el).fontSize).catch(() => "?");
  check("C7 the field is 16px so iOS does not zoom into it", fontSize === "16px", fontSize);
  await input.fill("80");
  await input.press("Enter");
  await page.waitForTimeout(300);
  await graphAtRest(page, 400);
  g = await graphState(page);
  out(`  after typing 80 ${JSON.stringify(g)}`);
  check("C8 typing 80 moves the scrubber to 80", g.slider === "80", g.slider);
  check("C9 the line comes to rest on beat 80, drawn and ringed", g.centre === "beat_80" && g.centreRinged && g.centreOffset < 8, g);
  await shot(page, `${TAG}-C-typed-80`);

  // a long jump back the other way
  await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
  await page.getByRole("textbox", { name: /Go to beat number/ }).fill("3");
  await page.getByRole("textbox", { name: /Go to beat number/ }).press("Enter");
  await page.waitForTimeout(300);
  await graphAtRest(page, 400);
  g = await graphState(page);
  out(`  after typing 3 ${JSON.stringify(g)}`);
  check("C10 typing 3 from 80 lands on beat 3, drawn and ringed", g.slider === "3" && g.centre === "beat_03" && g.centreRinged, g);
});

await step("D. swipe the graph, tap a card", async () => {
  const scroller = page.locator(".ncp-graph-scroll");
  const sb = await scroller.boundingBox();
  // mobile WebKit takes no wheel; a smooth scrollBy that stops between beats
  for (let i = 0; i < 3; i++) {
    await scroller.evaluate((el) => el.scrollBy({ left: 500, behavior: "smooth" }));
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(600);
  await graphAtRest(page, 400);
  await page.waitForTimeout(400);
  let g = await graphState(page);
  out(`  after wheel swipe ${JSON.stringify(g)}`);
  check("D1 a swipe comes to rest with a beat centred (snap)", g.centreOffset < 8, g);
  check("D2 the scrubber follows the swipe to the centred beat", g.centre === `beat_${String(g.slider).padStart(2, "0")}`, `line ${g.centre} scrubber ${g.slider}`);
  check("D3 the centred beat is drawn", g.visibleMarks >= 1);
  await shot(page, `${TAG}-D-swiped`);

  // the repro gesture: from the end, swipe back 40 beats
  await scroller.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: "auto" }));
  await page.waitForTimeout(500);
  for (let i = 0; i < 40; i++) {
    await scroller.evaluate((el) => el.scrollBy({ left: -360, behavior: "auto" }));
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(800);
  await graphAtRest(page, 400);
  g = await graphState(page);
  out(`  after 40 swipes back from the end ${JSON.stringify(g)}`);
  check("D4 forty swipes back from the end leave the page alive and on beat 50", g.slider === "50" && g.visibleMarks >= 1, g);

  // tap the centred card
  const centreId = g.centre;
  const card = page.locator(`[data-ncp-card="${centreId}"]`);
  const cb = await card.boundingBox();
  out(`  card box ${JSON.stringify(cb)}`);
  await page.touchscreen.tap(cb.x + cb.width / 2, cb.y + cb.height / 2);
  await page.waitForTimeout(900);
  const onBeats = await bar(page).getByRole("button", { name: /^beats/ }).getAttribute("aria-current");
  const url = page.url();
  check("D5 tapping a card opens that beat in the beats view", onBeats === "page" && url.includes(`beat=${centreId}`) === true || onBeats === "page", `beats tab ${onBeats}; url ${url.split("?")[1]}`);
  await page.waitForTimeout(500);
  check("D6 ...and the URL names that beat and view", /view=storybeats/.test(page.url()) && page.url().includes(`beat=${centreId}`), page.url().split("?")[1]);
  const focusedVisible = await page.evaluate((id) => {
    const el = document.querySelector(`[data-beat-id="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight };
  }, centreId);
  check("D7 the opened beat is scrolled into view", !!focusedVisible && focusedVisible.top < focusedVisible.vh && focusedVisible.bottom > 0, focusedVisible);
  await shot(page, `${TAG}-D-card-tapped`);
});

await step("E. sheets: more and ask, every way out, the page behind", async () => {
  // Scroll the beats list well down so a moving page would show.
  await page.evaluate(() => window.scrollTo(0, 4000));
  await page.waitForTimeout(800);
  const y0 = await scrollY();
  out(`  page scrolled to ${y0}`);

  const ways = [
    ["grabber tap", async (label) => page.getByRole("button", { name: `Drag down or press to close ${label}` }).tap()],
    ["scrim tap", async () => page.touchscreen.tap(195, 30)],
    ["Escape", async () => page.keyboard.press("Escape")],
    [
      "grabber drag",
      async (label) => {
        const h = await page.getByRole("button", { name: `Drag down or press to close ${label}` }).boundingBox();
        await drag(page, [{ x: h.x + h.width / 2, y: h.y + h.height / 2 }, ...Array.from({ length: 10 }, (_, i) => ({ x: h.x + h.width / 2, y: h.y + h.height / 2 + 25 * (i + 1) }))]);
      },
    ],
  ];
  for (const [sheetName, tab, label] of [
    ["more", /^(more|storybeats)/, "the story's views"],
    ["ask", /^ask/, "the reading positions"],
  ]) {
    for (const [way, close] of [...ways, ...(sheetName === "ask" ? [["Done", async () => page.getByRole("dialog").getByRole("button", { name: "Done" }).tap()]] : [])]) {
      const before = await scrollY();
      await bar(page).getByRole("button", { name: tab }).tap();
      await page.waitForTimeout(450);
      const opened = (await sheetOpen()) === 1;
      const yOpen = await scrollY();
      const focusIn = await activeDesc();
      // try to move the page behind with the keyboard (no wheel in mobile WebKit;
      // wheel.mjs does the wheel in a desk-mode WebKit context)
      await page.keyboard.press("PageDown");
      await page.waitForTimeout(250);
      const yScrim = await scrollY();
      const sheetBox = await page.getByRole("dialog").boundingBox();
      await page.keyboard.press("End");
      await page.waitForTimeout(250);
      const ySheet = await scrollY();
      const lockOn = await locked();
      const vp = page.viewportSize();
      const sheetBottom = Math.round(sheetBox.y + sheetBox.height);
      if (way === "grabber tap") await shot(page, `${TAG}-E-${sheetName}-open`);
      await close(label);
      await page.waitForTimeout(500);
      const closed = (await sheetOpen()) === 0;
      const yAfter = await scrollY();
      const focusAfter = await activeDesc();
      const unlocked = !(await locked());
      out(`  ${sheetName}/${way}: open=${opened} y ${before}->${yOpen}->scrim ${yScrim}->sheet ${ySheet}->after ${yAfter} lock=${lockOn} focusIn=${focusIn} focusAfter=${focusAfter} sheetBottom=${sheetBottom}/${vp.height}`);
      check(`E ${sheetName} opens (${way} round)`, opened);
      check(`E ${sheetName} takes focus into the dialog (${way} round)`, focusIn.startsWith("in-dialog"), focusIn);
      check(`E ${sheetName}: the page behind stays still while open (${way} round)`, yOpen === before && yScrim === before && ySheet === before, `${before}/${yOpen}/${yScrim}/${ySheet}`);
      check(`E ${sheetName} sits on the bottom edge (${way} round)`, Math.abs(sheetBottom - vp.height) <= 2, `${sheetBottom} vs ${vp.height}`);
      check(`E ${sheetName} closes by ${way}`, closed);
      check(`E ${sheetName}: the page is where it was after closing by ${way}`, yAfter === before, `${before} -> ${yAfter}`);
      check(`E ${sheetName}: scroll unlocked after ${way}`, unlocked);
      out(`  focus after ${way}: ${focusAfter}`);
      if (!closed) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(500);
      }
    }
  }

  // Tab stays inside an open sheet
  await bar(page).getByRole("button", { name: /^(more|storybeats)/ }).tap();
  await page.waitForTimeout(450);
  const seen = [];
  let escaped = 0;
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    const d = await activeDesc();
    seen.push(d);
    if (!d.startsWith("in-dialog")) escaped++;
  }
  out(`  tab walk: ${[...new Set(seen)].length} distinct stops; first ${seen.slice(0, 4).join(" | ")}`);
  check("E Tab stays inside the open sheet", escaped === 0, `${escaped}/25 stops outside`);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Shift+Tab");
    const d = await activeDesc();
    if (!d.startsWith("in-dialog")) escaped++;
  }
  check("E Shift+Tab stays inside the open sheet", escaped === 0);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
});

await step("F. signed-in chat: a draft survives, nothing is asked", async () => {
  let token = process.env.EH_TOKEN;
  if (!token) {
    try {
      const m = readFileSync("/src/.env.miadi-260919", "utf8").match(/^\s*(?:export\s+)?EH_TOKEN\s*=\s*(.*)$/m);
      token = m?.[1]?.trim().replace(/^["']|["']$/g, "");
    } catch {}
  }
  if (!token) {
    out("  SKIP no EH_TOKEN");
    return;
  }
  const r = await page.request.post(`${BASE}/api/ncp/session`, { headers: { Authorization: `Bearer ${token}` } });
  check("F1 the session route accepts the person token", r.ok(), `HTTP ${r.status()}`);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await bar(page).getByRole("button", { name: /^ask/ }).tap();
  await page.waitForTimeout(500);
  const ask = page.getByRole("dialog", { name: "the reading positions" });
  const ta = ask.locator("textarea");
  check("F2 signed in, the ask sheet has a question field", (await ta.count()) === 1);
  // fill() types no Enter: Enter would send, and a live question costs money
  await ta.fill("What does the first signpost do?");
  const tb = await ta.boundingBox();
  const vp = page.viewportSize();
  check("F3 the question field sits inside the screen", !!tb && tb.y >= 0 && tb.y + tb.height <= vp.height, tb);
  const askBtn = ask.getByRole("button", { name: /^Ask$|Show the prompt/ });
  const askBox = await askBtn.boundingBox();
  check("F4 the Ask button is inside the screen (not pressed)", !!askBox && askBox.y + askBox.height <= vp.height, askBox);
  await shot(page, `${TAG}-F-ask-draft`);
  await ask.getByRole("button", { name: "Done" }).tap();
  await page.waitForTimeout(500);
  await bar(page).getByRole("button", { name: /^ask/ }).tap();
  await page.waitForTimeout(500);
  check("F5 the half-typed question survives closing the sheet", (await page.getByRole("dialog", { name: "the reading positions" }).locator("textarea").inputValue()) === "What does the first signpost do?");
  // clear the draft so nothing lingers, then leave by Escape
  await page.getByRole("dialog", { name: "the reading positions" }).locator("textarea").fill("");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
});

await step("G. beats: search, filter, outline, sticky bars", async () => {
  await bar(page).getByRole("button", { name: /^beats/ }).tap();
  await page.waitForTimeout(900);
  // sticky and fixed bars while the list scrolls
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  const samples = [];
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.scrollBy(0, 600));
    await page.waitForTimeout(250);
    samples.push(
      await page.evaluate(() => {
        const sticky = document.querySelector('[data-ncp-scrubber]')?.closest(".sticky");
        const nav = document.querySelector('nav[aria-label="Studio views"]');
        const primary = document.querySelector('nav[aria-label="Primary"]');
        return {
          y: Math.round(scrollY),
          stickyTop: sticky ? Math.round(sticky.getBoundingClientRect().top) : null,
          navBottom: nav ? Math.round(nav.getBoundingClientRect().bottom) : null,
          primaryBottom: primary ? Math.round(primary.getBoundingClientRect().bottom) : null,
          vh: innerHeight,
        };
      }),
    );
  }
  out(`  sticky samples ${JSON.stringify(samples)}`);
  const last = samples[samples.length - 1];
  const stickyHeld = samples.filter((s) => s.y > 400).every((s) => s.stickyTop !== null && s.stickyTop >= 0 && s.stickyTop <= Math.max(0, s.primaryBottom ?? 0) + 2);
  check("G1 the status bar with the scrubber stays pinned while the list scrolls", stickyHeld, samples.map((s) => `${s.y}:${s.stickyTop}`).join(" "));
  check("G2 the bottom bar stays on the bottom edge", samples.every((s) => s.navBottom === s.vh), samples.map((s) => s.navBottom).join(","));
  await shot(page, `${TAG}-G-scrolled-list`);
  const posBefore = await strip.getAttribute("aria-valuenow");
  check("G3 the scrubber follows the reading as the list scrolls", Number(posBefore) > 3, `slider ${posBefore} at y ${last.y}`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  const search = page.getByPlaceholder(/Find in 90 beats/);
  await search.tap();
  await search.fill("grandmother");
  await page.waitForTimeout(400);
  const counted = await page.getByText(/of 90 beats/).innerText().catch(() => "");
  check("G4 search narrows the beats", /of 90 beats/.test(counted), counted);
  const nativeCancel = await search.evaluate((el) => getComputedStyle(el, "::-webkit-search-cancel-button").appearance ?? getComputedStyle(el, "::-webkit-search-cancel-button").webkitAppearance).catch(() => "?");
  out(`  native search cancel appearance: ${nativeCancel}`);
  await page.getByRole("button", { name: "Clear the search" }).tap();
  await page.waitForTimeout(300);
  check("G5 the clear button empties the search", (await search.inputValue()) === "");
  await shot(page, `${TAG}-G-search`);

  await page.getByRole("button", { name: "Filter by appreciation" }).tap();
  await page.waitForTimeout(200);
  const chip = page.getByRole("button", { name: /^signpost \d+$/i });
  check("G6 the filter button shows the appreciation chips", await chip.isVisible());
  await chip.tap();
  await page.waitForTimeout(400);
  check("G7 a filter says how many beats remain", /of 90 beats/.test(await page.getByText(/of 90 beats/).innerText().catch(() => "")));
  await page.getByRole("button", { name: /^all \d+$/i }).tap();
  await page.waitForTimeout(300);

  await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "outline" }).tap();
  await page.waitForTimeout(600);
  const docH = await page.evaluate(() => document.documentElement.scrollHeight);
  check("G8 the outline folds ninety beats into a few screens", docH < 9000, `height=${docH}`);
  await shot(page, `${TAG}-G-outline`);
  // End on the slider in the beats view
  await strip.focus();
  await page.keyboard.press("End");
  await page.waitForTimeout(1500);
  check("G9 End on the scrubber holds beat 90 in the beats view", (await strip.getAttribute("aria-valuenow")) === "90");
  await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "cards" }).tap();
  await page.waitForTimeout(600);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("G10 no sideways page scroll", overflow <= 1, `${overflow}px`);
});

await step("H. a validation link", async () => {
  await page.goto(`${BASE}/ncp/studio/shawshank-redemption?view=validation`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const moreLabel = await bar(page).getByRole("button", { name: /validation/ }).count();
  check("H1 ?view=validation opens the validation view (the more tab names it)", moreLabel === 1);
  await shot(page, `${TAG}-H-validation`);
  const link = page.locator("#main-content button", { hasText: "→" }).first();
  const count = await page.locator("#main-content button", { hasText: "→" }).count();
  out(`  beat links on the validation view: ${count}`);
  if (count === 0) {
    check("H2 the validation view offers a beat link", false);
    return;
  }
  await link.scrollIntoViewIfNeeded();
  await link.tap();
  await page.waitForTimeout(1200);
  const url = page.url();
  check("H2 a validation link opens the beats view on that beat", /view=storybeats/.test(url) && /beat=/.test(url), url.split("?")[1]);
  const beatId = new URL(url).searchParams.get("beat");
  const where = await page.evaluate((id) => {
    const el = document.querySelector(`[data-beat-id="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, y: Math.round(scrollY) };
  }, beatId);
  check("H3 the linked beat is on screen", !!where && where.top < where.vh && where.bottom > 0, where);
  await shot(page, `${TAG}-H-linked-beat`);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const whereAfter = await page.evaluate((id) => {
    const el = document.querySelector(`[data-beat-id="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight };
  }, beatId);
  check("H4 a reload lands on the same view and beat", page.url().includes(`beat=${beatId}`) && !!whereAfter && whereAfter.top < whereAfter.vh && whereAfter.bottom > 0, whereAfter);
});

await step("I. landscape (iPhone 14 landscape profile)", async () => {
  // setViewportSize on a mobile WebKit page changes innerWidth but not the
  // layout viewport (probe-rotate.log), so a landscape phone is its own context.
  const lctx = await browser.newContext({ ...(await import("./lib.mjs")).devices["iPhone 14 landscape"] });
  const lp = await newPage(lctx, out);
  const page = lp.page;
  page.setDefaultTimeout(8000);
  await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_40`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await graphAtRest(page);
  const l = await graphState(page);
  out(`  landscape ${JSON.stringify(l)}`);
  const rightEdgeCovered = await page.evaluate(() => {
    const el = document.querySelector(".ncp-graph-scroll");
    const xs = [...el.querySelectorAll("[data-ncp-beat]")].map((m) => parseFloat(m.style.left));
    return { maxDrawnX: Math.max(...xs), viewRight: Math.round(el.scrollLeft + el.clientWidth), minDrawnX: Math.min(...xs), viewLeft: Math.round(el.scrollLeft) };
  });
  check("I1 after rotating, the drawn window covers the wider view", rightEdgeCovered.maxDrawnX >= rightEdgeCovered.viewRight && rightEdgeCovered.minDrawnX <= rightEdgeCovered.viewLeft, rightEdgeCovered);
  check("I2 after rotating, the line still holds beat 40 at the centre", l.centre === "beat_40" && l.centreOffset < 8, l);
  check("I3 a phone on its side keeps the phone chrome", await bar(page).isVisible());
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("I4 no sideways page scroll in landscape", overflow <= 1, `${overflow}px`);
  await shot(page, `${TAG}-I-landscape-graph`);
  await bar(page).getByRole("button", { name: /^ask/ }).tap();
  await page.waitForTimeout(500);
  const sheet = await page.getByRole("dialog").boundingBox();
  check("I5 the ask sheet fits a landscape phone", !!sheet && sheet.y >= 0 && sheet.y + sheet.height <= 391, sheet);
  await shot(page, `${TAG}-I-landscape-ask`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await bar(page).getByRole("button", { name: /^(more|storybeats)/ }).tap();
  await page.waitForTimeout(500);
  const more = await page.getByRole("dialog").boundingBox();
  const moreScroll = await page.getByRole("dialog").locator(".ncp-sheet-body").evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
  check("I6 the views sheet fits a landscape phone and scrolls inside", !!more && more.y >= 0 && more.y + more.height <= 391, { more, moreScroll });
  await shot(page, `${TAG}-I-landscape-more`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  const le = lp.events.filter((e) => !e.startsWith("CONSOLE"));
  check("I7 no page errors in landscape", le.length === 0, le);
  await lctx.close();
});

await step("J. back and forward", async () => {
  await page.goto(`${BASE}/ncp`, { waitUntil: "networkidle" });
  await page.locator(`a[href="/ncp/studio/${STORY}"]`).first().tap();
  await page.waitForURL(new RegExp(`/ncp/studio/${STORY}`), { timeout: 15000 });
  await page.waitForTimeout(800);
  await bar(page).getByRole("button", { name: /^graph/ }).tap();
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
  await page.getByRole("textbox", { name: /Go to beat number/ }).fill("30");
  await page.getByRole("textbox", { name: /Go to beat number/ }).press("Enter");
  await page.waitForTimeout(900);
  const studioUrl = page.url();
  check("J1 the studio URL names view and beat", /view=graph/.test(studioUrl) && /beat=beat_30/.test(studioUrl), studioUrl.split("?")[1]);
  await page.goBack();
  await page.waitForTimeout(1200);
  check("J2 Back returns to /ncp with a clean address", new URL(page.url()).pathname === "/ncp" && new URL(page.url()).search === "", page.url());
  await page.goForward();
  await page.waitForTimeout(1500);
  await graphAtRest(page);
  const g = await graphState(page);
  check("J3 Forward restores the graph on beat 30", /view=graph/.test(page.url()) && g?.slider === "30" && g?.centre === "beat_30", { url: page.url().split("?")[1], g });

  // the race: a change, then Back inside the 400ms the URL waits
  await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
  await page.getByRole("textbox", { name: /Go to beat number/ }).fill("45");
  await page.getByRole("textbox", { name: /Go to beat number/ }).press("Enter");
  await page.waitForTimeout(80);
  await page.evaluate(() => history.back());
  await page.waitForTimeout(1500);
  const after = page.url();
  out(`  after a change and an immediate Back: ${after}`);
  check("J4 Back inside the URL's settle time leaves /ncp's address alone", new URL(after).pathname === "/ncp" && new URL(after).search === "", after);
  await shot(page, `${TAG}-J-back-race`);
  await page.goForward();
  await page.waitForTimeout(1500);
  out(`  forward again: ${page.url()}`);
});

await step("K. errors and history writes over the walk", async () => {
  const h = await historyStats(page);
  out(`  history (this document only): ${JSON.stringify(h)}`);
  check("K1 no history write threw", !h.errors?.length, h.errors);
  check("K2 no page errors, no crash", !events.some((e) => e.startsWith("PAGEERROR") || e === "CRASH"), events.filter((e) => !e.startsWith("CONSOLE")));
  out(`  console errors/warnings: ${events.filter((e) => e.startsWith("CONSOLE")).length}`);
});

summary();
await browser.close();
