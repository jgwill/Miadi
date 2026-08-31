import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import { AttentionPanel } from "../dist/index.js"

test("the package exports a transport-free attention panel", () => {
  assert.equal(typeof AttentionPanel, "function")
  const html = renderToStaticMarkup(createElement(AttentionPanel, {
    items: [{
      id: "named-word",
      episode: "episode-631",
      question: "Which word releases the work?",
      unlocks: "The transition can move.",
      state: "open",
      registration: "registered",
    }],
    onAnswer: async () => ({ tone: "ok", message: "recorded" }),
  }))
  assert.match(html, /Which word releases the work/)
  assert.match(html, /Review &amp; Answer/)
  assert.match(html, /data-attention-id="named-word"/)
  assert.match(html, /<h2[^>]*>Needs attention/)
  assert.match(html, /aria-controls=/)
  assert.match(html, /aria-expanded="false"/)
  assert.doesNotMatch(html, /\/api\//, "the reusable component owns no route")
})

test("the published stylesheet carries responsive and keyboard interaction contracts", async () => {
  const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"))
  const css = await readFile(new URL("../src/attention-panel.css", import.meta.url), "utf8")

  assert.equal(manifest.exports["./styles.css"], "./src/attention-panel.css")
  assert.match(css, /:focus-visible/)
  assert.match(css, /@media \(max-width: 640px\)/)
  assert.match(css, /min-height: 44px/)
})
