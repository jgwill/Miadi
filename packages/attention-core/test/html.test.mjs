import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { renderAttentionPanelHtml } from "../dist/index.js";

const open = { id: "named-word", episode: "episode-631", question: "Which word releases the work?", unlocks: "The transition can move.", state: "open" };

test("a server renders the panel with no framework and no route", () => {
  const html = renderAttentionPanelHtml({ items: [open] });
  assert.match(html, /<section class="attention-panel"/);
  assert.match(html, /<h2[^>]*>Needs attention/);
  assert.match(html, /data-attention-id="named-word"/);
  assert.match(html, /data-attention-key="episode-631:named-word"/);
  assert.match(html, /Review &amp; Answer/);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /\/api\//);
});

test("nothing to show renders nothing", () => {
  assert.equal(renderAttentionPanelHtml({ items: [] }), "");
});

test("item text and host links are escaped, never trusted as markup", () => {
  const html = renderAttentionPanelHtml({
    items: [{ ...open, question: "<script>alert(1)</script>" }],
    episodeLinks: (item) => [{ href: `/room?e="${item.episode}"`, label: "<b>room</b>" }],
  });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /href="\/room\?e=&quot;episode-631&quot;"/);
  assert.match(html, /&lt;b&gt;room&lt;\/b&gt;/);
  assert.equal(html.match(/>episode-631</g), null, "links replace the plain slug");
});

test("a deep link renders its question open, with the form or the read-only note", () => {
  const answering = renderAttentionPanelHtml({ items: [open], initialOpenId: "named-word" });
  assert.match(answering, /class="attention-panel-dialogue"/);
  assert.match(answering, /<form class="attention-panel-form"/);
  assert.match(answering, /Record Answer/);

  const witnessing = renderAttentionPanelHtml({ items: [open], initialOpenId: "named-word", interaction: "read-only" });
  assert.doesNotMatch(witnessing, /<form/);
  assert.match(witnessing, /class="attention-panel-read-only" role="note"/);
});

test("the stylesheet carries responsive, focus and touch contracts", async () => {
  const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const css = await readFile(new URL("../src/attention-panel.css", import.meta.url), "utf8");
  assert.equal(manifest.exports["./styles.css"], "./src/attention-panel.css");
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(max-width: 640px\)/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /attention-panel-item-ref a/);
});
