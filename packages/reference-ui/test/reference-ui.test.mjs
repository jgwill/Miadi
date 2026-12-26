import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { findTextReferences, parseMiadiChronicleUri, parseFoundationUri, resolveChronicleRef } from "@miadi/inquiry-weave/references"
import {
  createRemoteResolver,
  referenceHolders,
  episodeReferenceView,
  referenceKey,
  safeHref,
  foundationReferenceView,
  prepareReferenceViews,
  referenceUrlTransform,
  renderReferenceHtml,
  viewFromAnswer,
} from "../dist/index.js"
import { Reference, createReferenceLink, lookupView } from "../dist/react.js"

const ENTRIES = [
  { name: "2026-10-01-episode-550-the-screenwalk-as-a-media-type", number: 550, title: "The Screenwalk as a Media Type", date: "2026-10-01", direction: "west" },
  { name: "2026-07-13-episode-126-mila", number: 126, title: "Mila", date: "2026-07-13", direction: "east" },
]
const SLUG = "resource-addressing-and-terminal-hypermedia"

const episode = (uri, base) => {
  const parsed = parseMiadiChronicleUri(uri)
  return episodeReferenceView(parsed, resolveChronicleRef(parsed, ENTRIES), { base })
}

test("an episode chip and card carry the badge, the direction and the room", () => {
  const chip = episode("miadi-chronicle://550", "https://front.example/")
  assert.equal(chip.kind, "episode")
  assert.equal(chip.href, "https://front.example/chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type")
  assert.equal(chip.badge, "ep 550")
  assert.equal(
    renderReferenceHtml(chip),
    '<a class="mr-ref mr-ref--chip mr-ref--episode mr-dir-west not-prose" href="https://front.example/chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type" title="The Screenwalk as a Media Type (2026-10-01)" data-miadi-uri="miadi-chronicle://550" data-miadi-resolved="true"><span class="mr-ref__badge">⟐ ep 550</span> <span class="mr-ref__label">The Screenwalk as a Media Type</span></a>',
  )
  // The author's words outrank the title; a directive's link text is the path it names.
  assert.match(renderReferenceHtml(chip, "550"), /mr-ref__label">550</)
  const card = episode("miadi-chronicle:126/550?mc.show=card&mc.label=Walk")
  assert.match(renderReferenceHtml(card), /mr-ref--card[\s\S]*⟐ ep 550 · west[\s\S]*mr-ref__title">Walk<[\s\S]*The Screenwalk as a Media Type · 2026-10-01 · via ep 126/)
  const missing = episode("miadi-chronicle:9999")
  assert.equal(missing.kind, "unresolved")
  assert.match(renderReferenceHtml(missing), /data-miadi-resolved="false"[\s\S]*\(unresolved\)/)
})

test("every text a reference shows is escaped", () => {
  const parsed = parseFoundationUri(`miadi-foundation:${SLUG}?mc.label=${encodeURIComponent('<img src=x onerror=alert(1)>"')}`)
  const html = renderReferenceHtml(foundationReferenceView(parsed, { slug: SLUG, exists: true, title: "A & B" }))
  assert.doesNotMatch(html, /<img/)
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;&quot;/)
  assert.match(html, /title="A &amp; B"/)
})

test("a foundation chip opens its page; a card shows version and fields; an unknown packet is unresolved", () => {
  const parsed = parseFoundationUri(`miadi-foundation:${SLUG}/synthesis.md?mc.show=card#the-through-line`)
  const view = foundationReferenceView(parsed, { slug: SLUG, exists: true, title: "Resource Addressing", version: "0.1.6", fields: ["hypertext"] }, { base: "https://front.example" })
  assert.equal(view.href, `https://front.example/foundations/${SLUG}/synthesis.md#the-through-line`)
  assert.match(renderReferenceHtml(view), /◇ foundation<\/span><span class="mr-ref__title">Resource Addressing<\/span><span class="mr-ref__meta">synthesis\.md · hypertext · v0\.1\.6/)
  assert.equal(foundationReferenceView(parsed, { slug: SLUG, exists: false }).kind, "unresolved")
})

test("the React components render the HTML renderer's markup, element for element", () => {
  const views = [
    episode("miadi-chronicle:550"),
    episode("miadi-chronicle:550?mc.show=card&mc.highlight=true"),
    episode("miadi-chronicle:9999"),
    foundationReferenceView(parseFoundationUri(`miadi-foundation:${SLUG}`), { slug: SLUG, exists: true, title: "R & A" }),
    viewFromAnswer("miadi-ceremony:abc12345", { ok: true, wheelRef: { kind: "ceremony", id: "abc12345", route: "/ceremony/abc12345" } }),
  ]
  for (const view of views) {
    assert.equal(renderToStaticMarkup(createElement(Reference, { view })), renderReferenceHtml(view), view.uri)
    assert.equal(renderToStaticMarkup(createElement(Reference, { view }, "the walk")), renderReferenceHtml(view, "the walk"), view.uri)
  }
})

test("the link override renders references and leaves every other link as it was", () => {
  const view = episode("miadi-chronicle:550")
  const A = createReferenceLink(new Map([[referenceKey("miadi-chronicle:550?mc.label=a%20b"), view]]), { externalLinksInNewTab: true })
  assert.match(renderToStaticMarkup(createElement(A, { href: "miadi-chronicle:550?mc.label=a b" }, "x")), /mr-ref--episode/, "a re-encoded href still finds its view")
  assert.equal(renderToStaticMarkup(createElement(A, { href: "https://x.example", title: "t" }, "x")), '<a href="https://x.example" title="t" target="_blank" rel="noreferrer">x</a>')
  assert.equal(lookupView(new Map(), undefined), undefined)
  const transform = referenceUrlTransform(() => "")
  assert.equal(transform("miadi-foundation:x"), "miadi-foundation:x")
  assert.equal(transform("javascript:alert(1)"), "")
})

test("prepareReferenceViews folds directives, links bare mentions, and asks the front once per href", async () => {
  const asked = []
  const fetch = async (url) => {
    asked.push(url)
    const uri = new URL(url).searchParams.get("uri")
    if (uri.startsWith("miadi-foundation:")) {
      return new Response(JSON.stringify({ ok: true, foundation: { slug: "lattice", exists: true, title: "Lattice", route: "/foundations/lattice" } }))
    }
    const parsed = parseMiadiChronicleUri(uri)
    return new Response(JSON.stringify({ ok: true, resolution: resolveChronicleRef(parsed, ENTRIES) }))
  }
  const resolver = createRemoteResolver({ origin: "https://front.example/", fetch })
  const md = "See miadi-chronicle://550 and {{ foundation:lattice | show=card }} and [again](miadi-chronicle://550). `miadi-chronicle:126`"
  const prepared = await prepareReferenceViews(md, resolver, { base: "https://front.example", linkBare: true })
  assert.equal(
    prepared.markdown,
    "See [miadi-chronicle://550](miadi-chronicle://550) and [lattice](miadi-foundation:lattice?mc.show=card) and [again](miadi-chronicle://550). `miadi-chronicle:126`",
  )
  assert.equal(prepared.views.size, 2)
  assert.equal(asked.length, 2)
  assert.ok(asked.every((u) => u.startsWith("https://front.example/api/chronicle/resolve?uri=")))
  assert.equal(lookupView(prepared.views, "miadi-foundation:lattice?mc.show=card").href, "https://front.example/foundations/lattice")
  // A bare mention has no words of its own: the chip shows the title.
  const bare = lookupView(prepared.views, "miadi-chronicle://550")
  assert.match(renderReferenceHtml(bare, "miadi-chronicle://550"), /mr-ref__label">The Screenwalk as a Media Type</)

  const down = createRemoteResolver({ origin: "https://front.example", fetch: async () => { throw new Error("offline") } })
  const offline = await prepareReferenceViews("[x](miadi-chronicle:550)", down)
  assert.equal(lookupView(offline.views, "miadi-chronicle:550").kind, "unresolved", "a front that cannot be asked is an unresolved chip, never an error")
})

test("a resolver answer can only point at a path on the front, never a script or another origin (#713 review F1)", () => {
  for (const route of ["javascript:alert(1)", "//evil.example/x", "https://evil.example/x", "/\\evil.example", " /x", "data:text/html,x"]) {
    const view = viewFromAnswer("miadi-foundation:a", { ok: true, foundation: { slug: "a", exists: true, route } }, { base: "https://front.example" })
    assert.equal(view.kind, "unresolved", route)
    assert.doesNotMatch(renderReferenceHtml(view), /href=/)
  }
  assert.equal(safeHref("/foundations/a"), "/foundations/a")
  assert.equal(safeHref("/foundations/a", "https://front.example/"), "https://front.example/foundations/a")
  assert.equal(safeHref("https://front.example/chronicle/x", "https://front.example"), "https://front.example/chronicle/x")
  assert.equal(safeHref("//front.example/x"), null)
  const chronicle = viewFromAnswer("miadi-chronicle:550", { ok: true, resolution: { resolved: true, target: { segment: "550", resolved: true, name: "x", route: "javascript:alert(1)" }, waypoints: [] } })
  assert.equal(chronicle.kind, "unresolved")
  const wheel = viewFromAnswer("miadi-ceremony:abc12345", { ok: true, wheelRef: { kind: "ceremony", id: "abc12345", route: "javascript:x" } })
  assert.equal(wheel.kind, "unresolved")
})

test("a malformed answer is an unresolved chip, never a thrown page (#713 review F5)", () => {
  for (const answer of [{ resolution: {} }, { resolution: { target: { resolved: true, name: "x", route: "/c/x" } } }, { resolution: "x" }, null, "x", 7]) {
    const view = viewFromAnswer("miadi-chronicle:550?mc.show=card", answer)
    assert.ok(view.kind === "unresolved" || view.kind === "episode")
    assert.doesNotThrow(() => renderReferenceHtml(view))
  }
  const fields = viewFromAnswer("miadi-foundation:a?mc.show=card", { foundation: { slug: "a", exists: true, fields: "x" } })
  assert.doesNotThrow(() => renderReferenceHtml(fields))
  assert.equal(viewFromAnswer("miadi-foundation:a", { foundation: { slug: "b", exists: true } }).kind, "unresolved", "an answer about another packet is not this one")
})

test("every spelling of one reference finds its view (#713 review F6)", () => {
  const same = [
    ["miadi-ceremony://abc", "miadi-ceremony:abc"],
    ["miadi-chronicle://550?mc.label=a%20b", "miadi-chronicle:550?mc.label=a b"],
    ["miadi-foundation:a?mc.show=card&mc.label=x", "miadi-foundation:a?mc.label=x&mc.show=card"],
  ]
  for (const [source, handed] of same) assert.equal(referenceKey(source), referenceKey(handed), source)
  // Escapes and character references are processed where the destination is read (the scanner's href).
  for (const [markdown, handed] of [
    ["[x](miadi-foundation:a#b\\_c)", "miadi-foundation:a#b_c"],
    ["[x](miadi-chronicle:1?mc.label=a&amp;b)", "miadi-chronicle:1?mc.label=a&b"],
  ]) {
    const [ref] = findTextReferences(markdown)
    assert.equal(referenceKey(ref.href), referenceKey(handed), markdown)
  }
  assert.notEqual(referenceKey("miadi-chronicle:550"), referenceKey("miadi-chronicle:551"))
})

test("headers survive the merge and one page asks the front a bounded number of times (#713 review F11)", async () => {
  let seen = null
  let calls = 0
  const resolver = createRemoteResolver({
    origin: "https://front.example",
    init: { headers: new Headers({ authorization: "Bearer t" }) },
    fetch: async (_url, init) => {
      calls++
      seen = init.headers.get("authorization")
      return new Response("{}")
    },
  })
  const md = Array.from({ length: 12 }, (_, i) => `[x](miadi-chronicle:${i + 1})`).join(" ")
  const prepared = await prepareReferenceViews(md, resolver, { maxReferences: 5 })
  assert.equal(seen, "Bearer t")
  assert.equal(calls, 5)
  assert.equal(prepared.views.size, 12)
  assert.match(lookupView(prepared.views, "miadi-chronicle:12").reason, /more than 5 references/)
})

// Contrast floor (WCAG 1.4.3, 4.5:1) for every accent against every surface it sits on.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
const lum = (h) => { const [r, g, b] = hex(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

test("every colour the stylesheet uses for text holds 4.5:1 on every surface it sits on", async () => {
  const css = await readFile(new URL("../src/reference-ui.css", import.meta.url), "utf8")
  const block = (selector) => Object.fromEntries([...css.split(selector)[1].split("}")[0].matchAll(/--mr-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
  const light = block(".mr-ref {")
  const dark = block('[data-theme="dark"] .mr-ref {')
  for (const [theme, set, page] of [["light", light, "#ffffff"], ["dark", dark, "#111827"]]) {
    for (const ink of ["east", "south", "west", "north", "foundation", "wheel", "muted"]) {
      for (const [surface, colour] of [["page", page], ["card", set["card-bg"]], ["hover", set["hover-bg"]]]) {
        assert.ok(ratio(set[ink], colour) >= 4.5, `${theme} ${ink} on ${surface}: ${ratio(set[ink], colour).toFixed(2)}`)
      }
    }
    assert.ok(ratio(set.title, set["card-bg"]) >= 4.5, `${theme} title`)
  }
})

test("a plain-object view record answers only its own keys (#713 V1)", () => {
  const record = Object.fromEntries([[referenceKey("miadi-chronicle:550"), episode("miadi-chronicle:550")]])
  for (const href of ["constructor", "toString", "__proto__", "hasOwnProperty"]) assert.equal(lookupView(record, href), undefined, href)
  const A = createReferenceLink(record)
  assert.equal(renderToStaticMarkup(createElement(A, { href: "constructor" }, "the docs")), '<a href="constructor">the docs</a>')
  assert.match(renderToStaticMarkup(createElement(A, { href: "miadi-chronicle:550" }, "x")), /mr-ref--episode/)
})

test("a wheel reference with options or a fragment finds its view, and different references never share a key (#713 V3, V6)", async () => {
  const resolver = async (uri) => ({ ok: true, wheelRef: { kind: "ceremony", id: "cede9d8f", route: "/ceremony/cede9d8f" }, asked: uri })
  const md = "[x](miadi-ceremony:cede9d8f?mc.label=Gathering) {{ ceremony:cede9d8f | show=card }} [y](miadi-circle:circle:1:a#seat)"
  const prepared = await prepareReferenceViews(md, resolver)
  const view = lookupView(prepared.views, "miadi-ceremony:cede9d8f?mc.label=Gathering")
  assert.equal(view?.kind, "wheel")
  assert.equal(view.label, "Gathering")
  assert.ok(lookupView(prepared.views, "miadi-ceremony:cede9d8f?mc.show=card"))
  assert.ok(lookupView(prepared.views, "miadi-circle:circle:1:a#seat"))
  assert.notEqual(referenceKey("miadi-chronicle:550?mc.label=a%26mc.show%3Dcard"), referenceKey("miadi-chronicle:550?mc.label=a&mc.show=card"))
  assert.notEqual(referenceKey("miadi-foundation:p/s.md?q=1#h|i"), referenceKey("miadi-foundation:p/s.md?q=1|h#i"))
})

test("an episode's own packet opens its README only when it has one (#713 V9)", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle:550/foundations/screenwalk")
  const resolution = resolveChronicleRef({ ...parsed, segments: parsed.episodeSegments }, ENTRIES)
  const withReadme = viewFromAnswer(parsed.uri, { ok: true, resolution, episodeFoundation: { slug: "screenwalk", exists: true } })
  assert.match(withReadme.href, /\?file=foundations%2Fscreenwalk%2FREADME\.md$/)
  const without = viewFromAnswer(parsed.uri, { ok: true, resolution, episodeFoundation: { slug: "screenwalk", exists: true, hasReadme: false } })
  assert.equal(without.href, "/chronicle/2026-10-01-episode-550-the-screenwalk-as-a-media-type")
})

test("the system dark preference applies only where a host opts in, and a light region keeps light inks (#713 V2)", async () => {
  const css = await readFile(new URL("../src/reference-ui.css", import.meta.url), "utf8")
  const media = css.slice(css.indexOf("@media (prefers-color-scheme: dark) {"))
  assert.match(media, /^@media \(prefers-color-scheme: dark\) \{\s*:where\(\.mr-auto-dark:not\(\.light\)/)
  assert.ok(css.indexOf("@media (prefers-color-scheme: dark) {") < css.indexOf(".light .mr-ref,"), "the light region rule comes after, at higher specificity")
})

test("a missing front renders unresolved chips and never throws (reported on #713)", async () => {
  for (const origin of [undefined, "", "  "]) {
    const resolver = createRemoteResolver({ origin })
    assert.equal(await resolver("miadi-chronicle:550"), null)
    const prepared = await prepareReferenceViews("[x](miadi-chronicle:550)", resolver)
    assert.equal(lookupView(prepared.views, "miadi-chronicle:550").kind, "unresolved")
  }
})

// ── Artefacts: notebook, prototype, tracing (jgwill/Miadi#769) ───────────────

test("an artefact chip points at the host's open door and carries its holder; the address names no location", async () => {
  const { parseArtefactUri } = await import("@miadi/inquiry-weave/references")
  const { artefactReferenceView } = await import("../dist/index.js")
  const nb = parseArtefactUri("miadi-notebook:0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea")
  const view = artefactReferenceView(nb, { kind: "notebook", id: nb.id, exists: true, title: "The screenwalk, studied", episode: { name: "2026-10-01-episode-550-x", number: 550 } }, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.href, "https://front.example/api/chronicle/open?uri=miadi-notebook%3A0ae51b4c-8ed2-4ee2-a641-2c7e88b7e2ea")
  const html = renderReferenceHtml(view)
  assert.match(html, /mr-ref--artefact mr-art-notebook/)
  assert.match(html, /▤ notebook · ep 550/)
  assert.match(html, /mr-ref__label">The screenwalk, studied</)
  assert.doesNotMatch(html, /notebook\.google\.com/)

  const tr = parseArtefactUri("miadi-prompt:ceremony/miadi-ep120-fork-voice-layer-ingestion-261009@2")
  const chip = artefactReferenceView(tr, { kind: "tracing", id: tr.id, exists: true, episode: { name: "ep120", number: 120 } })
  assert.match(renderReferenceHtml(chip), /⌁ prompt · ceremony · ep 120/)
  assert.doesNotMatch(renderReferenceHtml(chip), /cloud\.langfuse\.com|project\//)
  const card = artefactReferenceView({ ...tr, options: { show: "card" } }, { kind: "tracing", id: tr.id, exists: true })
  assert.match(renderReferenceHtml(card), /mr-ref--card[\s\S]*miadi-ep120-fork-voice-layer-ingestion-261009 · v2/)

  // a decision instance is a tracing address: its chip names the resource and the domain (jgwill/Miadi#1147)
  const dec = parseArtefactUri("miadi-tracing://eng/decision/isd-20261130134149626")
  const decChip = artefactReferenceView(dec, { kind: "tracing", id: dec.id, exists: true }, { base: "https://front.example" })
  assert.equal(decChip.kind, "artefact")
  assert.equal(decChip.href, "https://front.example/api/chronicle/open?uri=miadi-tracing%3Aeng%2Fdecision%2Fisd-20261130134149626")
  assert.match(renderReferenceHtml(decChip), /⌁ decision · eng/)
  assert.match(renderReferenceHtml(decChip), /isd-20261130134149626/)

  const missing = artefactReferenceView(parseArtefactUri("miadi-prototype:nope"), { kind: "prototype", id: "nope", exists: false })
  assert.equal(missing.kind, "unresolved")
  assert.match(renderReferenceHtml(missing), /▣/)
})

test("a resolver's artefact answer makes the view, and two artefact addresses never share a key", () => {
  const uri = "miadi-prototype:miadi-factory-interface-analysis"
  const view = viewFromAnswer(uri, { ok: true, artefact: { kind: "prototype", id: "miadi-factory-interface-analysis", exists: true, title: "Miadi Factory Interface Analysis", episode: { name: "ep120", number: 120 } } })
  assert.equal(view.kind, "artefact")
  assert.equal(view.title, "Miadi Factory Interface Analysis")
  assert.equal(viewFromAnswer(uri, { ok: true, artefact: { kind: "prototype", id: "other", exists: true } }).kind, "unresolved", "an answer about another artefact does not resolve this one")
  assert.notEqual(referenceKey("miadi-trace:ceremony/94e83f1094c14cc1aeaf3d3b2d94e120"), referenceKey("miadi-tracing:eng/trace/94e83f1094c14cc1aeaf3d3b2d94e120"))
  assert.equal(referenceKey("miadi-trace:ceremony/94e83f1094c14cc1aeaf3d3b2d94e120"), referenceKey("miadi-tracing://ceremony/trace/94e83f1094c14cc1aeaf3d3b2d94e120"), "an alias keys like its canonical form")
})

test("a miadi-pde: chip opens through the door, names the episode holding it, and shows the decomposition's title", () => {
  const uri = "miadi-pde:a9a728ee-505f-4ceb-ba49-50a2c3a16e3d"
  const view = viewFromAnswer(uri, { ok: true, artefact: { kind: "pde", id: "a9a728ee-505f-4ceb-ba49-50a2c3a16e3d", exists: true, title: "teach academic foundations", episode: { name: "2026-06-10-episode-044-teaching-academic-foundations-of-miaco", number: 44 } } }, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.artefact, "pde")
  assert.equal(view.href, "https://front.example/api/chronicle/open?uri=" + encodeURIComponent(uri))
  assert.match(renderReferenceHtml(view), /⋔ PDE · ep 044[\s\S]*teach academic foundations/)
  const missing = viewFromAnswer(uri, { ok: false, artefact: { kind: "pde", id: "a9a728ee-505f-4ceb-ba49-50a2c3a16e3d", exists: false } })
  assert.equal(missing.kind, "unresolved")
  assert.match(renderReferenceHtml(missing), /⋔[\s\S]*a9a728ee/)
  assert.equal(referenceKey("miadi-pde://A9A728EE-505F-4CEB-BA49-50A2C3A16E3D"), referenceKey(uri), "case and // key like the canonical form")
})

test("a rise:// spec chip opens through the door and keys by repository, path and commit", () => {
  const uri = "rise://jgwill/llms-txt/llms-rise-framework.txt@27cf18f"
  const view = viewFromAnswer(uri, { ok: true, artefact: { kind: "rise", id: "jgwill/llms-txt/llms-rise-framework.txt", exists: true, title: "RISE Framework for LLMs, v1.3.0", episode: { name: "ep552", number: 552 } } }, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.artefact, "rise")
  assert.equal(view.href, "https://front.example/api/chronicle/open?uri=" + encodeURIComponent(uri))
  assert.match(renderReferenceHtml(view), /▧ spec · ep 552[\s\S]*RISE Framework for LLMs, v1\.3\.0/)
  assert.notEqual(referenceKey(uri), referenceKey("rise://jgwill/llms-txt/llms-rise-framework.txt"))
  assert.equal(viewFromAnswer("rise://jgwill/Miadi/.git/config", null), null)
})

test("a miadi-review: chip opens through the door and names the review; its holders are read field by field", () => {
  const id = "4346d23a-5d83-408f-ab3f-1ac369cb1beb"
  const uri = `miadi-review://${id}`
  const answer = {
    ok: true,
    artefact: { kind: "review", id, exists: true, title: "Architecting the Inquiry-to-Publication Agentic Bridge", episode: { name: "2026-10-10-episode-552-what-an-episode-holds", number: 552 } },
    holders: [
      { episode: "2026-10-10-episode-552-what-an-episode-holds", number: 552, relation: "discusses", version: 3 },
      { episode: "2026-08-27-episode-340-reviews-become-choices", number: 340, relation: "Not Kebab", version: -1 },
      { episode: "2026-06-21-episode-076-plan-to-episode-pipeline", number: 76, relation: "decision-is-become-obvious-as-you-have-your-discussion-with-your-agent-adequate", version: 8 },
      { episode: "../../etc", number: 1 },
      "ep 9",
    ],
  }
  const view = viewFromAnswer(uri, answer, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.artefact, "review")
  assert.equal(view.href, "https://front.example/api/chronicle/open?uri=" + encodeURIComponent(`miadi-review:${id}`))
  assert.match(renderReferenceHtml(view), /▥ review · ep 552[\s\S]*Architecting the Inquiry-to-Publication Agentic Bridge/)
  assert.equal(viewFromAnswer("miadi-review:3cf740b9", answer), null, "a short prefix is not an address")
  assert.match(renderReferenceHtml(viewFromAnswer(uri, null)), /▥[\s\S]*4346d23a[\s\S]*unresolved/)
  assert.deepEqual(referenceHolders(answer), [
    { episode: "2026-10-10-episode-552-what-an-episode-holds", number: 552, relation: "discusses", version: 3 },
    { episode: "2026-08-27-episode-340-reviews-become-choices", number: 340 },
    { episode: "2026-06-21-episode-076-plan-to-episode-pipeline", number: 76, relation: "decision-is-become-obvious-as-you-have-your-discussion-with-your-agent-adequate", version: 8 },
  ])
  assert.deepEqual(referenceHolders(null), [])
  assert.equal(referenceKey(`miadi-review:${id.toUpperCase()}`), referenceKey(uri))
})

test("a miadi-capability: chip opens through the door, shows the kind and the repository, and keys by its parts", () => {
  const uri = "miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check"
  const answer = { ok: true, artefact: { kind: "capability", id: "jgwill/medicine-wheel/skill/fire-keeper-check", exists: true, title: "fire-keeper-check", release: "0.27.4", statement: "Before an action, read the Fire Keeper status of its inquiry" } }
  const view = viewFromAnswer(uri, answer, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.artefact, "capability")
  assert.equal(view.href, "https://front.example/api/chronicle/open?uri=" + encodeURIComponent("miadi-capability:jgwill/medicine-wheel/skill/fire-keeper-check"))
  assert.deepEqual([view.capabilityKind, view.repository, view.release], ["skill", "jgwill/medicine-wheel", "0.27.4"])
  const html = renderReferenceHtml(view)
  assert.match(html, /⬡ skill/)
  assert.match(html, /fire-keeper-check/)
  assert.equal(referenceUrlTransform(() => "")(uri), uri, "the markdown filter lets the scheme through")
  // one key for both spellings, another for another capability
  assert.equal(referenceKey(uri), referenceKey("miadi-capability:jgwill/medicine-wheel/skill/fire-keeper-check"))
  assert.notEqual(referenceKey(uri), referenceKey("miadi-capability:jgwill/medicine-wheel/skill/ceremony-guide"))
  // an answer for another id, or none, is an unresolved chip
  assert.equal(viewFromAnswer(uri, { ok: true, artefact: { kind: "capability", id: "jgwill/medicine-wheel/cli/mw", exists: true } }).kind, "unresolved")
  const unresolved = viewFromAnswer(uri, null)
  assert.equal(unresolved.kind, "unresolved")
  assert.match(renderReferenceHtml(unresolved), /⬡/)
})

test("a miadi-feature: chip opens through the door, shows the repository and the stage, and keys by its parts (jgwill/medicine-wheel#195)", () => {
  const uri = "miadi-feature://jgwill/dotagents/musical-composition-review"
  const answer = { ok: true, artefact: { kind: "feature", id: "jgwill/dotagents/musical-composition-review", exists: true, title: "Musical composition review", stage: "specified", statement: "A musical composition gets a Miadi review" } }
  const view = viewFromAnswer(uri, answer, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.artefact, "feature")
  assert.equal(view.href, "https://front.example/api/chronicle/open?uri=" + encodeURIComponent("miadi-feature:jgwill/dotagents/musical-composition-review"))
  assert.deepEqual([view.repository, view.stage, view.statement], ["jgwill/dotagents", "specified", "A musical composition gets a Miadi review"])
  const html = renderReferenceHtml(view)
  assert.match(html, /⬢ feature/)
  assert.match(html, /Musical composition review/)
  assert.equal(referenceUrlTransform(() => "")(uri), uri, "the markdown filter lets the scheme through")
  // one key for both spellings, another for another feature
  assert.equal(referenceKey(uri), referenceKey("miadi-feature:jgwill/dotagents/musical-composition-review"))
  assert.notEqual(referenceKey(uri), referenceKey("miadi-feature:jgwill/dotagents/another-review"))
  // an answer for another id, a capability's answer, or none, is an unresolved chip
  assert.equal(viewFromAnswer(uri, { ok: true, artefact: { kind: "feature", id: "jgwill/dotagents/another-review", exists: true } }).kind, "unresolved")
  assert.equal(viewFromAnswer(uri, { ok: true, artefact: { kind: "capability", id: "jgwill/dotagents/musical-composition-review", exists: true } }).kind, "unresolved")
  const unresolved = viewFromAnswer(uri, null)
  assert.equal(unresolved.kind, "unresolved")
  assert.match(renderReferenceHtml(unresolved), /⬢ feature/)
})

test("a miadi-tmux: chip opens through the door, shows the session, and keys by its parts (jgwill/Miadi#968)", () => {
  const uri = "miadi-tmux://mia@gaia:t8-a"
  const answer = { ok: true, artefact: { kind: "tmux", id: "mia@gaia:t8-a", exists: true, title: "t8-a" } }
  const view = viewFromAnswer(uri, answer, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.artefact, "tmux")
  assert.equal(view.href, "https://front.example/api/chronicle/open?uri=" + encodeURIComponent("miadi-tmux:mia@gaia:t8-a"))
  const html = renderReferenceHtml(view)
  assert.match(html, /❯ tmux/)
  assert.match(html, /t8-a/)
  assert.equal(referenceUrlTransform(() => "")(uri), uri, "the markdown filter lets the scheme through")
  assert.equal(referenceKey(uri), referenceKey("miadi-tmux:mia@gaia:t8-a"))
  assert.notEqual(referenceKey(uri), referenceKey("miadi-tmux:mia@ilex:t8-a"))
  assert.equal(viewFromAnswer(uri, { ok: true, artefact: { kind: "tmux", id: "mia@ilex:t8-a", exists: true } }).kind, "unresolved")
  const unresolved = viewFromAnswer(uri, null)
  assert.equal(unresolved.kind, "unresolved")
  assert.match(renderReferenceHtml(unresolved), /❯/)
})

test("a tmux session this front does not open says where it lives, not that it failed (jgwill/Miadi#968, critic U12)", () => {
  const uri = "miadi-tmux://jgi@ilex:t1-witness"
  const view = viewFromAnswer(uri, { ok: false, artefact: { kind: "tmux", id: "jgi@ilex:t1-witness", exists: false, title: "t1-witness" } })
  assert.equal(view.kind, "unresolved")
  assert.equal(view.href, undefined)
  const html = renderReferenceHtml(view)
  assert.match(html, /❯ tmux/)
  assert.match(html, /jgi@ilex/)
  assert.doesNotMatch(html, /\(unresolved\)/)
  assert.match(view.reason, /Open it as jgi on ilex/)
  // a front that did not answer still reads as unresolved
  assert.match(renderReferenceHtml(viewFromAnswer(uri, null)), /\(unresolved\)/)
})


test("a miadi-person: chip shows the person's name and being when the front answers, and is unresolved for a visitor (jgwill/Miadi#1058)", () => {
  const id = "node:human:1793984994409:gwdamn"
  const uri = `miadi-person://${id}`
  const answer = { ok: true, artefact: { kind: "person", id, exists: true, title: "Jerry (Gerico)", being: "human" } }
  const view = viewFromAnswer(uri, answer, { base: "https://front.example" })
  assert.equal(view.kind, "artefact")
  assert.equal(view.artefact, "person")
  assert.equal(view.being, "human")
  assert.equal(view.href, `https://front.example/api/identity/people/${encodeURIComponent(id)}`)
  const html = renderReferenceHtml(view)
  assert.match(html, /☺ human/)
  assert.match(html, /Jerry \(Gerico\)/)
  assert.doesNotMatch(html, /@/, "no email, no address of mail")
  assert.equal(referenceUrlTransform(() => "")(uri), uri, "the markdown filter lets the scheme through")
  assert.equal(referenceKey(uri), referenceKey(`miadi-person:${id}`))
  assert.notEqual(referenceKey(uri), referenceKey("miadi-person:node:agent:1789786084482:np9i46"))
  assert.equal(viewFromAnswer(uri, { ok: true, artefact: { kind: "person", id: "node:agent:1:x", exists: true } }).kind, "unresolved", "an answer about someone else is not this person")
  const visitor = viewFromAnswer(uri, { ok: false, artefact: { kind: "person", id, exists: false } })
  assert.equal(visitor.kind, "unresolved")
  assert.match(renderReferenceHtml(visitor), /☺ person/)
  assert.equal(findTextReferences(`With ${uri}.`)[0].kind, "person")
})

test("a miadi-universe: chip names the universe, and says one thing for not open and not there (jgwill/Miadi#1264)", () => {
  const uri = "miadi-universe://harbour-test/lamps/1"
  const answer = { ok: true, artefact: { kind: "universe", id: "harbour-test/lamps/1", exists: true, title: "The first lamp", universe: "The Harbour", episode: { name: "2030-02-01-episode-001-the-first-lamp", number: 1 }, route: "/universes/harbour-test/lamps/1" } }
  const view = viewFromAnswer(uri, answer, { base: "https://front.example" })
  assert.deepEqual([view.kind, view.artefact, view.href, view.universe, view.episode], ["artefact", "universe", "https://front.example/universes/harbour-test/lamps/1", "The Harbour", "ep 001"])
  const html = renderReferenceHtml(view)
  assert.match(html, /mr-ref__badge">◎ ep 001<.*mr-ref__label">The first lamp · The Harbour</, "the universe's name is in the part that wraps")
  assert.equal(referenceUrlTransform(() => "")(uri), uri, "the markdown filter lets the scheme through")
  assert.equal(referenceKey(uri), referenceKey("miadi-universe:harbour-test/lamps/1"))
  assert.notEqual(referenceKey(uri), referenceKey("miadi-universe://harbour-test/1"), "the first episode of another series")
  // The resolver's "not open" and its "not there" differ in nothing a reader can see.
  const closed = viewFromAnswer(uri, { ok: false, artefact: { kind: "universe", id: "harbour-test/lamps/1", exists: false } })
  const nothing = viewFromAnswer(uri, null)
  assert.deepEqual(closed, nothing)
  assert.equal(closed.kind, "unresolved")
  assert.match(renderReferenceHtml(closed), /nothing open to you here/)
  assert.doesNotMatch(renderReferenceHtml(closed), /Harbour|<a /)
})
