// The React annotator driven the way a person drives it: load, pick a block,
// type, mark, select words, deliver. jsdom stands in for the browser.
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM(`<!doctype html><div id="root"></div>`, { pretendToBeVisual: true, url: "https://annotate.test/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { act, createElement, createRef } = await import("react");
const { createRoot } = await import("react-dom/client");
const { Annotator } = await import("../dist/index.js");

const text = "Mark the review.\n\nThen close the review circle.";
const doc = {
  id: "/v/reply.md",
  text,
  blocks: [
    { index: 0, kind: "Paragraph", row: 0, text: "Mark the review." },
    { index: 1, kind: "Paragraph", row: 2, text: "Then close the review circle." },
  ],
};

function transport() {
  const calls = [];
  return {
    calls,
    async load() {
      calls.push(["load"]);
      return doc;
    },
    async mark(request) {
      calls.push(["mark", request]);
      return { review: "## Annotation 1 (line 3)", count: 1 };
    },
    async marks() {
      calls.push(["marks"]);
      return [{ id: "m1", author: "p", author_name: "William", text: "earlier", quote: "", created_at: null }];
    },
    async deliver(opts) {
      calls.push(["deliver", opts]);
      return { delivered: true, submitted: opts.submit, count: 1, held: null };
    },
  };
}

function mount(props) {
  const container = document.getElementById("root");
  const root = createRoot(container);
  const handle = createRef();
  act(() => root.render(createElement(Annotator, { ...props, ref: handle })));
  return { container, root, handle };
}

// React tracks the value it last rendered; a test must go through the native setter.
function type(el, value) {
  const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  el.dispatchEvent(new window.Event("input", { bubbles: true }));
}
const click = (el) => el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
const q = (container, selector) => container.querySelector(selector);

test("load, pick, type, mark and deliver through the handle and the controls", async () => {
  const t = transport();
  const delivered = [];
  const { container, root, handle } = mount({ transport: t, signedAs: { id: "p", name: "William" }, onDelivered: (o) => delivered.push(o) });

  await act(async () => {
    assert.equal(await handle.current.load(), true);
  });
  assert.equal(container.querySelectorAll("[data-annotate-block]").length, 2);
  assert.match(q(container, "[data-annotate-marks]").textContent, /William · earlier/);

  await act(async () => click(q(container, '[data-annotate-block="1"]')));
  assert.equal(q(container, ".annotate-target").textContent, "block #1");
  await act(async () => type(q(container, '[data-annotate-field="note"]'), "close it sooner"));
  assert.equal(q(container, '[data-annotate-action="mark"]').disabled, false);

  await act(async () => click(q(container, '[data-annotate-action="mark"]')));
  assert.deepEqual(t.calls.find((c) => c[0] === "mark")[1], { block: 1, text: "close it sooner" }, "signed: no author sent");
  assert.match(q(container, ".annotate-review").textContent, /Annotation 1/);

  await act(async () => click(q(container, '[data-annotate-action="deliver"]')));
  assert.deepEqual(t.calls.find((c) => c[0] === "deliver")[1], { submit: true });
  assert.equal(delivered.length, 1);
  assert.equal(handle.current.state().delivered.delivered, true);

  await act(async () => {
    assert.equal(await handle.current.load({ onlyIfChanged: true }), false);
  });
  assert.ok(handle.current.state().delivered, "an unchanged reload keeps the review");
  act(() => root.unmount());
});

test("selected words become a quote with context; the typed author is remembered and sent", async () => {
  const t = transport();
  const { container, root, handle } = mount({ transport: t, authorKey: "annotate-ui.test.author" });
  await act(async () => {
    await handle.current.load();
  });

  await act(async () => type(q(container, '[data-annotate-field="author-id"]'), "mia@gaia"));
  await act(async () => type(q(container, '[data-annotate-field="author-name"]'), "Mia"));
  assert.equal(q(container, ".annotate-author .annotate-hint"), null);
  assert.deepEqual(JSON.parse(window.localStorage.getItem("annotate-ui.test.author")), { id: "mia@gaia", name: "Mia" });

  const pre = q(container, '[data-annotate-block="1"] pre');
  const node = pre.firstChild;
  const at = node.textContent.indexOf("the review");
  const range = document.createRange();
  range.setStart(node, at);
  range.setEnd(node, at + "the review".length);
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(range);
  document.dispatchEvent(new window.Event("selectionchange"));
  window.getSelection().removeAllRanges();
  document.dispatchEvent(new window.Event("selectionchange"));

  await act(async () => click(q(container, '[data-annotate-action="use-selection"]')));
  assert.equal(q(container, ".annotate-quote").textContent, "“the review”");
  assert.deepEqual(handle.current.state().quote, { exact: "the review", prefix: "Then close ", suffix: " circle." });

  await act(async () => type(q(container, '[data-annotate-field="note"]'), "this one"));
  await act(async () => click(q(container, '[data-annotate-action="mark"]')));
  const sent = t.calls.find((c) => c[0] === "mark")[1];
  assert.deepEqual(sent.quote, { exact: "the review", prefix: "Then close ", suffix: " circle." });
  assert.deepEqual(sent.author, { id: "mia@gaia", name: "Mia" });
  act(() => root.unmount());
});

test("use selected words with nothing captured says what to do", async () => {
  const { container, root, handle } = mount({ transport: transport() });
  await act(async () => {
    await handle.current.load();
  });
  await act(async () => click(q(container, '[data-annotate-action="use-selection"]')));
  assert.match(q(container, ".annotate-composer .annotate-error").textContent, /select words inside the document/);
  act(() => root.unmount());
});

test("a thumbs down on a block marks it at once and keeps the draft; looks good needs no note", async () => {
  const t = transport();
  const { container, root, handle } = mount({ transport: t, signedAs: { id: "p", name: "William" }, hideHead: true });
  assert.equal(q(container, ".annotate-head"), null, "the host draws its own head");
  await act(async () => {
    await handle.current.load();
  });
  await act(async () => click(q(container, '[data-annotate-block="0"]')));
  await act(async () => type(q(container, '[data-annotate-field="note"]'), "half"));
  await act(async () => click(q(container, '[data-annotate-reaction="down"][data-annotate-react-block="1"]')));
  assert.deepEqual(t.calls.find((c) => c[0] === "mark")[1], { block: 1, text: "👎" });
  assert.equal(handle.current.state().note, "half");
  assert.equal(handle.current.state().marking, false);

  await act(async () => type(q(container, '[data-annotate-field="note"]'), ""));
  assert.equal(q(container, '[data-annotate-action="mark"]').disabled, true, "a comment needs its note");
  act(() => root.unmount());
});

test("reply in a block's thread selects that block for the next note", async () => {
  const t = transport();
  const { container, root, handle } = mount({ transport: t, signedAs: { id: "p", name: "William" } });
  await act(async () => {
    await handle.current.load();
  });
  await act(async () => click(q(container, '[data-annotate-action="reply"][data-annotate-reply-block="1"]')));
  assert.equal(handle.current.state().selected, 1);
  assert.equal(q(container, ".annotate-target").textContent, "block #1");
  act(() => root.unmount());
});

test("presence: others writing are drawn in their part's thread, and the note being written is told by part and length, never its words (jgwill/Miadi#643)", async () => {
  const t = transport();
  const drafts = [];
  const props = { transport: t, signedAs: { id: "p", name: "William" }, onDraftChange: (d) => drafts.push(d) }
  const { container, root, handle } = mount({ ...props, presence: [{ block: 1, who: "Guillaume", label: "is writing in the terminal annotating-t2:0.0" }] });
  await act(async () => {
    await handle.current.load();
  });
  const shown = container.querySelectorAll('[data-annotate-presence="1"]');
  assert.equal(shown.length, 1);
  assert.equal(shown[0].textContent, "✎ Guillaume is writing in the terminal annotating-t2:0.0");
  assert.equal(container.querySelectorAll('[data-annotate-presence="0"]').length, 0, "only in its own part");
  assert.ok(shown[0].closest('[data-annotate-thread="1"]'), "inside the part's thread");

  await act(async () => click(q(container, '[data-annotate-block="0"]')));
  assert.deepEqual(drafts, [], "picking a part is not writing");
  await act(async () => type(q(container, '[data-annotate-field="note"]'), "too long"));
  await act(async () => type(q(container, '[data-annotate-field="note"]'), "too long by far"));
  assert.deepEqual(drafts, [{ block: 0, chars: 8 }, { block: 0, chars: 15 }]);
  await act(async () => click(q(container, '[data-annotate-action="mark"]')));
  assert.deepEqual(drafts.at(-1), null, "sent: nobody is writing any more");
  assert.ok(!JSON.stringify(drafts).includes("too long"), "the words are never told");
  act(() => root.unmount());
});
