"use client"

import { useEffect, useState } from "react"
import { TerminologyBrowser } from "./terminology-browser"

interface SectionSummary {
  slug: string
  title: string
  count: number
}

/**
 * The vocabulary inside a story: the same browser as `/ncp/terminology`, so the
 * view opens on a section's terms instead of on an empty search box. The
 * sections come from the API rather than the bundle — the table is 255
 * entries and belongs on the server side of the wire.
 */
export function TerminologyPanel() {
  const [sections, setSections] = useState<SectionSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetch("/api/ncp/terminology")
      .then((response) => response.json())
      .then((payload: { sections?: SectionSummary[] }) => {
        if (!cancelled) setSections(payload.sections ?? [])
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause))
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">
        The canonical NCP vocabulary, as the protocol repository defines it. Choose a section, or search names,
        definitions and synonyms across all of them.{" "}
        <a href="/ncp/terminology" className="text-indigo-400 underline-offset-4 hover:underline">
          Open it on its own page
        </a>
        .
      </p>
      {error ? <p className="text-sm text-rose-400">{error}</p> : null}
      {sections === null ? (
        <p className="font-mono text-xs text-slate-500">loading…</p>
      ) : (
        <TerminologyBrowser sections={sections} />
      )}
    </div>
  )
}
