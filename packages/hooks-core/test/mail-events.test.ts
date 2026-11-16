import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildMailReceivedEvent,
  CANONICAL_EVENTS,
  MAIL_AUTHENTICATED_BY,
  MAIL_EVENTS,
  mailReceivedOf,
  mailTraceId,
  normalizeMailEvent,
  SCHEMA_VERSION
} from "../src";

const ROOT = "<CALFHiOrQ3zXjONfbquJQA64ro8Zp505vMP=k5-BFBRXyEwUxDQ@mail.gmail.com>";
const ASKED = "<CAPZ8VveuhA3VC1O4EdJECEK-opRAt4JwtA1Q6RZQr5EQTum-jQ@mail.gmail.com>";
const native = (over: Record<string, unknown> = {}) => ({
  event: "mail.received",
  mailbox: "Factory@Example.org",
  uid: 96,
  message_id: "<answer-1@mail.example.org>",
  in_reply_to: ASKED,
  references: [ROOT, ASKED],
  thread_id: "1851234567890123456",
  from: { name: "  A   Participant ", address: "Participant@Example.org" },
  subject: "Re:  the   handle",
  sent_at: "Sun, 15 Nov 2026 09:12:00 -0600",
  attachments: ["notes.md", "../../etc/passwd", "notes.md"],
  ...over
});

test("mail.received is normalized into the canonical envelope, from the mail service, without a body", () => {
  const out = normalizeMailEvent(native({ body: "words that must stay in the mailbox", text: "these too" }), { received_at: "2026-11-15T15:12:30.000Z" });
  assert.ok("envelope" in out);
  const e = out.envelope;
  assert.equal(e.schema_version, SCHEMA_VERSION);
  assert.deepEqual(e.source, { kind: "service", service: "factory-mail" });
  assert.equal(e.native_event, "mail.received");
  assert.equal(e.canonical_event, "mail.received");
  assert.equal(e.trace_id, "mail-thread:1851234567890123456");
  assert.equal(e.captured_at, "2026-11-15T15:12:30.000Z");
  assert.equal(e.captured_by, "factory-mail");
  assert.deepEqual(e.payload, {
    mailbox: "factory@example.org",
    uid: 96,
    message_id: "<answer-1@mail.example.org>",
    thread: { id: "1851234567890123456", in_reply_to: ASKED, references: [ROOT, ASKED] },
    from: { address: "participant@example.org", name: "A Participant" },
    subject: "Re: the handle",
    sent_at: "2026-11-15T15:12:00.000Z",
    attachments: ["notes.md", "passwd"]
  });
  assert.ok(!JSON.stringify(e).includes("must stay in the mailbox"), "the body never travels");
  assert.match(e.idempotency_key, /^[0-9a-f]{64}$/);
  assert.deepEqual(mailReceivedOf(e), e.payload);
});

test("the same message is one fact however often the watcher hands it over, and another message is another fact", () => {
  const first = normalizeMailEvent(native(), { received_at: "2026-11-15T15:12:30.000Z" });
  const again = normalizeMailEvent(native({ subject: "read again after a restart" }), { received_at: "2026-11-15T18:00:00.000Z" });
  const other = normalizeMailEvent(native({ uid: 97, message_id: "<answer-2@mail.example.org>" }), { received_at: "2026-11-15T18:00:00.000Z" });
  const elsewhere = normalizeMailEvent(native({ mailbox: "other@example.org" }), { received_at: "2026-11-15T18:00:00.000Z" });
  assert.ok("envelope" in first && "envelope" in again && "envelope" in other && "envelope" in elsewhere);
  assert.equal(first.envelope.idempotency_key, again.envelope.idempotency_key);
  assert.notEqual(first.envelope.id, again.envelope.id, "each delivery has its own id");
  assert.notEqual(first.envelope.idempotency_key, other.envelope.idempotency_key);
  assert.notEqual(first.envelope.idempotency_key, elsewhere.envelope.idempotency_key);
  assert.equal(first.envelope.trace_id, other.envelope.trace_id, "one conversation, one trace");
});

test("what a message says about itself is bounded, and what is malformed is left out", () => {
  const control = String.fromCharCode(0, 7, 27, 0x2028);
  const many = Array.from({ length: 80 }, (_, i) => `<m${i}@x.example>`);
  const out = normalizeMailEvent(
    native({
      message_id: "not an id",
      in_reply_to: "<has space @x>",
      references: ["junk", ...many, 7],
      thread_id: "../../up",
      sent_at: "no date",
      subject: `line one${control}\nline two ${"s".repeat(400)}`,
      from: { address: "a@b.example", name: 12 },
      attachments: ["a".repeat(300), "", ".", "..", "dir\\file.pdf", 9, ...Array.from({ length: 70 }, (_, i) => `f${i}.txt`)]
    }),
    { received_at: "2026-11-15T15:12:30.000Z", captured_by: "test-watcher" }
  );
  assert.ok("envelope" in out);
  const p = mailReceivedOf(out.envelope);
  assert.ok(p);
  assert.equal(p.message_id, undefined);
  assert.equal(p.thread.in_reply_to, undefined);
  assert.equal(p.thread.id, undefined);
  assert.equal(p.sent_at, undefined);
  assert.equal(p.thread.references.length, 60);
  assert.equal(p.thread.references[0], "<m0@x.example>", "the first message of the thread is kept");
  assert.equal(p.thread.references[59], "<m79@x.example>", "and the most recent ones");
  assert.equal(p.subject.length, 300);
  assert.ok(p.subject.startsWith("line one line two s"));
  assert.deepEqual(p.from, { address: "a@b.example" });
  assert.equal(p.attachments.length, 50);
  assert.equal(p.attachments[0], "a".repeat(200));
  assert.equal(p.attachments[1], "file.pdf");
  assert.equal(out.envelope.captured_by, "test-watcher");
  assert.equal(out.envelope.trace_id, mailTraceId({ root: "<m0@x.example>" }));
  assert.match(out.envelope.trace_id ?? "", /^mail-message:[0-9a-f]{32}$/);
});

