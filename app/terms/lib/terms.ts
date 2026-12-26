/**
 * The shape of the terms draft (docs/terms/terms.json) and what the page reads from it.
 * Pure and import-free, so the test compiles it alone. Ref: jgwill/Miadi#1026.
 */

export type Lang = "en" | "fr"
export type Words = Record<Lang, string>

export interface Passage {
  id: string
  date: string
  how: Words
  where: Words
  /** His words, kept as he said them, in the language he said them in. */
  quote: string
  href?: string
  note?: Words
}

export interface Clause {
  id: string
  /** `his_words`: the clause stands on excerpts of recorded passages. `proposed`: no words of his stand behind it. */
  basis: "his_words" | "proposed"
  quotes?: { passage: string; excerpt: string }[]
  text: Words
  /** What the platform does about this clause now, and whether that is built. */
  today?: Words & { state: "built" | "not_built" }
  /** What is not decided. */
  open?: Words
}

export interface Section {
  id: string
  title: Words
  clauses: Clause[]
}

export interface Terms {
  status: string
  in_force: boolean
  version: string
  date: string
  issue: string
  /** Where the draft is discussed. */
  issue_href?: string
  shown_to: string[]
  title: Words
  mark: Words
  labels: Record<string, Words>
  preamble: Record<Lang, string[]>
  /** Creative work follows the text a ceremony's people accept (docs/agreements/shared-creation), not these clauses. */
  creative_work: { title: Words; text: Words; lawyer: Words }
  passages: Passage[]
  sections: Section[]
  left_out: { title: Words; items: Words[] }
}

/** The language a `?lang=` value asks for. English unless it says French. */
export function languageOf(value: string | string[] | undefined): Lang {
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === "string" && first.trim().toLowerCase().startsWith("fr") ? "fr" : "en"
}

export function otherLanguage(lang: Lang): Lang {
  return lang === "fr" ? "en" : "fr"
}

/** The page's own address in one language. English is the plain address. */
export function termsHref(lang: Lang): string {
  return lang === "fr" ? "/terms?lang=fr" : "/terms"
}

export function countClauses(terms: Pick<Terms, "sections">): { clauses: number; his: number; proposed: number } {
  const clauses = terms.sections.flatMap((section) => section.clauses)
  const his = clauses.filter((clause) => clause.basis === "his_words").length
  return { clauses: clauses.length, his, proposed: clauses.length - his }
}

/** The sentence that counts the clauses, in one language. */
export function countSentence(terms: Pick<Terms, "sections" | "labels">, lang: Lang): string {
  const count = countClauses(terms)
  return terms.labels.count[lang].replace(/\{(clauses|his|proposed)\}/g, (_, key: "clauses" | "his" | "proposed") => String(count[key]))
}

/**
 * How a source link is named: an issue on GitHub by its `owner/repo#n` reference, anything
 * else by its host and path.
 */
export function sourceLabel(href: string): string {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return href
  }
  const issue = url.hostname === "github.com" ? url.pathname.match(/^\/([^/]+)\/([^/]+)\/issues\/(\d+)\/?$/) : null
  if (issue) return `${issue[1]}/${issue[2]}#${issue[3]}`
  return `${url.hostname}${url.pathname}`
}

/** What a source link opens: a comment on an issue, an issue, or anything else. */
export function sourceKind(href: string): "comment" | "issue" | "link" {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return "link"
  }
  if (url.hostname !== "github.com" || !/^\/[^/]+\/[^/]+\/issues\/\d+\/?$/.test(url.pathname)) return "link"
  return url.hash.startsWith("#issuecomment-") ? "comment" : "issue"
}

/**
 * What a sentence names that is an address or an id: an issue (`owner/repo#n`), a path in a
 * repository (`…/AGENTS.md`, `.mia/notes.md`), a passage code (`P5`) or a comment code (`M5`).
 */
const ADDRESS = /([A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+#\d+|(?:\.?[A-Za-z0-9_][A-Za-z0-9_.-]*\/)+[A-Za-z0-9_.-]*[A-Za-z0-9_]\.[a-z]{2,4}|\b[PM]\d{1,2}\b)/
const WHOLE_ADDRESS = new RegExp(`^${ADDRESS.source}$`)

/** A sentence cut where it names an address or an id, so the page can draw each one in the type of addresses. */
export function withAddresses(text: string): { text: string; address: boolean }[] {
  return text
    .split(ADDRESS)
    .filter((part) => part !== undefined && part !== "")
    .map((part) => ({ text: part, address: WHOLE_ADDRESS.test(part) }))
}

/** A clause's excerpts, grouped by the passage they come from, in the order the clause gives them. */
export function excerptsByPassage(clause: Pick<Clause, "quotes">): { passage: string; excerpts: string[] }[] {
  const groups: { passage: string; excerpts: string[] }[] = []
  for (const quote of clause.quotes ?? []) {
    const group = groups.find((g) => g.passage === quote.passage)
    if (group) group.excerpts.push(quote.excerpt)
    else groups.push({ passage: quote.passage, excerpts: [quote.excerpt] })
  }
  return groups
}

/** The clauses that stand on a passage. */
export function clausesOn(terms: Pick<Terms, "sections">, passage: string): string[] {
  return terms.sections.flatMap((section) => section.clauses).filter((clause) => (clause.quotes ?? []).some((quote) => quote.passage === passage)).map((clause) => clause.id)
}
