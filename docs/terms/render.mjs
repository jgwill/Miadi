#!/usr/bin/env node
/**
 * The terms of use, as two files a person can read: terms.en.md and terms.fr.md.
 *
 * `terms.json` is the one source. Each clause there is either Guillaume's words, with an
 * excerpt of a recorded passage, or marked proposed. This renders it once per language, so
 * the two files and the page at /terms (app/terms) never say different things.
 *
 *   node docs/terms/render.mjs           writes both files
 *   node docs/terms/render.mjs --check   exits 1 when a file differs from the source
 *
 * Ref: jgwill/Miadi#1026
 */

import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

export const LANGUAGES = ["en", "fr"]

/** How many clauses the draft holds, and how many stand on his words. */
export function countClauses(terms) {
  const clauses = terms.sections.flatMap((section) => section.clauses)
  const his = clauses.filter((clause) => clause.basis === "his_words").length
  return { clauses: clauses.length, his, proposed: clauses.length - his }
}

/** The sentence that counts the clauses, in one language. */
export function countSentence(terms, lang) {
  const count = countClauses(terms)
  return terms.labels.count[lang].replace(/\{(clauses|his|proposed)\}/g, (_, key) => String(count[key]))
}

const quoted = (text) => text.split("\n").map((line) => `> ${line}`).join("\n")

/** The whole draft in one language, as Markdown. */
export function renderTerms(terms, lang) {
  const L = terms.labels
  const passages = new Map(terms.passages.map((passage) => [passage.id, passage]))
  // French puts a space before a colon.
  const colon = lang === "fr" ? " :" : ":"
  const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1)
  const out = []
  out.push(`# ${terms.title[lang]}`, "")
  out.push(`**${terms.mark[lang]}.** ${capital(L.version[lang])} ${terms.version}, ${terms.date}. ${terms.issue}.`, "")
  out.push(L.rendered[lang], "")
  for (const paragraph of terms.preamble[lang]) out.push(paragraph, "")
  out.push(countSentence(terms, lang), "")

  // Creative work follows the text a ceremony's people accept (docs/agreements/shared-creation, jgwill/Miadi#1440).
  out.push(`## ${terms.creative_work.title[lang]}`, "", terms.creative_work.text[lang], "", terms.creative_work.lawyer[lang], "")

  for (const section of terms.sections) {
    out.push(`## ${section.id}. ${section.title[lang]}`, "")
    for (const clause of section.clauses) {
      out.push(`### ${clause.id}`, "", clause.text[lang], "")
      if (clause.basis === "his_words") {
        for (const quote of clause.quotes) {
          const passage = passages.get(quote.passage)
          out.push(`*${L.his_words[lang]} (${passage.id}, ${passage.date})${colon}*`, "", quoted(quote.excerpt), "")
        }
      } else {
        out.push(`*${L.proposed[lang]}.*`, "")
      }
      if (clause.today) out.push(`*${L.today[lang]}, ${L[clause.today.state][lang]}${colon}* ${clause.today[lang]}`, "")
      if (clause.open) out.push(`*${L.open[lang]}${colon}* ${clause.open[lang]}`, "")
    }
  }

  out.push(`## ${terms.left_out.title[lang]}`, "")
  for (const item of terms.left_out.items) out.push(`- ${item[lang]}`)
  out.push("")

  out.push(`## ${L.passages[lang]}`, "", L.passages_note[lang], "")
  for (const passage of terms.passages) {
    out.push(`### ${passage.id}. ${passage.date}, ${passage.how[lang]}`, "", quoted(passage.quote), "", passage.where[lang], "")
    if (passage.href) out.push(`<${passage.href}>`, "")
    if (passage.note) out.push(passage.note[lang], "")
  }
  return `${out.join("\n").trimEnd()}\n`
}

const here = dirname(fileURLToPath(import.meta.url))
export const sourcePath = join(here, "terms.json")
export const renderedPath = (lang) => join(here, `terms.${lang}.md`)
export const readTerms = () => JSON.parse(readFileSync(sourcePath, "utf8"))

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const terms = readTerms()
  const check = process.argv.includes("--check")
  let differs = 0
  for (const lang of LANGUAGES) {
    const text = renderTerms(terms, lang)
    if (!check) {
      writeFileSync(renderedPath(lang), text)
      console.log(`wrote terms.${lang}.md (${text.length} characters)`)
      continue
    }
    let onDisk = null
    try {
      onDisk = readFileSync(renderedPath(lang), "utf8")
    } catch {}
    if (onDisk !== text) {
      differs += 1
      console.error(`terms.${lang}.md differs from terms.json: run node docs/terms/render.mjs`)
    } else console.log(`terms.${lang}.md matches terms.json`)
  }
  if (differs) process.exit(1)
}
