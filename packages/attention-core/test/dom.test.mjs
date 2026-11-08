import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

function page() {
  const dom = new JSDOM(`<!doctype html><div id="root"></div>`);
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  return dom.window.document.getElementById("root");
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const items = [
  { id: "a", episode: "ep-1", question: "First?", state: "open" },
  { id: "b", episode: "ep-2", question: "Second?", state: "open" },
];

test("a vanilla page opens an item, keeps the caret while typing, and records a trimmed answer", async () => {
  const root = page();
  const { mountAttentionPanel } = await import("../dist/dom.js");
  const answers = [];
  const panel = mountAttentionPanel(root, {
    items,
    onAnswer: async (item, answer) => {
      answers.push([item.id, answer]);
      return { tone: "ok", message: "recorded" };
    },
  });

  root.querySelector('[data-attention-key="ep-1:a"] .attention-panel-toggle').click();
  const field = root.querySelector("textarea");
  assert.ok(field, "the dialogue opened with a form");

  field.value = "  held word  ";
  field.dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.equal(root.querySelector("textarea"), field, "typing did not re-render the field");
  assert.equal(root.querySelector(".attention-panel-counter").textContent, "13 / 10000");

  root.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await settle();
  assert.deepEqual(answers, [["a", "held word"]]);
  assert.equal(root.querySelector("textarea"), null, "the dialogue closed");
  assert.match(root.querySelector(".attention-panel-feedback").textContent, /recorded/);
  assert.equal(panel.state().drafts["ep-1:a"], "");
  panel.destroy();
});

test("an empty answer is refused in place and a failed one keeps the draft", async () => {
  const root = page();
  const { mountAttentionPanel } = await import("../dist/dom.js");
  mountAttentionPanel(root, {
    items,
    initialOpenId: "b",
    onAnswer: async () => { throw new Error("wheel unreachable"); },
  });
  root.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await settle();
  assert.match(root.querySelector('[role="alert"]').textContent, /Write an answer/);

  const field = root.querySelector("textarea");
  field.value = "kept";
  field.dispatchEvent(new window.Event("input", { bubbles: true }));
  root.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await settle();
  assert.match(root.querySelector('[role="alert"]').textContent, /wheel unreachable/);
  assert.equal(root.querySelector("textarea").value, "kept");
});

test("without an answer handler the panel only witnesses", async () => {
  const root = page();
  const { mountAttentionPanel } = await import("../dist/dom.js");
  mountAttentionPanel(root, { items, initialOpenId: "a" });
  assert.equal(root.querySelector("form"), null);
  assert.ok(root.querySelector(".attention-panel-read-only"));
});

test("tabs and the history toggle switch views without losing the panel", async () => {
  const root = page();
  const { mountAttentionPanel } = await import("../dist/dom.js");
  const answered = { id: "c", question: "Decided?", state: "answered", answer: "Held." };
  const panel = mountAttentionPanel(root, { items: [items[0], answered] });
  root.querySelector('[data-attention-tab="history"]').click();
  assert.equal(root.querySelector("section").dataset.attentionView, "history");
  assert.match(root.textContent, /Decided\?/);

  // The chosen view survives a host refresh, as it does in the React panel.
  panel.update([answered]);
  assert.equal(root.querySelector("section").dataset.attentionView, "history");
  root.querySelector('[data-attention-action="history"]').click();
  assert.equal(root.querySelector("section").dataset.attentionView, "summary");
  assert.match(root.querySelector('[data-attention-action="history"]').textContent, /View Decisions/);
  root.querySelector('[data-attention-action="history"]').click();
  assert.equal(root.querySelector("section").dataset.attentionView, "history");
});
