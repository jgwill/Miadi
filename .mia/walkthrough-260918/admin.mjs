// The admin, as an admin uses it: tiles, users table, deactivation, circle manager, invitations, audit, config, analytics.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const GTOKEN = process.env.GTOKEN;
const SHOTS = process.env.SHOTS ?? ".";
if (!GTOKEN) throw new Error("GTOKEN required");
const steps = [];
const note = (s) => { steps.push(s); console.log(s); };
const shot = (page, n) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
const visible = (page, text) => page.getByText(text, { exact: false }).filter({ visible: true }).first().waitFor({ timeout: 20000 });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
ctx.setDefaultTimeout(60000);
const page = await ctx.newPage();
page.on("pageerror", (e) => note(`PAGE ERROR: ${e.message}`));
page.on("response", (r) => { if (r.status() >= 500) note(`HTTP ${r.status()} ${r.url().replace(BASE, "")}`); });
const stamp = Date.now().toString(36).slice(-4);
try {
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(GTOKEN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await visible(page, "My tokens");
  await page.goto(`${BASE}/admin`, { waitUntil: "domcontentloaded" });
  await visible(page, "Total people");
  await visible(page, "Last 7 days");
  await page.getByRole("tab", { name: /users/i }).waitFor();
  await shot(page, "a01-admin-overview");
  note("1 overview: tiles, people by role, last 7 days");

  // users: bring in, search, filter, deactivate, reactivate
  const name = `Guest ${stamp}`;
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); ctx2.setDefaultTimeout(60000); const p2 = await ctx2.newPage();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Bring in" }).click();
  await page.getByRole("dialog").getByText(`First token for ${name}`).waitFor();
  const token = (await page.getByRole("dialog").getByLabel("New token").inputValue()).trim();
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await page.getByLabel("Search people").fill(name);
  await page.getByRole("cell", { name: name }).first().waitFor();
  await page.locator("svg.animate-spin").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  const deactivateItem = page.getByRole("menuitem", { name: /^deactivate$/i });
  await deactivateItem.waitFor({ state: "visible" });
  await deactivateItem.click();
  await page.getByRole("cell", { name: "Deactivated" }).first().waitFor();
  await shot(page, "a02-user-deactivated");
  // the deactivated person's token opens nothing
  const refused = await p2.request.get(`${BASE}/api/identity/me`, { headers: { authorization: `Bearer ${token}` } });
  if (refused.status() !== 401) throw new Error(`deactivated token answered ${refused.status()}`);
  await page.locator("svg.animate-spin").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  const reactivateItem = page.getByRole("menuitem", { name: /^reactivate$/i });
  await reactivateItem.waitFor({ state: "visible" });
  await reactivateItem.click();
  await page.getByRole("cell", { name: "Active", exact: true }).first().waitFor();
  await page.locator("svg.animate-spin").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  const issueItem = page.getByRole("menuitem", { name: /^issue a token/i });
  await issueItem.waitFor({ state: "visible" });
  await issueItem.click();
  await page.getByRole("dialog").getByLabel("Token name").fill("menu");
  await page.getByRole("dialog").getByRole("button", { name: "Create token" }).click();
  const menuToken = (await page.getByRole("dialog").getByLabel("New token").inputValue()).trim();
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  note(`2 users: brought in ${name}, searched, deactivated (token refused with 401), reactivated, token issued`);

  // API access: off by default → the guest cannot issue; the admin enables → they can; disables → they cannot; /me says so
  const lastShown = menuToken.startsWith("mwt_") ? menuToken : null;
  const guestIssue = async (tok) => (await p2.request.post(`${BASE}/api/identity/tokens`, { headers: { authorization: `Bearer ${tok}` }, data: { label: "self" } })).status();
  const gid = (await page.request.get(`${BASE}/api/identity/people?search=${encodeURIComponent(name)}`).then((r) => r.json())).people[0].id;
  const handed = await page.request.post(`${BASE}/api/identity/people/${encodeURIComponent(gid)}/tokens`, { data: { label: "walk" } }).then((r) => r.json());
  const off1 = await guestIssue(handed.token);
  if (off1 !== 403) throw new Error(`API access off by default, yet self-issue answered ${off1}`);
  await p2.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await p2.getByLabel("Token").fill(handed.token);
  await p2.getByRole("button", { name: "Sign in", exact: true }).click();
  await p2.getByText("API access is not enabled for you", { exact: false }).waitFor({ timeout: 20000 });
  await shot(p2, "a02b-me-no-api-access");
  await page.locator("svg.animate-spin").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  const enableItem = page.getByRole("menuitem", { name: /^enable api access$/i });
  await enableItem.waitFor({ state: "visible" });
  await enableItem.click();
  await page.getByRole("cell", { name: /enabled/i }).first().waitFor();
  const on = await guestIssue(handed.token);
  if (on !== 201) throw new Error(`API access enabled, yet self-issue answered ${on}`);
  await p2.reload({ waitUntil: "domcontentloaded" });
  await p2.getByRole("button", { name: /issue a token/i }).waitFor({ timeout: 20000 });
  await page.locator("svg.animate-spin").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  const disableItem = page.getByRole("menuitem", { name: /^disable api access$/i });
  await disableItem.waitFor({ state: "visible" });
  await disableItem.click();
  await page.getByRole("cell", { name: /disabled/i }).first().waitFor();
  const off2 = await guestIssue(handed.token);
  if (off2 !== 403) throw new Error(`API access disabled, yet self-issue answered ${off2}`);
  await page.getByLabel("Search people").fill("");
  note(`2b api access: off by default (403), enabled from the menu (201, /me offers the form), disabled again (403)${lastShown ? "" : ""}`);

  // circles: pick, edit, seat the guest, mint a code, deactivate/activate
  await page.getByRole("tab", { name: /circles/i }).click();
  await page.getByRole("button", { name: /episode 349 circle/i }).first().click();
  await visible(page, "facilitator");
  const membersTab = page.getByRole("tab", { name: /members \(\d+\)/i });
  const beforeCount = Number(((await membersTab.innerText()).match(/\((\d+)\)/) ?? [])[1] ?? 0);
  await membersTab.click();
  await page.getByRole("combobox").filter({ hasText: /pick a person/i }).click();
  await page.getByRole("option", { name }).click();
  await page.getByRole("button", { name: "Seat", exact: true }).click();
  await page.getByRole("tab", { name: new RegExp(`members \\(${beforeCount + 1}\\)`, "i") }).waitFor();
  await page.getByRole("tab", { name: /invitations/i }).click();
  await page.getByRole("button", { name: /mint a code/i }).click();
  await visible(page, "New code, one use");
  await page.getByRole("tab", { name: /overview/i }).click();
  await page.getByRole("button", { name: /deactivate/i }).click();
  await visible(page, "Inactive");
  await page.getByRole("button", { name: /^activate$/i }).click();
  await page.getByRole("button", { name: /deactivate/i }).waitFor();
  await shot(page, "a03-circle-manager");
  note("3 circles: picked, seated the guest, minted a code, deactivated and reactivated");

  // audit shows what just happened
  await page.getByRole("tab", { name: /audit/i }).click();
  await visible(page, "person.deactivated");
  await visible(page, "circle.member_added");
  await shot(page, "a04-audit");
  note("4 audit: the deactivation and the seating are recorded");

  // config: let participants witness, save; then the guest can witness
  await page.getByRole("tab", { name: /config/i }).click();
  const sw = page.getByRole("switch", { name: /participants may witness/i });
  await sw.waitFor();
  const before = await sw.getAttribute("aria-checked");
  await page.getByText("Participants may witness a turn", { exact: true }).click();
  const afterLabel = await sw.getAttribute("aria-checked");
  const labelToggles = before !== afterLabel;
  if (!labelToggles) await sw.click();
  if ((await sw.getAttribute("aria-checked")) !== "true") { await sw.click(); }
  if ((await sw.getAttribute("aria-checked")) !== "true") throw new Error("switch would not turn on");
  await page.getByRole("button", { name: /save configuration/i }).click();
  await visible(page, "last saved");
  await shot(page, "a05-config");
  note(`5 config: participants may witness, saved (label toggles the switch: ${labelToggles})`);

  // analytics renders charts and the table view
  await page.getByRole("tab", { name: /analytics/i }).click();
  await visible(page, "Ceremonies by direction");
  await page.locator(".recharts-surface").first().waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: /show as tables/i }).click();
  await page.getByRole("cell", { name: /^east$/i }).first().waitFor();
  await shot(page, "a06-analytics");
  note("6 analytics: charts drawn, table view available");

  // the grant took effect: the seated guest (a participant) witnesses a turn in the circle's ceremony
  const guestRow = await page.request.get(`${BASE}/api/identity/people?search=${encodeURIComponent(name)}`).then((r) => r.json());
  const guestId = guestRow.people[0].id;
  const guestTok = await page.request.post(`${BASE}/api/identity/people/${encodeURIComponent(guestId)}/tokens`, { data: { label: "walkthrough" } }).then((r) => r.json());
  const cer = await page.request.get(`${BASE}/api/ceremony/list?circle_id=circle:1789710466736:2b6wpp&limit=all`).then((r) => r.json());
  const open = cer.ceremonies.find((c) => c.type === "talking_circle");
  const whole = await page.request.get(`${BASE}/api/ceremony/${open.id}`).then((r) => r.json());
  const turn = whole.turns.find((t) => t.speaker !== guestId && !(t.witnesses ?? []).includes(guestId));
  const w = await page.request.post(`${BASE}/api/ceremony/${open.id}/turns/${turn.id}/witness`, { headers: { authorization: `Bearer ${guestTok.token}` }, data: {} });
  if (w.status() !== 200) throw new Error(`under the grant a seated participant got ${w.status()}: ${await w.text()}`);
  note("7 under the grant, a seated participant witnessed a turn (200)");
  // put the config back
  await page.getByRole("tab", { name: /config/i }).click();
  const sw2 = page.getByRole("switch", { name: /participants may witness/i });
  await sw2.waitFor();
  if ((await sw2.getAttribute("aria-checked")) === "true") await sw2.click();
  if ((await sw2.getAttribute("aria-checked")) !== "false") throw new Error("switch would not turn off");
  await page.getByRole("button", { name: /save configuration/i }).click();
  await visible(page, "last saved");
  const w2 = await page.request.post(`${BASE}/api/ceremony/${open.id}/turns/${whole.turns.find((t) => t.speaker !== guestId && t.id !== turn.id)?.id ?? turn.id}/witness`, { headers: { authorization: `Bearer ${guestTok.token}` }, data: {} });
  note(`8 grant removed: the same participant now gets ${w2.status()} (403 expected)`);
  if (w2.status() !== 403) throw new Error(`without the grant a participant got ${w2.status()}`);
  await ctx2.close();
  writeFileSync(`${SHOTS}/admin-walkthrough.txt`, steps.join("\n") + "\n");
  console.log("ADMIN WALKTHROUGH OK");
} catch (err) {
  await shot(page, "azz-failure").catch(() => {});
  console.log("ADMIN WALKTHROUGH FAILED:", err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
