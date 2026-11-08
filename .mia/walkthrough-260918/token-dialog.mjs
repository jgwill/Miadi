// The token dialog, at every place a token is created: admin "Bring in", the users-table menu,
// the person panel (opened from the bottom of the page), /me self-issue (with navigator.clipboard
// removed, as on an http origin), and /register (register response stubbed, no wheel write).
// Checks: centred in the viewport, name then create, secret underneath, Copy lands on the clipboard,
// Escape does not lose the secret, Done closes. Deletes its probe person after.
// Run: WTOKEN=<admin/writer token> SHOTS=<dir> node .mia/walkthrough-260918/token-dialog.mjs
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const WTOKEN = process.env.WTOKEN;
const SHOTS = process.env.SHOTS ?? ".";
if (!WTOKEN) throw new Error("WTOKEN required");
const VW = 1280, VH = 900;
const note = (s) => console.log(s);
const fail = (s) => { throw new Error(s); };
const settle = async (page) => { await page.locator("svg.animate-spin").first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300); };

const browser = await chromium.launch({ channel: "chrome", headless: true });
const newCtx = async () => { const c = await browser.newContext({ viewport: { width: VW, height: VH } }); c.setDefaultTimeout(30000); return c; };
const ctx = await newCtx();
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
const page = await ctx.newPage();
page.on("pageerror", (e) => note(`PAGE ERROR: ${e.message}`));
const stamp = Date.now().toString(36).slice(-4);
const name = `Probe token ${stamp}`;
let personId = null;

async function signIn(p, token, expect) {
  await p.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await p.getByLabel("Token").fill(token);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByText(expect).first().waitFor();
}

/** The dialog is open, centred, shows a secret; Copy, Escape-holds, Done. Returns the secret. */
async function handOver(p, where, { clipboard = true } = {}) {
  const dialog = p.getByRole("dialog");
  const field = dialog.getByLabel("New token");
  await field.waitFor();
  const box = await dialog.boundingBox();
  const dx = Math.abs(box.x + box.width / 2 - VW / 2), dy = Math.abs(box.y + box.height / 2 - VH / 2);
  if (dx > 4 || dy > 4) fail(`${where}: dialog off centre by ${dx.toFixed(0)},${dy.toFixed(0)}px`);
  const secret = await field.inputValue();
  if (secret.length < 20) fail(`${where}: secret too short (${secret.length})`);
  await dialog.getByRole("button", { name: "Copy" }).click();
  const copied = await dialog.getByRole("button", { name: "Copied" }).waitFor({ timeout: 3000 }).then(() => "copied", () => "blocked");
  if (clipboard) {
    const got = await p.evaluate(() => navigator.clipboard.readText());
    if (got !== secret) fail(`${where}: clipboard holds something else`);
  }
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  if (!(await dialog.isVisible())) fail(`${where}: Escape closed the dialog while the secret was shown`);
  await dialog.getByRole("button", { name: "Done" }).click();
  await dialog.waitFor({ state: "detached" });
  note(`ok ${where}: centred (${dx.toFixed(0)},${dy.toFixed(0)}px), secret ${secret.length} chars, copy ${copied}${clipboard ? " and on the clipboard" : ""}, Escape held, Done closed`);
  return { secret, copied };
}

/** Name it, create it; the name field stays above, locked, with the secret underneath. */
async function nameAndCreate(p, where, label) {
  const dialog = p.getByRole("dialog");
  const nameField = dialog.getByLabel("Token name");
  await nameField.waitFor();
  if (!(await dialog.getByRole("button", { name: "Create token" }).isDisabled())) fail(`${where}: Create enabled with no name`);
  await nameField.fill(label);
  await dialog.getByRole("button", { name: "Create token" }).click();
  await dialog.getByLabel("New token").waitFor();
  if (!(await nameField.isDisabled())) fail(`${where}: name field still editable after create`);
  const nameBox = await nameField.boundingBox(), tokenBox = await dialog.getByLabel("New token").boundingBox();
  if (!(tokenBox.y > nameBox.y)) fail(`${where}: secret is not underneath the name`);
}

