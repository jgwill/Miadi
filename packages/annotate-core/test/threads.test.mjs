// Marks beside the block they are on, 👍 / 👎 without a note, and "looks good"
// without typing (jgwill/Miadi#817, review a425d070: "I should be able to click Mark").
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  LOOKS_GOOD_TEXT,
  REACTIONS,
  blockOfMark,
  canMark,
  canReact,
  initialState,
  markRequest,
  reactionOf,
  reactionRequest,
  reduce,
  renderAnnotatorHtml,
  threadsOf,
} from "../dist/index.js";

const doc = {
  id: "/v/reply.md",
  text: "Mark the review.\n\nThen close the review circle.",
  blocks: [
    { index: 0, kind: "Paragraph", row: 0, text: "Mark the review." },
    { index: 1, kind: "Paragraph", row: 2, text: "Then close the review circle." },
  ],
};
const mark = (id, text, quote, author_name = "William") => ({ id, author: author_name ? "w" : null, author_name, text, quote, created_at: null });
const marks = [
  mark("a", "say which review", "Mark the review."),
  mark("b", "👍", "Mark the review.", "Mia"),
  mark("c", "👍", "Mark the review.", "Ava"),
  mark("d", "👎", "Then close the review circle."),
  mark("e", "which circle?", "review circle", "Mia"),
  mark("f", "on an earlier reply", "not in this reply"),
];
const run = (actions, from = initialState()) => actions.reduce(reduce, from);
const parse = (html) => new JSDOM(`<body>${html}</body>`).window.document;

test("a mark sits on the first block that holds its quote; other marks stay unplaced", () => {
  assert.equal(blockOfMark(doc.blocks, { quote: "Mark the review." }), 0);
  assert.equal(blockOfMark(doc.blocks, { quote: "review circle" }), 1);
  assert.equal(blockOfMark(doc.blocks, { quote: "" }), null);
  assert.equal(blockOfMark(doc.blocks, { quote: "not in this reply" }), null);
  const { byBlock, unplaced } = threadsOf(doc.blocks, marks);
  assert.deepEqual(byBlock.get(0).notes.map((m) => m.id), ["a"]);
  assert.deepEqual(byBlock.get(0).reactions, { up: 2, down: 0 });
  assert.deepEqual(byBlock.get(1).notes.map((m) => m.id), ["e"]);
  assert.deepEqual(byBlock.get(1).reactions, { up: 0, down: 1 });
  assert.deepEqual(unplaced.map((m) => m.id), ["f"]);
});

test("a reaction is a mark whose whole text is the emoji", () => {
  assert.equal(reactionOf({ text: "👍" }), "up");
  assert.equal(reactionOf({ text: " 👎 " }), "down");
  assert.equal(reactionOf({ text: LOOKS_GOOD_TEXT }), null, "the looks-good note is a note");
  assert.equal(reactionOf({ text: "👍 but name the route" }), null);
});

test("looks good marks the selected words without a typed note", () => {
  const quote = { exact: "review circle" };
  const s = run([{ type: "load:done", doc }, { type: "quote", quote }, { type: "kind", kind: "looks_good" }]);
  assert.equal(canMark(s), true);
  assert.deepEqual(markRequest(s, { signedAs: null }), { quote, text: LOOKS_GOOD_TEXT, kind: "looks_good" });
  const comment = run([{ type: "kind", kind: "comment" }], s);
  assert.equal(canMark(comment), false, "a comment still needs its note");
});

test("a reaction request names the block and is signed by the same rule as a mark", () => {
  const s = run([{ type: "load:done", doc }, { type: "typed", author: { id: "w@gaia", name: "William" } }]);
  assert.deepEqual(reactionRequest(s, 1, "down", { signedAs: null }), {
    block: 1,
    text: REACTIONS.down,
    author: { id: "w@gaia", name: "William" },
  });
  assert.deepEqual(reactionRequest(s, 0, "up", { signedAs: { id: "p", name: "Guillaume" } }), { block: 0, text: "👍" });
  assert.equal(canReact(initialState()), false, "no document, nothing to react to");
});

test("reacting leaves the draft as it was", () => {
  const draft = run([{ type: "load:done", doc }, { type: "select", index: 1 }, { type: "note", text: "half a thought" }]);
  const busy = run([{ type: "react:start" }], draft);
  assert.equal(canReact(busy), false);
  const done = run([{ type: "react:done", outcome: { review: "r", count: 1 } }], busy);
  assert.equal(done.note, "half a thought");
  assert.equal(done.selected, 1);
  assert.equal(done.marking, false);
  assert.equal(done.review.count, 1);
});

