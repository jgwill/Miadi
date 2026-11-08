// Checks that follow from reading commit 1dd87830, run in WebKit (iPhone 14)
// and, with KIND=chromium, in Chromium for the WebKit-only question.
//  G1 the replaceState guard: reach WebKit's limit another way, then let the studio write its URL
//  K1 keyboard: a focused beat scrolled out of the drawn window
//  K2 Tab along the line from beat 1
//  S1 a long follow (beat 3 -> 80): frames with no beat drawn in view
//  R1 server HTML for ?beat=beat_40: which beats are in it, what shows before JS
//  T1 a tall focused beat opened from a link: is its top on screen
//  N1 which request answers 401 on every studio load
import { BASE, logger, launch, newPage, bar, shot, graphAtRest, graphState } from "./lib.mjs";

const KIND = process.env.KIND ?? "webkit";
const TAG = KIND === "webkit" ? "wk" : "cr";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const want = (id) => !ONLY || ONLY.includes(id);
const { out, check, step, summary } = logger(`checks-${KIND}${process.env.SHIM ? "-shim" : ""}${process.env.ONLY ? `-${process.env.ONLY}` : ""}`);
const { browser, ctx } = await launch(KIND, "iPhone 14");
const STORY = "catalyst-of-change";

// SHIM=1 emulates a candidate fix for G1: a History.prototype wrapper, in place
// before Next's router binds replaceState, that turns WebKit's SecurityError
// into a skipped write.
const SHIM = () => {
  for (const name of ["replaceState", "pushState"]) {
    const original = History.prototype[name];
    History.prototype[name] = function (...args) {
      try {
        return original.apply(this, args);
      } catch (e) {
        if (e && e.name === "SecurityError") return undefined;
        throw e;
      }
    };
  }
};
const fresh = async () => {
  const p = await newPage(ctx, out, { chromiumTouch: KIND !== "webkit" });
  if (process.env.SHIM) await p.page.addInitScript(SHIM);
  p.page.setDefaultTimeout(8000);
  return p;
};
const typeBeat = async (page, n) => {
  await page.getByRole("button", { name: /Go to a beat by number/ }).tap();
  const f = page.getByRole("textbox", { name: /Go to beat number/ });
  await f.fill(String(n));
  await f.press("Enter");
};

if (want("G1"))
  await step("G1 the replaceState guard when the limit is reached another way", async () => {
    const { page, events } = await fresh();
    await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    // 100 writes of the same URL with the router's own state: they go straight
    // to the native call (Next's patch passes __NA state through) and change nothing.
    const burned = await page.evaluate(() => {
      let ok = 0;
      let threw = null;
      for (let i = 0; i < 100; i++) {
        try {
          history.replaceState(history.state, "", location.href);
          ok++;
        } catch (e) {
          threw = String(e);
          break;
        }
      }
      return { ok, threw };
    });
    out(`  burned ${JSON.stringify(burned)}`);
    await typeBeat(page, 12);
    await page.waitForTimeout(1500);
    const state = await page
      .evaluate(() => ({
        alive: !!document.querySelector('nav[aria-label="Studio views"]'),
        h1: document.querySelector("h1")?.textContent ?? null,
        body: document.body.innerText.slice(0, 160),
        url: location.search,
        hist: window.__hist?.errors ?? [],
      }))
      .catch((e) => ({ dead: String(e) }));
    out(`  after a studio URL write at the limit: ${JSON.stringify(state)}`);
    const path = await shot(page, `${TAG}-G1-limit-reached${process.env.SHIM ? "-shim" : ""}`);
    out(`  shot ${path}`);
    check("G1 a URL write at the limit costs the URL update, not the page", !!state.alive, state);
    out(`  page events: ${events.filter((e) => !e.includes("401")).join(" | ").slice(0, 600)}`);
    await page.close();
  });

if (want("K1"))
  await step("K1 arrow keys from a focused beat", async () => {
    const { page } = await fresh();
    await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_10`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await graphAtRest(page);
    await page.locator('[data-ncp-beat="beat_10"] button').focus();
    const trail = [];
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(120);
      trail.push(
        await page.evaluate(() => {
          const a = document.activeElement;
          const el = document.querySelector(".ncp-graph-scroll");
          return `${Math.round(el.scrollLeft)}:${a?.closest("[data-ncp-beat]")?.getAttribute("data-ncp-beat") ?? (a === el ? "scroller" : a?.tagName.toLowerCase())}`;
        }),
      );
    }
    out(`  scrollLeft:focus after each ArrowRight: ${trail.join(" ")}`);
    const lostAt = trail.findIndex((t) => /:body$/.test(t));
    const moved = trail.map((t) => Number(t.split(":")[0]));
    const stalled = moved.slice(lostAt + 1).every((x) => x === moved[lostAt]);
    check("K1 arrow keys keep scrolling the line after the focused beat leaves the drawn window", lostAt < 0 || !stalled, lostAt < 0 ? "focus kept" : `focus fell to <body> after press ${lostAt + 1}; line ${stalled ? "stopped" : "kept moving"} at ${moved[lostAt]}`);
    await page.close();
  });

if (want("K2"))
  await step("K2 Tab along the line from beat 1", async () => {
    const { page } = await fresh();
    await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_01`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await page.locator('[data-ncp-beat="beat_01"] button').focus();
    const stops = [];
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(60);
      stops.push(await page.evaluate(() => document.activeElement?.closest("[data-ncp-beat]")?.getAttribute("data-ncp-beat") ?? document.activeElement?.tagName.toLowerCase()));
    }
    out(`  tab stops: ${stops.join(" ")}`);
    const beatsReached = stops.filter((s) => /^beat_/.test(s));
    const furthest = beatsReached.length ? Math.max(...beatsReached.map((s) => Number(s.slice(5)))) : 1;
    check("K2 Tab walks on past the first drawn window", furthest > 12, `furthest beat reached by Tab: ${furthest}`);
    await page.close();
  });

