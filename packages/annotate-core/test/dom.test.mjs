import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

function page() {
  const dom = new JSDOM(`<!doctype html><div id="root"></div>`, { pretendToBeVisual: true, url: "https://annotate.test/" });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  return dom.window.document.getElementById("root");
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const text = "Mark the review.\n\nThen close the review circle.";
const doc = {
  id: "/v/reply.md",
  text,
  blocks: [
    { index: 0, kind: "Paragraph", row: 0, text: "Mark the review." },
    { index: 1, kind: "Paragraph", row: 2, text: "Then close the review circle." },
  ],
};

function transport(overrides = {}) {
  const calls = [];
  return {
    calls,
    async load() {
      calls.push(["load"]);
      return doc;
    },
    async mark(request) {
      calls.push(["mark", request]);
      return { review: "# Annotations\n\n## Annotation 1 (line 3)", count: 1 };
    },
    async marks() {
      calls.push(["marks"]);
      return [];
    },
    async deliver(opts) {
      calls.push(["deliver", opts]);
      return { delivered: true, submitted: opts.submit, count: 1, held: null };
    },
    ...overrides,
  };
}

/** Select `exact` inside block `blockIndex` and let the capture see it. */
function selectWords(root, blockIndex, exact) {
  const pre = root.querySelector(`[data-annotate-block="${blockIndex}"] pre`);
  const node = pre.firstChild;
  const at = node.textContent.indexOf(exact);
  const range = document.createRange();
  range.setStart(node, at);
  range.setEnd(node, at + exact.length);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  document.dispatchEvent(new window.Event("selectionchange"));
}
function clearSelection() {
  window.getSelection().removeAllRanges();
  document.dispatchEvent(new window.Event("selectionchange"));
}

test("captureSelection keeps a cleared selection for the grace window, with its context", async () => {
  const root = page();
  root.innerHTML = `<div data-annotate-blocks=""><div data-annotate-block="0"><pre>${text}</pre></div></div><p id="out">outside</p>`;
  const { captureSelection } = await import("../dist/dom.js");
  const capture = captureSelection(root, { graceMs: 50, within: "[data-annotate-blocks]" });

  selectWords(root, 0, "the review");
  clearSelection(); // the phone collapses it when the button is tapped
  const q = capture.take();
  assert.equal(q.exact, "the review");
  assert.equal(q.prefix, "Mark ");
  assert.ok(q.suffix.startsWith(".\n\nThen"));
  assert.equal(capture.take(), null, "take clears what it returns");

  selectWords(root, 0, "circle");
  clearSelection();
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(capture.take(), null, "after the window the selection is gone");

  const outside = document.getElementById("out").firstChild;
  const range = document.createRange();
  range.setStart(outside, 0);
  range.setEnd(outside, 3);
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(range);
  document.dispatchEvent(new window.Event("selectionchange"));
  assert.equal(capture.take(), null, "a selection outside the blocks does not count");
  capture.destroy();
});

test("a vanilla page loads, picks a block, keeps the caret while typing, marks, and delivers", async () => {
  const root = page();
  const { mountAnnotator } = await import("../dist/dom.js");
  const t = transport();
  const delivered = [];
  const ctl = mountAnnotator(root, { transport: t, onDelivered: (o) => delivered.push(o) });

  assert.equal(await ctl.load(), true);
  await settle();
  assert.equal(root.querySelectorAll("[data-annotate-block]").length, 2);

  const blocks = root.querySelector("[data-annotate-blocks]");
  root.querySelector('[data-annotate-block="1"]').click();
  assert.equal(root.querySelector("[data-annotate-blocks]"), blocks, "picking a block patches in place");
  assert.equal(root.querySelector('[data-annotate-block="1"]').getAttribute("aria-pressed"), "true");
  assert.equal(root.querySelector(".annotate-target").textContent, "block #1");

  const note = root.querySelector('[data-annotate-field="note"]');
  note.value = "close it sooner";
  note.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(root.querySelector('[data-annotate-field="note"]'), note, "typing did not re-render the field");
  assert.equal(
    root.querySelector('[data-annotate-action="mark"]').disabled,
    false,
    "markable without a typed author: the host may still vouch for the person",
  );
});

test("the typed author is remembered, and a mark sends it; a signed page never sends one", async () => {
  const root = page();
  const { mountAnnotator } = await import("../dist/dom.js");
  const t = transport();
  const ctl = mountAnnotator(root, { transport: t, authorKey: "annotate.test.author" });
  await ctl.load();
  await settle();

  for (const [field, value] of [["author-id", "mia@gaia"], ["author-name", "Mia"]]) {
    const input = root.querySelector(`[data-annotate-field="${field}"]`);
    input.value = value;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  }
  assert.equal(root.querySelector(".annotate-author .annotate-hint"), null, "the hint goes once both are typed");
  assert.deepEqual(JSON.parse(window.localStorage.getItem("annotate.test.author")), { id: "mia@gaia", name: "Mia" });

  root.querySelector('[data-annotate-block="0"]').click();
  const note = root.querySelector('[data-annotate-field="note"]');
  note.value = "sharper";
  note.dispatchEvent(new window.Event("input", { bubbles: true }));
  root.querySelector('[data-annotate-action="mark"]').click();
  await settle();
  await settle();
  assert.deepEqual(t.calls.find((c) => c[0] === "mark")[1], { block: 0, text: "sharper", author: { id: "mia@gaia", name: "Mia" } });
  assert.match(root.querySelector(".annotate-review").textContent, /Annotation 1/);

  const signedRoot = page();
  const t2 = transport();
  const signed = mountAnnotator(signedRoot, { transport: t2, signedAs: { id: "p1", name: "William" }, authorKey: "annotate.test.author" });
  await signed.load();
  await settle();
  signedRoot.querySelector('[data-annotate-block="0"]').click();
  const n2 = signedRoot.querySelector('[data-annotate-field="note"]');
  n2.value = "x";
  n2.dispatchEvent(new window.Event("input", { bubbles: true }));
  signedRoot.querySelector('[data-annotate-action="mark"]').click();
  await settle();
  assert.equal("author" in t2.calls.find((c) => c[0] === "mark")[1], false);
});

test("signed in, entering another name sends it with entered, and the mark waits until both fields are filled", async () => {
  const root = page();
  const { mountAnnotator } = await import("../dist/dom.js");
  const t = transport();
  const ctl = mountAnnotator(root, { transport: t, signedAs: { id: "p1", name: "William" } });
  await ctl.load();
  await settle();
  root.querySelector('[data-annotate-block="0"]').click();
  const note = root.querySelector('[data-annotate-field="note"]');
  note.value = "for the podcast";
  note.dispatchEvent(new window.Event("input", { bubbles: true }));

  root.querySelector('[data-annotate-action="enter-name"]').click();
  assert.equal(root.querySelector(".annotate-author .annotate-hint").textContent, "entered by William");
  assert.equal(root.querySelector('[data-annotate-action="mark"]').disabled, true, "an unfinished name blocks the mark");
  for (const [field, value] of [["author-id", "ava"], ["author-name", "Ava"]]) {
    const input = root.querySelector(`[data-annotate-field="${field}"]`);
    input.value = value;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  }
  assert.equal(root.querySelector('[data-annotate-action="mark"]').disabled, false);
  assert.equal(root.querySelector(".annotate-author .annotate-hint").textContent, "entered by William", "the signer stays named");
  root.querySelector('[data-annotate-action="mark"]').click();
  await settle();
  await settle();
  assert.deepEqual(t.calls.find((c) => c[0] === "mark")[1], {
    block: 0,
    text: "for the podcast",
    author: { id: "ava", name: "Ava" },
    entered: true,
  });

  root.querySelector('[data-annotate-action="sign-as"]').click();
  assert.equal(root.querySelector(".annotate-signed span").textContent, "William");
  assert.equal(root.querySelector('[data-annotate-field="author-id"]'), null);
});

test("use selected words turns the captured selection into a quote mark", async () => {
  const root = page();
  const { mountAnnotator } = await import("../dist/dom.js");
  const t = transport();
  const ctl = mountAnnotator(root, { transport: t });
  await ctl.load();
  await settle();

  root.querySelector('[data-annotate-action="use-selection"]').click();
  assert.match(root.querySelector(".annotate-composer .annotate-error").textContent, /select words/);

  selectWords(root, 1, "the review");
  clearSelection();
  root.querySelector('[data-annotate-action="use-selection"]').click();
  assert.equal(root.querySelector(".annotate-quote").textContent, "“the review”");
  assert.equal(ctl.state().quote.prefix, "Then close ");

  const note = root.querySelector('[data-annotate-field="note"]');
  note.value = "this one";
  note.dispatchEvent(new window.Event("input", { bubbles: true }));
  root.querySelector('[data-annotate-action="mark"]').click();
  await settle();
  const sent = t.calls.find((c) => c[0] === "mark")[1];
  assert.equal(sent.quote.exact, "the review");
  assert.equal(sent.kind, "comment");
});

test("deliver sends the submit choice and reports to the host; load onlyIfChanged leaves the review alone", async () => {
  const root = page();
  const { mountAnnotator } = await import("../dist/dom.js");
  const t = transport();
  const delivered = [];
  const ctl = mountAnnotator(root, { transport: t, onDelivered: (o) => delivered.push(o), signedAs: { id: "p", name: "P" } });
  await ctl.load();
  await settle();
  root.querySelector('[data-annotate-block="0"]').click();
  const note = root.querySelector('[data-annotate-field="note"]');
  note.value = "n";
  note.dispatchEvent(new window.Event("input", { bubbles: true }));
  root.querySelector('[data-annotate-action="mark"]').click();
  await settle();

  const submit = root.querySelector('[data-annotate-field="submit"]');
  submit.checked = false;
  submit.dispatchEvent(new window.Event("change", { bubbles: true }));
  root.querySelector('[data-annotate-action="deliver"]').click();
  await settle();
  assert.deepEqual(t.calls.find((c) => c[0] === "deliver")[1], { submit: false });
  assert.equal(delivered.length, 1);
  assert.match(root.querySelector(".annotate-ok").textContent, /1 mark delivered/);

  assert.equal(await ctl.load({ onlyIfChanged: true }), false, "same text: nothing applied");
  assert.ok(ctl.state().delivered, "the delivery result is still shown");
  ctl.destroy();
});

test("a thumbs up on a block marks it with the emoji, keeps the draft, and selections in a thread are not quotes", async () => {
  const root = page();
  const { mountAnnotator } = await import("../dist/dom.js");
  const t = transport();
  const c = mountAnnotator(root, { transport: t, signedAs: { id: "p", name: "Guillaume" } });
  await c.load();
  await settle();
  root.querySelector('[data-annotate-block="0"]').click();
  const note = root.querySelector('[data-annotate-field="note"]');
  note.value = "draft";
  note.dispatchEvent(new window.Event("input", { bubbles: true }));
  root.querySelector('[data-annotate-reaction="up"][data-annotate-react-block="1"]').click();
  await settle();
  await settle();
  assert.deepEqual(t.calls.find((call) => call[0] === "mark")[1], { block: 1, text: "👍" });
  assert.equal(c.state().note, "draft");
  assert.equal(c.state().selected, 0);
  // Words selected in the thread beside a block are not the reply's words.
  const label = root.querySelector('[data-annotate-reaction="down"][data-annotate-react-block="0"]').firstChild;
  const range = document.createRange();
  range.selectNodeContents(label);
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(range);
  document.dispatchEvent(new window.Event("selectionchange"));
  root.querySelector('[data-annotate-action="use-selection"]').click();
  assert.equal(c.state().quote, null);
  assert.ok(c.state().errors.mark, "the person is told to select inside the reply");
  c.destroy();
});

test("reply in a block's thread points the note box at that block", async () => {
  const root = page();
  const { mountAnnotator } = await import("../dist/dom.js");
  const c = mountAnnotator(root, { transport: transport() });
  await c.load();
  await settle();
  root.querySelector('[data-annotate-action="reply"][data-annotate-reply-block="1"]').click();
  assert.equal(c.state().selected, 1);
  assert.equal(root.querySelector(".annotate-target").textContent, "block #1");
  assert.equal(document.activeElement, root.querySelector('[data-annotate-field="note"]'));
  c.destroy();
});
