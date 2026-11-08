// Scholarly works at the Author's Desk (Episode 560 PT4, academic writing).
//
// - resolveWork: a cited work checked against its registry, read only. A DOI
//   is asked of doi.org, which answers with the reference in APA (CSL, through
//   the DOI's own registration agency); an ISBN is asked of Open Library. A
//   work the registry does not know says so: that is how a reference written
//   from memory (the foundations ledger's own warning) is caught before it is
//   printed under a text. Answers are remembered while the server runs.
// - foundationSources: the references the foundations packets' source ledgers
//   hold, each with the identifier a card can cite (doi: or isbn:) and the
//   ledger's own `verified` mark, unchanged. Ref: jgwill/Miadi#780.
import { load, JSON_SCHEMA } from "js-yaml"
import { parseWorkIdentifier } from "@miadi/authors-desk"
import { listFoundations, readFoundationFile } from "@miadi/foundations"

export type WorkLanguage = "fr" | "en"

export interface ResolvedWork {
  address: string
  /** Where the reference was checked; null when it could not be. */
  registry: "doi.org" | "Open Library" | null
  found: boolean
  /** The reference in APA style, as the registry gave it or as built from its record. */
  reference: string | null
  /** Where a reader opens the work. */
  href: string
  note?: string
}

const remembered = new Map<string, ResolvedWork>()
const TIMEOUT_MS = 8000

function hrefOf(scheme: "doi" | "isbn", id: string): string {
  return scheme === "doi" ? `https://doi.org/${id}` : `https://openlibrary.org/isbn/${id}`
}

/** "Shawn Wilson" → "Wilson, S."; a name already written "Wilson, Shawn" keeps its order. */
function apaName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.includes(",")) {
    const [last, first = ""] = trimmed.split(",", 2)
    return `${last!.trim()}, ${first.trim().split(/\s+/).filter(Boolean).map((p) => `${p[0]}.`).join(" ")}`.trim()
  }
  const parts = trimmed.split(/\s+/)
  const last = parts.pop() ?? trimmed
  return parts.length ? `${last}, ${parts.map((p) => `${p[0]}.`).join(" ")}` : last
}

function apaAuthors(names: string[]): string {
  const apa = names.map(apaName)
  if (apa.length <= 1) return apa[0] ?? ""
  if (apa.length === 2) return `${apa[0]}, & ${apa[1]}`
  return `${apa.slice(0, -1).join(", ")}, & ${apa.at(-1)}`
}

