import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { normalizeGitHubPullRequest, PULL_REQUEST_EVENTS, type HookEventEnvelope } from "@miadi/hooks-core";

import { JsonlLedger } from "../src/jsonl-ledger";
import { receiveEnvelope } from "../src/receive";
import { readSeats, SEAT_SUBSCRIPTIONS_SCHEMA, seatPublisher, type SeatLine, type SeatMayRead } from "../src/seats";

const dirs: string[] = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const NOW = Date.parse("2026-12-27T17:00:05.000Z");

/** The seats' folder, with one file for each seat, as the listener writes them. */
function world() {
  const dir = mkdtempSync(join(tmpdir(), "miadi-gateway-seats-"));
  dirs.push(dir);
  const root = join(dir, "seats");
  mkdirSync(join(root, "subscriptions"), { recursive: true });
  const line = (over: Partial<SeatLine> = {}): SeatLine => ({ id: "h1", ceremony: "c1", events: [...PULL_REQUEST_EVENTS], about: ["octo-org/hello"], accounts: ["github:OctoCat"], since: "2026-12-27T16:00:00.000Z", ended_at: null, ...over });
  const seat = (name: string, hears: SeatLine[], over: Record<string, unknown> = {}) => {
    mkdirSync(join(root, "inbox", name), { recursive: true });
    writeFileSync(join(root, "subscriptions", `${name}.json`), JSON.stringify({ schema: SEAT_SUBSCRIPTIONS_SCHEMA, seat: name, renewed_at: "2026-12-27T16:00:00.000Z", hears, ...over }));
  };
  const waiting = (name: string) => (existsSync(join(root, "inbox", name)) ? readdirSync(join(root, "inbox", name)).filter((f) => f.endsWith(".json")) : []);
  const problems: string[] = [];
  const ledger = new JsonlLedger(join(dir, "ledger"));
  const receive = (envelope: HookEventEnvelope) => receiveEnvelope(envelope, { ledger, publishers: [seatPublisher(root, { now: () => NOW, onProblem: (p) => void problems.push(p) })] });
  return { root, line, seat, waiting, problems, receive, ledger };
}

function fact({ action = "opened", login = "octocat", at = "2026-12-27T17:00:00Z", repository = "octo-org/Hello", hidden = false } = {}) {
  const out = normalizeGitHubPullRequest(
    { action, repository: { full_name: repository, private: hidden }, sender: { login }, pull_request: { number: 12, title: "t", updated_at: at, head: { sha: "a".repeat(40), ref: "b" } } },
    { event: "pull_request", received_at: "2026-12-27T17:00:02.000Z" },
  );
  assert.ok("envelope" in out);
  return out.envelope;
}

test("each seat that asked receives the fact once, whole, whatever its companion", async () => {
  const w = world();
  w.seat("mia-1", [w.line(), w.line({ id: "h2", ceremony: "c2", about: ["octo-org/hello#12"] })]);
  w.seat("orpheus-2", [w.line()]);
  w.seat("mia-3", []);
  const e = fact();
  await w.receive(e);
  assert.deepEqual(w.waiting("mia-1"), [`${e.idempotency_key}.json`]);
  assert.deepEqual(w.waiting("orpheus-2"), [`${e.idempotency_key}.json`]);
  assert.deepEqual(w.waiting("mia-3"), []);
  assert.deepEqual(JSON.parse(readFileSync(join(w.root, "inbox", "mia-1", w.waiting("mia-1")[0]), "utf8")), e);
});

test("a fact delivered again is not handed again, even after the seat took it", async () => {
  const w = world();
  w.seat("mia-1", [w.line()]);
  await w.receive(fact());
  const [file] = w.waiting("mia-1");
  mkdirSync(join(w.root, "inbox", "mia-1", "done"));
  renameSync(join(w.root, "inbox", "mia-1", file), join(w.root, "inbox", "mia-1", "done", file));
  const again = await w.receive(fact());
  assert.ok("receipt" in again && again.receipt.status === "duplicate");
  assert.deepEqual(w.waiting("mia-1"), []);
});

test("a seat hears the accounts, the subjects and the events it named, since it asked, and nothing else", async () => {
  const w = world();
  w.seat("nobody-named", [w.line({ accounts: [] })]);
  w.seat("another-account", [w.line({ accounts: ["github:somebody"] })]);
  w.seat("another-repository", [w.line({ about: ["octo-org/other"] })]);
  w.seat("another-event", [w.line({ events: ["github.repositories.pull_request.closed"] })]);
  w.seat("ended", [w.line({ ended_at: "2026-12-27T16:30:00.000Z" })]);
  w.seat("asked-later", [w.line({ since: "2026-12-27T17:00:01.500Z" })]);
  w.seat("same-second", [w.line({ since: "2026-12-27T17:00:00.900Z" })]);
  w.seat("gone-for-long", [w.line()], { renewed_at: "2026-11-01T00:00:00.000Z" });
  await w.receive(fact());
  const heard = readdirSync(join(w.root, "inbox")).filter((name) => w.waiting(name).length);
  assert.deepEqual(heard, ["same-second"]);
});

