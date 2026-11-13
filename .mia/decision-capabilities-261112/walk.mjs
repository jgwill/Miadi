// Walks /research#decisions and one capability page at 1280 and 400 wide, on a fixture dev server (port 3399, never :3335)
// whose MIADI_CONNECTOR_STATE_DIR holds a ledger that names capabilities (jgwill/Miadi#993). Run from inside the repo.
import { chromium } from "@playwright/test";
import { readFileSync, appendFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, "shots");
const base = process.env.WALK_BASE || "http://127.0.0.1:3399";
const log = join(here, "walk.log");
writeFileSync(log, "");
const say = (...a) => appendFileSync(log, a.join(" ") + "\n");
// The token is read here and sent as a header; it is never printed or written.
const token = /^EH_TOKEN=(.+)$/m.exec(readFileSync("/src/.env.miadi-260919", "utf8"))?.[1]?.trim().replace(/^["']|["']$/g, "");
if (!token) throw new Error("no token in the env file");

const browser = await chromium.launch({ channel: "chrome" });
for (const width of [1280, 400]) {
  const context = await browser.newContext({ viewport: { width, height: width === 400 ? 860 : 900 }, deviceScaleFactor: 1, extraHTTPHeaders: { authorization: `Bearer ${token}` } });
  // The page asks who is signed in through the cookie that signing in at /me sets; the value is the token, never printed.
  await context.addCookies([{ name: "miadi_identity", value: token, url: base }]);
  const page = await context.newPage();
  page.on("pageerror", (e) => say(`[${width}] pageerror`, e.message.slice(0, 200)));
  page.on("console", (m) => m.type() === "error" && say(`[${width}] console.error`, m.text().slice(0, 200)));
  await page.goto(`${base}/research#decisions`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForSelector('[aria-label^="Open:"], [aria-label^="Close:"]', { timeout: 180000 });
  await page.waitForTimeout(1500);
  say(`[${width}] decisions listed:`, await page.locator('[aria-label^="Open:"]').count());
  await page.screenshot({ path: join(shots, `1-decisions-list-${width}.png`) });
  for (const [n, label] of [[2, "Run request"], [3, "Proposal"], [4, "Session ending"]]) {
    const row = await page.locator(`button[aria-label^="Open: ${label}"]`).first().elementHandle();
    await row.click();
    await page.waitForTimeout(600);
    // The row's own box is the button's parent, held as a handle because the button's label changes from Open to Close.
    const box = (await row.evaluateHandle((el) => el.parentElement)).asElement();
    await box.scrollIntoViewIfNeeded();
    await box.screenshot({ path: join(shots, `${n}-${label.toLowerCase().replace(/ /g, "-")}-open-${width}.png`) });
    say(`[${width}] ${label}: capability links`, (await box.$$('a[href^="/capabilities/"]')).length);
    await row.click();
  }
  say(`[${width}] research overflow:`, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
  await page.goto(`${base}/capabilities/jgwill/Miadi/package/%40miadi/connector`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector("text=Missions", { timeout: 180000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(shots, `5-capability-page-${width}.png`), fullPage: true });
  say(`[${width}] capability page missions:`, await page.locator("[data-mission]").count(), "overflow:", await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
  await context.close();
}

// The connector's own approval page (the link under "Its approval page"), on an isolated connector at port 3398 over the same fixture ledger.
const connector = process.env.WALK_CONNECTOR || "http://127.0.0.1:3398";
const pages = [["6-approve-mission", "run_request:11111111-1111-4111-8111-111111111111"], ["7-approve-completion", "session_completion_proposal:33333333-3333-4333-8333-333333333333"]];
for (const [width, scheme] of [[1280, "dark"], [400, "dark"], [400, "light"]]) {
  const context = await browser.newContext({ viewport: { width, height: 860 }, deviceScaleFactor: 1, colorScheme: scheme });
  const page = await context.newPage();
  for (const [name, id] of pages) {
    // The page is reached by the form a signed-in person submits: the token rides in the form, never in a url, and is not printed.
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.setContent(`<form id="f" method="post" action="${connector}/approve/${encodeURIComponent(id)}"><input type="hidden" name="person_token" value="${token}"></form><script>document.getElementById("f").submit()</script>`);
      try {
        await page.waitForSelector(".caps", { timeout: 20000 });
        break;
      } catch (error) {
        if (attempt === 2) throw error;
      }
    }
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(shots, `${name}-${scheme}-${width}.png`), fullPage: true });
    say(`[${width} ${scheme}] ${name}: overflow`, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), "rows:", await page.locator(".caps .row").count(), "links:", await page.locator(".caps a.row").count());
  }
  await context.close();
}
await browser.close();
say("done");