if (want("S1"))
  await step("S1 a long follow: frames with nothing drawn in view", async () => {
    const { page } = await fresh();
    await page.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_03`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await graphAtRest(page);
    await page.evaluate(() => {
      window.__frames = [];
      const el = document.querySelector(".ncp-graph-scroll");
      const tick = () => {
        const left = el.scrollLeft;
        const right = left + el.clientWidth;
        const xs = [...el.querySelectorAll("[data-ncp-beat]")].map((m) => parseFloat(m.style.left));
        window.__frames.push({ left: Math.round(left), inView: xs.filter((x) => x > left - 150 && x < right + 150).length });
        if (window.__frames.length < 240) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await typeBeat(page, 80);
    await page.waitForTimeout(4200);
    const frames = await page.evaluate(() => window.__frames);
    const moving = frames.filter((f, i) => i > 0 && f.left !== frames[i - 1].left);
    const empty = moving.filter((f) => f.inView === 0);
    const steps = moving.map((f, i) => (i ? Math.abs(f.left - moving[i - 1].left) : 0));
    out(`  moving frames ${moving.length}, empty ${empty.length}, max px/frame ${Math.max(...steps)}; first lefts ${moving.slice(0, 8).map((f) => `${f.left}/${f.inView}`).join(" ")}`);
    check("S1 no frame of the follow shows the line with no beat drawn", empty.length === 0, `${empty.length} of ${moving.length} moving frames empty`);
    const g = await graphState(page);
    check("S1b the follow still ends on beat 80", g.centre === "beat_80" && g.centreRinged, g);
    await page.close();
  });

if (want("R1"))
  await step("R1 the server's first render and the page before JS", async () => {
    const html = await (await fetch(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_40`)).text();
    const ids = [...html.matchAll(/data-ncp-beat="(beat_\d+)"/g)].map((m) => m[1]);
    out(`  server HTML beats: ${ids.length} (${ids[0]}..${ids[ids.length - 1]})`);
    check("R1 the server draws a window around the linked beat", ids.length > 0 && ids.includes("beat_40") && ids.length <= 13, `${ids.length}: ${ids[0]}..${ids[ids.length - 1]}`);
    // what a phone shows between first paint and hydration
    const noJs = await browser.newContext({ ...(await import("./lib.mjs")).devices["iPhone 14"], javaScriptEnabled: false });
    const p = await noJs.newPage();
    await p.goto(`${BASE}/ncp/studio/${STORY}?view=graph&beat=beat_40`, { waitUntil: "load" });
    await p.waitForTimeout(800);
    const pre = await p.evaluate(() => {
      const el = document.querySelector(".ncp-graph-scroll");
      if (!el) return null;
      const xs = [...el.querySelectorAll("[data-ncp-beat]")].map((m) => parseFloat(m.style.left));
      return { scrollLeft: el.scrollLeft, width: el.clientWidth, drawn: xs.length, inView: xs.filter((x) => x >= el.scrollLeft && x <= el.scrollLeft + el.clientWidth).length };
    });
    out(`  before hydration: ${JSON.stringify(pre)}`);
    const path = `${(await import("./lib.mjs")).SHOTS}/${TAG}-R1-before-hydration.png`;
    await p.screenshot({ path });
    check("R1b before hydration the line in view shows a beat", !!pre && pre.inView > 0, pre);
    await noJs.close();
  });

if (want("T1"))
  await step("T1 a tall focused beat opened from a link", async () => {
    const { page } = await fresh();
    await page.goto(`${BASE}/ncp/studio/shawshank-redemption?view=validation`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await page.locator("#main-content button", { hasText: "→" }).first().tap();
    await page.waitForTimeout(1500);
    const id = new URL(page.url()).searchParams.get("beat");
    const r = await page.evaluate((id) => {
      const el = document.querySelector(`[data-beat-id="${id}"]`);
      const sticky = document.querySelector("[data-ncp-scrubber]")?.closest(".sticky");
      const b = el.getBoundingClientRect();
      return { top: Math.round(b.top), height: Math.round(b.height), vh: innerHeight, stickyBottom: Math.round(sticky?.getBoundingClientRect().bottom ?? 0) };
    }, id);
    out(`  ${id}: ${JSON.stringify(r)}`);
    await shot(page, `${TAG}-T1-tall-beat`);
    check("T1 the opened beat's first line is on screen below the sticky bar", r.top >= r.stickyBottom - 2 && r.top < r.vh, r);
    await page.close();
  });

if (want("N1"))
  await step("N1 the request that answers 401 on a studio load", async () => {
    const { page } = await fresh();
    const bad = [];
    page.on("response", (res) => {
      if (res.status() >= 400) bad.push(`${res.status()} ${res.request().method()} ${res.url().replace(BASE, "")}`);
    });
    await page.goto(`${BASE}/ncp/studio/${STORY}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    out(`  failing requests: ${bad.join(" | ")}`);
    check("N1 a signed-out studio load makes no failing request", bad.length === 0, bad);
    await page.close();
  });

summary();
await browser.close();