test("each block renders its thread beside it, the box keeps only unplaced marks", () => {
  const d = parse(renderAnnotatorHtml({ state: initialState({ doc, marks }) }));
  const parts = d.querySelectorAll("[data-annotate-part]");
  assert.equal(parts.length, 2);
  const first = parts[0].querySelector("[data-annotate-thread]");
  const ups = first.querySelector('[data-annotate-reaction="up"]');
  assert.equal(ups.textContent, "👍 2");
  assert.equal(ups.getAttribute("data-annotate-react-block"), "0");
  assert.equal(first.querySelector('[data-annotate-reaction="down"]').textContent, "👎");
  assert.equal(first.querySelector(".annotate-thread-count").textContent, "1 note");
  assert.equal(first.querySelector(".annotate-thread-mark").textContent, "William · say which review", "a block mark is not quoted");
  const second = parts[1].querySelector("[data-annotate-thread]");
  assert.equal(second.querySelector(".annotate-thread-mark").textContent, "Mia · which circle? — “review circle”", "a word mark is");
  const box = [...d.querySelectorAll("[data-annotate-marks] .annotate-mark")].map((m) => m.textContent);
  assert.deepEqual(box, ["William · on an earlier reply — “not in this reply”"]);
  assert.equal(d.querySelector("[data-annotate-marks] .annotate-caption").textContent, "MARKS · 6");
});

test("hideHead leaves out the title and load button, for a host with its own", () => {
  const d = parse(renderAnnotatorHtml({ state: initialState({ doc }), hideHead: true }));
  assert.equal(d.querySelector(".annotate-head"), null);
  assert.equal(d.querySelector('[data-annotate-action="load"]'), null);
  assert.ok(d.querySelector("[data-annotate-blocks]"));
});

test("every thread has a reply button that names its block", () => {
  const d = parse(renderAnnotatorHtml({ state: initialState({ doc, marks }) }));
  const replies = d.querySelectorAll('[data-annotate-action="reply"]');
  assert.equal(replies.length, 2);
  assert.equal(replies[1].getAttribute("data-annotate-reply-block"), "1");
  assert.equal(replies[1].getAttribute("aria-label"), "reply (#1)");
});

test("the block the store recorded wins over the first block holding the words", () => {
  const blocks = [
    { index: 0, kind: "Paragraph", row: 0, text: "Run the tests. Done." },
    { index: 1, kind: "Paragraph", row: 2, text: "Done." },
  ];
  assert.equal(blockOfMark(blocks, { quote: "Done.", block: 1 }), 1);
  assert.equal(blockOfMark(blocks, { quote: "Done." }), 0, "without a recorded block, the first holder");
  assert.equal(blockOfMark(blocks, { quote: "Run the `tests`.", block: 0 }), 0, "a store's quote without the block's markup still stays put");
  assert.equal(blockOfMark(blocks, { quote: "Run the tests.", block: 1 }), 0, "a recorded block that lost the words gives way to the one that has them");
  assert.equal(blockOfMark(blocks, { quote: "x", block: 9 }), null);
});

test("a reader reacts once each way per block: their own reaction is pressed and disabled", () => {
  const mine = [{ id: "r1", author: "p", author_name: "Guillaume", text: "👍", quote: "Mark the review.", block: 0, created_at: null }];
  const d = parse(renderAnnotatorHtml({ state: initialState({ doc, marks: mine }), signedAs: { id: "p", name: "Guillaume" } }));
  const up = d.querySelector('[data-annotate-reaction="up"][data-annotate-react-block="0"]');
  assert.equal(up.getAttribute("aria-pressed"), "true");
  assert.ok(up.hasAttribute("disabled"));
  assert.ok(!d.querySelector('[data-annotate-reaction="down"][data-annotate-react-block="0"]').hasAttribute("disabled"));
  const other = parse(renderAnnotatorHtml({ state: initialState({ doc, marks: mine }), signedAs: { id: "q", name: "Mia" } }));
  assert.ok(!other.querySelector('[data-annotate-reaction="up"][data-annotate-react-block="0"]').hasAttribute("disabled"), "someone else may still react");
});