try {
  await signIn(page, WTOKEN, "shared token");
  await page.goto(`${BASE}/admin`, { waitUntil: "domcontentloaded" });
  await page.getByText("Total people").first().waitFor();

  // 1. Bring in: the token exists already, the dialog opens on it
  await page.locator("#adm-name").fill(name);
  await page.getByRole("button", { name: "Bring in" }).click();
  await page.getByRole("dialog").getByText(`First token for ${name}`).waitFor();
  const first = await handOver(page, "bring-in");
  const found = await page.request.get(`${BASE}/api/identity/people?search=${encodeURIComponent(name)}`).then((r) => r.json());
  personId = found.people.find((x) => x.name === name)?.id ?? fail("probe person not found");

  // 2. Users-table menu
  await page.getByLabel("Search people").fill(name);
  await page.getByRole("cell", { name }).first().waitFor();
  await settle(page);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: /issue a token/i }).click();
  await nameAndCreate(page, "users-menu", "probe-menu");
  await handOver(page, "users-menu");

  // 3. Person panel, from the bottom of the page
  await page.getByRole("button", { name, exact: true }).first().click();
  const panel = page.locator("[data-person-detail]");
  await panel.waitFor();
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await panel.getByRole("button", { name: "Issue a token" }).click();
  await nameAndCreate(page, "person-panel", "probe-panel");
  await page.screenshot({ path: `${SHOTS}/token-dialog-panel.png` });
  await handOver(page, "person-panel");
  await panel.getByText("probe-panel").first().waitFor();
  await panel.getByText("probe-menu").first().waitFor();

  // 4. /me self-issue, with navigator.clipboard gone (what an http origin looks like)
  const patched = await page.request.patch(`${BASE}/api/identity/people/${encodeURIComponent(personId)}`, { data: { api_access: true } });
  if (!patched.ok()) fail(`api_access PATCH ${patched.status()}`);
  const ctx2 = await newCtx();
  await ctx2.addInitScript(() => Object.defineProperty(Navigator.prototype, "clipboard", { get: () => undefined }));
  const p2 = await ctx2.newPage();
  await signIn(p2, first.secret, "My tokens");
  await p2.getByRole("button", { name: "Issue a token" }).click();
  await nameAndCreate(p2, "me", "probe-self");
  const self = await handOver(p2, "me (no clipboard API)", { clipboard: false });
  await p2.getByText("probe-self").first().waitFor();
  if (self.copied !== "copied") note("   the legacy copy path was refused; the page said so and left the token selected");
  await ctx2.close();

  // 5. /register, response stubbed: no person or circle is written
  const ctx3 = await newCtx();
  const p3 = await ctx3.newPage();
  await p3.route("**/api/identity/register", (r) => r.fulfill({ status: 201, json: { token: `mwt_stub_${stamp}_0123456789abcdef`, circle: { name: "Stub circle" }, person: { name: "Stub newcomer" } } }));
  await p3.goto(`${BASE}/register`, { waitUntil: "domcontentloaded" });
  await p3.locator("#reg-name").fill("Stub newcomer");
  await p3.locator("#reg-code").fill("ABCDEFGH");
  await p3.getByRole("button", { name: "Enter" }).click();
  await p3.getByRole("dialog").getByText("Your token").waitFor();
  await handOver(p3, "register", { clipboard: false });
  await p3.getByText("Welcome, Stub newcomer").waitFor();
  await ctx3.close();
  note("PASS");
} catch (err) {
  note(`FAIL: ${err.message}`);
  await page.screenshot({ path: `${SHOTS}/token-dialog-fail.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  if (personId) {
    const del = await page.request.delete(`${BASE}/api/identity/people/${encodeURIComponent(personId)}`);
    note(`cleanup: probe person ${personId} delete → ${del.status()}`);
  }
  await browser.close();
}
