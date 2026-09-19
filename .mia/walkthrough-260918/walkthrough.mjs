// Drive the community pages as a person would, in a real browser (installed Chrome, headless).
// Two people: an admin (Guillaume's token, from GTOKEN) and a newcomer who registers with a code.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const GTOKEN = process.env.GTOKEN;
const SHOTS = process.env.SHOTS ?? ".";
const EP = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter";
if (!GTOKEN) throw new Error("GTOKEN required");

const steps = [];
function note(s) { steps.push(s); console.log(s); }
async function shot(page, name) { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); }
async function expectText(page, text, where) {
  const ok = await page.getByText(text, { exact: false }).filter({ visible: true }).first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  if (!ok) throw new Error(`Expected "${text}" on ${where} (${page.url()})`);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
ctx.setDefaultTimeout(60000);
const page = await ctx.newPage();
page.on("pageerror", (e) => note(`PAGE ERROR: ${e.message}`));
page.on("request", (r) => { if (/\/(close|turns|witness|diary)(\?|$)/.test(r.url()) && r.method() === "POST") note(`→ POST ${r.url().replace(BASE, "")}`); });
page.on("response", (r) => { if (r.status() >= 400 && !/\/api\/identity\/me$/.test(r.url())) note(`HTTP ${r.status()} ${r.url().replace(BASE, "")}`); });

try {
  // 1. anonymous: the bar offers sign in; /circles asks to sign in
  await page.goto(`${BASE}/circles`, { waitUntil: "networkidle" });
  await expectText(page, "Sign in first", "/circles anonymous");
  await page.getByRole("button", { name: /sign in or register/i }).click();
  await expectText(page, "Register with a code", "identity menu (anonymous)");
  await page.keyboard.press("Escape");
  await shot(page, "01-anonymous-circles");
  note("1 anonymous: sign-in prompt and identity menu present");

  // 2. sign in as Guillaume on /me
  await page.goto(`${BASE}/me`, { waitUntil: "networkidle" });
  await page.getByLabel("Token").fill(GTOKEN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("My tokens").waitFor({ timeout: 15000 });
  await expectText(page, "Guillaume", "/me signed in");
  await shot(page, "02-me-signed-in");
  note("2 signed in as Guillaume; profile, circles and tokens visible");

  // 3. identity chip shows the name and the admin door
  await page.getByRole("button", { name: /signed in as guillaume/i }).click();
  await expectText(page, "Admin", "identity menu (admin)");
  await page.getByRole("menuitem", { name: /admin/i }).click();
  await page.waitForURL(/\/admin/);
  await page.getByRole("tab", { name: /users/i }).waitFor();
  await shot(page, "03-admin-people");
  note("3 identity menu → Admin; people tab renders");

  // 4. admin: bring a person in via the form, get the shown-once token
  const newcomerName = `Walker ${Date.now().toString(36).slice(-4)}`;
  await page.getByLabel("Name", { exact: true }).fill(newcomerName);
  await page.getByRole("button", { name: "Bring in" }).click();
  await page.getByRole("dialog").getByText(/token for/i).waitFor({ timeout: 15000 });
  const tokenText = await page.getByRole("dialog").getByLabel("New token").inputValue();
  if (!tokenText.startsWith("mwt_")) throw new Error("no token shown");
  note(`4 admin brought in ${newcomerName}; token shown once`);
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await page.getByLabel("Search people").fill(newcomerName);
  await page.getByRole("button", { name: newcomerName, exact: true }).first().click();
  await page.getByText(newcomerName, { exact: true }).filter({ visible: true }).nth(1).waitFor({ timeout: 15000 });
  await page.getByText("first token", { exact: false }).first().waitFor();
  await shot(page, "04-admin-person-detail");

  // 5. circles: open a circle via the form, mint a code
  await page.goto(`${BASE}/circles`, { waitUntil: "networkidle" });
  const circleName = `Walk ${Date.now().toString(36).slice(-4)}`;
  await page.getByLabel("Name").fill(circleName);
  await page.getByLabel("Intention").fill("A walk through every page, as a person would.");
  await page.getByRole("button", { name: /open the circle/i }).click();
  await page.getByRole("link", { name: circleName }).waitFor({ timeout: 15000 });
  await shot(page, "05-circles-list");
  await page.getByRole("link", { name: circleName }).click();
  await page.waitForURL(/\/circles\//);
  await page.getByRole("button", { name: /mint a code/i }).click();
  const code = (await page.locator("code.tracking-widest").first().innerText()).trim();
  if (!/^[A-Z0-9]{8}$/.test(code)) throw new Error(`bad code ${code}`);
  await shot(page, "06-circle-with-code");
  note(`5 circle "${circleName}" opened; invitation code ${code}`);
  const circleUrl = page.url();

  // 6. a newcomer registers with the code in a fresh browser context
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
ctx2.setDefaultTimeout(60000);
  const p2 = await ctx2.newPage();
  p2.on("pageerror", (e) => note(`PAGE ERROR (p2): ${e.message}`));
  await p2.goto(`${BASE}/register`, { waitUntil: "networkidle" });
  const regName = `Newcomer ${Date.now().toString(36).slice(-4)}`;
  await p2.getByLabel("Your name").fill(regName);
  await p2.getByLabel("Invitation code").fill(code);
  await p2.getByRole("button", { name: "Enter" }).click();
  await p2.getByText(/Welcome/).waitFor({ timeout: 15000 });
  await shot(p2, "07-registered");
  await p2.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await p2.getByRole("button", { name: /go to my profile/i }).click();
  await p2.waitForURL(/\/me/);
  await p2.getByText("My tokens").waitFor();
  await expectText(p2, regName, "/me newcomer");
  await expectText(p2, circleName, "/me newcomer circles");
  note(`6 ${regName} registered with the code, landed on /me, seated in the circle`);

  // 7. facilitator opens a talking circle bound to ep349
  await page.goto(circleUrl, { waitUntil: "networkidle" });
  await expectText(page, regName, "circle members after registration");
  await page.locator("#ceremony-intention").fill("The walkthrough circle: every page, as a person.");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page.waitForURL(/\/ceremony\//, { timeout: 20000 });
  await page.getByRole("heading", { name: /talking circle/i }).waitFor();
  const ceremonyUrl = page.url();
  await shot(page, "08-ceremony-opened");
  note("7 talking circle opened from the circle page (no episode: a walkthrough leaves no note in a real vessel)");

  // 8. speak as the facilitator; the newcomer (participant) sees the turn and cannot witness
  await page.getByLabel("Your turn").fill("I open this circle from the page itself.");
  await page.getByRole("button", { name: "Speak", exact: true }).click();
  await page.getByText("I open this circle from the page itself.").waitFor({ timeout: 15000 });
  await p2.goto(ceremonyUrl, { waitUntil: "networkidle" });
  await expectText(p2, "I open this circle from the page itself.", "ceremony as newcomer");
  await p2.getByLabel("Your turn").fill("I am new and I am here.");
  await p2.getByRole("button", { name: "Speak", exact: true }).click();
  await p2.getByText("I am new and I am here.").waitFor({ timeout: 15000 });
  const witnessButtons = await p2.getByRole("button", { name: /i witness this/i }).count();
  if (witnessButtons !== 0) throw new Error(`participant offered ${witnessButtons} witness button(s)`);
  note("8 both spoke; the newcomer (participant) is offered no witness button");
  await shot(p2, "09-ceremony-newcomer");

  // 9. facilitator witnesses the newcomer's turn, writes a diary entry, closes
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /i witness this/i }).first().click();
  await page.getByText(/witnessed by Guillaume/).waitFor({ timeout: 15000 });
  await page.getByLabel("Entry").fill("Walked every page; each one answered.");
  await page.getByRole("button", { name: "Write", exact: true }).click();
  await page.locator("li", { hasText: "Walked every page; each one answered." }).first().waitFor({ timeout: 20000 });
  await page.getByLabel(/what the circle learned/i).fill("The pages hold.");
  await page.getByRole("button", { name: /close the circle/i }).click();
  await page.locator("li", { hasText: "The pages hold." }).first().waitFor({ timeout: 20000 });
  await page.getByText("closed", { exact: true }).first().waitFor({ timeout: 10000 });
  await shot(page, "10-ceremony-closed");
  note("9 witnessed, diary written, closed from the page");

  // 10. the episode room shows the ceremonies; the hub shows live
  await page.goto(`${BASE}/chronicle/${EP}`, { waitUntil: "domcontentloaded" });
  await page.getByText("Ceremonies", { exact: true }).first().waitFor({ timeout: 30000 });
  await page.locator("a", { hasText: /talking circle/i }).first().waitFor({ timeout: 30000 });
  await shot(page, "11-episode-room");
  await page.goto(`${BASE}/ceremony`, { waitUntil: "domcontentloaded" });
  await expectText(page, "Live on the wheel", "hub");
  await shot(page, "12-hub");
  note("10 episode room shows the Ceremonies card; hub shows Live on the wheel");

  // 11. keyboard: tab from the top reaches the identity chip and opens it with Enter
  await page.goto(`${BASE}/me`, { waitUntil: "networkidle" });
  let focusedChip = false;
  for (let i = 0; i < 40 && !focusedChip; i++) {
    await page.keyboard.press("Tab");
    focusedChip = await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") ?? "").startsWith("Signed in as"));
  }
  if (!focusedChip) throw new Error("identity chip not reachable by Tab");
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: /sign out/i }).waitFor();
  await page.keyboard.press("Escape");
  note("11 keyboard: Tab reaches the identity chip, Enter opens its menu, Escape closes");

  // 12. sign out from the chip
  await page.getByRole("button", { name: /signed in as guillaume/i }).click();
  await page.getByRole("menuitem", { name: /sign out/i }).click();
  await page.waitForURL(/\/me/);
  await page.getByLabel("Token").waitFor({ timeout: 15000 });
  note("12 signed out; /me shows the sign-in form again");

  await ctx2.close();
  writeFileSync(`${SHOTS}/walkthrough.txt`, steps.join("\n") + "\n");
  console.log("WALKTHROUGH OK");
} catch (err) {
  await shot(page, "zz-failure").catch(() => {});
  console.log("WALKTHROUGH FAILED:", err.message);
  writeFileSync(`${SHOTS}/walkthrough.txt`, steps.join("\n") + `\nFAILED: ${err.message}\n`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
