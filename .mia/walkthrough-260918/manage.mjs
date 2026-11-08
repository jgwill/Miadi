// Management, as an admin and then as the people managed: the person editor (profile, role, access,
// tokens, circles, deletion), a circle opened for someone else, a hand-over, invitation options,
// the facilitator managing from the circle's own page, a member leaving from /me. Cleans up after itself.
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
const settle = async (page) => { await page.locator("svg.animate-spin").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300); };
const pickOption = async (page, comboId, optionName) => { await page.locator(`#${comboId}`).click(); await page.getByRole("option", { name: optionName }).click(); };

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
ctx.setDefaultTimeout(60000);
const page = await ctx.newPage();
page.on("pageerror", (e) => note(`PAGE ERROR: ${e.message}`));
page.on("response", (r) => { if (r.status() >= 500) note(`HTTP ${r.status()} ${r.url().replace(BASE, "")}`); });
page.on("dialog", (d) => d.accept());
const stamp = Date.now().toString(36).slice(-4);
const steward = `Steward ${stamp}`, walker = `Walker ${stamp}`, circleName = `Probe circle ${stamp}`;
const signIn = async (p, token, expect) => { await p.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" }); await p.getByLabel("Token").fill(token); await p.getByRole("button", { name: "Sign in", exact: true }).click(); await visible(p, expect); };
const bringIn = async (name) => {
  await page.locator("#adm-name").fill(name);
  await page.getByRole("button", { name: "Bring in" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText(`First token for ${name}`).waitFor();
  const token = (await dialog.getByLabel("New token").inputValue()).trim();
  await dialog.getByRole("button", { name: "Done" }).click();
  return token;
};
const pickPerson = async (name) => { await page.getByLabel("Search people").fill(name); await page.getByRole("cell", { name }).first().waitFor(); await settle(page); await page.getByRole("button", { name, exact: true }).first().click(); await page.locator("[data-person-detail]").waitFor(); await settle(page); };
try {
  await signIn(page, GTOKEN, "My tokens");
  await page.goto(`${BASE}/admin`, { waitUntil: "domcontentloaded" });
  await visible(page, "Total people");
  const stewardToken = await bringIn(steward);
  const walkerToken = await bringIn(walker);
  note(`0 brought in ${steward} and ${walker}`);

  // 1. the person editor: profile, role, access, tokens
  await pickPerson(steward);
  const editor = page.locator("[data-person-detail]");
  await editor.locator("#pd-name").fill(`${steward} Edited`);
  await editor.locator("#pd-email").fill(`steward-${stamp}@example.test`);
  await editor.getByRole("button", { name: "Save profile" }).click();
  await visible(page, "Profile saved");
  await editor.getByText(`${steward} Edited`, { exact: false }).first().waitFor();
  await pickOption(page, "pd-role", /emerging guide/i);
  await visible(page, "is now Emerging Guide");
  await editor.getByText("Emerging Guide", { exact: false }).first().waitFor();
  const stewardId = (await page.request.get(`${BASE}/api/identity/people?search=${encodeURIComponent(steward)}`).then((r) => r.json())).people[0].id;
  const selfIssue = async (tok) => (await page.request.post(`${BASE}/api/identity/tokens`, { headers: { authorization: `Bearer ${tok}` }, data: { label: "self" } })).status();
  if ((await selfIssue(stewardToken)) !== 403) throw new Error("API access should be off by default");
  await editor.locator("#pd-api").click();
  await visible(page, "may issue their own tokens");
  await settle(page);
  if ((await selfIssue(stewardToken)) !== 201) throw new Error("API access on, yet self-issue refused");
  await editor.getByRole("button", { name: "Issue a token" }).click();
  await page.getByRole("dialog").getByLabel("Token name").fill("laptop");
  await page.getByRole("dialog").getByRole("button", { name: "Create token" }).click();
  await page.getByRole("dialog").getByLabel("New token").waitFor();
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await editor.getByText("laptop (by", { exact: false }).waitFor();
  await editor.getByRole("button", { name: "Revoke all" }).click();
  await visible(page, "tokens revoked");
  await settle(page);
  await editor.getByText("Tokens (0 live)").waitFor();
  await shot(page, "m01-person-editor");
  note("1 person editor: renamed, email set, role → Emerging Guide, API access on (self-issue 403 → 201), token issued, all revoked");

  // 2. a circle opened for the steward, from the admin
  await page.getByRole("tab", { name: /circles/i }).click();
  await page.getByRole("button", { name: "New circle" }).click();
  await page.locator("#nc-name").fill(circleName);
  await page.locator("#nc-intention").fill("A probe circle for the management walkthrough.");
  await pickOption(page, "nc-facilitator", new RegExp(`^${steward} Edited$`));
  await page.locator("#nc-capacity").fill("5");
  await page.getByRole("button", { name: "Open the circle" }).click();
  await visible(page, "Circle opened");
  await page.getByText(`facilitator ${steward} Edited`, { exact: false }).waitFor();
  await shot(page, "m02-new-circle");
  const circleId = (await page.request.get(`${BASE}/api/circles?all=1`).then((r) => r.json())).circles.find((c) => c.name === circleName).id;
  note(`2 circle "${circleName}" opened for ${steward} (facilitator), capacity 5`);

  // 3. seat the walker from their own editor, then hand the circle over to them and remove the steward
  await page.getByRole("tab", { name: /users/i }).click();
  await pickPerson(walker);
  await pickOption(page, "pd-seat", circleName);
  await editor.getByRole("button", { name: "Seat", exact: true }).click();
  await visible(page, "Seated");
  await editor.getByRole("link", { name: circleName }).waitFor();
  await page.getByRole("tab", { name: /circles/i }).click();
  await page.getByRole("button", { name: circleName }).first().click();
  await page.getByRole("tab", { name: /members \(2\)/i }).click();
  await pickOption(page, "cm-hand", walker);
  await page.getByRole("button", { name: "Hand over" }).click();
  await visible(page, "new facilitator");
  await page.getByText(`facilitator ${walker}`, { exact: false }).waitFor();
  await page.getByRole("tab", { name: /members \(2\)/i }).click();
  await page.getByRole("button", { name: `Remove ${steward} Edited` }).click();
  await visible(page, "Removed from the circle");
  await page.getByRole("tab", { name: /members \(1\)/i }).waitFor();
  await shot(page, "m03-hand-over");
  note(`3 seated ${walker} from their editor, handed the circle to them, removed the steward (members 2 → 1)`);

  // 4. invitation options: role, uses, expiry, for; then revoke
  await page.getByRole("tab", { name: /invitations/i }).click();
  await page.locator("#cm-inv-uses").fill("3");
  await page.locator("#cm-inv-days").fill("7");
  await page.locator("#cm-inv-for").fill("someone");
  await page.getByRole("button", { name: /mint a code/i }).click();
  await visible(page, "New code, 3 uses");
  await page.getByText("for someone", { exact: false }).first().waitFor();
  await page.getByText("0/3 used", { exact: false }).first().waitFor();
  await shot(page, "m04-invitations");
  await page.getByRole("button", { name: "Revoke" }).first().click();
  await visible(page, "revoked");
  await page.getByText("No open invitation").waitFor();
  note("4 invitation minted with 3 uses, 7 days, for someone; then revoked");

  // 5. the walker, now facilitator, manages from the circle's own page
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); c2.setDefaultTimeout(60000); const p2 = await c2.newPage();
  await signIn(p2, walkerToken, "My tokens");
  await p2.goto(`${BASE}/circles/${encodeURIComponent(circleId)}`, { waitUntil: "domcontentloaded" });
  await visible(p2, "you are the facilitator");
  await p2.locator("#cp-name").fill(`${circleName} renamed`);
  await p2.getByRole("button", { name: "Save", exact: true }).click();
  await visible(p2, "Circle saved");
  await p2.getByRole("heading", { name: `${circleName} renamed` }).waitFor();
  await p2.getByRole("button", { name: /mint a code/i }).click();
  await visible(p2, "New code, one use");
  // the facilitator seats the steward back from the directory (names and roles, no emails for a non-admin)
  const directory = await p2.request.get(`${BASE}/api/identity/people?status=active&limit=5`).then((r) => r.json());
  if (directory.people.some((p) => "email" in p)) throw new Error("the directory handed emails to a non-admin");
  await pickOption(p2, "cp-add", new RegExp(`^${steward} Edited$`));
  await p2.getByRole("button", { name: "Seat", exact: true }).click();
  await visible(p2, "Seated");
  await p2.getByText(`${steward} Edited`, { exact: false }).first().waitFor();
  if (await p2.getByRole("button", { name: /leave the circle/i }).count()) throw new Error("the facilitator must not be offered to leave");
  await p2.getByRole("button", { name: "Deactivate" }).waitFor();
  await shot(p2, "m05-circle-page-facilitator");
  note("5 facilitator on /circles/[id]: renamed the circle, minted a code, seated the steward from the directory (no emails to a non-admin); no leave button; deactivate offered");

  // 6. the steward leaves from /me; the admin seats them again from the person side
  const c3 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); c3.setDefaultTimeout(60000); const p3 = await c3.newPage();
  const stewardTok2 = (await page.request.post(`${BASE}/api/identity/people/${encodeURIComponent(stewardId)}/tokens`, { data: { label: "walk" } }).then((r) => r.json())).token;
  await signIn(p3, stewardTok2, "My tokens");
  await p3.getByRole("link", { name: `${circleName} renamed` }).waitFor();
  await p3.getByRole("button", { name: "Leave" }).click();
  await visible(p3, "You left");
  await p3.getByText("You are in no circle yet").waitFor();
  await shot(p3, "m06-me-leave");
  const seat = await page.request.post(`${BASE}/api/identity/people/${encodeURIComponent(stewardId)}/circles`, { data: { circle_id: circleId } });
  if (seat.status() !== 201) throw new Error(`seat from the person side answered ${seat.status()}`);
  const unseat = await page.request.delete(`${BASE}/api/identity/people/${encodeURIComponent(stewardId)}/circles?circle_id=${encodeURIComponent(circleId)}`);
  if (unseat.status() !== 200) throw new Error(`unseat from the person side answered ${unseat.status()}`);
  note("6 steward left the circle from /me; seated (201) and unseated (200) again from the person side");

  // 7. deletion: the steward (no circle, no ceremony) is deleted; the walker facilitates, so refused until the circle goes
  await page.getByRole("tab", { name: /users/i }).click();
  await pickPerson(`${steward} Edited`);
  await editor.getByRole("button", { name: "Delete person" }).click();
  await editor.getByRole("button", { name: "Really delete" }).click();
  await visible(page, "no longer on the wheel");
  if ((await page.request.get(`${BASE}/api/identity/people/${encodeURIComponent(stewardId)}`)).status() !== 404) throw new Error("deleted person still answers");
  await pickPerson(walker);
  const del = editor.getByRole("button", { name: "Delete person" });
  if (!(await del.isDisabled())) throw new Error("a seated facilitator must not be deletable");
  await shot(page, "m07-deleted");
  // clean up: delete the circle (no ceremony), then the walker
  await page.getByRole("tab", { name: /circles/i }).click();
  await page.getByRole("button", { name: `${circleName} renamed` }).first().click();
  await page.getByRole("button", { name: "Delete circle" }).click();
  await visible(page, "Circle deleted");
  await page.getByRole("tab", { name: /users/i }).click();
  await pickPerson(walker);
  await editor.getByRole("button", { name: "Delete person" }).click();
  await editor.getByRole("button", { name: "Really delete" }).click();
  await visible(page, "no longer on the wheel");
  await page.getByRole("tab", { name: /audit/i }).click();
  await visible(page, "person.deleted");
  await visible(page, "circle.facilitator_changed");
  note("7 steward deleted (404 after), walker refused while seated, circle deleted, walker deleted; audit shows person.deleted and circle.facilitator_changed");
  await c2.close(); await c3.close();
  writeFileSync(`${SHOTS}/manage-walkthrough.txt`, steps.join("\n") + "\n");
  console.log("MANAGE WALKTHROUGH OK");
} catch (err) {
  await shot(page, "mzz-failure").catch(() => {});
  for (const [i, c] of browser.contexts().entries()) for (const [j, p] of c.pages().entries()) if (p !== page) await p.screenshot({ path: `${SHOTS}/mzz-failure-${i}-${j}.png`, fullPage: true }).catch(() => {});
  console.log("MANAGE WALKTHROUGH FAILED:", err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
