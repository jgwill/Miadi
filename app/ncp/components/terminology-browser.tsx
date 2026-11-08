"use client"

import { useEffect, useState } from "react"

interface SectionSummary {
  slug: string
  title: string
  /** When absent, the intro arrives with the section's entries. */
  intro?: string
  count: number
}

interface Entry {
  name?: string
  section?: string
  kind?: string
  context?: string
  short_definition?: string
  synonyms?: string
  [key: string]: unknown
}

/**
 * Browse the vocabulary section by section, or search across all of it. The
 * entries arrive from `/api/ncp/terminology` rather than the page bundle: the
 * table is 255 entries and belongs on the server side of the wire.
 */
export function TerminologyBrowser({
  sections,
  legacyTerms,
}: {
  sections: SectionSummary[]
  /** Omitted inside the studio, where the table belongs to the standalone page. */
  legacyTerms?: { previous: string; dramatica: string }[]
}) {
  const [active, setActive] = useState<string>(sections[0]?.slug ?? "")
  const [entries, setEntries] = useState<Entry[]>([])
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fetchedIntro, setFetchedIntro] = useState<string | null>(null)

  useEffect(() => {
    const term = query.trim()
    let cancelled = false
    setBusy(true)
    setError(null)
    setFetchedIntro(null)
    const url =
      term.length >= 2
        ? `/api/ncp/terminology?q=${encodeURIComponent(term)}`
        : `/api/ncp/terminology?section=${encodeURIComponent(active)}`
    const timer = setTimeout(() => {
      void fetch(url)
        .then((response) => response.json())
        .then((payload: { hits?: Entry[]; entries?: Entry[]; error?: string; intro?: string }) => {
          if (cancelled) return
          if (payload.error) setError(payload.error)
          if (typeof payload.intro === "string") setFetchedIntro(payload.intro)
          setEntries(payload.hits ?? payload.entries ?? [])
        })
        .catch((cause) => {
          if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause))
        })
        .finally(() => {
          if (!cancelled) setBusy(false)
        })
    }, term.length >= 2 ? 200 : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [active, query])

  const searching = query.trim().length >= 2
  const section = sections.find((candidate) => candidate.slug === active)

  return (
    <div className="space-y-6">
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search every section — sense of self, story goal, holistic…"
        type="search"
        className="w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-200 outline-none focus:border-indigo-500 sm:text-sm"
      />

      {/* One sideways row on a phone, so the sections do not push the entries
          a screen down; wrapped where there is room. */}
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {sections.map((candidate) => (
          <button
            key={candidate.slug}
            type="button"
            onClick={() => {
              setQuery("")
              setActive(candidate.slug)
            }}
            className={`min-h-10 shrink-0 rounded border px-3 py-1.5 text-sm transition-colors sm:min-h-0 ${
              !searching && candidate.slug === active
                ? "border-indigo-500 bg-indigo-500/10 text-white"
                : "border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
            }`}
          >
            {candidate.title} <span className="font-mono text-xs">{candidate.count}</span>
          </button>
        ))}
      </nav>

      {!searching && (section?.intro || fetchedIntro) ? (
        <p className="max-w-2xl text-sm text-slate-400">{section?.intro || fetchedIntro}</p>
      ) : null}
      {error ? <p className="text-sm text-rose-400">{error}</p> : null}
      {busy ? <p className="font-mono text-xs text-slate-500">loading…</p> : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {entries.map((entry, index) => {
          const name =
            entry.name ??
            (entry.narrative_function as string) ??
            (entry.appreciation as string) ??
            (entry.dynamic as string) ??
            (entry.vector as string) ??
            `entry ${index + 1}`
          return (
            <li key={`${name}-${index}`} className="rounded-xl border border-slate-800 bg-slate-900 p-3 transition-colors hover:border-indigo-500/40">
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="font-medium text-slate-200">{name}</span>
                {entry.kind ? <span className="font-mono text-xs text-indigo-400">{entry.kind}</span> : null}
                {entry.context ? <span className="font-mono text-xs text-slate-500">{entry.context}</span> : null}
              </p>
              {entry.short_definition ? (
                <p className="mt-1 text-sm text-slate-300">{entry.short_definition}</p>
              ) : null}
              {entry.synonyms ? (
                <p className="mt-1 text-xs text-slate-500">synonyms: {entry.synonyms}</p>
              ) : null}
            </li>
          )
        })}
      </ul>

      {!searching && legacyTerms && legacyTerms.length > 0 ? (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-slate-500">
            Legacy labels and what they became
          </h2>
          <ul className="grid gap-1 font-mono text-xs text-slate-500 sm:grid-cols-2">
            {legacyTerms.map((term) => (
              <li key={term.previous}>
                {term.previous} <span className="text-slate-300">→ {term.dramatica}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
