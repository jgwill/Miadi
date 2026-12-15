/**
 * A screenwalk becomes a review of type screenwalk: the document, its digest, the page its template gives, the request
 * the factory sends and what the review service's answer means.
 *
 * Run: node --experimental-transform-types --test lib/screenwalk-review.test.ts
 *
 * Ref: jgwill/Miadi#1182
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { toScreenwalkRegistration, type ScreenwalkRegistration } from "../packages/episodic-memory-schema/src/screenwalk-registration.ts"
import { renderTemplate, templateName } from "./review-template.ts"
import {
  documentDigest,
  ownReviewRelation,
  publishOutcome,
  reviewReady,
  reviewToAdopt,
  screenwalkReviewDocument,
  screenwalkReviewRequest,
  visibilityOf,
} from "./screenwalk-review.ts"

const REVIEW = "367818bc-cc52-49c3-9ba0-4a1c99b62fbb"
const TEMPLATE = readFileSync(new URL("./review-templates/screenwalk.md", import.meta.url), "utf8")
const CTX = { pageUrl: "https://miadi.sanctuaireagentique.com/screenwalks/2612101406", episodeFolder: "2026-11-14-episode-257-shared-spark", episodeNumber: 257 }

function walk(extra: Record<string, unknown> = {}): ScreenwalkRegistration {
  const iggy = { kind: "person", name: "Iggy", id: "node:agent:1" }
  const record = toScreenwalkRegistration({
    schema: "miadi.screenwalk-registration/2",
    screenwalk: "2612101406",
    episode: CTX.episodeFolder,
    revision: 3,
    registered: { at: "2026-12-11T03:06:52.815Z", by: iggy },
    video: { url: "https://www.youtube.com/watch?v=t4Yo8-jUFwo", uploaded_title: "screenwalk-2612101406-SharedSpark", duration: "22:19", published_at: "2026-12-10" },
    rounds: [{ round: 1, at: "2026-12-11T03:06:52.815Z", by: iggy, submitted: true, state: "open", proposal: { title: "The Studio and the Witness", description: "The Studio and the Witness\n\nGuillaume's walk over Jerry's studio.\n\nA second paragraph." } }],
    knowledge: {
      transcript: { state: "absent", parts: [] },
      segments: [
        { start: "0:06:12", end: "0:12:45", label: "Technical integration", verification: "unverified", by: "Gemini, Q1" },
        { start: "0:00:04", end: "0:03:36", label: "The studio presents itself", verification: "verified", by: "Gemini, Q1", verified: { by: "Guillaume", at: "2026-12-12", against: "the transcript" } },
      ],
      aspects: [],
      sources: [],
      questions: [{ text: "How is relational prompting defined?", at: "0:14:39", verification: "unverified" }],
      prompts: [{ type: "segments", asks: "Segment the video", text_used: "described", ran: { model: "gemini" } }],
    },
    purposes: [
      { id: "follow-ups", purpose: "follow-up", label: "Follow-ups", by: "Iggy", at: "2026-12-11", segments: [
        { id: "fu-1", start: "0:10:12", end: "0:11:30", label: "Integrate MusicXML", verification: "unverified", routes: [], owner: { name: "Guillaume" } },
        { id: "fu-2", start: "0:12:16", end: "0:12:29", label: "Extend weaverbird", verification: "unverified", routes: [{ kind: "follow-up", ref: "jgwill/Miadi#1", by: "Guillaume", at: "2026-12-12" }] },
      ] },
      { id: "stated-purpose", purpose: "stated-purpose", label: "His purposes", by: "Iggy", at: "2026-12-11", segments: [
        { id: "sp-1", start: "0:13:35", end: "0:14:39", label: "Relational prompting", verification: "unverified", routes: [] },
      ] },
    ],
    relations: [{ id: `review-${REVIEW}`, kind: "correlates", target: `miadi-review://${REVIEW}`, by: "connector", at: "2026-12-03" }],
    ...extra,
  })
  assert.ok(record, "the fixture is a registration")
  return record!
}

test("the document is built from the registration, never from a model's reading of the video", () => {
  const doc = screenwalkReviewDocument(walk(), CTX)
  assert.equal(doc.schema, "miadi.screenwalk-review/1")
  assert.equal(doc.type, "screenwalk")
  assert.equal(doc.subject, "miadi-screenwalk:2612101406")
  assert.equal(doc.revision, 3)
  assert.equal(doc.title, "The Studio and the Witness")
  assert.equal(doc.summary, "Guillaume's walk over Jerry's studio.", "the title line of the description is not repeated")
  assert.deepEqual(doc.in_order.map((s) => s.when), ["0:00:04–0:03:36", "0:06:12–0:12:45"], "what it showed, in the order of the video")
  assert.deepEqual(doc.for_what.map((s) => s.label), ["Relational prompting"])
  assert.deepEqual(doc.open_items.map((s) => s.label), ["Integrate MusicXML"], "a routed item is not open")
  assert.deepEqual(doc.decided, ["Sent on: Extend weaverbird, set as a follow-up (jgwill/Miadi#1)."])
  assert.equal(doc.counts.checked, 1)
  assert.match(doc.next_act.text, /^\d+ items? waits? for a decision on where/, "the next act is the work the walk revealed, not the naming")
  assert.equal(doc.video.video_id, "t4Yo8-jUFwo")
  assert.equal(doc.episode.address, "miadi-chronicle://257")
})

test("the review's own relation is left out, so relating to it does not change what a reader sees", () => {
  const before = walk({ relations: [] })
  const after = walk()
  const a = screenwalkReviewDocument(before, { ...CTX, reviewId: REVIEW })
  const b = screenwalkReviewDocument(after, { ...CTX, reviewId: REVIEW })
  assert.equal(b.relations.length, 0)
  assert.equal(documentDigest(a), documentDigest(b))
  assert.equal(documentDigest(screenwalkReviewDocument(walk({ revision: 9 }), CTX)), documentDigest(screenwalkReviewDocument(walk(), CTX)), "the revision alone does not change the digest")
  assert.notEqual(documentDigest(screenwalkReviewDocument(walk({ revision: 9, coverage: { level: "thin", by: "Iggy", at: "2026-12-11" } }), CTX)), documentDigest(screenwalkReviewDocument(walk(), CTX)))
})

test("the template gives a page with the five parts, readable without the video, colour or a click", () => {
  assert.deepEqual(templateName(TEMPLATE), { type: "screenwalk", version: 2 })
  const page = renderTemplate(TEMPLATE, screenwalkReviewDocument(walk(), CTX))
  for (const heading of ["## What it was for", "## What it showed, in order", "## What was decided", "## What stays open", "## The next act"]) assert.ok(page.includes(heading), heading)
  assert.ok(page.startsWith("# The Studio and the Witness\n"))
  assert.ok(page.includes("- 0:00:04–0:03:36. The studio presents itself"))
  assert.ok(page.includes("- 0:10:12–0:11:30. Integrate MusicXML (Guillaume)"))
  assert.ok(page.includes("https://miadi.sanctuaireagentique.com/screenwalks/2612101406"))
  assert.ok(!page.includes("{{"), "every tag is filled")
  assert.ok(!/\n{3,}/.test(page), "no run of blank lines")
  assert.ok(!page.includes("|"), "no table")
  assert.equal(renderTemplate(TEMPLATE, screenwalkReviewDocument(walk({ revision: 9 }), CTX)), page, "the page names no revision, so a write that changes nothing a reader sees changes no page")
})

test("the renderer: lists, sections, inverted sections, dotted names, comments, and a tag alone on its line", () => {
  const t = "{{! review template: x, version 2 }}\n# {{a.b}}\n{{#items}}\n- {{.}}\n{{/items}}\n{{^none}}\nnone\n{{/none}}\n{{#flag}}yes{{/flag}}\n"
  assert.equal(renderTemplate(t, { a: { b: "T" }, items: ["one", "two"], none: [], flag: true }), "# T\n- one\n- two\nnone\nyes\n")
  assert.throws(() => renderTemplate("{{#open}}x", {}), /never closes/)
  assert.throws(() => renderTemplate("x{{/open}}", {}), /did not open/)
})

test("the request: the typed door, the filled page, the digest, and the review to adopt", () => {
  const req = screenwalkReviewRequest({ record: walk(), ctx: CTX, visibility: "link", template: TEMPLATE })
  assert.equal(req.method, "PUT")
  assert.equal(req.path, "/api/reviews/typed/screenwalk/2612101406")
  assert.equal(req.body.subject_revision, 3)
  assert.equal(req.body.adopt, REVIEW, "the review the registration already relates to is adopted, not duplicated")
  assert.equal(req.body.data_sha256, documentDigest(req.body.data))
  assert.deepEqual(req.body.template, { type: "screenwalk", version: 2 })
  assert.equal(req.body.edit_url, CTX.pageUrl)
  assert.ok(req.body.markdown.includes("## The next act"))
  assert.equal(screenwalkReviewRequest({ record: walk({ relations: [] }), ctx: CTX, visibility: "private", template: TEMPLATE }).body.adopt, undefined)
  assert.throws(() => screenwalkReviewRequest({ record: walk(), ctx: CTX, visibility: "link", template: "# no name" }), /first line/)
})

test("visibility: the registration's own decision, else the host's default, else link", () => {
  assert.equal(visibilityOf(walk(), undefined), "link")
  assert.equal(visibilityOf(walk(), "private"), "private")
  assert.equal(visibilityOf(walk({ extensions: { visibility: { state: "private" } } }), "link"), "private")
  assert.equal(visibilityOf(walk({ extensions: { visibility: { state: "link" } } }), undefined), "link")
})

test("what the review service's answer means", () => {
  assert.deepEqual(publishOutcome(201, { id: REVIEW.toUpperCase(), outcome: "created", url: "https://r/review/x", version: 1 }), { state: "created", status: 201, review_id: REVIEW, url: "https://r/review/x", version: 1 })
  assert.equal(publishOutcome(200, { id: REVIEW, outcome: "adopted" }).state, "adopted")
  assert.equal(publishOutcome(200, { id: REVIEW, outcome: "unchanged" }).state, "unchanged")
  assert.equal(publishOutcome(200, { id: REVIEW }).state, "updated")
  assert.equal(publishOutcome(404, { error: "Not found" }).state, "service_not_ready", "the typed door is not deployed yet")
  assert.equal(publishOutcome(401, { error: "Invalid token." }).state, "refused")
  assert.equal(publishOutcome(500, null).state, "failed")
  assert.equal(publishOutcome(null, "fetch failed").state, "unreachable")
})

test("the registration is related to its review once", () => {
  const relation = ownReviewRelation(walk({ relations: [] }), REVIEW.toUpperCase(), "2026-12-14T20:00:00Z")
  assert.deepEqual(relation, { id: `review-${REVIEW}`, kind: "correlates", target: `miadi-review://${REVIEW}`, label: "Its screenwalk review", by: "Miadi Factory", at: "2026-12-14T20:00:00Z" })
  assert.equal(ownReviewRelation(walk(), REVIEW, "2026-12-14T20:00:00Z"), null, "already held")
  assert.equal(reviewToAdopt(walk()), REVIEW)
})

test("the first review waits until the registration is submitted for review; approval is not needed", () => {
  const draft = walk({ rounds: [{ round: 1, at: "2026-12-11T03:06:52.815Z", by: { kind: "person", name: "Iggy" }, submitted: false, state: "open", proposal: { title: "The Studio and the Witness" } }] })
  assert.equal(draft.status, "proposed")
  assert.equal(reviewReady(draft), false, "the agent is still writing it")
  assert.equal(walk().status, "needs_review")
  assert.equal(reviewReady(walk()), true, "submitted: its review is written now")
  for (const status of ["approved", "approved_with_changes"] as const) assert.equal(reviewReady({ status }), true)
  assert.equal(reviewReady({ status: "rejected" }), false)
})

test("only the walk's own review is adopted, never a review the walk relates to otherwise", () => {
  const other = "0f6c1a52-7c1e-4a8e-9a3b-5d2e8f1c0a11"
  assert.equal(reviewToAdopt(walk({ relations: [{ id: "discussed-review", kind: "reviews", target: `miadi-review://${other}`, by: "Iggy", at: "2026-12-11" }] })), null)
  assert.equal(reviewToAdopt(walk({ relations: [{ id: "discussed-review", kind: "reviews", target: `miadi-review://${other}`, by: "Iggy", at: "2026-12-11" }, { id: `review-${REVIEW}`, kind: "correlates", target: `miadi-review://${REVIEW}`, by: "Miadi Factory", at: "2026-12-14" }] })), REVIEW)
})