test("a restricted fact is recorded and handed to no seat", async () => {
  const w = world();
  w.seat("mia-1", [w.line()]);
  const e = fact({ hidden: true });
  await w.receive(e);
  assert.deepEqual(w.waiting("mia-1"), []);
  assert.ok(await w.ledger.get(e.idempotency_key));
});

test("a door that checks who may read hands a restricted fact to those seats, and a check that fails is tried again", async () => {
  const w = world();
  w.seat("mia-1", [w.line()]);
  w.seat("orpheus-2", [w.line()]);
  w.seat("not-asked", [w.line({ about: ["octo-org/other"] })]);
  const asked: string[] = [];
  let broken = true;
  const mayRead: SeatMayRead = (seat, envelope, folder) => {
    asked.push(seat.seat);
    assert.equal(folder, join(w.root, "inbox", seat.seat));
    assert.equal(envelope.canonical_event, "github.repositories.pull_request.opened");
    if (seat.seat === "orpheus-2" && broken) throw new Error("no answer");
    return seat.seat === "orpheus-2";
  };
  const receive = () => receiveEnvelope(fact({ hidden: true }), { ledger: w.ledger, publishers: [seatPublisher(w.root, { now: () => NOW, onProblem: (p) => void w.problems.push(p), mayRead })] });
  await assert.rejects(receive(), /orpheus-2: no answer/);
  broken = false;
  await receive();
  assert.deepEqual([w.waiting("mia-1").length, w.waiting("orpheus-2").length, w.waiting("not-asked").length], [0, 1, 0]);
  assert.ok(!asked.includes("not-asked"));
  assert.match(w.problems[0], /^mia-1: it asked for a fact/);
  // A public fact needs no check.
  await receiveEnvelope(fact({ action: "reopened" }), { ledger: w.ledger, publishers: [seatPublisher(w.root, { now: () => NOW, mayRead: () => false })] });
  assert.equal(w.waiting("mia-1").length, 1);
});

test("a file that does not read is named and stops no other seat", async () => {
  const w = world();
  w.seat("mia-1", [w.line()]);
  writeFileSync(join(w.root, "subscriptions", "broken.json"), "{");
  writeFileSync(join(w.root, "subscriptions", "liar.json"), JSON.stringify({ schema: SEAT_SUBSCRIPTIONS_SCHEMA, seat: "../mia-1", renewed_at: "2026-12-27T16:00:00.000Z", hears: [] }));
  w.seat("half", [w.line(), { id: "h2" } as SeatLine]);
  await assert.rejects(w.receive(fact()), /^Error: not handed to broken: its subscriptions cannot be read$/);
  assert.equal(w.waiting("mia-1").length, 1);
  assert.equal(w.waiting("half").length, 1);
  assert.equal(w.problems.length, 3, w.problems.join("\n"));
  assert.deepEqual(readSeats(join(w.root, "absent")), { seats: [], problems: [], unread: [] });
});

test("a seat whose subscriptions cannot be read now gets the fact once they can, and no seat gets it twice", async () => {
  const w = world();
  w.seat("mia-1", [w.line()]);
  w.seat("orpheus-2", [w.line()]);
  const file = join(w.root, "subscriptions", "orpheus-2.json");
  const whole = readFileSync(file, "utf8");
  writeFileSync(file, whole.slice(0, 40));
  await assert.rejects(w.receive(fact()), /orpheus-2: its subscriptions cannot be read/);
  assert.deepEqual([w.waiting("mia-1").length, w.waiting("orpheus-2").length], [1, 0]);
  const [entry] = await w.ledger.list();
  assert.equal(entry.dispatched, false);
  renameSync(join(w.root, "inbox", "mia-1", w.waiting("mia-1")[0]), join(w.root, "inbox", "mia-1", "heard"));
  writeFileSync(file, whole);
  await w.receive(fact());
  assert.deepEqual([w.waiting("mia-1").length, w.waiting("orpheus-2").length], [0, 1]);

  // The whole folder closed is not the same as no seat.
  chmodSync(join(w.root, "subscriptions"), 0o000);
  try {
    await assert.rejects(w.receive(fact({ action: "closed" })), /EACCES/);
  } finally {
    chmodSync(join(w.root, "subscriptions"), 0o755);
  }
  await w.receive(fact({ action: "closed" }));
  assert.equal(w.waiting("orpheus-2").length, 2);
});

test("one seat's folder that cannot be written keeps the fact from no other, and its next delivery tries again", async () => {
  const w = world();
  w.seat("a-closed", [w.line()]);
  w.seat("b-open", [w.line()]);
  const closed = join(w.root, "inbox", "a-closed");
  chmodSync(closed, 0o500);
  try {
    await assert.rejects(w.receive(fact()), /a-closed/);
    assert.equal(w.waiting("b-open").length, 1);
  } finally {
    chmodSync(closed, 0o700);
  }
  await w.receive(fact());
  assert.equal(w.waiting("a-closed").length, 1);
  assert.equal(w.waiting("b-open").length, 1);
});
