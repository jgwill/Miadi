import test from "node:test"
import assert from "node:assert/strict"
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
  assert.match(html, /Review &amp; answer/)
  assert.match(html, /data-attention-id="named-word"/)
  assert.doesNotMatch(html, /\/api\//, "the reusable component owns no route")
})
