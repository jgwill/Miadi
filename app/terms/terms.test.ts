/**
 * The draft of the terms of use: who opens it, where each clause comes from, and that the
 * two Markdown files say what the source says.
 *
 * Run:
 *   node --experimental-strip-types --test app/terms/terms.test.ts
 *
 * Ref: jgwill/Miadi#1026
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { seesTerms } from "./lib/access.ts"
import { clausesOn, countClauses, countSentence, excerptsByPassage, languageOf, otherLanguage, sourceKind, sourceLabel, termsHref, withAddresses, type Terms } from "./lib/terms.ts"
import * as render from "../../docs/terms/render.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const terms = JSON.parse(readFileSync(join(root, "docs/terms/terms.json"), "utf8")) as Terms
const clauses = terms.sections.flatMap((section) => section.clauses)
const LANGS = ["en", "fr"] as const

test("only a person the record names opens the draft", () => {
  const [named] = terms.shown_to
  assert.equal(seesTerms(terms.shown_to, { person: { id: named } }), true)
  assert.equal(seesTerms(terms.shown_to, null), false)
  assert.equal(seesTerms(terms.shown_to, undefined), false)
  assert.equal(seesTerms(terms.shown_to, { person: { id: "node:human:1:someone-else" } }), false)
  // A shared token is software, even when its id were listed.
  assert.equal(seesTerms(["system:writer"], { person: { id: "system:writer" }, system: "writer" }), false)
  assert.equal(seesTerms(terms.shown_to, { person: { id: "system:reader" }, system: "reader" }), false)
  // A record that names nobody opens for nobody.
  assert.equal(seesTerms([], { person: { id: named } }), false)
})

test("the record is a draft, not in force, shown to one person", () => {
  assert.equal(terms.status, "draft")
  assert.equal(terms.in_force, false)
  assert.equal(terms.shown_to.length, 1)
  assert.match(terms.mark.en, /not in force/i)
  assert.match(terms.mark.fr, /pas en vigueur/i)
})

test("every clause is his words with an excerpt of a recorded passage, or marked proposed", () => {
  const passages = new Map(terms.passages.map((passage) => [passage.id, passage]))
  assert.equal(passages.size, terms.passages.length, "passage ids are unique")
  assert.equal(new Set(clauses.map((clause) => clause.id)).size, clauses.length, "clause ids are unique")
  for (const clause of clauses) {
    assert.ok(clause.basis === "his_words" || clause.basis === "proposed", `${clause.id} has a basis`)
    if (clause.basis === "proposed") {
      assert.equal(clause.quotes, undefined, `${clause.id} is proposed and quotes nothing`)
      continue
    }
    assert.ok(clause.quotes && clause.quotes.length > 0, `${clause.id} stands on at least one excerpt`)
    for (const quote of clause.quotes) {
      const passage = passages.get(quote.passage)
      assert.ok(passage, `${clause.id} names a recorded passage (${quote.passage})`)
      assert.ok(quote.excerpt.trim().length >= 20, `${clause.id} quotes more than a few words`)
      assert.ok(passage.quote.includes(quote.excerpt), `${clause.id}: the excerpt is in ${quote.passage} word for word`)
    }
  }
})

test("every passage says when and where it was said", () => {
  for (const passage of terms.passages) {
    assert.match(passage.date, /^\d{4}-\d{2}-\d{2}$/, `${passage.id} has a date`)
    assert.ok(passage.quote.trim().length > 0, `${passage.id} has words`)
    for (const lang of LANGS) {
      assert.ok(passage.how[lang]?.trim(), `${passage.id} how, ${lang}`)
      assert.ok(passage.where[lang]?.trim(), `${passage.id} where, ${lang}`)
    }
    if (passage.href) assert.match(passage.href, /^https:\/\//, `${passage.id} links over https`)
  }
})

test("everything a reader sees exists in English and in French", () => {
  const both = (words: Record<string, string> | undefined, what: string) => {
    for (const lang of LANGS) assert.ok(words?.[lang]?.trim(), `${what}, ${lang}`)
  }
  both(terms.title, "title")
  both(terms.mark, "mark")
  for (const [key, words] of Object.entries(terms.labels)) both(words, `label ${key}`)
  for (const lang of LANGS) assert.ok(terms.preamble[lang].length > 0, `preamble, ${lang}`)
  assert.equal(terms.preamble.en.length, terms.preamble.fr.length, "the preamble has the same paragraphs in both")
  for (const section of terms.sections) both(section.title, `section ${section.id}`)
  for (const clause of clauses) {
    both(clause.text, `clause ${clause.id}`)
    if (clause.today) {
      both(clause.today, `clause ${clause.id} today`)
      assert.ok(clause.today.state === "built" || clause.today.state === "not_built", `clause ${clause.id} says whether it is built`)
    }
    if (clause.open) both(clause.open, `clause ${clause.id} open`)
  }
  both(terms.creative_work.title, "creative work")
  both(terms.creative_work.text, "creative work, its sentence")
  both(terms.creative_work.lawyer, "creative work, the lawyer")
  both(terms.left_out.title, "left out")
  terms.left_out.items.forEach((item, index) => both(item, `left out ${index + 1}`))
})

test("the two Markdown files say what the source says", () => {
  for (const lang of LANGS) {
    const onDisk = readFileSync(join(root, `docs/terms/terms.${lang}.md`), "utf8")
    assert.equal(onDisk, render.renderTerms(terms, lang), `terms.${lang}.md is rendered from terms.json: run node docs/terms/render.mjs`)
    assert.ok(onDisk.includes(terms.mark[lang]), `terms.${lang}.md carries the mark`)
  }
})

test("creative work points to the text a ceremony's people accept, by the title that text has now", () => {
  const agreement = JSON.parse(readFileSync(join(root, "docs/agreements/shared-creation/1.json"), "utf8")) as { title: Record<string, string> }
  for (const lang of LANGS) {
    assert.ok(terms.creative_work.text[lang].includes(agreement.title[lang]), `the title of the text, ${lang}`)
    assert.ok(readFileSync(join(root, `docs/terms/terms.${lang}.md`), "utf8").includes(terms.creative_work.text[lang]), `terms.${lang}.md says it`)
  }
  assert.equal(terms.in_force, false, "the other clauses stay a draft")
})

test("the page and the files count the clauses alike", () => {
  const count = countClauses(terms)
  assert.deepEqual(count, render.countClauses(terms))
  assert.equal(count.his + count.proposed, count.clauses)
  assert.ok(count.his > 0 && count.proposed > 0)
  for (const lang of LANGS) {
    assert.equal(countSentence(terms, lang), render.countSentence(terms, lang))
    assert.doesNotMatch(countSentence(terms, lang), /[{}]/)
  }
})

test("the language comes from ?lang=, and English is the plain address", () => {
  assert.equal(languageOf(undefined), "en")
  assert.equal(languageOf("en"), "en")
  assert.equal(languageOf("fr"), "fr")
  assert.equal(languageOf("FR-ca"), "fr")
  assert.equal(languageOf(["fr", "en"]), "fr")
  assert.equal(languageOf("de"), "en")
  assert.equal(languageOf(""), "en")
  assert.equal(termsHref("en"), "/terms")
  assert.equal(termsHref("fr"), "/terms?lang=fr")
  assert.equal(otherLanguage("en"), "fr")
  assert.equal(otherLanguage("fr"), "en")
})

test("a source link is named by its issue reference", () => {
  assert.equal(sourceLabel("https://github.com/jgwill/Miadi/issues/962#issuecomment-6712077485"), "jgwill/Miadi#962")
  assert.equal(sourceLabel("https://github.com/jgwill/Miadi/issues/962"), "jgwill/Miadi#962")
  assert.equal(sourceLabel("https://example.org/a/b"), "example.org/a/b")
  assert.equal(sourceLabel("not a url"), "not a url")
})

test("no menu links to the draft", () => {
  const siteMap = readFileSync(join(root, "lib/nav/site-map.ts"), "utf8")
  assert.doesNotMatch(siteMap, /["'`]\/terms\b/, "lib/nav/site-map.ts does not name /terms")
})

test("an issue named in a sentence is cut out as an address", () => {
  assert.deepEqual(withAddresses("Built (jgwill/Miadi#1023)."), [
    { text: "Built (", address: false },
    { text: "jgwill/Miadi#1023", address: true },
    { text: ").", address: false },
  ])
  assert.deepEqual(withAddresses("jgwill/Miadi#962, jgwill/Miadi#925").filter((part) => part.address).map((part) => part.text), ["jgwill/Miadi#962", "jgwill/Miadi#925"])
  assert.deepEqual(withAddresses("No issue here."), [{ text: "No issue here.", address: false }])
  assert.equal(withAddresses("a b#c and x/y#12z").map((part) => part.text).join(""), "a b#c and x/y#12z")
})

test("a path, a passage code and a comment code are addresses too, and nothing else is", () => {
  const named = (text: string) => withAddresses(text).filter((part) => part.address).map((part) => part.text)
  assert.deepEqual(named("Kept in the same chronicle folder as P5, .mia/guillaume-comments-261114.md (M5)."), ["P5", ".mia/guillaume-comments-261114.md", "M5"])
  assert.deepEqual(named("in the chronicle under _staging_for_new_episodes/consent-261107/AGENTS.md."), ["_staging_for_new_episodes/consent-261107/AGENTS.md"])
  assert.deepEqual(named("Episode 548 left its name to Guillaume at 10:27 EST. PM and P are words."), [])
  // Every sentence the page draws comes back whole.
  for (const passage of terms.passages) for (const lang of LANGS) assert.equal(withAddresses(passage.where[lang]).map((part) => part.text).join(""), passage.where[lang])
})

test("a source row says whether it opens a comment or an issue", () => {
  assert.equal(sourceKind("https://github.com/jgwill/Miadi/issues/962#issuecomment-6712077485"), "comment")
  assert.equal(sourceKind("https://github.com/jgwill/Miadi/issues/962"), "issue")
  assert.equal(sourceKind("https://example.org/a"), "link")
  assert.equal(sourceKind("not a url"), "link")
  for (const kind of ["comment", "issue", "link"]) for (const lang of LANGS) assert.ok(terms.labels[`kind_${kind}`]?.[lang], `kind ${kind}, ${lang}`)
  // One row per thing: no two passages open the same address.
  const hrefs = terms.passages.filter((passage) => passage.href).map((passage) => passage.href)
  assert.equal(new Set(hrefs).size, hrefs.length)
  assert.match(terms.issue_href ?? "", /^https:\/\/github\.com\/jgwill\/Miadi\/issues\/\d+$/)
  assert.equal(sourceLabel(terms.issue_href ?? ""), terms.issue)
})

test("a clause's excerpts are grouped by passage, and a passage knows its clauses", () => {
  assert.deepEqual(excerptsByPassage({ quotes: [{ passage: "P8", excerpt: "a" }, { passage: "P2", excerpt: "b" }, { passage: "P8", excerpt: "c" }] }), [
    { passage: "P8", excerpts: ["a", "c"] },
    { passage: "P2", excerpts: ["b"] },
  ])
  assert.deepEqual(excerptsByPassage({}), [])
  for (const clause of clauses) assert.equal(excerptsByPassage(clause).reduce((n, group) => n + group.excerpts.length, 0), clause.quotes?.length ?? 0, clause.id)
  const standing = terms.passages.flatMap((passage) => clausesOn(terms, passage.id))
  assert.deepEqual([...new Set(standing)].sort(), clauses.filter((clause) => clause.basis === "his_words").map((clause) => clause.id).sort())
  assert.deepEqual(clausesOn(terms, "P10"), [])
})
