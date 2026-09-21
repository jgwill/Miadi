// Episode wheel panel walk (jgwill/medicine-wheel#141): anonymous room, signed-in room, the two "new" pages, the circle page, the filtered list.
import { chromium } from "@playwright/test";
const BASE = process.env.BASE, TOKEN = process.env.TOKEN, OUT = new URL("./shots/", import.meta.url).pathname;
const E303 = "2026-07-30-episode-303-state-diagrams-as-the-design-surface";
const E349 = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter";
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
page.on("response", (r) => { if (r.status() >= 400 && !/identity\/me$/.test(r.url())) errors.push(`HTTP ${r.status()} ${r.url().replace(BASE, "")}`); });
const panel = async (name) => {
  const card = page.getByText("Medicine Wheel", { exact: true }).locator("xpath=..");
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await card.screenshot({ path: `${OUT}${name}.png` });
  return (await card.innerText()).replace(/\s+/g, " ").slice(0, 900);
};
const full = async (name) => { await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true }); return (await page.locator("main").innerText().catch(() => page.innerText("body"))).replace(/\s+/g, " ").slice(0, 700); };

await page.goto(`${BASE}/chronicle/${E303}`, { waitUntil: "networkidle" });
await page.getByText("Sign in to see them").waitFor({ timeout: 60000 });
console.log("01 anon 303:", await panel("01-anon-303"));

await page.goto(`${BASE}/me`, { waitUntil: "networkidle" });
await page.getByLabel("Token").fill(TOKEN);
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.getByText("My tokens").waitFor({ timeout: 30000 });

await page.goto(`${BASE}/chronicle/${E349}`, { waitUntil: "networkidle" });
await page.getByText("All ceremonies of this episode").waitFor({ timeout: 60000 });
console.log("02 signed 349:", await panel("02-signed-349"));

await page.goto(`${BASE}/chronicle/${E303}`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "New ceremony" }).waitFor({ timeout: 60000 });
console.log("03 signed 303:", await panel("03-signed-303"));

await page.getByRole("link", { name: "New ceremony" }).click();
await page.getByText("Open a ceremony").first().waitFor({ timeout: 60000 });
console.log("04 new ceremony:", page.url().replace(BASE, ""), await full("04-new-ceremony"));

await page.goto(`${BASE}/chronicle/${E303}`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: "New circle" }).click();
await page.getByText("Open a circle for this episode").waitFor({ timeout: 60000 });
console.log("05 new circle:", page.url().replace(BASE, ""), await full("05-new-circle"));

await page.goto(`${BASE}/chronicle/${E349}`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: /Episode 349 circle/ }).click();
await page.getByText("Open a ceremony").first().waitFor({ timeout: 60000 });
console.log("06 circle from 349:", page.url().replace(BASE, ""), "episode field:", await page.locator("#cp-open-episode").inputValue(), await full("06-circle-from-349"));

await page.goto(`${BASE}/chronicle/${E349}`, { waitUntil: "networkidle" });
await page.getByText("All ceremonies of this episode").click();
await page.getByRole("heading", { name: /Ceremonies of episode 349/ }).waitFor({ timeout: 60000 });
console.log("07 filtered list:", page.url().replace(BASE, ""), await full("07-filtered-349"));

console.log("errors:", errors.length ? errors.join(" | ") : "none");
await b.close();
