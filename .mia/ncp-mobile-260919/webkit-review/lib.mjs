// Shared harness for the WebKit review of the NCP studio (2026-09-19).
// Every result goes to a log file through appendFileSync: a killed run loses
// node's stdout, not the log.
import { webkit, chromium, devices } from "@playwright/test";
import { appendFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";

export const HERE = new URL(".", import.meta.url).pathname;
export const SHOTS = `${HERE}shots`;
mkdirSync(SHOTS, { recursive: true });
export const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";

export function logger(name) {
  const file = `${HERE}${name}.log`;
  writeFileSync(file, `# ${name} ${new Date().toISOString()}\n`);
  const out = (m) => appendFileSync(file, (typeof m === "string" ? m : JSON.stringify(m)) + "\n");
  const results = [];
  const check = (id, ok, detail = "") => {
    results.push({ id, ok, detail });
    out(`${ok ? "PASS" : "FAIL"}  ${id}${detail ? `  -- ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
    return ok;
  };
  const step = async (label, fn) => {
    out(`\n## ${label}`);
    try {
      await fn();
    } catch (e) {
      check(`${label}: step threw`, false, String(e?.message ?? e).split("\n")[0].slice(0, 300));
    }
  };
  const summary = () => {
    const failed = results.filter((r) => !r.ok);
    out(`\n${results.length - failed.length}/${results.length} passed`);
    for (const f of failed) out(`  failed: ${f.id}`);
    return failed.length;
  };
  return { out, check, step, summary, file };
}

// Counts every history write with its time, so a sliding 10s window can be
// checked against WebKit's 100-per-10s limit, and keeps any error it threw.
export const HISTORY_PROBE = () => {
  window.__hist = { replace: [], push: [], errors: [] };
  for (const name of ["replaceState", "pushState"]) {
    const original = History.prototype[name];
    History.prototype[name] = function (...args) {
      window.__hist[name === "replaceState" ? "replace" : "push"].push(performance.now());
      try {
        return original.apply(this, args);
      } catch (e) {
        window.__hist.errors.push(`${name}: ${String(e)}`);
        throw e;
      }
    };
  }
};

export async function historyStats(page) {
  return page
    .evaluate(() => {
      const maxIn10s = (times) => {
        let best = 0;
        let lo = 0;
        for (let hi = 0; hi < times.length; hi++) {
          while (times[hi] - times[lo] > 10000) lo++;
          best = Math.max(best, hi - lo + 1);
        }
        return best;
      };
      const h = window.__hist ?? { replace: [], push: [], errors: [] };
      return {
        replace: h.replace.length,
        push: h.push.length,
        maxReplaceIn10s: maxIn10s(h.replace),
        maxPushIn10s: maxIn10s(h.push),
        errors: h.errors,
      };
    })
    .catch((e) => ({ dead: String(e) }));
}

export async function launch(kind = "webkit", device = "iPhone 14", extra = {}) {
  const browser =
    kind === "webkit" ? await webkit.launch({ headless: false }) : await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ ...devices[device], ...extra });
  return { browser, ctx };
}

export async function newPage(ctx, out, { chromiumTouch = false } = {}) {
  const page = await ctx.newPage();
  const events = [];
  page.on("pageerror", (e) => {
    events.push(`PAGEERROR ${e.message.slice(0, 300)}`);
    out(`  !! pageerror ${e.message.slice(0, 300)}`);
  });
  page.on("crash", () => {
    events.push("CRASH");
    out("  !! page crashed");
  });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") {
      const t = m.text().slice(0, 240);
      events.push(`CONSOLE.${m.type()} ${t}`);
      out(`  .. console.${m.type()} ${t}`);
    }
  });
  await page.addInitScript(HISTORY_PROBE);
  if (chromiumTouch) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [
        { name: "pointer", value: "coarse" },
        { name: "hover", value: "none" },
      ],
    });
  }
  return { page, events };
}

export const bar = (page) => page.getByRole("navigation", { name: "Studio views" });

export async function shot(page, name) {
  const path = `${SHOTS}/${name}.png`;
  await page.screenshot({ path }).catch(() => {});
  return path;
}

