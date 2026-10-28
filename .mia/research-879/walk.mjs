// jgwill/Miadi#879 on :3335, as Guillaume signed in at /me sees /research, and as a stranger sees it.
// Nothing is written: no approval page is submitted, nothing is saved.
// Run: BASE=… TOKEN=… SHOTS=… node walk.mjs
import { chromium } from "@playwright/test";
import { appendFileSync } from "node:fs";
const BASE = process.env.BASE, TOKEN = process.env.TOKEN, SHOTS = process.env.SHOTS ?? ".";
if (!BASE || !TOKEN) throw new Error("BASE and TOKEN required");
const LOG = `${SHOTS}/walk.log`;
const note = (s) => { appendFileSync(LOG, s + "\n"); console.log(s); };
let failures = 0;
const check = (ok, what) => { if (!ok) failures++; note(`${ok ? "PASS" : "FAIL"} ${what}`); };

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  // A stranger: no token.
  const anon = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const ap = await anon.newPage();
  const decide = await ap.request.post(`${BASE}/api/research/decisions/run_request%3Ad43b3a98-e6c0-4021-8b72-f08fb50ee1b5`, { data: { decision: "approve" } });
  check(decide.status() === 401, `signed out, deciding answers ${decide.status()}`);
  const save = await ap.request.post(`${BASE}/api/research/reports`, { data: { title: "x", markdown: "# x" } });
  check(save.status() === 401, `signed out, saving answers ${save.status()}`);
  const api = await ap.request.get(`${BASE}/api/research`);
  check(api.status() === 401, `signed out, /api/research answers ${api.status()}`);
  check(!(await api.text()).includes("inquiry:"), "signed out, no record id in the answer");
  await ap.goto(`${BASE}/research`, { waitUntil: "domcontentloaded" });
  check(await ap.getByText("Sign in at /me").waitFor({ timeout: 30000 }).then(() => true, () => false), "signed out, the page asks to sign in");
  await ap.screenshot({ path: `${SHOTS}/signed-out-390.png`, fullPage: true });
  await anon.close();

  // Guillaume.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  ctx.setDefaultTimeout(60000);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => note(`PAGE ERROR: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 500) note(`HTTP ${r.status()} ${r.url().replace(BASE, "")}`); });
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(TOKEN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("My tokens").first().waitFor();
  note("signed in at /me");

  await page.goto(`${BASE}/research`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { level: 1, name: /My Research · / }).waitFor();
  await page.getByText("Research pending, no approval needed").first().waitFor();
  const reading = await page.evaluate(async () => (await fetch("/api/research", { credentials: "include", cache: "no-store" })).json());
  note(`threads ${reading.threads.length}, decisions ${reading.decisions.length}, may_approve ${reading.may_approve}`);
  check(reading.may_approve === true, "the admin cookie may approve");
  check(reading.threads.some((t) => t.items.some((i) => i.ref === "inquiry:f928d93e-474f-4a41-bc77-91fa7d293327")), "the Quinless inquiry is in a thread");
  check(reading.decisions.some((d) => d.ref === "run_request:d43b3a98-e6c0-4021-8b72-f08fb50ee1b5"), "the #875 run request is a decision");
  check(!reading.decisions.some((d) => d.kind === "inquiry" || d.kind === "handoff"), "no inquiry or handoff is listed as a decision");
  check(await page.getByText("Research pending, no approval needed").first().isVisible(), "the inquiry reads 'Research pending, no approval needed'");
  check(await page.getByText("Waiting for engineering to accept").first().isVisible(), "the handoff reads 'Waiting for engineering to accept'");
  check((await page.getByRole("link", { name: /approval page/i }).count()) === 0, "no link sends you to the connector's approval page");
  const groups = await page.getByRole("radiogroup", { name: "Your decision" }).count();
  check(groups === reading.decisions.length, `each request carries its four-way decision (${groups})`);
  check(await page.getByText("If you approve").first().isVisible(), "each request says what approving does");
  const first = page.getByRole("radiogroup", { name: "Your decision" }).first();
  await first.getByRole("radio", { name: "Send back" }).click();
  check(await page.getByLabel("What to revise").first().isVisible(), "Send back asks what to revise");
  check(await page.getByRole("button", { name: "Send back for revision" }).first().isDisabled(), "Send back stays disabled until it says what to revise");
  await first.getByRole("radio", { name: "Approve with changes" }).click();
  check(await page.getByLabel("Your changes").first().isVisible(), "Approve with changes asks for the changes");
  await first.getByRole("radio", { name: "Approve", exact: true }).click();
  await page.screenshot({ path: `${SHOTS}/decision-1280.png`, fullPage: false });
  const noText = await page.evaluate(async () => (await fetch("/api/research/decisions/run_request%3Ad43b3a98-e6c0-4021-8b72-f08fb50ee1b5", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision: "request_revision" }) })).status);
  check(noText === 400, `a revision without instructions is refused before it reaches the door (${noText})`);
  const refused = await page.evaluate(async () => (await fetch("/api/research/decisions/run_request%3A00000000-0000-4000-8000-000000000000", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision: "approve" }) })).status);
  check(refused === 404, `deciding an unknown request answers 404 (${refused})`);
  const done = await page.evaluate(async () => (await fetch("/api/research/decisions/review_operation_request%3A5b52422d-4f77-43e9-af22-ed85b19e760e", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision: "approve" }) })).status);
  check(done === 409, `deciding a request already decided is refused (${done})`);
  await page.screenshot({ path: `${SHOTS}/research-1280.png`, fullPage: false });

  check(await page.getByText("Save a report by hand").isVisible(), "Save a report by hand is on the page");
  await page.getByText("Save a report by hand").click();
  check(await page.getByRole("button", { name: "Save on the shelf" }).isDisabled(), "Save stays disabled until a title and a report are given");
  const empty = await page.evaluate(async () => (await fetch("/api/research/reports", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "x", markdown: " " }) })).status);
  check(empty === 400, `an empty report is refused (${empty})`);
  await page.screenshot({ path: `${SHOTS}/save-report-1280.png`, fullPage: false });

  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(overflow <= 0, `no sideways scroll at ${width}px (${overflow})`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${SHOTS}/research-390.png`, fullPage: false });
  await page.getByRole("button", { name: /Waiting on someone/ }).click();
  check((await page.getByRole("button", { name: /Waiting on someone/ }).getAttribute("aria-pressed")) === "true", "the filter is a pressed toggle");
  await ctx.close();
} catch (e) {
  failures++;
  note(`FAIL ${e.message.split("\n")[0]}`);
} finally {
  await browser.close();
  note(failures ? `${failures} FAILED` : "ALL PASS");
  process.exitCode = failures ? 1 : 0;
}
