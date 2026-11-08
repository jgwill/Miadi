// The NCP studio recognises the person signed in at /me: an admin edits and asks without
// entering a token; a browser nobody signed in to is still offered the token field.
// Run: ADMIN_TOKEN=<an admin person's token> SHOTS=<dir> node .mia/walkthrough-260918/ncp-signed-in.mjs
import { chromium } from "@playwright/test";
const BASE = process.env.MIADI_BASE ?? "http://127.0.0.1:3335";
const ADMIN = process.env.ADMIN_TOKEN;
const SHOTS = process.env.SHOTS ?? ".";
if (!ADMIN) throw new Error("ADMIN_TOKEN required");
const fail = (s) => { throw new Error(s); };
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = async () => { const c = await browser.newContext({ viewport: { width: 1325, height: 963 } }); c.setDefaultTimeout(30000); return c; };
try {
  // nobody signed in: the studio offers the token field, as before
  const anon = await (await ctx()).newPage();
  await anon.goto(`${BASE}/ncp/studio/bridge-walker`, { waitUntil: "domcontentloaded" });
  await anon.getByRole("button", { name: "enable editing" }).first().waitFor();
  console.log("ok nobody signed in: offered \"enable editing\"");

  // signed in at /me as an admin: no token asked, editing and asking open
  const c = await ctx();
  const page = await c.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(ADMIN);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("My tokens").waitFor();
  const name = (await page.locator("h1").first().innerText()).trim();
  await page.goto(`${BASE}/ncp/studio/bridge-walker`, { waitUntil: "domcontentloaded" });
  await page.getByText(`editing as ${name}`).first().waitFor();
  if (await page.getByText("Asking needs a reader token").count()) fail("the agent panel still asks for a token");
  if (await page.getByText("no writer credential in this browser").count()) fail("the header still says no writer credential");
  await page.locator("textarea").first().waitFor();
  await page.screenshot({ path: `${SHOTS}/ncp-signed-in.png` });
  console.log(`ok signed in as ${name}: "editing as ${name}", store writable, the ask box is open`);
  await page.goto(`${BASE}/ncp`, { waitUntil: "domcontentloaded" });
  await page.getByText(`editing as ${name}`).first().waitFor();
  console.log("ok /ncp index says the same");
  console.log("PASS");
} catch (err) {
  console.log(`FAIL: ${err.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