async function fromDoi(id: string, language: WorkLanguage): Promise<ResolvedWork> {
  const address = `doi:${id}`
  const response = await fetch(`https://doi.org/${encodeURI(id)}`, {
    headers: { accept: `text/x-bibliography; style=apa; locale=${language === "fr" ? "fr-CA" : "en-US"}` },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (response.status === 404) return { address, registry: "doi.org", found: false, reference: null, href: hrefOf("doi", id), note: "doi.org does not know this DOI." }
  const text = (await response.text()).trim()
  if (!response.ok || !text || /^<!doctype|^<html/i.test(text)) {
    return { address, registry: "doi.org", found: response.ok, reference: null, href: hrefOf("doi", id), note: `doi.org answered ${response.status} without a reference.` }
  }
  return { address, registry: "doi.org", found: true, reference: text, href: hrefOf("doi", id) }
}

interface OpenLibraryDoc {
  title?: string
  subtitle?: string
  author_name?: string[]
  first_publish_year?: number
  publisher?: string[]
}

function apaBook(doc: OpenLibraryDoc): string {
  const title = [doc.title, doc.subtitle].filter(Boolean).join(": ")
  const who = doc.author_name?.length ? apaAuthors(doc.author_name.slice(0, 6)) : ""
  const year = doc.first_publish_year ? String(doc.first_publish_year) : "s.d."
  const publisher = doc.publisher?.[0]?.replace(/\.+$/, "")
  return [who ? `${who} (${year}).` : `(${year}).`, title ? `*${title}*.` : "", publisher ? `${publisher}.` : ""].filter(Boolean).join(" ")
}

/**
 * An ISBN asked of Open Library's search, which answers with every work it holds under that
 * ISBN. Its records are not always clean: 9781552662816 is held under Wilson's Research Is
 * Ceremony and under Diab's Guantánamo North (both Fernwood, 2008). One work is the
 * reference; several are said, unless `by` (an author's name the citer expects) picks one.
 */
async function fromIsbn(id: string, by: string | null): Promise<ResolvedWork> {
  const address = `isbn:${id}`
  const fields = "title,subtitle,author_name,first_publish_year,publisher"
  const response = await fetch(`https://openlibrary.org/search.json?isbn=${id}&fields=${fields}&limit=5`, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) return { address, registry: "Open Library", found: false, reference: null, href: hrefOf("isbn", id), note: `Open Library answered ${response.status}.` }
  const docs = ((await response.json()) as { docs?: OpenLibraryDoc[] }).docs ?? []
  if (docs.length === 0) return { address, registry: "Open Library", found: false, reference: null, href: hrefOf("isbn", id), note: "Open Library does not know this ISBN." }
  const wanted = by?.toLowerCase().split(/[\s,;.]+/).filter((w) => w.length > 2) ?? []
  const picked = docs.length === 1 ? docs : wanted.length ? docs.filter((d) => (d.author_name ?? []).some((n) => wanted.some((w) => n.toLowerCase().includes(w)))) : []
  if (picked.length === 1) {
    return { address, registry: "Open Library", found: true, reference: apaBook(picked[0]!), href: hrefOf("isbn", id), note: docs.length > 1 ? `Open Library holds ${docs.length} works under this ISBN; this is the one by the expected author.` : "Built from Open Library's record; check the edition." }
  }
  return {
    address,
    registry: "Open Library",
    found: true,
    reference: null,
    href: hrefOf("isbn", id),
    note: `Open Library holds ${docs.length} works under this ISBN: ${docs.map(apaBook).join("; ")}. Check the book's copyright page.`,
  }
}

export async function resolveWork(address: string, language: WorkLanguage, by: string | null = null): Promise<ResolvedWork | null> {
  const parsed = parseWorkIdentifier(address)
  if (!parsed?.work) return null
  const key = `${language}|${parsed.canonical}|${by ?? ""}`
  const known = remembered.get(key)
  if (known) return known
  let resolved: ResolvedWork
  try {
    resolved = parsed.work.scheme === "doi" ? await fromDoi(parsed.work.id, language) : await fromIsbn(parsed.work.id, by)
  } catch (error) {
    // A registry that does not answer leaves the work unchecked, and says so; nothing is remembered.
    return { address: parsed.canonical, registry: null, found: false, reference: null, href: hrefOf(parsed.work.scheme, parsed.work.id), note: `The registry did not answer (${(error as Error).name}).` }
  }
  if (remembered.size > 2000) remembered.delete(remembered.keys().next().value!)
  remembered.set(key, resolved)
  return resolved
}

export interface FoundationSource {
  foundation: string
  id: string
  title: string
  authors: string
  year: string | null
  /** `doi:…` or `isbn:…`, the address a card cites; null when the ledger gives neither. */
  address: string | null
  supports: string | null
  /** The ledger's own mark, as written; null when it says nothing. */
  ledgerVerified: boolean | null
}

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v)
const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "")

function addressOf(entry: Rec): string | null {
  const doi = /10\.\d{4,9}\/\S+/.exec([entry.doi, entry.identifier, entry.url].map(text).join(" "))?.[0]?.replace(/[.,;)]+$/, "")
  if (doi) return parseWorkIdentifier(`doi:${doi}`)?.canonical ?? null
  const isbn = [entry.isbn, entry.identifier].map(text).find((s) => /\d/.test(s) && (/isbn/i.test(s) || /^[\d-Xx ]{10,17}$/.test(s)))
  if (isbn) return parseWorkIdentifier(`isbn:${isbn.replace(/isbn(-1[03])?:?/i, "").replace(/\s/g, "")}`)?.canonical ?? null
  return null
}

let cachedSources: FoundationSource[] | null = null

/** Every reference the foundations' source ledgers hold, read once per server. */
export function foundationSources(): FoundationSource[] {
  if (cachedSources) return cachedSources
  const out: FoundationSource[] = []
  for (const foundation of listFoundations()) {
    if (!foundation.hasLedger) continue
    let ledger: unknown
    try {
      ledger = load(readFoundationFile(foundation.slug, "source-ledger.yaml"), { schema: JSON_SCHEMA })
    } catch {
      continue
    }
    const walk = (node: unknown) => {
      if (Array.isArray(node)) return node.forEach(walk)
      if (!isRec(node)) return
      const title = text(node.title)
      const authors = Array.isArray(node.authors) ? node.authors.map(text).join("; ") : text(node.author ?? node.authors)
      if (title && authors) {
        out.push({
          foundation: foundation.slug,
          id: text(node.id) || title.slice(0, 40),
          title,
          authors,
          year: text(node.year) || null,
          address: addressOf(node),
          supports: text(node.supports ?? node.relevance ?? node.why) || null,
          ledgerVerified: typeof node.verified === "boolean" ? node.verified : null,
        })
        return
      }
      Object.values(node).forEach(walk)
    }
    walk(ledger)
  }
  cachedSources = out
  return out
}