test("an event that names no mailbox, no message or no sender is refused with the reason", () => {
  const at = { received_at: "2026-11-15T15:12:30.000Z" };
  const refused = (value: unknown, reason: RegExp) => {
    const out = normalizeMailEvent(value, at);
    assert.ok("error" in out, JSON.stringify(out));
    assert.match(out.error, reason);
  };
  refused(null, /JSON object/);
  refused([], /JSON object/);
  refused(native({ event: "mail.sent" }), /event must be mail.received/);
  refused(native({ mailbox: "not an address" }), /mailbox/);
  refused(native({ uid: 0 }), /uid/);
  refused(native({ uid: "96" }), /uid/);
  refused(native({ from: { address: "<a@b.example>" } }), /from.address/);
  refused(native({ from: "A <a@b.example>" }), /from.address/);
});

test("the watcher builds the envelope with the package, and only a mail fact reads as one", () => {
  const built = buildMailReceivedEvent({ mailbox: "factory@example.org", uid: 3, from: { address: "a@b.example" }, captured_at: "2026-11-15T15:12:30.000Z" });
  assert.deepEqual(mailReceivedOf(built), { mailbox: "factory@example.org", uid: 3, thread: { references: [] }, from: { address: "a@b.example" }, subject: "", attachments: [] });
  assert.throws(() => buildMailReceivedEvent({ mailbox: "factory@example.org", uid: -1, from: { address: "a@b.example" } }), /mail.received: uid must be/);
  assert.equal(mailReceivedOf({ ...built, source: { kind: "service", service: "review-service" } }), null);
  assert.equal(mailReceivedOf({ ...built, canonical_event: "review.created" }), null);
  assert.equal(mailReceivedOf({ ...built, payload: { mailbox: "factory@example.org", uid: 3 } }), null);
  for (const event of MAIL_EVENTS) assert.ok((CANONICAL_EVENTS as readonly string[]).includes(event));
});

test("the sender check travels bounded, and a pass that names no known check reads as not authenticated", () => {
  const detail = "from jgwill.com, no dmarc result, dkim pass for jgwill-com.20260707.gappssmtp.com, spf pass for jgwill.com";
  const passed = normalizeMailEvent(native({ authentication: { authenticated: true, by: "spf", detail } }), { received_at: "2026-11-16T03:43:27.641Z" });
  assert.ok("envelope" in passed);
  assert.deepEqual(mailReceivedOf(passed.envelope)?.authentication, { authenticated: true, by: "spf", detail });
  assert.deepEqual([...MAIL_AUTHENTICATED_BY], ["dmarc", "dkim", "spf"]);

  const claimed = normalizeMailEvent(native({ authentication: { authenticated: true, by: "trust-me", detail: "x".repeat(400), reply_to: "Elsewhere@Evil.test" } }), { received_at: "2026-11-16T03:43:27.641Z" });
  assert.ok("envelope" in claimed);
  const a = mailReceivedOf(claimed.envelope)?.authentication;
  assert.ok(a);
  assert.equal(a.authenticated, false);
  assert.equal(a.by, undefined);
  assert.equal(a.detail?.length, 300);
  assert.equal(a.reply_to, "elsewhere@evil.test");

  const same = normalizeMailEvent(native({ authentication: { authenticated: false, reply_to: "participant@example.org" } }), { received_at: "2026-11-16T03:43:27.641Z" });
  assert.ok("envelope" in same);
  assert.deepEqual(mailReceivedOf(same.envelope)?.authentication, { authenticated: false }, "a Reply-To equal to From is not reported");

  const unchecked = normalizeMailEvent(native(), { received_at: "2026-11-16T03:43:27.641Z" });
  assert.ok("envelope" in unchecked);
  assert.equal("authentication" in (mailReceivedOf(unchecked.envelope) ?? {}), false, "a watcher that did not check hands over no verdict");

  const built = buildMailReceivedEvent({ mailbox: "factory@example.org", uid: 102, from: { address: "a@jgwill.com" }, authentication: { authenticated: true, by: "dkim" } });
  assert.deepEqual(mailReceivedOf(built)?.authentication, { authenticated: true, by: "dkim" });
});
