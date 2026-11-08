// `@miadi/ncp-story-studio/terminology` — the canonical NCP vocabulary as data,
// so the teaching surface renders from the protocol's own definitions.
export * from './types.js'
export { TERMINOLOGY } from './generated.js'

import { TERMINOLOGY } from './generated.js'
import type { LegacyTerm, TerminologyEntry, TerminologySection } from './types.js'

export function sections(): TerminologySection[] {
  return TERMINOLOGY.sections
}

export function section(slug: string): TerminologySection | undefined {
  return TERMINOLOGY.sections.find((candidate) => candidate.slug === slug)
}

export function legacyTerms(): LegacyTerm[] {
  return TERMINOLOGY.legacy_terms
}

/** The canonical term a legacy label maps to, if any. */
export function canonicalTerm(previous: string): string | undefined {
  const needle = previous.trim().toLowerCase()
  return TERMINOLOGY.legacy_terms.find((term) => term.previous.toLowerCase() === needle)?.dramatica
}

function entryName(entry: TerminologyEntry): string {
  for (const key of ['narrative_function', 'appreciation', 'dynamic', 'vector', 'name', 'term']) {
    const value = entry[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return ''
}

export interface TerminologyHit {
  section: TerminologySection
  entry: TerminologyEntry
  name: string
}

/** Case-insensitive lookup of a term across every section. */
export function lookup(term: string): TerminologyHit[] {
  const needle = term.trim().toLowerCase()
  if (needle.length === 0) return []
  const hits: TerminologyHit[] = []
  for (const candidate of TERMINOLOGY.sections) {
    for (const entry of candidate.entries) {
      const name = entryName(entry)
      if (name.toLowerCase() === needle || name.toLowerCase().replace(/\s+/g, '_') === needle) {
        hits.push({ section: candidate, entry, name })
      }
    }
  }
  return hits
}

/** Substring search over names, definitions, and synonyms. */
export function search(query: string, limit = 40): TerminologyHit[] {
  const needle = query.trim().toLowerCase()
  if (needle.length === 0) return []
  const hits: TerminologyHit[] = []
  for (const candidate of TERMINOLOGY.sections) {
    for (const entry of candidate.entries) {
      const name = entryName(entry)
      const haystack = [name, entry.short_definition, entry.synonyms, entry.context]
        .filter((value): value is string => typeof value === 'string')
        .join(' ')
        .toLowerCase()
      if (haystack.includes(needle)) {
        hits.push({ section: candidate, entry, name })
        if (hits.length >= limit) return hits
      }
    }
  }
  return hits
}

/** A definition for a `narrative_function` value stored on a beat or storypoint. */
export function defineNarrativeFunction(value: string): TerminologyEntry | undefined {
  const humanized = value.replace(/_/g, ' ')
  return lookup(humanized)[0]?.entry ?? lookup(value)[0]?.entry
}
