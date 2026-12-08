import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CANONICAL_EVENTS,
  COMPOSITION_DELIVERY_MAX_FILES,
  COMPOSITION_DELIVERY_SERVICE,
  compositionDeliveredOf,
  episodeNumberOf,
  normalizeCompositionDelivery
} from "../src";

const NOW = Date.parse("2026-11-16T23:30:00.000Z");
const RECEIVED = new Date(NOW).toISOString();
const SHA = "6e559b1ffa5e" + "0".repeat(52);

// What Sugi delivered by hand to Episode 44 on 2026-11-16, as a platform would send it.
const delivery = (data: Record<string, unknown> = {}, over: Record<string, unknown> = {}) => ({
  specversion: "1.0",
  id: "op-021-sens-partage-261116-01",
  type: "miadi.composition.delivered",
  source: "eury/gmusic/jamai",
  time: "2026-11-16T22:06:00.000Z",
  datacontenttype: "application/json",
  data: {
    episode: "miadi-chronicle://44",
    purpose: "the music right after Mietta's clip on shared meaning, for the film of Episode 44",
    words: "Exploration très belle.",
    composition: { slug: "op-021-sens-partage", title: "op-021 Sens partagé", label: "Shared Spark", composer: "JamAI", person: "Gérico" },
    files: [
      { name: "README.md", bytes: 1443, sha256: "a".repeat(64), media_type: "text/markdown", role: "readme" },
      { name: "op-021-sens-partage-partition.mp4", bytes: 1986569, sha256: SHA, media_type: "video/mp4", role: "video" }
    ],
    ...data
  },
  ...over
});

const ok = (body: unknown) => {
  const n = normalizeCompositionDelivery(body, { received_at: RECEIVED, now: NOW, stored: "/srv/miadi/deliveries/44/x" });
  if ("error" in n) throw new Error(n.error);
  return n.envelope;
};

test("composition.delivered is a canonical event", () => {
  assert.ok((CANONICAL_EVENTS as readonly string[]).includes("composition.delivered"));
});

test("a delivery to Episode 44 becomes a fact on the episode's trace, its files named, not carried", () => {
  const e = ok(delivery());
  assert.deepEqual(e.source, { kind: "service", service: COMPOSITION_DELIVERY_SERVICE });
  assert.equal(e.canonical_event, "composition.delivered");
  assert.equal(e.trace_id, "miadi-chronicle:44");
  const p = compositionDeliveredOf(e);
  assert.ok(p);
  assert.equal(p.cloudevent.data.episode, 44);
  assert.equal(p.cloudevent.data.files.length, 2);
  assert.equal(p.cloudevent.data.files[1].role, "video");
  assert.equal(p.cloudevent.data.words, "Exploration très belle.");
  assert.equal(p.stored, "/srv/miadi/deliveries/44/x");
});

test("the same delivery resent is the same fact", () => {
  assert.equal(ok(delivery()).idempotency_key, ok(delivery({ purpose: "resent" })).idempotency_key);
  assert.notEqual(ok(delivery()).idempotency_key, ok(delivery({}, { id: "op-021-sens-partage-261116-02" })).idempotency_key);
});

test("an episode is read from its number, its ep form or its address", () => {
  for (const v of [44, "44", "044", "ep44", "miadi-chronicle://44", "miadi-chronicle:44"]) assert.equal(episodeNumberOf(v), 44, String(v));
  for (const v of [0, -1, "x", "miadi-review://44", 1.5, null]) assert.equal(episodeNumberOf(v), null, String(v));
});

test("a file's role defaults to other, its media type to octet-stream", () => {
  const p = compositionDeliveredOf(ok(delivery({ files: [{ name: "take.bin", bytes: 3, sha256: "b".repeat(64) }] })));
  assert.ok(p);
  assert.deepEqual(p.cloudevent.data.files[0], { name: "take.bin", bytes: 3, sha256: "b".repeat(64), media_type: "application/octet-stream", role: "other" });
});

test("what does not deliver a composition to an episode is refused with its reason", () => {
  const file = { name: "a.md", bytes: 1, sha256: "c".repeat(64) };
  const cases: Array<[unknown, RegExp]> = [
    [delivery({}, { type: "miadi.mentee.said" }), /composition\.delivered/],
    [delivery({}, { source: "a b" }), /source/],
    [delivery({}, { time: "2026-11-17T00:00:00.000Z" }), /ahead/],
    [delivery({ episode: "next one" }), /episode/],
    [delivery({ purpose: " " }), /purpose/],
    [delivery({ composition: { slug: "Op 021" } }), /slug/],
    [delivery({ files: [] }), /at least one/],
    [delivery({ files: Array.from({ length: COMPOSITION_DELIVERY_MAX_FILES + 1 }, (_, i) => ({ ...file, name: `f${i}.md` })) }), /at most/],
    [delivery({ files: [{ ...file, name: "../etc/passwd" }] }), /plain name/],
    [delivery({ files: [file, file] }), /twice/],
    [delivery({ files: [{ ...file, sha256: "C".repeat(64) }] }), /sha256/],
    [delivery({ files: [{ ...file, bytes: -1 }] }), /bytes/]
  ];
  for (const [body, reason] of cases) {
    const n = normalizeCompositionDelivery(body, { received_at: RECEIVED, now: NOW });
    assert.ok("error" in n, JSON.stringify(body).slice(0, 100));
    assert.match(n.error, reason);
  }
});
