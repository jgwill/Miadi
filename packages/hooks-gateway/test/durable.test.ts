import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { buildReviewCreatedEvent, type HookEventEnvelope } from "@miadi/hooks-core";

import { inboxPublisher } from "../src/inbox";
import { JsonlLedger } from "../src/jsonl-ledger";
import { receiveEnvelope } from "../src/receive";

const dirs: string[] = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const fresh = () => {
  const d = mkdtempSync(join(tmpdir(), "miadi-gateway-durable-"));
  dirs.push(d);
  return d;
};
const created = (id = "5e37edaa-f028-4d31-9417-2411868b4737") =>
  buildReviewCreatedEvent({ review: { id, version: 1, video_id: "GRlcm3wmOqs" }, created_by: { kind: "agent", name: "agent" }, created_at: "2026-11-10T23:49:14.111Z" });

test("a fact is accepted once, a redelivery is a counted duplicate, and both survive a new process", async () => {
  const dir = fresh();
  const first = new JsonlLedger(dir);
  const e = created();
  const a = await first.record(e, "2026-11-11T03:00:00.000Z");
  assert.equal(a.status, "accepted");
  const again = { ...created(), idempotency_key: e.idempotency_key } as HookEventEnvelope;
  const b = await first.record(again, "2026-11-11T03:00:05.000Z");
  assert.equal(b.status, "duplicate");
  assert.equal(b.entry.envelope.id, e.id, "the original event stands");
  assert.equal(b.entry.attempts, 2);
  // Another process reading the same folder sees the same history and refuses the fact again.
  const second = new JsonlLedger(dir);
  assert.equal((await second.get(e.idempotency_key))?.attempts, 2);
  assert.equal((await second.record(again, "2026-11-11T03:01:00.000Z")).status, "duplicate");
  assert.equal((await first.get(e.idempotency_key))?.attempts, 3);
  const lines = readFileSync(join(dir, "ledger.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).kind);
  assert.deepEqual(lines, ["accepted", "duplicate", "duplicate"]);
});

test("a torn last line from a crash is skipped, not repaired, and the ledger goes on", async () => {
  const dir = fresh();
  const ledger = new JsonlLedger(dir);
  await ledger.record(created(), "2026-11-11T03:00:00.000Z");
  appendFileSync(join(dir, "ledger.jsonl"), '{"kind":"accepted","idempotency_key":"x","at":"2026');
  const other = created("9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d");
  assert.equal((await new JsonlLedger(dir).record(other, "2026-11-11T03:02:00.000Z")).status, "accepted");
  assert.equal((await new JsonlLedger(dir).list()).length, 2);
});

test("receiving records first, hands each subscriber its events once, and a redelivery runs nothing again", async () => {
  const dir = fresh();
  const ledger = new JsonlLedger(join(dir, "ledger"));
  const inbox = join(dir, "inbox");
  const publishers = [inboxPublisher(inbox, [{ name: "connector-transcripts", events: ["review.created"] }, { name: "outcome-readers", events: ["review.transcript.stored"] }])];
  const e = created();
  const first = await receiveEnvelope(JSON.parse(JSON.stringify(e)), { ledger, publishers });
  assert.ok("receipt" in first);
  assert.equal(first.receipt.status, "accepted");
  assert.deepEqual(readdirSync(join(inbox, "connector-transcripts")), [`${e.idempotency_key}.json`]);
  assert.equal(existsSync(join(inbox, "outcome-readers")), false, "a subscriber gets only what it subscribed to");
  assert.equal((await ledger.get(e.idempotency_key))?.dispatched, true);
  // The subscriber takes it; the same fact delivered again is not handed over again.
  rmSync(join(inbox, "connector-transcripts", `${e.idempotency_key}.json`));
  const second = await receiveEnvelope(JSON.parse(JSON.stringify({ ...created(), idempotency_key: e.idempotency_key })), { ledger, publishers });
  assert.ok("receipt" in second);
  assert.equal(second.receipt.status, "duplicate");
  assert.equal(second.receipt.id, e.id);
  assert.deepEqual(readdirSync(join(inbox, "connector-transcripts")), []);
});

test("a fact recorded but not dispatched before a crash is dispatched by its redelivery, once", async () => {
  const dir = fresh();
  const ledger = new JsonlLedger(join(dir, "ledger"));
  const e = created();
  await ledger.record(e, "2026-11-11T03:00:00.000Z"); // the process stopped here, before any publisher ran
  const handed: string[] = [];
  const publishers = [(x: HookEventEnvelope) => void handed.push(x.id)];
  const redelivered = await receiveEnvelope(JSON.parse(JSON.stringify({ ...created(), idempotency_key: e.idempotency_key })), { ledger: new JsonlLedger(join(dir, "ledger")), publishers });
  assert.ok("receipt" in redelivered && redelivered.receipt.status === "duplicate");
  assert.deepEqual(handed, [e.id], "the original event is dispatched, under its own id");
  await receiveEnvelope(JSON.parse(JSON.stringify({ ...created(), idempotency_key: e.idempotency_key })), { ledger: new JsonlLedger(join(dir, "ledger")), publishers });
  assert.deepEqual(handed, [e.id], "and only once");
});

test("an envelope without its contract fields is refused before anything is recorded", async () => {
  const dir = fresh();
  const ledger = new JsonlLedger(dir);
  const out = await receiveEnvelope({ id: "x", canonical_event: "review.created" }, { ledger });
  assert.ok("problems" in out);
  assert.match(out.problems.join(" "), /schema_version/);
  assert.match(out.problems.join(" "), /idempotency_key is required/);
  assert.deepEqual(await ledger.list(), []);
  assert.throws(() => inboxPublisher(dir, [{ name: "../escape", events: [] }]), /lowercase letters/);
  await assert.rejects(() => ledger.record({ ...created(), idempotency_key: "../../etc/x" }, "t"), /cannot/);
});
