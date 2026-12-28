import assert from "node:assert/strict";
import fs, { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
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

test("a new fact reads what was added to the history, and not the whole of it again", async (t) => {
  const dir = fresh();
  const file = join(dir, "ledger.jsonl");
  const old = created();
  appendFileSync(file, Array.from({ length: 2000 }, (_, i) => `${JSON.stringify({ kind: "dispatched", idempotency_key: `é-${i}`, at: "t" })}\n`).join(""));
  const receive = (e: HookEventEnvelope) => receiveEnvelope(e, { ledger: new JsonlLedger(dir), publishers: [] });
  await receive(old);
  const before = statSync(file).size;
  // Every way this package reads a file, counted for the history alone.
  let bytes = 0;
  const [readFile, read] = [fs.readFileSync, fs.readSync];
  t.mock.method(fs, "readFileSync", ((path: fs.PathOrFileDescriptor, ...rest: []) => {
    if (path === file) bytes += statSync(file).size;
    return readFile(path, ...rest);
  }) as typeof fs.readFileSync);
  t.mock.method(fs, "readSync", ((...args: Parameters<typeof fs.readSync>) => {
    const n = read(...args);
    bytes += n;
    return n;
  }) as typeof fs.readSync);
  for (let i = 0; i < 10; i++) await receive(created(`9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c${i}0`));
  const added = statSync(file).size - before;
  assert.ok(bytes <= added + 100, `${bytes} bytes read for ${added} added to ${before}`);
  t.mock.restoreAll();
  assert.equal((await new JsonlLedger(dir).get(old.idempotency_key))?.dispatched, true);

  // Added by another process, in two halves: it counts once it is whole, and once.
  const line = `${JSON.stringify({ kind: "duplicate", idempotency_key: old.idempotency_key, at: "t", id: "é" })}\n`;
  const attempts = async () => (await new JsonlLedger(dir).get(old.idempotency_key))?.attempts;
  appendFileSync(file, line.slice(0, 40));
  assert.equal(await attempts(), 1);
  appendFileSync(file, line.slice(40));
  assert.equal(await attempts(), 2);
  assert.equal(await attempts(), 2);

  // Another file in its place is read from its start.
  writeFileSync(`${file}.new`, `${line}${line}${readFileSync(file, "utf8")}`);
  renameSync(`${file}.new`, file);
  assert.equal(await attempts(), 4);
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
  const visible = (d: string) => readdirSync(d).filter((n) => !n.startsWith("."));
  assert.deepEqual(visible(join(inbox, "connector-transcripts")), [`${e.idempotency_key}.json`]);
  assert.equal(existsSync(join(inbox, "outcome-readers")), false, "a subscriber gets only what it subscribed to");
  assert.equal((await ledger.get(e.idempotency_key))?.dispatched, true);
  // The subscriber takes it; the same fact delivered again is not handed over again.
  rmSync(join(inbox, "connector-transcripts", `${e.idempotency_key}.json`));
  const second = await receiveEnvelope(JSON.parse(JSON.stringify({ ...created(), idempotency_key: e.idempotency_key })), { ledger, publishers });
  assert.ok("receipt" in second);
  assert.equal(second.receipt.status, "duplicate");
  assert.equal(second.receipt.id, e.id);
  assert.deepEqual(visible(join(inbox, "connector-transcripts")), []);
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

test("#995 R-F1: a process that stopped after recording a fact and before writing its history leaves it recorded and undispatched", async () => {
  const dir = fresh();
  const ledger = new JsonlLedger(join(dir, "ledger"));
  const e = created();
  // The key file is the fact, created whole; the process stopped before the history line and before any dispatch.
  writeFileSync(join(dir, "ledger", "keys", e.idempotency_key), JSON.stringify({ envelope: e, at: "2026-11-11T03:00:00.000Z" }));
  assert.equal(existsSync(join(dir, "ledger", "ledger.jsonl")), false);
  const handed: string[] = [];
  const out = await receiveEnvelope(JSON.parse(JSON.stringify({ ...created(), idempotency_key: e.idempotency_key })), { ledger, publishers: [(x) => void handed.push(x.id)] });
  assert.ok("receipt" in out && out.receipt.status === "duplicate");
  assert.deepEqual(handed, [e.id], "the redelivery dispatches the recorded fact, under its first id");
  assert.equal((await ledger.get(e.idempotency_key))?.dispatched, true);
});

test("#995 R-F1: a key written by 0.2.0 (the id alone) reads its fact from the history and dispatches it if it never was", async () => {
  const dir = fresh();
  const e = created();
  mkdirSync(join(dir, "ledger", "keys"), { recursive: true });
  writeFileSync(join(dir, "ledger", "keys", e.idempotency_key), `${e.id}\n`);
  appendFileSync(join(dir, "ledger", "ledger.jsonl"), `${JSON.stringify({ kind: "accepted", idempotency_key: e.idempotency_key, at: "2026-11-11T03:00:00.000Z", envelope: e })}\n`);
  const ledger = new JsonlLedger(join(dir, "ledger"));
  assert.equal((await ledger.get(e.idempotency_key))?.envelope.id, e.id);
  assert.equal((await ledger.list()).length, 1);
  const handed: string[] = [];
  await receiveEnvelope(JSON.parse(JSON.stringify(created())), { ledger, publishers: [(x) => void handed.push(x.id)] });
  assert.deepEqual(handed, [e.id]);
});

test("#995 R-F2, R-F5: an inbox file appears whole, and a fact handed to a subscriber is not handed again after it took the file", async () => {
  const dir = fresh();
  const inbox = join(dir, "inbox");
  const publish = inboxPublisher(inbox, [{ name: "connector-transcripts", events: ["review.created"] }]);
  const e = created();
  await publish(e);
  const files = () => readdirSync(join(inbox, "connector-transcripts")).filter((n) => !n.startsWith("."));
  assert.deepEqual(files(), [`${e.idempotency_key}.json`]);
  assert.equal(JSON.parse(readFileSync(join(inbox, "connector-transcripts", `${e.idempotency_key}.json`), "utf8")).id, e.id);
  assert.equal(readdirSync(join(inbox, "connector-transcripts")).some((n) => n.startsWith(".tmp-")), false, "no temporary file is left");
  // The subscriber takes it; a redelivery of a fact whose dispatch mark was lost hands nothing again.
  rmSync(join(inbox, "connector-transcripts", `${e.idempotency_key}.json`));
  await publish(e);
  assert.deepEqual(files(), []);
});

test("#995 R-F7: a key that is not a safe file name is refused by the inbox and the ledger", async () => {
  const dir = fresh();
  const publish = inboxPublisher(dir, [{ name: "s", events: ["review.created"] }]);
  for (const key of ["../escape", ".", "..", ".hidden", "a/b"]) {
    await assert.rejects(async () => publish({ ...created(), idempotency_key: key }), /cannot/, key);
    await assert.rejects(() => new JsonlLedger(join(dir, "l")).record({ ...created(), idempotency_key: key }, "t"), /cannot/, key);
  }
});
