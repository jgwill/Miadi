// Shape of the canonical terminology index. Entries keep the field names the
// protocol repo uses, since that is the vocabulary being taught.
export interface TerminologyEntry {
  [key: string]: unknown
  kind?: string
  short_definition?: string
  synonyms?: string
  context?: string
}

export interface TerminologySection {
  slug: string
  file: string
  title: string
  intro: string
  entries: TerminologyEntry[]
}

export interface LegacyTerm {
  previous: string
  dramatica: string
}

export interface TerminologyIndex {
  source_repo: string
  synced_at: string
  sections: TerminologySection[]
  legacy_terms: LegacyTerm[]
}
