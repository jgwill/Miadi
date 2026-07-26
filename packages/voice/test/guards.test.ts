// Unit coverage for the input/env guards hardened in PR #525 review (R2).
//   - posNum      → Copilot #2/#2b/#6 (NaN-from-env silently disabling caps/poll)
//   - sanitizePwd → Copilot #3/#5 (unsanitized pwd reaching cd/ssh copy strings)
//   - assertSafeKey / contentTypeFor → audio-store traversal gate + MIME.
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { posNum } from "../src/env";
import { sanitizePwd } from "../src/pwd";
import { assertSafeKey, contentTypeFor } from "../src/audio-store";

test("posNum returns finite positive numbers and rejects everything else", () => {
  assert.equal(posNum("50", 7), 50);
  assert.equal(posNum("2.5", 7), 2.5);
  assert.equal(posNum(undefined, 7), 7);
  assert.equal(posNum(null, 7), 7);
  assert.equal(posNum("", 7), 7);
  assert.equal(posNum("abc", 7), 7); // NaN → fallback (the bug this fixes)
  assert.equal(posNum("0", 7), 7); // not > 0
  assert.equal(posNum("-3", 7), 7);
  assert.equal(posNum("Infinity", 7), 7); // not finite
});

test("sanitizePwd keeps safe paths and drops shell-metacharacter payloads", () => {
  assert.equal(sanitizePwd("/home/gmusic/repos/assembly-voice"), "/home/gmusic/repos/assembly-voice");
  assert.equal(sanitizePwd("~/proj-1_a.b"), "~/proj-1_a.b");
  assert.equal(sanitizePwd("  /trimmed/path  "), "/trimmed/path");
  assert.equal(sanitizePwd("/x; rm -rf /"), undefined); // space + ;
  assert.equal(sanitizePwd("/path with space"), undefined);
  assert.equal(sanitizePwd("/a/$(whoami)"), undefined);
  assert.equal(sanitizePwd(""), undefined);
  assert.equal(sanitizePwd(undefined), undefined);
  assert.equal(sanitizePwd(null), undefined);
  assert.equal(sanitizePwd("/" + "b".repeat(600)), undefined); // > 512
});

test("assertSafeKey blocks traversal and separators, allows single segments", () => {
  assert.doesNotThrow(() => assertSafeKey("a1b2c3d4.mp3"));
  assert.doesNotThrow(() => assertSafeKey("some_file-name.webm"));
  assert.throws(() => assertSafeKey("../etc/passwd"));
  assert.throws(() => assertSafeKey("audio/x.mp3")); // separator
  assert.throws(() => assertSafeKey("a..b")); // includes ".."
  assert.throws(() => assertSafeKey("."));
  assert.throws(() => assertSafeKey(""));
  assert.throws(() => assertSafeKey("x".repeat(201)));
});

test("contentTypeFor maps known audio extensions, defaults otherwise", () => {
  assert.equal(contentTypeFor("x.mp3"), "audio/mpeg");
  assert.equal(contentTypeFor("x.wav"), "audio/wav");
  assert.equal(contentTypeFor("x.ogg"), "audio/ogg");
  assert.equal(contentTypeFor("x.webm"), "audio/webm");
  assert.equal(contentTypeFor("x.txt"), "application/octet-stream");
});
