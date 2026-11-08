// The two pages this mission changed, in a real browser at 1280 and 400, on fixture data (jgwill/Miadi#942).
// node .mia/universal-steering-942/walk/walk.mjs  (from the worktree, after `npm run build` in packages/connector)
import { mkdirSync, mkdtempSync, writeFileSync, appendFileSync, readdirSync, renameSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const { createConnectorApp } = await import(join(root, "packages/connector/dist/server.js"));
const { configFromEnv } = await import(join(root, "packages/connector/dist/config.js"));
const { enqueueSteer } = await import(join(root, "packages/connector/dist/runtime-steer.js"));
const require = createRequire("/a/src/Miadi-18/node_modules/.pnpm/playwright@1.58.2/node_modules/playwright/package.json");
const { chromium } = require("/a/src/Miadi-18/node_modules/.pnpm/playwright@1.58.2/node_modules/playwright");
const out = join(here, "shots");
mkdirSync(out, { recursive: true });
const base = mkdtempSync(join(tmpdir(), "steer-walk-"));
// What the host would load is read from this home, so a run page can show both answers.
mkdirSync(join(base, "kit"), { recursive: true });
writeFileSync(join(base, "kit/package.json"), JSON.stringify({ version: "0.1.2", pi: { extensions: ["./extensions/steering-inbox.ts"] } }));
mkdirSync(join(base, ".pi/agent"), { recursive: true });
writeFileSync(join(base, ".pi/agent/settings.json"), JSON.stringify({ packages: [join(base, "kit")] }));
process.env.HOME = base;
const SID = "01a1b2f0-2f23-7023-a1e2-fbda84f259dd";
const steering = join(base, "steering");
mkdirSync(join(steering, SID), { recursive: true, mode: 0o700 });
const log = join(base, "session.jsonl");
writeFileSync(log, "");
writeFileSync(join(steering, SID, "adapter.json"), JSON.stringify({ protocol: 1, provider: "pi", session_id: SID, transcript_path: log, pid: process.pid, pane: "%144" }));
const env = { ...process.env, MIADI_CONNECTOR_STATE_DIR: join(base, "state"), MIADI_CONNECTOR_PUBLIC_URL: "http://127.0.0.1:33971" };
const config = configFromEnv(env);
const person = { id: "node:human:walk", name: "Guillaume", api_tier: "write", role: "admin" };
const steerId = "session_steer_request:18eea43d-5ade-4bdd-a7ad-8334b29e03ef";
const stoppedId = "session_steer_request:28eea43d-5ade-4bdd-a7ad-8334b29e03ef";
const waitingId = "session_steer_request:38eea43d-5ade-4bdd-a7ad-8334b29e03ef";
const ignoredId = "session_steer_request:48eea43d-5ade-4bdd-a7ad-8334b29e03ef";
const unknownId = "session_steer_request:58eea43d-5ade-4bdd-a7ad-8334b29e03ef";
const QUEUED = new Date("2026-11-06T22:17:54.000Z");
const { app, ledger } = createConnectorApp(config, { tokenAttemptsPerWindow: 30, identify: async (t) => (t === "walk" ? person : null), steeringRuntime: { root: steering, claudeDir: join(base, "claude"), isAlive: () => true }, factoryDir: base, steeringProbe: undefined, providersProbe: { which: (c) => `/usr/bin/${c}`, versionOf: () => "1.4.0", exists: () => true, home: base } });
const rec = (id, state, completion) => ledger.append({ id, kind: "session_steer_request", created_at: "2026-11-06T22:17:54.000Z", actor: { person_id: person.id, name: "Guillaume", client_id: "c", client_name: "ChatGPT" }, refs: ["run_request:9a57440c-fa81-4395-9434-fcfe91e92346"], evidence_refs: [], circle: "engineering", approval_state: "not_required", state, intention: "Correct the mission's next step.", body: { instruction: "Stop counting. Run echo PIVOT-942 >> count.txt as your next command, then finish.", session: "mission-pi", expect_next_action: "PIVOT-942", binding: { session: "mission-pi", pane_id: "%144", session_id: SID, provider: "pi" } }, completion_receipt: completion });
const done = { decision: "covered_by_grant", decided_by: { person_id: person.id, name: "Guillaume" }, decided_at: "2026-11-06T22:17:54.000Z", outcome: "queued_at_runtime", steer_status: "queued_at_runtime", typed: false, forwarded: true, route: "pi_steer_queue", message: "Handed to the inbox." };
// One that went all the way.
enqueueSteer({ root: steering, claudeDir: join(base, "claude") }, { steer: steerId, grant: "run_request:9a57440c-fa81-4395-9434-fcfe91e92346", session_id: SID, instruction: "Stop counting.", from: { name: "Guillaume" }, transcript_path: log, provider: "pi", now: QUEUED });
{
  const dir = join(steering, SID);
  mkdirSync(join(dir, "claimed"), { recursive: true });
  const [name] = readdirSync(join(dir, "pending"));
  renameSync(join(dir, "pending", name), join(dir, "claimed", name));
  appendFileSync(join(dir, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:17:55.004Z", source: "runtime_hook", steer: steerId, state: "emitted", hook_event: "pi.sendUserMessage steer" })}\n${JSON.stringify({ at: "2026-11-06T22:18:09.483Z", source: "runtime_hook", steer: steerId, state: "in_model_request" })}\n`);
  appendFileSync(log, `${JSON.stringify({ type: "message", timestamp: "2026-11-06T22:18:09.482Z", message: { role: "user", content: [{ type: "text", text: `Miadi steering correction ${steerId}` }] } })}\n${JSON.stringify({ type: "message", timestamp: "2026-11-06T22:18:11.204Z", message: { role: "assistant", content: [{ type: "text", text: "steer 18eea43d received" }, { type: "toolCall", name: "bash", arguments: { command: "echo PIVOT-942 >> count.txt" } }] } })}\n`);
}
rec(steerId, "in_progress", done);
// One a session could not take.
rec(stoppedId, "blocked", { decision: "covered_by_grant", decided_by: { person_id: person.id, name: "Guillaume" }, decided_at: "2026-11-06T22:17:54.000Z", outcome: "failed", steer_status: "unsupported", typed: false, message: "The Pi coding agent session in pane %144 has no steering adapter loaded. Adapters load when a session starts, so one started before @miadi/pi-session-observability 0.1.2 cannot be steered. A session started now can. Nothing was typed." });
// One still waiting.
enqueueSteer({ root: steering, claudeDir: join(base, "claude") }, { steer: waitingId, grant: "run_request:9a57440c-fa81-4395-9434-fcfe91e92346", session_id: SID, instruction: "Then write the receipt.", from: { name: "Guillaume" }, transcript_path: log, provider: "pi", now: QUEUED });
rec(waitingId, "in_progress", done);
// One the model received and did not follow, in a session of its own so the first fixture's record stays apart.
const SID2 = "01a1b2f1-6033-73d4-8978-557f9329f334";
mkdirSync(join(steering, SID2), { recursive: true, mode: 0o700 });
const log2 = join(base, "session2.jsonl");
writeFileSync(log2, "");
writeFileSync(join(steering, SID2, "adapter.json"), JSON.stringify({ protocol: 1, provider: "pi", session_id: SID2, transcript_path: log2, pid: process.pid, pane: "%145" }));
enqueueSteer({ root: steering, claudeDir: join(base, "claude") }, { steer: ignoredId, grant: "run_request:9a57440c-fa81-4395-9434-fcfe91e92346", session_id: SID2, instruction: "Stop counting.", from: { name: "Guillaume" }, transcript_path: log2, provider: "pi", now: QUEUED });
{
  const dir = join(steering, SID2);
  mkdirSync(join(dir, "claimed"), { recursive: true });
  const [name] = readdirSync(join(dir, "pending"));
  renameSync(join(dir, "pending", name), join(dir, "claimed", name));
  appendFileSync(join(dir, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:17:55.004Z", source: "runtime_hook", steer: ignoredId, state: "emitted" })}\n`);
  appendFileSync(log2, `${JSON.stringify({ type: "message", timestamp: "2026-11-06T22:18:09.482Z", message: { role: "user", content: [{ type: "text", text: `Miadi steering correction ${ignoredId}` }] } })}\n${JSON.stringify({ type: "message", timestamp: "2026-11-06T22:18:11.204Z", message: { role: "assistant", content: [{ type: "text", text: "steer 48eea43d received, and I will finish the step first." }, { type: "toolCall", name: "bash", arguments: { command: "sleep 20 && echo step-3 >> count.txt" } }] } })}\n`);
}
ledger.append({ id: ignoredId, kind: "session_steer_request", created_at: "2026-11-06T22:17:54.000Z", actor: { person_id: person.id, name: "Guillaume", client_id: "c", client_name: "ChatGPT" }, refs: ["run_request:9a57440c-fa81-4395-9434-fcfe91e92346"], evidence_refs: [], circle: "engineering", approval_state: "not_required", state: "in_progress", intention: "Correct the mission's next step.", body: { instruction: "Stop counting. Run echo PIVOT-942 >> count.txt as your next command, then finish.", session: "mission-pi", expect_next_action: "PIVOT-942", binding: { session: "mission-pi", pane_id: "%145", session_id: SID2, provider: "pi" } }, completion_receipt: done });
// One claimed with no record of what became of it.
const SID3 = "01a1b2f1-6224-7769-8bb9-06da2199cb88";
mkdirSync(join(steering, SID3), { recursive: true, mode: 0o700 });
writeFileSync(join(steering, SID3, "adapter.json"), JSON.stringify({ protocol: 1, provider: "codex", session_id: SID3, transcript_path: log2, pid: process.pid, pane: "%146" }));
enqueueSteer({ root: steering, claudeDir: join(base, "claude") }, { steer: unknownId, grant: "run_request:9a57440c-fa81-4395-9434-fcfe91e92346", session_id: SID3, instruction: "Stop counting.", from: { name: "Guillaume" }, transcript_path: log2, provider: "codex", now: QUEUED });
{
  const dir = join(steering, SID3);
  mkdirSync(join(dir, "claimed"), { recursive: true });
  const [name] = readdirSync(join(dir, "pending"));
  renameSync(join(dir, "pending", name), join(dir, "claimed", name));
}
ledger.append({ id: unknownId, kind: "session_steer_request", created_at: "2026-11-06T22:17:54.000Z", actor: { person_id: person.id, name: "Guillaume", client_id: "c", client_name: "ChatGPT" }, refs: ["run_request:9a57440c-fa81-4395-9434-fcfe91e92346"], evidence_refs: [], circle: "engineering", approval_state: "not_required", state: "in_progress", intention: "Correct the mission's next step.", body: { instruction: "Stop counting.", session: "mission-codex", binding: { session: "mission-codex", pane_id: "%146", session_id: SID3, provider: "codex" } }, completion_receipt: { ...done, route: "codex_hook_inbox" } });
// One expired in the inbox, and one a door refused while a wake failed.
const SID4 = "01a1b2f1-6224-7769-8bb9-06da2199cb99";
const expiredId = "session_steer_request:68eea43d-5ade-4bdd-a7ad-8334b29e03ef";
const refusedId = "session_steer_request:78eea43d-5ade-4bdd-a7ad-8334b29e03ef";
mkdirSync(join(steering, SID4), { recursive: true, mode: 0o700 });
writeFileSync(join(steering, SID4, "adapter.json"), JSON.stringify({ protocol: 1, provider: "pi", session_id: SID4, transcript_path: log2, pid: process.pid, pane: "%147" }));
const queue4 = (steer, grant_expires_at) => enqueueSteer({ root: steering, claudeDir: join(base, "claude") }, { steer, grant: "run_request:9a57440c-fa81-4395-9434-fcfe91e92346", session_id: SID4, instruction: "Stop counting.", from: { name: "Guillaume" }, transcript_path: log2, provider: "pi", now: QUEUED, ...(grant_expires_at ? { grant_expires_at } : {}) });
queue4(expiredId, "2026-11-06T22:30:00.000Z");
queue4(refusedId, "2099-01-01T00:00:00.000Z");
appendFileSync(join(steering, SID4, "receipts.jsonl"), `${JSON.stringify({ at: "2026-11-06T22:17:56.000Z", source: "runtime_hook", steer: refusedId, state: "emit_failed", reason: "Pi did not take it", returned: true })}\n${JSON.stringify({ at: "2026-11-06T22:20:00.000Z", source: "factory_runner", steer: refusedId, state: "wake_not_submitted", via: "codex queue" })}\n`);
for (const id of [expiredId, refusedId]) ledger.append({ id, kind: "session_steer_request", created_at: "2026-11-06T22:17:54.000Z", actor: { person_id: person.id, name: "Guillaume", client_id: "c", client_name: "ChatGPT" }, refs: ["run_request:9a57440c-fa81-4395-9434-fcfe91e92346"], evidence_refs: [], circle: "engineering", approval_state: "not_required", state: "in_progress", intention: "Correct the mission's next step.", body: { instruction: "Stop counting.", session: "mission-pi", binding: { session: "mission-pi", pane_id: "%147", session_id: SID4, provider: "pi" } }, completion_receipt: done });
// A run awaiting its decision: could it be corrected?
const runIdYes = "run_request:9a57440c-fa81-4395-9434-fcfe91e92346";
const runIdNo = "run_request:7a57440c-fa81-4395-9434-fcfe91e92346";
const run = (id, provider) => ledger.append({ id, kind: "run_request", created_at: "2026-11-06T21:56:33.000Z", actor: { person_id: person.id, name: "Guillaume", client_id: "c", client_name: "ChatGPT" }, refs: ["jgwill/Miadi#942"], evidence_refs: [], circle: "engineering", approval_state: "awaiting_approval", state: "pending", intention: "Make live steering dependable.", body: { task: "A bounded task.", session: "mission-x", provider, resolved_provider: provider } });
run(runIdYes, "pi");
run(runIdNo, "gemini");
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const url = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const results = [];
writeFileSync(join(base, "factory.json"), JSON.stringify({ person_default_provider: { [person.id]: "claude" } }));
for (const [w, h] of [[1280, 900], [400, 800]]) {
  for (const scheme of ["dark", "light"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const shot = async (name) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      results.push({ name, w, scheme, overflow, errors: [...errors] });
      await page.screenshot({ path: join(out, `${name}-${w}-${scheme}.png`), fullPage: true });
    };
    await page.goto(`${url}/approve/${encodeURIComponent(steerId)}`);
    await page.fill('input[name="person_token"]', "walk");
    await page.click("button.primary");
    await page.waitForLoadState("load");
    await shot("steer-reached");
    await page.goto(`${url}/approve/${encodeURIComponent(stoppedId)}`);
    await page.fill('input[name="person_token"]', "walk");
    await page.click("button.primary");
    await page.waitForLoadState("load");
    await shot("steer-unsupported");
    await page.goto(`${url}/approve/${encodeURIComponent(waitingId)}`);
    await page.fill('input[name="person_token"]', "walk");
    await page.click("button.primary");
    await page.waitForLoadState("load");
    await shot("steer-waiting");
    await page.goto(`${url}/approve/${encodeURIComponent(ignoredId)}`);
    await page.fill('input[name="person_token"]', "walk");
    await page.click("button.primary");
    await page.waitForLoadState("load");
    await shot("steer-not-followed");
    await page.goto(`${url}/approve/${encodeURIComponent(unknownId)}`);
    await page.fill('input[name="person_token"]', "walk");
    await page.click("button.primary");
    await page.waitForLoadState("load");
    await shot("steer-unknown");
    for (const [id, name] of [[expiredId, "steer-expired"], [refusedId, "steer-refused-then-waiting"]]) {
      await page.goto(`${url}/approve/${encodeURIComponent(id)}`);
      await page.fill('input[name="person_token"]', "walk");
      await page.click("button.primary");
      await page.waitForLoadState("load");
      await shot(name);
    }
    await page.goto(`${url}/approve/${encodeURIComponent(runIdYes)}`);
    await page.fill('input[name="person_token"]', "walk");
    await page.click("button.primary");
    await page.waitForLoadState("load");
    await shot("run-can-be-corrected");
    await page.goto(`${url}/approve/${encodeURIComponent(runIdNo)}`);
    await page.fill('input[name="person_token"]', "walk");
    await page.click("button.primary");
    await page.waitForLoadState("load");
    await shot("run-cannot-be-corrected");
    await page.goto(`${url}/providers`);
    await page.fill("#t", "walk");
    await page.click("button.primary");
    await page.waitForSelector("fieldset.provider-defaults");
    await shot("providers");
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(JSON.stringify(results.map((r) => [r.name, r.w, r.scheme, r.overflow, r.errors.length]), null, 0));
process.exit(0);
