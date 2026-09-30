// The circle's memory on a circle opened the same minute, and the permission that guards it. jgwill/Miadi#698
//
// Brings in a probe person, opens a circle and a talking circle, and has the probe write into it. Before
// `ask_memory` is given, the probe is refused (403) and the page shows no panel. After it is given, the
// probe asks and the answer must draw on the words just written and on nothing outside this ceremony;
// asked across all its circles it must reach this one ceremony only. Last, it removes everything it
// created: the diary entries, the ceremony and the circle on the wheel, the Honcho session and what
// Honcho concluded about the probe. The probe person is one fixture, "Memory probe" (participant): Miadi
// keeps the author of anything written in a ceremony, so it is reused, reactivated for a run, stripped of
// its grants and deactivated after (deactivation revokes its tokens).
//
// Run:
//   set -a; . /src/.env.miadi-260919; set +a
//   ADMIN_TOKEN=$EH_TOKEN BASE=$EH_API_URL SHOTS=.mia/circle-memory-260930/shots node .mia/circle-memory-260930/fresh-circle.mjs
// Env: MIADI_CHRONICLE_MW_URL (the wheel, for cleanup) and HONCHO_URL / HONCHO_WORKSPACE_ID are read from .env when unset.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { createHonchoClient, honchoIdFor, sessionIdForCeremony } from "@medicine-wheel/honcho";

const dotenv = Object.fromEntries(
  readFileSync(new URL("../../.env", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "").trim()]),
);
const env = (k, d) => process.env[k] ?? dotenv[k] ?? d;
const BASE = env("BASE", "http://127.0.0.1:3335").replace(/\/+$/, "");
const ADMIN = process.env.ADMIN_TOKEN;
const WHEEL = env("MIADI_CHRONICLE_MW_URL", "http://127.0.0.1:8040").replace(/\/+$/, "");
const HONCHO = env("HONCHO_URL");
const WORKSPACE = env("HONCHO_WORKSPACE_ID", "medicine-wheel");
const SHOTS = process.env.SHOTS ?? ".";
if (!ADMIN) throw new Error("ADMIN_TOKEN required (an admin person's token)");
if (!HONCHO) throw new Error("HONCHO_URL required");

const stamp = Date.now().toString(36);
// A fact that exists nowhere else, so an answer containing it can only have come from this ceremony.
const FACT = `the probe lantern ${stamp} is painted teal`;
let fails = 0;
const ok = (label, cond, got = "") => {
  console.log(`  ${cond ? "ok  " : "FAIL"} ${label}${got !== "" ? ` (${got})` : ""}`);
  if (!cond) fails++;
};
async function call(method, path, token, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 300) }; }
  return { status: res.status, data };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PROBE_NAME = "Memory probe";
const made = { person: null, circle: null, ceremony: null, diary: [] };
const honcho = createHonchoClient({ baseUrl: HONCHO, workspace: WORKSPACE });
const browser = await chromium.launch({ channel: "chrome", headless: true });

