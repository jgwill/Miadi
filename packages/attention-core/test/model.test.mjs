import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LABELS,
  initialPanelState,
  itemKey,
  resolveLabels,
  resolveView,
  toggleLabel,
  validateAnswer,
} from "../dist/index.js";

test("a stale selection falls back instead of showing an empty list", () => {
  assert.equal(resolveView("history", 2, 0), "open");
  assert.equal(resolveView("history", 0, 0), "summary");
  assert.equal(resolveView("open", 0, 3), "summary");
  assert.equal(resolveView("summary", 1, 3), "open");
  assert.equal(resolveView("history", 1, 3), "history");
});

test("a deep link opens its item on the first state, answered ones under History", () => {
  const items = [
    { id: "a", question: "A?", state: "open", episode: "ep-1" },
    { id: "b", question: "B?", state: "answered", episode: "ep-1" },
  ];
  assert.deepEqual(initialPanelState(items, "a").activeKey, "ep-1:a");
  assert.equal(initialPanelState(items, "a").selectedView, "open");
  assert.equal(initialPanelState(items, "b").selectedView, "history");
  assert.equal(initialPanelState(items, "missing").activeKey, null);
  assert.equal(itemKey({ id: "x" }), "episode:x");
});

test("labels: a host override wins, an explicit undefined keeps the default", () => {
  const labels = resolveLabels({ title: "Needs your attention", readOnly: undefined });
  assert.equal(labels.title, "Needs your attention");
  assert.equal(labels.readOnly, DEFAULT_LABELS.readOnly);
});

test("the toggle says what it will do", () => {
  const labels = resolveLabels();
  assert.equal(toggleLabel({ active: true, open: true, canAnswer: true, labels }), "Close");
  assert.equal(toggleLabel({ active: false, open: true, canAnswer: true, labels }), "Review & Answer");
  assert.equal(toggleLabel({ active: false, open: true, canAnswer: false, labels }), "Review");
  assert.equal(toggleLabel({ active: false, open: false, canAnswer: true, labels }), "View Decision");
});

test("an answer is recorded trimmed, and an empty one is refused with the label", () => {
  const labels = resolveLabels();
  assert.deepEqual(validateAnswer("  yes  ", labels), { ok: true, answer: "yes" });
  assert.deepEqual(validateAnswer("   ", labels), { ok: false, message: labels.emptyAnswer });
  assert.equal(validateAnswer("abcdef", labels, 3).ok, false);
});
