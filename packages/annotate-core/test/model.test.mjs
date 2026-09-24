import test from "node:test";
import assert from "node:assert/strict";
import {
  canMark,
  hasUndelivered,
  initialState,
  kindNeedsQuote,
  markCount,
  markRequest,
  reduce,
  resolveAuthor,
  resolveLabels,
} from "../dist/index.js";

const doc = { id: "/v/reply.md", text: "one\n\ntwo", blocks: [{ index: 0, kind: "Paragraph", row: 0, text: "one" }] };
const run = (actions, from = initialState()) => actions.reduce(reduce, from);

test("a mark needs a document, a note, and a block or a quote", () => {
  let s = run([{ type: "load:done", doc }]);
  assert.equal(canMark(s), false);
  s = run([{ type: "note", text: "tighten" }], s);
  assert.equal(canMark(s), false, "no target yet");
  s = run([{ type: "select", index: 0 }], s);
  assert.equal(canMark(s), true);
  s = run([{ type: "note", text: "   " }], s);
  assert.equal(canMark(s), false, "a blank note is no note");
});

test("looks good and delete need selected words; a block mark is a comment", () => {
  let s = run([{ type: "load:done", doc }, { type: "select", index: 0 }, { type: "note", text: "x" }, { type: "kind", kind: "delete" }]);
  assert.equal(kindNeedsQuote(s), true);
  assert.equal(canMark(s), false);
  s = run([{ type: "quote", quote: { exact: "one" } }], s);
  assert.equal(kindNeedsQuote(s), false);
  assert.equal(canMark(s), true);
});

test("the request leaves the author out when signed in, and when the typed fields are incomplete", () => {
  let s = run([{ type: "load:done", doc }, { type: "select", index: 0 }, { type: "note", text: "n" }, { type: "typed", author: { id: " mia@gaia ", name: " Mia " } }]);
  assert.deepEqual(markRequest(s, { signedAs: null }), { block: 0, text: "n", author: { id: "mia@gaia", name: "Mia" } });
  assert.deepEqual(markRequest(s, { signedAs: { id: "p1", name: "William" } }), { block: 0, text: "n" });
  s = run([{ type: "typed", author: { id: "mia@gaia", name: "" } }], s);
  assert.deepEqual(markRequest(s, { signedAs: null }), { block: 0, text: "n" });
});

test("a quote request carries the selector and the kind", () => {
  const quote = { exact: "two", prefix: "one\n\n" };
  const s = run([{ type: "load:done", doc }, { type: "quote", quote }, { type: "note", text: "n" }, { type: "kind", kind: "looks_good" }]);
  assert.deepEqual(markRequest(s, { signedAs: null }), { quote, text: "n", kind: "looks_good" });
});

test("a finished mark clears the draft, keeps the author, and counts as undelivered until delivered", () => {
  let s = run([
    { type: "load:done", doc },
    { type: "typed", author: { id: "a", name: "A" } },
    { type: "quote", quote: { exact: "one" } },
    { type: "note", text: "n" },
    { type: "kind", kind: "delete" },
    { type: "mark:start" },
    { type: "mark:done", outcome: { review: "## Annotation 1", count: 1 } },
  ]);
  assert.equal(s.note, "");
  assert.equal(s.quote, null);
  assert.equal(s.kind, "comment");
  assert.deepEqual(s.typed, { id: "a", name: "A" });
  assert.equal(hasUndelivered(s), true);
  s = run([{ type: "deliver:done", outcome: { delivered: true, submitted: true, count: 1, held: null } }], s);
  assert.equal(hasUndelivered(s), false);
});

test("the mark count is the larger of this reader's review and everyone's marks", () => {
  const s = run([
    { type: "load:done", doc },
    { type: "marks", marks: [1, 2, 3].map((i) => ({ id: String(i), author: null, author_name: null, text: "t", quote: "", created_at: null })) },
    { type: "mark:done", outcome: { review: "r", count: 1 } },
  ]);
  assert.equal(markCount(s), 3);
});

test("a new document resets the review but keeps the author and the submit choice", () => {
  let s = run([
    { type: "load:done", doc },
    { type: "typed", author: { id: "a", name: "A" } },
    { type: "submit", on: false },
    { type: "select", index: 0 },
    { type: "mark:done", outcome: { review: "r", count: 1 } },
  ]);
  s = run([{ type: "load:done", doc: { ...doc, text: "new" }, notice: "new reply" }], s);
  assert.equal(s.selected, null);
  assert.equal(s.review, null);
  assert.equal(s.notice, "new reply");
  assert.equal(s.submit, false);
  assert.deepEqual(s.typed, { id: "a", name: "A" });
});

test("an unchanged reload only ends the loading state", () => {
  const s = run([{ type: "load:done", doc }, { type: "select", index: 0 }, { type: "load:start" }, { type: "load:unchanged" }]);
  assert.equal(s.loading, false);
  assert.equal(s.selected, 0);
});

test("labels merge per key, kinds included", () => {
  const L = resolveLabels({ title: "Annotate last reply", kinds: { delete: "remove" } });
  assert.equal(L.title, "Annotate last reply");
  assert.equal(L.kinds.delete, "remove");
  assert.equal(L.kinds.comment, "comment");
});

test("resolveAuthor: signed wins, a disagreeing body is refused, then asserted, then a valid typed author", () => {
  const signed = { id: "p1", name: "William" };
  const asserted = { id: "mia@tailnet", name: "Mia" };
  assert.deepEqual(resolveAuthor({ signed }), { author: signed });
  assert.deepEqual(resolveAuthor({ signed, typed: { id: "p1", name: "anything" } }), { author: signed });
  const refused = resolveAuthor({ signed, typed: { id: "someone", name: "S" } });
  assert.equal(refused.author, null);
  assert.match(refused.refused, /William/);
  assert.deepEqual(resolveAuthor({ asserted, typed: { id: "x", name: "X" } }), { author: asserted });
  assert.deepEqual(resolveAuthor({ typed: { id: "x", name: "X", extra: 1 } }), { author: { id: "x", name: "X" } });
  assert.deepEqual(resolveAuthor({ typed: { id: "bad id", name: "X" } }), { author: null });
  assert.deepEqual(resolveAuthor({}), { author: null });
});
