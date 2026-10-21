"use client"

// A reading aid: what arrived at the desk, in the author's other language.
// The translation is shown under the original and never kept; the original
// stays the record. Ref: jgwill/Miadi#780.
import { useState } from "react"

type Language = "fr" | "en"

const LABELS: Record<Language, { ask: string; hide: string; note: string }> = {
  fr: { ask: "Lire en français", hide: "Masquer la traduction", note: "Traduction automatique, pour lire. L'original reste la source." },
  en: { ask: "Read in English", hide: "Hide the translation", note: "Machine translation, to read. The original stays the source." },
}

export function Translated({ text, api, query, enabled }: { text: string; api: string; query: string; enabled: boolean }) {
  const [shown, setShown] = useState<{ to: Language; text: string } | null>(null)
  const [busy, setBusy] = useState<Language | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!enabled || !text.trim()) return null

  async function translate(to: Language) {
    if (shown?.to === to) {
      setShown(null)
      return
    }
    setBusy(to)
    setError(null)
    try {
      const response = await fetch(`${api}/translate${query}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, to }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || typeof body.text !== "string") {
        setError(body.message ?? `Refused (${response.status}).`)
        return
      }
      setShown({ to, text: body.text })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-1 text-xs">
      <div className="flex flex-wrap gap-2">
        {(["fr", "en"] as const).map((to) => (
          <button
            key={to}
            type="button"
            onClick={() => translate(to)}
            disabled={busy !== null}
            aria-pressed={shown?.to === to}
            lang={to}
            className="min-h-8 rounded border border-slate-700 px-2 py-1 text-slate-300 hover:text-white disabled:opacity-60"
          >
            {busy === to ? "…" : shown?.to === to ? LABELS[to].hide : LABELS[to].ask}
          </button>
        ))}
      </div>
      {error && <p className="mt-1 text-rose-300">{error}</p>}
      {shown && (
        <div lang={shown.to} className="mt-1 rounded border border-slate-800 bg-slate-950 p-2">
          <p className="whitespace-pre-wrap text-sm text-slate-100">{shown.text}</p>
          <p className="mt-1 text-slate-400">{LABELS[shown.to].note}</p>
        </div>
      )}
    </div>
  )
}
