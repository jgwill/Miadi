// The React panel and core's HTML renderer must be one panel. Render both for
// the same input and compare every element, attribute and text node — ids and
// the ARIA references built from them are per-instance and left out, as are
// the vanilla-only event hooks.
import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { renderAttentionPanelHtml } from "@miadi/attention-core";
import { AttentionPanel } from "../dist/index.js";

const INSTANCE = new Set(["id", "for", "aria-controls", "aria-labelledby", "aria-describedby"]);
const VANILLA = new Set(["data-attention-action", "data-attention-draft", "data-attention-form", "data-attention-tab"]);

function skeleton(html) {
  const { document, Node } = new JSDOM(`<body>${html}</body>`).window;
  const out = [];
  const walk = (node, depth) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent;
      if (text.trim()) out.push(`${"  ".repeat(depth)}"${text}"`);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const attrs = [...node.attributes]
      .map((a) => [a.name.toLowerCase(), a.value])
      .filter(([name]) => !INSTANCE.has(name) && !VANILLA.has(name))
      .map(([name, value]) => (name === "style" ? `style=${value.replace(/;$/, "")}` : `${name}=${value}`))
      .sort();
    out.push(`${"  ".repeat(depth)}<${node.tagName.toLowerCase()} ${attrs.join(" ")}>`);
    // A textarea's value is its text child in both renderers.
    node.childNodes.forEach((child) => walk(child, depth + 1));
  };
  document.body.childNodes.forEach((child) => walk(child, 0));
  return out.join("\n");
}

const onAnswer = async () => ({ tone: "ok" });
const open = {
  id: "which-door",
  episode: "2026-08-17-episode-336",
  question: "Which door reaches Nicolas? (O1 'Bustros' & O2)",
  unlocks: "The reply is composed from the chosen chapter.",
  asked: "2026-08-17",
  state: "open",
  registration: "pending",
  context: [
    { ref: "chapters/door-one.md", exists: true, excerpt: "One <door> & a \"quote\"." },
    { ref: "missing.md", exists: false, error: "not found" },
  ],
};
const second = { id: "which-film", episode: "2026-08-17-episode-336", question: "Which film?", state: "open" };
const answered = { id: "past", question: "Already decided?", state: "answered", answer: "Held.", answered_at: "2026-08-30" };
const links = (item) => [
  { href: `/chronicle/${item.episode}`, label: `${item.episode} →` },
  { href: `/chronicle/${item.episode}?attention=${item.id}`, label: "this question in the room →" },
];
const theme = { mono: "\"JetBrains Mono\", monospace", accent: "#d4a843" };

const cases = {
  "open list, closed": { items: [open, second] },
  "deep link with answer form and context": { items: [open, second], initialOpenId: "which-door" },
  "deep link, read-only": { items: [open], initialOpenId: "which-door", interaction: "read-only" },
  "everything answered": { items: [answered] },
  "open and history together": { items: [second, answered] },
  "answered item opened under History": { items: [second, answered], initialOpenId: "past" },
  "malformed store": { items: [], parseError: "Unexpected token" },
  "custom labels and theme": {
    items: [second],
    labels: { title: "Needs your attention", openSuffix: "newest first" },
    theme,
  },
};

for (const [name, input] of Object.entries(cases)) {
  test(`parity: ${name}`, () => {
    const interaction = input.interaction ?? "answer";
    const react = renderToStaticMarkup(
      createElement(AttentionPanel, { ...input, interaction, onAnswer }),
    );
    const core = renderAttentionPanelHtml({ ...input, interaction });
    assert.equal(skeleton(core), skeleton(react));
  });
}

test("parity: a global inbox's links", () => {
  const react = renderToStaticMarkup(
    createElement(AttentionPanel, {
      items: [open, second],
      onAnswer,
      renderEpisodeRef: (item) =>
        links(item).map((link) => createElement("a", { key: link.href, href: link.href }, link.label)),
    }),
  );
  const core = renderAttentionPanelHtml({ items: [open, second], episodeLinks: links });
  assert.equal(skeleton(core), skeleton(react));
});
