// WebKit checks that mobile emulation cannot run: the wheel (refused under
// isMobile) and a real relayout on resize (setViewportSize does not relayout a
// mobile page, probe-rotate.log). Phone size with touch, isMobile off; then a
// desk for the compact line's links.
import { webkit, devices } from "@playwright/test";
import { BASE, logger, newPage, bar, shot, graphAtRest, graphState } from "./lib.mjs";

const { out, check, step, summary } = logger("desk-webkit");
const browser = await webkit.launch({ headless: false });
const STORY = "catalyst-of-change";
const phone = await browser.newContext({
  viewport: { width: 390, height: 664 },
  deviceScaleFactor: 3,
  hasTouch: true,
  isMobile: false,
  userAgent: devices["iPhone 14"].userAgent,
});
const { page, events } = await newPage(phone, out);
page.setDefaultTimeout(8000);

await step("P0 media in this context", async () => {
  await page.goto(`${BASE}/ncp/studio/${STORY}?view=storybeats`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  out(`  ${JSON.stringify(await page.evaluate(() => ({ coarse: matchMedia("(pointer: coarse)").matches, w: document.documentElement.clientWidth })))}`);
});

await step("P1 wheel on an open sheet does not move the page", async () => {
  await page.evaluate(() => window.scrollTo(0, 4000));
  await page.waitForTimeout(600);
  for (const [name, tab] of [
    ["more", /^more/],
    ["ask", /^ask/],
  ]) {
    const y0 = await page.evaluate(() => Math.round(scrollY));
    await bar(page).getByRole("button", { name: tab }).click();
    await page.waitForTimeout(500);
    await page.mouse.move(195, 30);
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(300);
    const yScrim = await page.evaluate(() => Math.round(scrollY));
    const box = await page.getByRole("dialog").boundingBox();
    await page.mouse.move(195, box.y + box.height / 2);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 800);
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(300);
    const ySheet = await page.evaluate(() => Math.round(scrollY));
    check(`P1 ${name}: wheel over the scrim and the sheet leaves the page at ${y0}`, yScrim === y0 && ySheet === y0, `${y0} -> scrim ${yScrim} -> sheet ${ySheet}`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    check(`P1 ${name}: closed, page still at ${y0}`, (await page.evaluate(() => Math.round(scrollY))) === y0);
  }
});

await step("P2 wheel along the line settles on a beat", async () => {
  await bar(page).getByRole("button", { name: /^graph/ }).click();
  await page.waitForTimeout(900);
  const sb = await page.locator(".ncp-graph-scroll").boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + 150);
  for (let i = 0; i < 5; i++) {
    await page.mouse.wheel(290, 0);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(700);
  await graphAtRest(page, 400);
  await page.waitForTimeout(300);
  const g = await graphState(page);
  out(`  ${JSON.stringify(g)}`);
  check("P2 the line comes to rest with a beat centred and the scrubber on it", g.centreOffset < 8 && g.centre === `beat_${String(g.slider).padStart(2, "0")}`, g);
});

await step("P3 rotation: a resize to 844x390 and back", async () => {
  await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_40`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await graphAtRest(page);
  const cover = () =>
    page.evaluate(() => {
      const el = document.querySelector(".ncp-graph-scroll");
      const xs = [...el.querySelectorAll("[data-ncp-beat]")].map((m) => parseFloat(m.style.left));
      return { w: el.clientWidth, left: Math.round(el.scrollLeft), right: Math.round(el.scrollLeft + el.clientWidth), minX: Math.min(...xs), maxX: Math.max(...xs), drawn: xs.length };
    });
  out(`  portrait ${JSON.stringify(await cover())}`);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(1000);
  await graphAtRest(page);
  const l = await cover();
  const gl = await graphState(page);
  out(`  landscape ${JSON.stringify(l)} centre ${gl.centre} offset ${gl.centreOffset}`);
  check("P3 turned sideways, the drawn window covers the wider line", l.w > 600 && l.minX <= l.left && l.maxX >= l.right, l);
  check("P3b turned sideways, beat 40 stays centred", gl.centre === "beat_40" && gl.centreOffset < 8, gl);
  await shot(page, "wk-P3-resized-landscape");
  await page.setViewportSize({ width: 390, height: 664 });
  await page.waitForTimeout(1000);
  await graphAtRest(page);
  const gp = await graphState(page);
  check("P3c turned back, beat 40 stays centred", gp.centre === "beat_40" && gp.centreOffset < 8, gp);
});

await phone.close();

const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const desk = await newPage(deskCtx, out);
await step("D1 compact line: links between the drawn beats", async () => {
  const p = desk.page;
  await p.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_45`, { waitUntil: "networkidle" });
  await p.waitForTimeout(1000);
  await p.getByRole("button", { name: "compact", exact: true }).click();
  await p.waitForTimeout(800);
  await graphAtRest(p);
  const probe = () =>
    p.evaluate(() => {
      const el = document.querySelector(".ncp-graph-scroll");
      const marks = [...el.querySelectorAll("[data-ncp-beat]")].map((m) => ({ id: m.getAttribute("data-ncp-beat"), x: parseFloat(m.style.left) }));
      const links = [...el.querySelectorAll("svg path")].map((path) => path.getAttribute("d")).filter((d) => /C/.test(d));
      const left = el.scrollLeft;
      const right = left + el.clientWidth;
      const inView = marks.filter((m) => m.x >= left && m.x <= right);
      // every gap between two drawn neighbours that reaches into the view needs a link
      const startsX = links.map((d) => parseFloat(d.slice(2)));
      const gaps = [];
      for (let i = 0; i + 1 < marks.length; i++) {
        const a = marks[i];
        const b = marks[i + 1];
        if (b.x < left || a.x > right) continue;
        const has = startsX.some((x) => x > a.x && x < b.x);
        if (!has) gaps.push(`${a.id}->${b.id}`);
      }
      return { drawn: marks.length, links: links.length, inView: inView.length, first: marks[0]?.id, last: marks[marks.length - 1]?.id, left: Math.round(left), right: Math.round(right), missing: gaps };
    });
  const a = await probe();
  out(`  compact at 45 ${JSON.stringify(a)}`);
  check("D1 every visible gap between drawn beats has its link", a.missing.length === 0 && a.links === a.drawn - 1, a);
  await p.locator(".ncp-graph-scroll").focus();
  await p.keyboard.press("End");
  await p.waitForTimeout(800);
  const b = await probe();
  out(`  compact at the end ${JSON.stringify(b)}`);
  check("D1b at the end of the line the links are drawn to the last beat", b.missing.length === 0 && b.last === "beat_90", b);
  await p.keyboard.press("Home");
  await p.waitForTimeout(800);
  const c = await probe();
  check("D1c at the start the links are drawn from beat 1", c.missing.length === 0 && c.first === "beat_01", c);
  await shot(p, "wk-D1-compact");
  await p.getByRole("button", { name: "cards", exact: true }).click();
  await p.waitForTimeout(800);
  await graphAtRest(p);
  const g = await graphState(p);
  out(`  back to cards ${JSON.stringify(g)}`);
  check("D1d switching back to cards draws the beats in view", g.visibleMarks >= 1, g);
});

check("no page errors", !events.some((e) => e.startsWith("PAGEERROR") || e === "CRASH") && !desk.events.some((e) => e.startsWith("PAGEERROR") || e === "CRASH"));
summary();
await browser.close();