/** Waits until the graph scroller has held still for `quietMs`. */
export async function graphAtRest(page, quietMs = 300, timeout = 8000) {
  await page
    .waitForFunction(
      (quiet) => {
        const el = document.querySelector(".ncp-graph-scroll");
        if (!el) return true;
        const a = el.scrollLeft;
        return new Promise((r) => setTimeout(() => r(el.scrollLeft === a), quiet));
      },
      quietMs,
      { timeout, polling: 50 },
    )
    .catch(() => {});
}

/** The beat nearest the centre of the graph, whether it is drawn, and whether it is ringed. */
export async function graphState(page) {
  return page.evaluate(() => {
    const el = document.querySelector(".ncp-graph-scroll");
    if (!el) return null;
    const mid = el.scrollLeft + el.clientWidth / 2;
    const marks = [...el.querySelectorAll("[data-ncp-beat]")];
    const xs = marks.map((m) => parseFloat(m.style.left));
    const visible = marks.filter((m, i) => xs[i] >= el.scrollLeft - 150 && xs[i] <= el.scrollLeft + el.clientWidth + 150);
    let nearest = null;
    let best = Infinity;
    marks.forEach((m, i) => {
      const d = Math.abs(xs[i] - mid);
      if (d < best) {
        best = d;
        nearest = m;
      }
    });
    const slider = document.querySelector('[role="slider"]');
    return {
      scrollLeft: Math.round(el.scrollLeft),
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      drawn: marks.length,
      drawnFirst: marks[0]?.getAttribute("data-ncp-beat"),
      drawnLast: marks[marks.length - 1]?.getAttribute("data-ncp-beat"),
      visibleMarks: visible.length,
      centre: nearest?.getAttribute("data-ncp-beat") ?? null,
      centreOffset: Math.round(best),
      centreRinged: nearest?.getAttribute("data-ncp-beat-focused") === "true",
      slider: slider?.getAttribute("aria-valuenow") ?? null,
      url: location.pathname + location.search,
    };
  });
}

/** Mouse drag along a strip (WebKit stamps events with real time, so holds are real waits). */
export async function drag(page, points, { holdMs = 0, stepMs = 16 } = {}) {
  const [first, ...rest] = points;
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  if (holdMs) await page.waitForTimeout(holdMs);
  for (const p of rest) {
    await page.mouse.move(p.x, p.y);
    if (stepMs) await page.waitForTimeout(stepMs);
  }
  const last = rest[rest.length - 1] ?? first;
  await page.mouse.up();
  return last;
}

export const along = (box, from, to, steps) =>
  Array.from({ length: steps + 1 }, (_, i) => ({
    x: box.x + box.width * (from + ((to - from) * i) / steps),
    y: box.y + box.height / 2,
  }));

/** RSS (MB) of the WebKit web content processes descending from this node process. */
export function webProcessRssMb() {
  try {
    const rows = execSync("ps -eo pid=,ppid=,rss=,args=", { encoding: "utf8", maxBuffer: 1 << 26 })
      .trim()
      .split("\n")
      .map((line) => line.trim().split(/\s+/))
      .map(([pid, ppid, rss, ...comm]) => ({ pid: +pid, ppid: +ppid, rss: +rss, comm: comm.join(" ") }));
    const kids = new Map();
    for (const r of rows) kids.set(r.ppid, [...(kids.get(r.ppid) ?? []), r]);
    const mine = [];
    const walk = (pid) => {
      for (const c of kids.get(pid) ?? []) {
        mine.push(c);
        walk(c.pid);
      }
    };
    walk(process.pid);
    const web = mine.filter((r) => /WebKitWebProces|WebProcess|--type=renderer/i.test(r.comm) && !/--extension-process/.test(r.comm));
    return { webMb: Math.round(web.reduce((s, r) => s + r.rss, 0) / 1024), procs: web.map((r) => `${r.pid}:${Math.round(r.rss / 1024)}MB`) };
  } catch (e) {
    return { error: String(e) };
  }
}

export { devices };
