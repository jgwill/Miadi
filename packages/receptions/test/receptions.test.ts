import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { act, drain, eventOf, matches, offerPreparedSession, ownWords, parseReception, ReceptionStore, runCommand, type Actors, type EventLike, type Reception } from "../src";

const ASKED = "<asked@mail.example.org>";
const KEY = "beb68c092a9ff4287e796e0af3372538416f9aa3ee51abca9a193eca3db85b9c";
const tmp = () => mkdtempSync(join(tmpdir(), "miadi-receptions-"));

const mail = (over: Record<string, unknown> = {}, key = KEY): EventLike => ({
  id: "d-1",
  canonical_event: "mail.received",
  idempotency_key: key,
  captured_at: "2026-11-15T15:12:30.000Z",
  payload: {
    mailbox: "factory@example.org",
    uid: 96,
    message_id: "<answer@mail.example.org>",
    thread: { id: "1881", in_reply_to: ASKED, references: ["<root@mail.example.org>", ASKED] },
    from: { address: "participant@example.org" },
    subject: "Re: the handle",
    sent_at: "2026-11-15T15:12:00.000Z",
    attachments: [],
    ...over
  }
});

const prepared = (folder: string, over: Record<string, unknown> = {}) => ({
  id: "answer-about-the-handle",
  title: "The participant's answer about the handle",
  expects: {
    event: "mail.received",
    where: [
      { path: "from.address", equals: "participant@example.org" },
      { any: [{ path: "thread.in_reply_to", in: [ASKED] }, { path: "thread.references", includes_any: [ASKED] }] }
    ]
  },
  prepared: "His words go into feedback.md with their date.",
  prepared_by: { kind: "person", name: "Guillaume", email: "Guillaume@Example.org" },
  may: ["record"],
  record: { file: join(folder, "feedback.md"), copy: "mail_body" },
  tell: { note: "The factory mail seat replies to him." },
  ...over
});

const reception = (folder: string, over: Record<string, unknown> = {}): Reception => {
  const parsed = parseReception(prepared(folder, over), "2026-11-15T07:00:00.000Z");
  assert.ok("reception" in parsed, JSON.stringify(parsed));
  return parsed.reception;
};

