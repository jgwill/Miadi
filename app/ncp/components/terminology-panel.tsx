"use client"

import { useEffect, useState } from "react"

interface Hit {
  section: string
  name: string
  short_definition?: string
  synonyms?: string
  context?: string
  kind?: string
}

export function TerminologyPanel() {
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<Hit[]>([])
  const [sections, setSections] = useState<{ slug: string; title: string; count: number }[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetch("/api/ncp/terminology")
      .then((response) => response.json())
      .then((payload) => {
        if (!cancelled) setSections(payload.sections ?? [])
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) {
      setHits([])
      // A debounced fetch may still be in flight from a longer query; its
      // `finally` is skipped once cancelled, so the spinner is cleared here.
      setBusy(false)
      return
    }
    let cancelled = false
    setBusy(true)
    const timer = setTimeout(() => {
      void fetch(`/api/ncp/terminology?q=${encodeURIComponent(term)}`)
        .then((response) => response.json())
        .then((payload) => {
          if (!cancelled) setHits(payload.hits ?? [])
        })
        .catch(() => undefined)
        .finally(() => {
          if (!cancelled) setBusy(false)
        })
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        The canonical NCP vocabulary, as the protocol repository defines it. Searching covers names,
        definitions, and synonyms.
      </p>

      <div className="flex flex-wrap gap-2 font-mono text-xs">
        {sections.map((section) => (
          <span key={section.slug} className="rounded bg-muted px-2 py-1 text-muted-foreground">
            {section.title} <span className="text-foreground">{section.count}</span>
          </span>
        ))}
      </div>

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="sense of self, story goal, holistic…"
        className="w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
      />

      {busy ? <p className="text-xs text-muted-foreground">searching…</p> : null}

      <ul className="space-y-2">
        {hits.map((hit, index) => (
          <li key={`${hit.name}-${index}`} className="rounded-lg border border-border bg-card p-3">
            <p className="flex flex-wrap items-baseline gap-2">
              <span className="font-medium">{hit.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{hit.section}</span>
              {hit.kind ? <span className="font-mono text-xs text-muted-foreground">{hit.kind}</span> : null}
            </p>
            {hit.short_definition ? <p className="mt-1 text-sm">{hit.short_definition}</p> : null}
            {hit.synonyms ? (
              <p className="mt-1 text-xs text-muted-foreground">synonyms: {hit.synonyms}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
