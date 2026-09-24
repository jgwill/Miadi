import test from "node:test";
import assert from "node:assert/strict";
import { isQuoteSelector, occurrences, resolveQuote, selectorAround } from "../dist/index.js";

const text = "The review is due. Ask Mia about the review.\nThen close the review circle.";

test("a phrase that appears once resolves without context", () => {
  assert.deepEqual(resolveQuote(text, { exact: "Ask Mia" }), { start: 19, end: 26, occurrences: 1 });
});

test("a phrase that is not there is missing", () => {
  assert.deepEqual(resolveQuote(text, { exact: "William" }), { missing: true });
});

test("a repeated phrase without context is ambiguous, with its count", () => {
  assert.deepEqual(resolveQuote(text, { exact: "the review" }), { ambiguous: 2 });
  assert.deepEqual(occurrences(text, "review"), [4, 37, 60]);
});

test("the prefix and suffix pick out the occurrence that was selected", () => {
  const second = text.indexOf("the review", 20);
  assert.deepEqual(resolveQuote(text, selectorAround(text, second, second + "the review".length)), {
    start: second,
    end: second + "the review".length,
    occurrences: 2,
  });
  const third = text.lastIndexOf("review");
  const r = resolveQuote(text, { exact: "review", prefix: "close the ", suffix: " circle" });
  assert.equal(r.start, third);
  assert.equal(r.occurrences, 3);
});

test("context is compared with whitespace runs collapsed", () => {
  const r = resolveQuote(text, { exact: "review", prefix: "the  ", suffix: ".\n  Then" });
  assert.equal(r.start, text.indexOf("review", 30));
});

test("context that fits no occurrence leaves the quote ambiguous", () => {
  assert.deepEqual(resolveQuote(text, { exact: "review", prefix: "nowhere " }), { ambiguous: 3 });
});

test("selectorAround keeps up to 32 characters either side and omits empty context", () => {
  const s = selectorAround("abc", 0, 3);
  assert.deepEqual(s, { exact: "abc" });
  const long = "x".repeat(50) + "HIT" + "y".repeat(50);
  const t = selectorAround(long, 50, 53);
  assert.equal(t.prefix, "x".repeat(32));
  assert.equal(t.suffix, "y".repeat(32));
});

test("isQuoteSelector accepts only an exact string and optional string context", () => {
  assert.equal(isQuoteSelector({ exact: "a" }), true);
  assert.equal(isQuoteSelector({ exact: "a", prefix: "b", suffix: "c" }), true);
  assert.equal(isQuoteSelector({ exact: "" }), false);
  assert.equal(isQuoteSelector({ exact: "a", prefix: 1 }), false);
  assert.equal(isQuoteSelector("a"), false);
});
