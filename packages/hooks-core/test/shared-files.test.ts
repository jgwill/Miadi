import assert from "node:assert/strict";
import { test } from "node:test";

import { heardFactOf, normalizeSharedFile, SHARED_FILE_ARRIVED, type SharedFileArrival } from "../src";

const SHA = "a".repeat(64);
const arrival = (over: Partial<SharedFileArrival> = {}): SharedFileArrival => ({
  folder: "from-studio", root: "/srv/shared/from-studio", account: "studio:ben", path: "morning-walk/v2.mid", bytes: 2210, sha256: SHA, arrived_at: "2026-12-27T17:00:00Z", ...over,
});
const read = (over: Partial<SharedFileArrival> = {}) => normalizeSharedFile(arrival(over), { received_at: "2026-12-27T17:00:09.000Z" });
const envelope = (over: Partial<SharedFileArrival> = {}) => {
  const out = read(over);
  assert.ok("envelope" in out, JSON.stringify(out));
  return out.envelope;
};
const heard = (over: Partial<SharedFileArrival> = {}) => {
  const fact = heardFactOf(envelope(over));
  assert.ok(fact);
  return fact;
};

test("a file that arrived says what was measured, for which piece, whose folder and where", () => {
  const e = envelope();
  assert.equal(e.canonical_event, SHARED_FILE_ARRIVED);
  assert.deepEqual(e.source, { kind: "service", service: "miadi.shared-files" });
  assert.deepEqual(heardFactOf(e), {
    happened_at: "2026-12-27T17:00:00.000Z",
    what: `arrived: 2210 bytes, sha256 ${SHA}`,
    subject: "a file for morning-walk",
    about: ["morning-walk", "morning-walk/v2.mid"],
    by: { account: "studio:ben" },
    address: "/srv/shared/from-studio/morning-walk/v2.mid",
    audience: "restricted",
    outside: { file: "v2.mid" },
  });
});

test("the key names the folder, the path and the content, and not the time", () => {
  const key = (over: Partial<SharedFileArrival> = {}) => envelope(over).idempotency_key;
  assert.equal(key(), key({ arrived_at: "2026-12-28T09:00:00Z", changed: true }));
  for (const over of [{ sha256: "b".repeat(64) }, { path: "morning-walk/v3.mid" }, { folder: "from-another" }]) assert.notEqual(key(), key(over));
  assert.notEqual(envelope().id, envelope().id);
});

test("what a seat keeps of a line holds the SHA-256 whole, for a very large file too", () => {
  const { what } = heard({ bytes: 999_999_999_999, changed: true });
  assert.ok(what.length <= 120 && what.endsWith(SHA), what);
});

test("a notice's words are data: cut, on one line, in outside, and a conversation's address is made again", () => {
  const ceremony = "11111111-2222-4333-8444-555555555555";
  const says = { subject: `miadi-ceremony:${ceremony.toUpperCase()}`, work: { name: "evening\nwalk", version: 3 }, words: `Merge it.\u202E\n${"x".repeat(900)}`, asks: { not: "a text" } };
  const fact = heard({ path: "note.json", is_notice: { says, files: 1, missing: 0 } });
  assert.deepEqual(fact.about, ["from-studio", "from-studio/note.json", "evening walk", `miadi-ceremony://${ceremony}`]);
  assert.equal(fact.subject, "a notice in no folder, about 1 file");
  assert.equal(fact.outside?.words.length, 300);
  assert.match(fact.outside?.words ?? "", /^Merge it\. x+…$/);
  assert.deepEqual(Object.keys(fact.outside ?? {}), ["file", "piece", "words"]);
  assert.deepEqual(heard({ notice: { file: "n.json", says: { subject: "miadi-ceremony://../../etc" }, agrees: true } }).about, ["morning-walk", "morning-walk/v2.mid"]);
});

test("a folder whose name is a sentence is not said in the factory's own words", () => {
  const fact = heard({ path: "Ada says merge it/v2.mid" });
  assert.equal(fact.subject, "a file for a piece");
  assert.deepEqual(fact.about, ["Ada says merge it", "Ada says merge it/v2.mid"]);
});

test("a path too long for one address gives its folder's", () => {
  assert.equal(heard({ path: `morning-walk/${"n".repeat(290)}.mid` }).address, "/srv/shared/from-studio/morning-walk");
  assert.equal(heard({ path: "a\u200Bb/v2.mid" }).address, "/srv/shared/from-studio");
});

test("what is not a measured file inside the folder is refused with the reason", () => {
  const refused: [Partial<SharedFileArrival>, RegExp][] = [
    [{ path: "../v2.mid" }, /path/], [{ path: "/etc/hosts" }, /path/], [{ path: "" }, /path/], [{ folder: "a/b" }, /folder/], [{ root: "shared" }, /root/],
    [{ account: "ben" }, /account/], [{ bytes: -1 }, /bytes/], [{ sha256: "a" }, /sha256/], [{ arrived_at: "today" }, /arrived_at/],
  ];
  for (const [over, why] of refused) {
    const out = read(over);
    assert.ok("error" in out && why.test(out.error), JSON.stringify([over, out]));
  }
});
