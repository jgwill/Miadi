import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { AttentionPanel } from "../dist/index.js";

test("the package exports a transport-free attention panel", () => {
  assert.equal(typeof AttentionPanel, "function");
  const html = renderToStaticMarkup(
    createElement(AttentionPanel, {
      items: [
        {
          id: "named-word",
          episode: "episode-631",
          question: "Which word releases the work?",
          unlocks: "The transition can move.",
          state: "open",
          registration: "registered",
        },
      ],
      onAnswer: async () => ({ tone: "ok", message: "recorded" }),
    }),
  );
  assert.match(html, /Which word releases the work/);
  assert.match(html, /Review &amp; Answer/);
  assert.match(html, /data-attention-id="named-word"/);
  assert.match(html, /<h2[^>]*>Needs attention/);
  assert.match(html, /aria-controls=/);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /\/api\//, "the reusable component owns no route");
});

test("completed attention is a compact disclosure instead of a resolved alarm", () => {
  const html = renderToStaticMarkup(
    createElement(AttentionPanel, {
      items: [
        {
          id: "first",
          question: "First decision?",
          state: "answered",
          answer: "A",
          answered_at: "2026-08-30",
        },
        {
          id: "second",
          question: "Second decision?",
          state: "answered",
          answer: "B",
          answered_at: "2026-08-31",
        },
      ],
      interaction: "read-only",
    }),
  );

  assert.match(html, /data-attention-open="0"/);
  assert.match(html, /data-attention-view="summary"/);
  assert.match(html, /Attention complete/);
  assert.match(html, /2 decisions recorded/);
  assert.match(html, /View Decisions/);
  assert.doesNotMatch(html, /First decision\?/);
  assert.doesNotMatch(html, /attention-panel-item/);
});

test("mixed attention initially separates open work from answered history", () => {
  const html = renderToStaticMarkup(
    createElement(AttentionPanel, {
      items: [
        { id: "open", question: "What still needs a word?", state: "open" },
        {
          id: "past",
          question: "What was already decided?",
          state: "answered",
          answer: "Held.",
        },
      ],
      interaction: "read-only",
    }),
  );

  assert.match(html, /Open 1/);
  assert.match(html, /History 1/);
  assert.match(html, /What still needs a word\?/);
  assert.doesNotMatch(html, /What was already decided\?/);
  assert.match(html, />Review</);
  assert.doesNotMatch(html, /Review &amp; Answer/);
});

test("a global inbox links each row to its room without nesting a link in the row button", () => {
  const html = renderToStaticMarkup(
    createElement(AttentionPanel, {
      items: [
        {
          id: "named-word",
          episode: "episode-631",
          question: "Which word releases the work?",
          state: "open",
        },
      ],
      interaction: "read-only",
      renderEpisodeRef: (item) =>
        createElement("a", { href: `/chronicle/${item.episode}` }, item.episode),
    }),
  );

  assert.match(html, /attention-panel-item-ref/);
  assert.match(html, /href="\/chronicle\/episode-631"/);
  assert.equal(
    html.match(/episode-631<\/a>/g)?.length,
    1,
    "the host reference replaces the plain slug instead of repeating it",
  );
  assert.ok(
    html.indexOf("<a ") > html.lastIndexOf("attention-panel-toggle"),
    "the link is rendered after the row buttons, never inside one",
  );
});

test("a deep link opens its item on first render, answered history included", () => {
  const open = renderToStaticMarkup(
    createElement(AttentionPanel, {
      items: [
        { id: "first", question: "First question?", state: "open" },
        { id: "second", question: "Second question?", state: "open" },
      ],
      interaction: "read-only",
      initialOpenId: "second",
    }),
  );
  assert.match(open, /data-attention-id="second"[^>]*>[\s\S]*?aria-expanded="true"/);
  assert.match(open, /Attention ID/, "the linked item is already disclosed");

  const answered = renderToStaticMarkup(
    createElement(AttentionPanel, {
      items: [
        { id: "past", question: "Already decided?", state: "answered", answer: "Held." },
      ],
      interaction: "read-only",
      initialOpenId: "past",
    }),
  );
  assert.match(answered, /data-attention-view="history"/);
  assert.match(answered, /Already decided\?/);
});

test("the stylesheet is core's, shipped under this package's old path", async () => {
  const manifest = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.equal(manifest.exports["./styles.css"], "./dist/attention-panel.css");
  const shipped = await readFile(new URL("../dist/attention-panel.css", import.meta.url), "utf8");
  const core = await readFile(
    new URL("../../attention-core/src/attention-panel.css", import.meta.url),
    "utf8",
  );
  assert.equal(shipped, core, "one stylesheet, authored in @miadi/attention-core");
  assert.match(shipped, /:focus-visible/);
  assert.match(shipped, /min-height: 44px/);
});
