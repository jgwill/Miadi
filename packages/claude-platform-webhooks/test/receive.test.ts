import { strict as assert } from "node:assert";
import { createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, test } from "node:test";

import { CLAUDE_PLATFORM_EVENTS, claudePlatformEventInfo, receiveClaudePlatformWebhook, sdkUnwrap, signingKey } from "../src";

// A delivery signed the way the Console signs one (Standard Webhooks): v1,<base64 HMAC-SHA256 of "<id>.<ts>.<body>">
// under the base64 key after "whsec_". The test passes only if the real SDK `unwrap` accepts it.
const KEY = `whsec_${randomBytes(32).toString("base64")}`;

function sign(body: string, id: string, at = Math.floor(Date.now() / 1000), key = KEY): Record<string, string> {
  const secret = Buffer.from(key.slice("whsec_".length), "base64");
  const mac = createHmac("sha256", secret).update(`${id}.${at}.${body}`).digest("base64");
  return { "Webhook-Id": id, "Webhook-Timestamp": String(at), "Webhook-Signature": `v1,${mac}`, "Content-Type": "application/json" };
}

function delivery(type: string, id = `whe_${randomBytes(8).toString("hex")}`, resourceId = "session_01TEST") {
  const body = JSON.stringify({
    type: "event",
    id,
    created_at: "2026-11-27T19:00:00Z",
    data: { type, id: resourceId, organization_id: "org-test", workspace_id: "ws-test" },
  });
  return { id, body, headers: sign(body, id) };
}

const dirs: string[] = [];
function eventsDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "claude-platform-webhooks-"));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function ledgerLines(dir: string): Array<Record<string, any>> {
  const file = path.join(dir, "ledger", "ledger.jsonl");
  return existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : [];
}

test("the catalog holds the Console's 38 types, once each", () => {
  assert.equal(CLAUDE_PLATFORM_EVENTS.length, 38);
  assert.equal(new Set(CLAUDE_PLATFORM_EVENTS.map((e) => e.type)).size, 38);
  assert.equal(claudePlatformEventInfo("session.deleted")?.final, true);
  assert.equal(claudePlatformEventInfo("deployment_run.failed")?.resource, "deployment_run");
  assert.equal(claudePlatformEventInfo("session.created"), undefined);
});

test("a signed delivery is verified by the SDK and recorded as anthropic.claude-platform.<type>", async () => {
  const dir = eventsDir();
  const d = delivery("session.status_idled");
  const answer = await receiveClaudePlatformWebhook({ rawBody: d.body, headers: d.headers }, { unwrap: sdkUnwrap(KEY), eventsDir: dir });
  assert.equal(answer.status, 200, JSON.stringify(answer.body));
  assert.equal(answer.body.state, "accepted");
  assert.equal(answer.body.canonical_event, "anthropic.claude-platform.session.status_idled");
  assert.equal(answer.body.resource, "session");
  assert.equal(answer.body.resource_id, "session_01TEST");
  const recorded = ledgerLines(dir).map((line) => line.envelope ?? line).find((e) => e.canonical_event);
  assert.ok(recorded, "the envelope is in the ledger");
  assert.equal(recorded.trace_id, "anthropic.claude-platform:session:session_01TEST");
  assert.equal(recorded.payload.event_id, d.id);
});

test("a retry of the same event is recorded once", async () => {
  const dir = eventsDir();
  const d = delivery("deployment_run.failed", undefined, "drun_01TEST");
  const deps = { unwrap: sdkUnwrap(KEY), eventsDir: dir };
  const first = await receiveClaudePlatformWebhook({ rawBody: d.body, headers: d.headers }, deps);
  const retry = await receiveClaudePlatformWebhook({ rawBody: d.body, headers: sign(d.body, d.id) }, deps);
  assert.equal(first.body.state, "accepted");
  assert.equal(retry.status, 200);
  assert.equal(retry.body.state, "duplicate");
  assert.equal(retry.body.idempotency_key, first.body.idempotency_key);
});

test("an unsigned, wrongly signed or stale delivery is refused and nothing is written", async () => {
  const dir = eventsDir();
  const d = delivery("agent.created", undefined, "agent_01TEST");
  const deps = { unwrap: sdkUnwrap(KEY), eventsDir: dir };
  const unsigned = await receiveClaudePlatformWebhook({ rawBody: d.body, headers: { "content-type": "application/json" } }, deps);
  const otherKey = await receiveClaudePlatformWebhook({ rawBody: d.body, headers: sign(d.body, d.id, undefined, `whsec_${randomBytes(32).toString("base64")}`) }, deps);
  const stale = await receiveClaudePlatformWebhook({ rawBody: d.body, headers: sign(d.body, d.id, Math.floor(Date.now() / 1000) - 3600) }, deps);
  const altered = await receiveClaudePlatformWebhook({ rawBody: d.body.replace("agent.created", "agent.deleted"), headers: d.headers }, deps);
  for (const answer of [unsigned, otherKey, stale, altered]) assert.equal(answer.status, 401);
  assert.deepEqual(ledgerLines(dir), []);
});

test("a type the Console did not list is still recorded", async () => {
  const dir = eventsDir();
  const d = delivery("session.created");
  const answer = await receiveClaudePlatformWebhook({ rawBody: d.body, headers: d.headers }, { unwrap: sdkUnwrap(KEY), eventsDir: dir });
  assert.equal(answer.status, 200);
  assert.equal(answer.body.listed, false);
  assert.equal(answer.body.canonical_event, "anthropic.claude-platform.session.created");
});

test("a subscription receives the events it names in its inbox, and only those", async () => {
  const dir = eventsDir();
  const subscriptions = [{ name: "session-watch", events: ["anthropic.claude-platform.session.status_terminated"] }];
  const deps = { unwrap: sdkUnwrap(KEY), eventsDir: dir, subscriptions };
  const ended = delivery("session.status_terminated");
  const idled = delivery("session.status_idled");
  await receiveClaudePlatformWebhook({ rawBody: ended.body, headers: ended.headers }, deps);
  await receiveClaudePlatformWebhook({ rawBody: idled.body, headers: idled.headers }, deps);
  const inbox = readdirSync(path.join(dir, "inbox", "session-watch")).filter((f) => f.endsWith(".json"));
  assert.equal(inbox.length, 1);
  const handed = JSON.parse(readFileSync(path.join(dir, "inbox", "session-watch", inbox[0]), "utf8"));
  assert.equal(handed.canonical_event, "anthropic.claude-platform.session.status_terminated");
});

test("the signing key is read from ANTHROPIC_WEBHOOK_SIGNING_KEY", () => {
  assert.equal(signingKey({ ANTHROPIC_WEBHOOK_SIGNING_KEY: ` ${KEY} ` }), KEY);
  assert.equal(signingKey({}), undefined);
  assert.equal(signingKey({ ANTHROPIC_WEBHOOK_SIGNING_KEY: "" }), undefined);
});
