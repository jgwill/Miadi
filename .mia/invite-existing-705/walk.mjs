// jgwill/Miadi#705: an invitation to someone already on the wheel seats that person instead of creating a second one.
// Uses a throwaway person and codes minted straight into the store (no mail leaves); cleans up after itself.
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const { JsonlInvitationStore } = require("@medicine-wheel/community-identity");
const BASE = process.env.EH_API_URL;
const ADMIN = process.env.EH_TOKEN;
const SHOTS = process.env.SHOTS ?? ".";
const CIRCLE = "circle:1789964509905:ab9tnq"; // Development companion circle
const GUILLAUME = "node:human:1789710464906:v02y5m";
if (!BASE || !ADMIN) throw new Error("EH_API_URL and EH_TOKEN required");

const store = new JsonlInvitationStore(join(process.env.MIADI_IDENTITY_DIR ?? "/srv/miadi/identity", "invitations.jsonl"));
const stamp = Date.now().toString(36).slice(-5);
const NAME = `Invite Test 705 ${stamp}`;
const EMAIL = `invite-705-${stamp}@example.org`;
let failed = 0;
const check = (ok, label, extra = "") => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"} ${label}${extra ? ` — ${extra}` : ""}`); };
const call = async (path, { token = ADMIN, method = "GET", json } = {}) => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(json ? { "content-type": "application/json" } : {}) }, ...(json ? { body: JSON.stringify(json) } : {}) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const withEmail = async (address) => (await call(`/api/identity/people?search=${encodeURIComponent(address)}`)).data.people.filter((p) => p.email?.toLowerCase() === address.toLowerCase());
const seated = async (personId) => (await call(`/api/identity/people/${encodeURIComponent(personId)}`)).data.circles?.some((c) => c.circle_id === CIRCLE);
const unseat = (personId) => call(`/api/circles/${encodeURIComponent(CIRCLE)}/members?person_id=${encodeURIComponent(personId)}`, { method: "DELETE" });
const mint = (intended_email) => store.create({ circle_id: CIRCLE, invited_by: GUILLAUME, role: "member", intended_for: NAME, ...(intended_email ? { intended_email } : {}) });

const codes = [];
const people = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  // An existing person with an address.
  const made = await call("/api/identity/people", { method: "POST", json: { name: NAME, email: EMAIL, role: "participant" } });
  check(made.status === 201, "admin creates the existing person", `status ${made.status}`);
  const P = made.data.person;
  const TOKEN = made.data.token;
  people.push(P.id);
  const again = await call("/api/identity/people", { method: "POST", json: { name: `${NAME} copy`, email: EMAIL.toUpperCase(), role: "participant" } });
  check(again.status === 409, "admin cannot create a second person with the same address (any case)", `status ${again.status}`);
  if (again.status === 201) people.push(again.data.person.id);

  // 1. Register with a code mailed to that address: refused, nothing made.
  const k1 = await mint(EMAIL);
  codes.push(k1.code);
  const preview = await call(`/api/identity/invitations/${k1.code}`, { token: null });
  check(preview.data.invitation?.known_address === true, "preview says the address is known", JSON.stringify({ known_address: preview.data.invitation?.known_address, has_intended_email: "intended_email" in (preview.data.invitation ?? {}) }));
  const reg = await fetch(`${BASE}/api/identity/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: `${NAME} dup`, code: k1.code }) });
  const regBody = await reg.json();
  check(reg.status === 409 && regBody.existing_person === true, "register refuses the known address", `status ${reg.status}`);
  if (reg.status === 201) people.push(regBody.person.id);
  check((await withEmail(EMAIL)).length === 1, "still one person with the address");

  // 2. Browser, not signed in: the link asks for the token and seats the existing person.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  ctx.setDefaultTimeout(60000);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log(`PAGE ERROR: ${e.message}`));
  await page.goto(`${BASE}/register?code=${k1.code}`, { waitUntil: "domcontentloaded" });
  await page.getByText("already has a place on the wheel").first().waitFor();
  await page.screenshot({ path: `${SHOTS}/a01-signed-out-known-address.png`, fullPage: true });
  await page.getByLabel("Your token").fill(TOKEN);
  await page.getByRole("button", { name: "Sign in and take my seat" }).click();
  await page.getByText(`Welcome, ${NAME}`).first().waitFor();
  await page.screenshot({ path: `${SHOTS}/a02-seated-after-sign-in.png`, fullPage: true });
  check(await seated(P.id), "signed-out path seats the existing person");
  check((await withEmail(EMAIL)).length === 1, "still one person after the signed-out path");

  // 3. Browser, signed in: one click, as themselves.
  await unseat(P.id);
  const k2 = await mint(EMAIL);
  codes.push(k2.code);
  await page.goto(`${BASE}/register?code=${k2.code}`, { waitUntil: "domcontentloaded" });
  await page.getByText(`You are signed in as`).first().waitFor();
  await page.screenshot({ path: `${SHOTS}/a03-signed-in-offer.png`, fullPage: true });
  await page.getByRole("button", { name: `Take my seat as ${NAME}` }).click();
  await page.getByText(`Welcome, ${NAME}`).first().waitFor();
  await page.screenshot({ path: `${SHOTS}/a04-seated-signed-in.png`, fullPage: true });
  check(await seated(P.id), "signed-in path seats the existing person");
  check((await withEmail(EMAIL)).length === 1, "still one person after the signed-in path");
  const again2 = await call(`/api/identity/invitations/${k2.code}`, { token: TOKEN, method: "POST" });
  check(again2.status === 200 && again2.data.already === true, "accepting when already seated spends nothing", `status ${again2.status}`);
  await ctx.close();

  // 4. A newcomer still registers; nobody can take their address afterwards.
  const k3 = await mint();
  codes.push(k3.code);
  const NEW_EMAIL = `invite-705-new-${stamp}@example.org`;
  const fresh = await fetch(`${BASE}/api/identity/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: `${NAME} newcomer`, email: NEW_EMAIL, code: k3.code }) });
  const freshBody = await fresh.json();
  check(fresh.status === 201, "a newcomer still registers", `status ${fresh.status}`);
  if (freshBody.person) people.push(freshBody.person.id);
  const self = await call("/api/identity/me", { token: TOKEN, method: "PATCH", json: { email: NEW_EMAIL } });
  check(self.status === 409, "a person cannot take another's address on /me", `status ${self.status}`);
  const adm = await call(`/api/identity/people/${encodeURIComponent(P.id)}`, { method: "PATCH", json: { email: NEW_EMAIL } });
  check(adm.status === 409, "the admin cannot give one person another's address", `status ${adm.status}`);
  const own = await call("/api/identity/me", { token: TOKEN, method: "PATCH", json: { email: EMAIL } });
  check(own.status === 200, "a person may save their own address again", `status ${own.status}`);
} finally {
  for (const id of people) {
    await unseat(id);
    const d = await call(`/api/identity/people/${encodeURIComponent(id)}`, { method: "DELETE" });
    console.log(`cleanup person ${id}: ${d.status}`);
  }
  for (const code of codes) await store.revoke(code);
  console.log(`cleanup codes revoked: ${codes.join(", ")}`);
  await browser.close();
}
console.log(failed ? `FAILED ${failed}` : "ALL PASS");
process.exit(failed ? 1 : 0);