async function panelVisible(token, label) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  c.setDefaultTimeout(60000);
  const page = await c.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await page.goto(`${BASE}/me`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Token").fill(token);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("My tokens").waitFor();
  await page.goto(`${BASE}/ceremony/${encodeURIComponent(made.ceremony)}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Turns" }).waitFor();
  const visible = (await page.getByText("Ask the circle's memory").count()) > 0;
  if (visible) {
    await page.getByLabel("Your question").fill("What colour is the probe lantern?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await page.getByText(/^Reached \d+ ceremon/).waitFor({ timeout: 120000 });
    await page.getByText("Ask the circle's memory").scrollIntoViewIfNeeded();
  }
  await page.screenshot({ path: `${SHOTS}/fresh-${label}.png` });
  await c.close();
  return visible;
}

try {
  console.log(`fresh circle ${stamp} on ${BASE}`);
  const people = await call("GET", "/api/identity/people", ADMIN);
  const known = (people.data?.people ?? []).find((p) => p.name === PROBE_NAME);
  let PROBE;
  if (known) {
    made.person = known.id;
    const back = await call("PATCH", `/api/identity/people/${encodeURIComponent(known.id)}`, ADMIN, { status: "active", grants: [] });
    const issued = await call("POST", `/api/identity/people/${encodeURIComponent(known.id)}/tokens`, ADMIN, { label: `fresh-circle probe ${stamp}` });
    PROBE = issued.data?.token;
    ok("the admin reactivates the probe fixture, without grants, and issues it a token", back.status === 200 && issued.status === 201, `${back.status}/${issued.status}`);
  } else {
    const who = await call("POST", "/api/identity/people", ADMIN, { name: PROBE_NAME, role: "participant" });
    made.person = who.data?.person?.id;
    PROBE = who.data?.token;
    ok("the admin brings in the probe fixture", who.status === 201, who.status);
  }
  if (!made.person || !PROBE) throw new Error(`no probe person: ${JSON.stringify(people.data).slice(0, 200)}`);

  const circle = await call("POST", "/api/circles", ADMIN, { name: `Memory probe circle ${stamp}`, intention: "Opened and removed by .mia/circle-memory-260930/fresh-circle.mjs (jgwill/Miadi#698).", circle_type: "one_time" });
  made.circle = circle.data?.circle?.id;
  ok("the admin opens a circle", !!made.circle, circle.status);
  const seat = await call("POST", `/api/circles/${encodeURIComponent(made.circle)}/members`, ADMIN, { person_id: made.person });
  ok("the probe takes a seat", seat.status === 201 || seat.status === 200, seat.status);
  const opened = await call("POST", `/api/circles/${encodeURIComponent(made.circle)}/ceremonies`, ADMIN, { type: "talking_circle", direction: "east", intentions: [`Probe the circle's memory ${stamp}`] });
  made.ceremony = opened.data?.ceremony?.id;
  ok("a talking circle opens in it", !!made.ceremony, opened.status);
  const cid = encodeURIComponent(made.ceremony);

  for (const content of [`I am the memory probe. Remember that ${FACT}.`, `A second entry, so the session holds more than one message: the probe circle meets at dawn ${stamp}.`]) {
    const w = await call("POST", `/api/ceremony/${cid}/diary`, PROBE, { phase: "nindokendaan", entryType: "observation", content });
    if (w.data?.entry?.id) made.diary.push(w.data.entry.id);
    ok("the probe writes in the diary", w.status === 201, w.status);
  }

  // Before the grant: refused, and no panel.
  const refused = await call("POST", `/api/ceremony/${cid}/memory`, PROBE, { question: "What colour is the probe lantern?", scope: "ceremony" });
  ok("without ask_memory the route refuses", refused.status === 403, refused.status);
  const viewBefore = await call("GET", `/api/ceremony/${cid}`, PROBE);
  ok("without ask_memory the view says can.ask false", viewBefore.data?.can?.ask === false, viewBefore.data?.can?.ask);
  ok("without ask_memory the page shows no panel", (await panelVisible(PROBE, "before-grant")) === false);

  const grant = await call("PATCH", `/api/identity/people/${encodeURIComponent(made.person)}`, ADMIN, { grants: ["ask_memory"] });
  ok("the admin gives the probe ask_memory", grant.status === 200 && grant.data?.person?.grants?.includes("ask_memory"), grant.status);
  const viewAfter = await call("GET", `/api/ceremony/${cid}`, PROBE);
  ok("with ask_memory the view says can.ask true", viewAfter.data?.can?.ask === true, viewAfter.data?.can?.ask);

  // The words reach Honcho through the river on write; wait until an answer can see them.
  let answer = null;
  const started = Date.now();
  for (let i = 0; i < 12; i++) {
    const r = await call("POST", `/api/ceremony/${cid}/memory`, PROBE, { question: "What colour is the probe lantern?", scope: "ceremony" });
    answer = r;
    if (r.status === 200 && r.data.sources.some((s) => s.content.includes(stamp))) break;
    await sleep(5000);
  }
  const a = answer?.data ?? {};
  ok("the probe asks and is answered", answer?.status === 200, `${answer?.status} after ${Math.round((Date.now() - started) / 1000)}s`);
  ok("the closest words include what the probe just wrote", (a.sources ?? []).some((s) => s.content.includes(FACT)));
  ok("every source is this ceremony", (a.sources ?? []).length > 0 && a.sources.every((s) => s.ceremony?.id === made.ceremony), (a.sources ?? []).length);
  ok("the answer names the colour", a.mode !== "dialectic" || /teal/i.test(a.answer ?? ""), a.mode);
  console.log(`  answer (${a.mode}): ${(a.answer ?? "").replace(/\s+/g, " ").slice(0, 160)}`);

  const mine = await call("POST", `/api/ceremony/${cid}/memory`, PROBE, { question: "What do my circles remember?", scope: "mine" });
  ok("across all its circles the probe reaches this one ceremony only", mine.status === 200 && mine.data.reached === 1 && mine.data.sources.every((s) => s.ceremony?.id === made.ceremony), mine.data?.reached);

  ok("with ask_memory the page shows the panel and answers", (await panelVisible(PROBE, "after-grant")) === true);
} catch (err) {
  console.log(`FAIL: ${err.message}`);
  fails++;
} finally {
  await browser.close();
  console.log("cleanup");
  const del = async (label, url, init) => {
    try {
      let r = await fetch(url, init);
      // A gateway 5xx (a dev server recompiling, a proxy hiccup) is retried once; every step here is idempotent.
      if (r.status >= 500) { await sleep(3000); r = await fetch(url, init); }
      const good = r.ok || r.status === 404;
      console.log(`  ${good ? "ok  " : "FAIL"} ${label} (${r.status})${good ? "" : ` ${(await r.text()).slice(0, 200)}`}`);
      if (!good) fails++;
    } catch (e) {
      console.log(`  FAIL ${label} (${e.message})`);
      fails++;
    }
  };
  for (const id of made.diary) await del(`remove diary entry ${id}`, `${WHEEL}/api/diary/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (made.ceremony) {
    await del("remove the ceremony", `${WHEEL}/api/ceremonies/${encodeURIComponent(made.ceremony)}`, { method: "DELETE" });
    await del("remove its Honcho session", `${HONCHO}/v3/workspaces/${WORKSPACE}/sessions/${sessionIdForCeremony({ id: made.ceremony })}`, { method: "DELETE" });
  }
  if (made.circle) await del("delete the circle", `${BASE}/api/circles/${encodeURIComponent(made.circle)}`, { method: "DELETE", headers: { authorization: `Bearer ${ADMIN}` } });
  if (made.person) {
    // What Honcho concluded about the probe. The deriver may still be working, so look twice.
    const peer = honchoIdFor(made.person);
    for (const pass of [1, 2]) {
      try {
        const res = await fetch(`${HONCHO}/v3/workspaces/${WORKSPACE}/conclusions/list?size=100`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ filters: { observed_id: peer } }) });
        const items = res.ok ? ((await res.json()).items ?? []) : [];
        if (!res.ok) console.log(`  note conclusions list answered ${res.status}`);
        for (const c of items) await del(`remove conclusion ${c.id}`, `${HONCHO}/v3/workspaces/${WORKSPACE}/conclusions/${c.id}`, { method: "DELETE" });
        if (pass === 1) await sleep(8000);
      } catch (e) {
        console.log(`  note conclusions: ${e.message}`);
      }
    }
    await del("the probe fixture loses its grants and is deactivated (its tokens revoked)", `${BASE}/api/identity/people/${encodeURIComponent(made.person)}`, {
      method: "PATCH",
      headers: { authorization: `Bearer ${ADMIN}`, "content-type": "application/json" },
      body: JSON.stringify({ grants: [], status: "deactivated" }),
    });
  }
  console.log(fails ? `FAIL (${fails})` : "PASS");
  process.exitCode = fails ? 1 : 0;
}
