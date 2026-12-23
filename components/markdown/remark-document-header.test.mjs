// node --test components/markdown/remark-document-header.test.mjs
// Each case is the opening of a real chronicle script or chapter.
import { describe, it } from "node:test"
import * as assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkFrontmatter from "remark-frontmatter"
import { remarkDocumentHeader } from "./remark-document-header.ts"

const render = (md, options = {}) =>
  renderToStaticMarkup(
    createElement(ReactMarkdown, { remarkPlugins: [remarkGfm, remarkFrontmatter, [remarkDocumentHeader, options]] }, md),
  )

const rows = (html) => [...html.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map((m) => [m[1], m[2]])

describe("remarkDocumentHeader", () => {
  it("lifts a ## Metadata list and drops what the page already says (ep345)", () => {
    const html = render(
      [
        "# Episode 345 — A Review Enters the Medicine Wheel",
        "",
        "## Metadata",
        "",
        "- Episode: 345",
        "- Title: A Review Enters the Medicine Wheel",
        "- Born: 2026-08-31 · voice takes `260922211955` (in `captures/`)",
        "- Written by: Mia",
        "",
        "## What this episode is about",
        "",
        "William listens to videos.",
      ].join("\n"),
      { pageTitle: "A Review Enters the Medicine Wheel" },
    )
    assert.doesNotMatch(html, /<h1/)
    assert.doesNotMatch(html, /md-doc-kicker/)
    assert.deepEqual(rows(html), [
      ["Born", "2026-08-31 · voice takes <code>260922211955</code> (in <code>captures/</code>)"],
      ["Written by", "Mia"],
    ])
    assert.match(html, /<\/header>\n<h2>What this episode is about<\/h2>/)
  })

  it("keeps a row that disagrees with the title (ep346)", () => {
    const html = render("# Episode 346 — A Witness\n\n## Metadata\n\n- Episode: 343\n- Title: A Witness\n")
    assert.match(html, /<p class="md-doc-kicker">Episode 346<\/p><h1 class="md-doc-title">A Witness<\/h1>/)
    assert.deepEqual(rows(html), [["Episode", "343"]])
  })

  it("reads Key: value lines and takes the title from a Title row (ep323)", () => {
    const html = render(
      [
        "# Miadi Chronicle — Episode 323",
        "",
        "Title: An Empty Answer Is Not an Empty World",
        "Date: 2026-08-13",
        "Relation: continues from Episode 320, *finishing is structural*",
        "",
        "## Opening",
      ].join("\n"),
    )
    assert.match(html, /md-doc-kicker">Miadi Chronicle · Episode 323</)
    assert.match(html, /<h1 class="md-doc-title">An Empty Answer Is Not an Empty World<\/h1>/)
    assert.deepEqual(rows(html), [
      ["Date", "2026-08-13"],
      ["Relation", "continues from Episode 320, <em>finishing is structural</em>"],
    ])
  })

  it("splits lines on hard breaks (ep341)", () => {
    const html = render("# Episode 341 — The Voice\n\nDate: 2026-08-28  \nSeries: Miadi Chronicle  \nStatus: growing\n")
    assert.deepEqual(rows(html).map(([k]) => k), ["Date", "Series", "Status"])
  })

  it("lifts an italic standfirst and the rule under it (chapter, ep083)", () => {
    const html = render("# Chapter 1 — The Voice That Was Bound\n\n*Episode 323, first direction.*\n\n---\n\nBody.")
    assert.match(html, /md-doc-kicker">Chapter 1</)
    assert.match(html, /<div class="md-doc-lede"><p><em>Episode 323, first direction.<\/em><\/p><\/div><\/header>\n<p>Body.<\/p>/)
    assert.doesNotMatch(html, /<hr/)
  })

  it("leaves a single colon line of prose as prose", () => {
    const html = render("# The Fields Find Their People\n\nNote: this one is prose.\n")
    assert.match(html, /<\/header>\n<p>Note: this one is prose.<\/p>/)
  })

  it("reads YAML frontmatter as metadata", () => {
    const html = render("---\ntitle: Plannotator\nstatus: staging\ntags: [a, b]\n---\n\nBody.")
    assert.match(html, /<h1 class="md-doc-title">Plannotator<\/h1>/)
    assert.deepEqual(rows(html), [["Status", "staging"], ["Tags", "a, b"]])
  })

  it("leaves a document with no opening untouched", () => {
    assert.equal(render("Grandchild, the fire is low.\n\n## Opening"), "<p>Grandchild, the fire is low.</p>\n<h2>Opening</h2>")
  })

  it("reads a numbered place before a point, and keeps a short title (ep596)", () => {
    const html = render("# Chapter 3. ASGO, from code to package\n\nBody.")
    assert.match(html, /<p class="md-doc-kicker">Chapter 3<\/p>/)
    assert.match(html, /<h1 class="md-doc-title">ASGO, from code to package<\/h1>/)
    assert.equal(render("# Chapter 2. The R2 adapter, through Jerry's fork\n\nBody.", { pageTitle: "The R2 adapter, through Jerry's fork" }), "<p>Body.</p>")
  })

  it("removes a title the page shows and inserts nothing else", () => {
    assert.equal(render("# The Fields Find Their People\n\nBody.", { pageTitle: "The fields find their people" }), "<p>Body.</p>")
  })
})