test("a reception names its event, what was prepared, who prepared it and what it may do", () => {
  const r = reception("/srv/folder");
  assert.equal(r.state, "waiting");
  assert.equal(r.repeats, false);
  assert.equal(r.prepared_by.email, "guillaume@example.org");
  assert.equal(r.prepared_at, "2026-11-15T07:00:00.000Z");
  assert.deepEqual(r.may, ["record"]);
  const refused = (over: Record<string, unknown>, reason: RegExp) => {
    const parsed = parseReception(prepared("/srv/folder", over));
    assert.ok("error" in parsed, JSON.stringify(parsed));
    assert.match(parsed.error, reason);
  };
  refused({ may: ["record", "start"] }, /start is not offered.*jgwill\/Miadi#1015/);
  refused({ may: ["delete"] }, /record and offer, nothing else/);
  refused({ expects: { event: "mail.received", where: [] } }, /does not take every event of a kind/);
  refused({ expects: { event: "mail.received", where: [{ path: "from address", equals: "x" }] } }, /path names a field/);
  refused({ expects: { event: "mail.received", where: [{ any: [{ any: [{ path: "uid", equals: 1 }] }] }] } }, /not another `any`/);
  refused({ record: { file: "feedback.md", copy: "mail_body" } }, /full path/);
  refused({ record: { file: "/srv/folder/../etc/x", copy: "facts" } }, /full path/);
  refused({ expects: { event: "review.created", where: [{ path: "review.id", equals: "x" }] } }, /mail_body is for a reception that expects mail.received/);
  refused({ record: { file: "/srv/folder/f.md", copy: "facts", command: { argv: ["node", "x.mjs"] } } }, /full path of the program/);
  refused({ prepared_by: { kind: "person", name: "Guillaume" } }, /tell needs prepared_by.email/);
  refused({ may: ["offer"] }, /record is given, and may does not list record/);
  refused({ id: "No" }, /id:/);
  assert.ok("error" in parseReception(null));
});

test("an event is expected when every condition holds, and only while the reception waits", () => {
  const r = reception("/srv/folder");
  assert.equal(matches(r, mail()), true);
  assert.equal(matches(r, mail({ thread: { references: ["<root@mail.example.org>", ASKED] } })), true, "the thread is in References alone");
  assert.equal(matches(r, mail({ from: { address: "someone.else@example.org" } })), false);
  assert.equal(matches(r, mail({ thread: { in_reply_to: "<another@thread>", references: ["<another@thread>"] } })), false);
  assert.equal(matches(r, { ...mail(), canonical_event: "review.created" }), false);
  assert.equal(matches({ ...r, state: "met" }, mail()), false);
  assert.equal(matches({ ...r, state: "withdrawn" }, mail()), false);
  assert.equal(eventOf({ canonical_event: "mail.received", idempotency_key: "../up", payload: {} }), null);
  assert.equal(eventOf("text"), null);
});

test("a reply's own words are kept, and the messages quoted under it are left out", () => {
  const french = "Oui, on y va.\n\nJe te reviens demain.\n\nLe sam. 14 nov. 2026, 21 h 11, Miadi <miadi@example.org> a écrit :\n\n> Bonjour,\n> la proposition\n";
  assert.deepEqual(ownWords(french), { text: "Oui, on y va.\n\nJe te reviens demain.", cut: true });
  const wrapped = "Yes.\r\n\r\nOn Sat, Nov 14, 2026 at 9:11 PM Miadi\r\n<miadi@example.org> wrote:\r\n> hello\r\n";
  assert.deepEqual(ownWords(wrapped), { text: "Yes.", cut: true });
  assert.deepEqual(ownWords("Fine.\n\n> an old line\n> another\n\n"), { text: "Fine.", cut: true });
  assert.deepEqual(ownWords("  Only this.  \n"), { text: "Only this.", cut: false });
});

test("record writes the email's words once, with its date and number, runs the command without the words, and tells one line", async () => {
  const folder = tmp();
  const store = new ReceptionStore(join(tmp(), "store"));
  const seen = join(folder, "command-saw.json");
  const r = reception(folder, {
    record: {
      file: join(folder, "feedback.md"),
      copy: "mail_body",
      command: { argv: [process.execPath, "-e", `require("fs").writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ argv: process.argv.slice(1), id: process.env.MIADI_RECEPTION_ID, key: process.env.MIADI_RECEPTION_EVENT_KEY, file: process.env.MIADI_RECEPTION_FILE, event: require(process.env.MIADI_RECEPTION_EVENT_FILE).canonical_event })); console.log("band: wait")`] }
    }
  });
  store.add(r);
  const told: string[][] = [];
  const reads: number[] = [];
  const actors: Actors = {
    readMailBody: async (uid) => (reads.push(uid), "Oui.\n# pas un titre\n\nLe 14 nov. 2026, Miadi a écrit :\n> avant"),
    run: (command, env) => runCommand(command, env),
    tell: async (to, subject, text) => void told.push([to, subject, text]),
    now: () => "2026-11-15T15:13:00.000Z"
  };
  const first = await act(r, mail(), store, actors);
  assert.equal(first.done, true);
  assert.deepEqual(first.settled.map((s) => [s.step, s.ok]), [["written", true], ["command", true], ["told", true]]);
  const text = readFileSync(join(folder, "feedback.md"), "utf8");
  assert.match(text, /^## 2026-11-15T15:12:00.000Z, factory mail uid 96, from participant@example.org\n\n> Subject: Re: the handle\n>\n> Oui\.\n> # pas un titre\n\nWritten by the reception `answer-about-the-handle` \(event beb68c092a9f\)\. The earlier messages quoted under it are left out\. The sender is the one the message states, and is not authenticated \(jgwill\/Miadi#1015\)\.\n$/);
  assert.ok(!text.includes("avant"), "the quoted history is not copied");
  const saw = JSON.parse(readFileSync(seen, "utf8"));
  assert.equal(saw.id, "answer-about-the-handle");
  assert.equal(saw.key, KEY);
  assert.equal(saw.file, join(folder, "feedback.md"));
  assert.equal(saw.event, "mail.received");
  assert.ok(!JSON.stringify(saw.argv).includes("Oui"), "the words never reach the command's arguments");
  assert.deepEqual(told, [["guillaume@example.org", "[Miadi reception] The participant's answer about the handle", `The reception "The participant's answer about the handle" acted on an email from participant@example.org (factory mail uid 96, sent 2026-11-15T15:12:00.000Z). Written in ${join(folder, "feedback.md")}. Its command ended with exit 0, last line: band: wait. The factory mail seat replies to him.`]]);
  assert.equal(store.get(r.id)?.state, "met");
  assert.deepEqual(store.get(r.id)?.met, [{ at: "2026-11-15T15:13:00.000Z", event_key: KEY }]);

  // The same event handed over again does nothing.
  const again = await act(r, mail(), store, actors);
  assert.deepEqual(again, { done: true, settled: [] });
  assert.equal(readFileSync(join(folder, "feedback.md"), "utf8"), text);
  assert.deepEqual(reads, [96]);
  assert.equal(told.length, 1);
});

test("words a seat already wrote under the same number are not written twice", async () => {
  const folder = tmp();
  const store = new ReceptionStore(join(tmp(), "store"));
  writeFileSync(join(folder, "feedback.md"), "# Feedback\n\n## 2026-11-15, UID 96, written by the mail seat\n\n> Oui.\n");
  const r = reception(folder, { tell: undefined });
  store.add(r);
  const out = await act(r, mail(), store, { readMailBody: async () => assert.fail("the mailbox is not read") });
  assert.equal(out.done, true);
  assert.equal(out.settled[0].detail.already, true);
  assert.equal(readFileSync(join(folder, "feedback.md"), "utf8").match(/Oui/g)?.length, 1);
});

test("a step that fails is tried again at the next drain, then given up, and the person is told what did not happen", async () => {
  const folder = tmp();
  const store = new ReceptionStore(join(tmp(), "store"));
  const r = reception(folder);
  store.add(r);
  const told: string[] = [];
  let reads = 0;
  const actors: Actors = { readMailBody: async () => { reads += 1; throw new Error("the mailbox\ndid not answer"); }, tell: async (_to, _subject, text) => void told.push(text) };
  assert.equal((await act(r, mail(), store, actors)).done, false);
  assert.equal((await act(r, mail(), store, actors)).done, false);
  assert.equal(told.length, 0);
  const last = await act(r, mail(), store, actors);
  assert.equal(last.done, true);
  assert.deepEqual(last.settled.map((s) => [s.step, s.ok]), [["written", false], ["told", true]]);
  assert.equal(reads, 3);
  assert.match(told[0], /Not written: the mailbox did not answer\./);
  assert.equal(existsSync(join(folder, "feedback.md")), false);
  assert.deepEqual(store.history().filter((l) => l.step === "failed").map((l) => l.attempt), [1, 2, 3]);
  assert.equal(store.history().filter((l) => l.step === "gave_up").length, 1);

  // A step that succeeds on a later try goes on from there.
  const store2 = new ReceptionStore(join(tmp(), "store"));
  store2.add(r);
  let tries = 0;
  const flaky: Actors = { readMailBody: async () => { if ((tries += 1) < 2) throw new Error("not yet"); return "Oui."; }, tell: async () => {} };
  assert.equal((await act(r, mail(), store2, flaky)).done, false);
  assert.equal((await act(r, mail(), store2, flaky)).done, true);
  assert.match(readFileSync(join(folder, "feedback.md"), "utf8"), /> Oui\./);
});

test("facts writes one line for any event, and a folder that does not exist is not created", async () => {
  const folder = tmp();
  const store = new ReceptionStore(join(tmp(), "store"));
  const review: EventLike = { canonical_event: "review.created", idempotency_key: "a".repeat(64), captured_at: "2026-11-15T16:00:00.000Z", payload: { review: { id: "r-1" }, created_by: { kind: "person", name: "Guillaume" } } };
  const over = { id: "a-review-of-his", expects: { event: "review.created", where: [{ path: "created_by.name", equals: "Guillaume" }] }, tell: undefined, repeats: true };
  const r = reception(folder, { ...over, record: { file: join(folder, "arrivals.md"), copy: "facts" } });
  store.add(r);
  assert.equal((await act(r, review, store)).done, true);
  assert.equal(readFileSync(join(folder, "arrivals.md"), "utf8"), "- 2026-11-15T16:00:00.000Z: review.created (event aaaaaaaaaaaa). Reception `a-review-of-his`, event aaaaaaaaaaaa.\n");
  assert.equal(store.get(r.id)?.state, "waiting", "a reception that repeats keeps waiting");
  const lost = reception(folder, { ...over, id: "nowhere", record: { file: join(folder, "missing", "arrivals.md"), copy: "facts" } });
  store.add(lost);
  const out = await act(lost, review, store);
  assert.equal(out.done, false);
  assert.equal(existsSync(join(folder, "missing")), false);
  assert.match(String(store.history().find((l) => l.reception === "nowhere" && l.step === "failed")?.detail?.error), /does not exist/);
});

test("the subscriber takes each event of its inbox once: acted, unmatched or rejected", async () => {
  const folder = tmp();
  const root = tmp();
  const inbox = join(root, "inbox", "receptions");
  mkdirSync(inbox, { recursive: true });
  const store = new ReceptionStore(join(root, "store"));
  store.add(reception(folder, { tell: undefined }));
  const other = "c".repeat(64);
  writeFileSync(join(inbox, `${KEY}.json`), JSON.stringify(mail()));
  writeFileSync(join(inbox, `${other}.json`), JSON.stringify(mail({ uid: 97, from: { address: "someone.else@example.org" } }, other)));
  writeFileSync(join(inbox, "torn.json"), "{ not json");
  mkdirSync(join(inbox, ".handed"));
  const lines: string[] = [];
  const actors: Actors = { readMailBody: async () => "Oui." };
  assert.deepEqual(await drain({ inbox, store, actors, log: (l) => lines.push(l) }), { taken: 2, acted: 1, unmatched: 1, waiting: 0, rejected: 1 });
  assert.deepEqual(readdirSync(join(inbox, "done")).sort(), [`${KEY}.json`, `${other}.json`].sort());
  assert.deepEqual(readdirSync(join(inbox, "rejected")), ["torn.json"]);
  assert.match(readFileSync(join(folder, "feedback.md"), "utf8"), /factory mail uid 96/);
  assert.equal(store.history().filter((l) => l.step === "unmatched").length, 1);
  assert.deepEqual(await drain({ inbox, store, actors }), { taken: 0, acted: 0, unmatched: 0, waiting: 0, rejected: 0 });
  // Met by its first event: a later message of the same thread is no longer expected.
  const later = "d".repeat(64);
  writeFileSync(join(inbox, `${later}.json`), JSON.stringify(mail({ uid: 98 }, later)));
  assert.deepEqual(await drain({ inbox, store, actors }), { taken: 1, acted: 0, unmatched: 1, waiting: 0, rejected: 0 });
  // An event whose step failed stays in the inbox.
  const store2 = new ReceptionStore(join(root, "store2"));
  store2.add(reception(folder, { id: "second-answer", tell: undefined, record: { file: join(folder, "second.md"), copy: "mail_body" } }));
  const waiting = "e".repeat(64);
  writeFileSync(join(inbox, `${waiting}.json`), JSON.stringify(mail({ uid: 99 }, waiting)));
  assert.deepEqual(await drain({ inbox, store: store2, actors: {} }), { taken: 1, acted: 0, unmatched: 0, waiting: 1, rejected: 0 });
  assert.ok(existsSync(join(inbox, `${waiting}.json`)));
  assert.deepEqual(await drain({ inbox: join(root, "absent"), store }), { taken: 0, acted: 0, unmatched: 0, waiting: 0, rejected: 0 });
});

test("offer makes a prepared session through the cockpit's API, and a refusal is reported", async () => {
  const bodies: { auth?: string; body: unknown }[] = [];
  const server = createServer((req, res) => {
    let text = "";
    req.on("data", (c) => (text += c));
    req.on("end", () => {
      const body = JSON.parse(text);
      bodies.push({ auth: req.headers.authorization, body });
      const ok = req.url === "/api/tide/prepared" && body.team === "T2";
      res.writeHead(ok ? 201 : 400, { "content-type": "application/json" });
      res.end(JSON.stringify(ok ? { prepared: { id: "fe5c" }, href: "/tide?view=new&prepared=fe5c" } : { error: "There is no team T9 on this host." }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  try {
    const plan = { team: "T2", session: "handle", folder: "/srv/folder", launch: null, model: null, remote: true, prompt: "Read the brief.", note: null, shown_to: ["person:1"] };
    assert.deepEqual(await offerPreparedSession(plan, { baseUrl, token: "t-1" }), { id: "fe5c", href: "/tide?view=new&prepared=fe5c" });
    assert.equal(bodies[0].auth, "Bearer t-1");
    assert.deepEqual(bodies[0].body, plan);
    await assert.rejects(offerPreparedSession({ ...plan, team: "T9" }, { baseUrl, token: "t-1" }), /answered 400: There is no team T9 on this host\./);

    const folder = tmp();
    const store = new ReceptionStore(join(tmp(), "store"));
    const r = reception(folder, { may: ["offer"], record: undefined, offer: plan });
    store.add(r);
    const told: string[] = [];
    const out = await act(r, mail(), store, { offer: (p) => offerPreparedSession(p, { baseUrl, token: "t-1" }), tell: async (_t, _s, text) => void told.push(text) });
    assert.deepEqual(out.settled.map((s) => [s.step, s.ok]), [["offered", true], ["told", true]]);
    assert.match(told[0], /A prepared session waits in the cockpit: \/tide\?view=new&prepared=fe5c\./);
    assert.equal(existsSync(join(folder, "feedback.md")), false, "a reception that may only offer writes nothing");
  } finally {
    server.close();
  }
});
