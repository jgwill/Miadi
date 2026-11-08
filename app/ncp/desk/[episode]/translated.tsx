"use client"

// A reading aid: what arrived at the desk, in the author's other language.
// The translation is shown under the original and never kept; the original
// stays the record. Ref: jgwill/Miadi#780.
import { CircleX, Languages, LoaderCircle } from "lucide-react"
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
            className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded border border-slate-700 px-2 py-1 text-slate-300 hover:text-white disabled:cursor-not-allowed disabled:text-slate-500"
          >
            {busy === to ? <LoaderCircle className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" strokeWidth={1.9} aria-hidden="true" /> : <Languages className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />}
            {shown?.to === to ? LABELS[to].hide : LABELS[to].ask}
          </button>
        ))}
      </div>
      {error && <p className="mt-1 flex items-center gap-1.5 text-rose-300" role="alert"><CircleX className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />{error}</p>}
      {shown && (
        <div lang={shown.to} className="mt-1 rounded border border-slate-800 bg-slate-950 p-2">
          <p className="whitespace-pre-wrap text-sm text-slate-100">{shown.text}</p>
          <p className="mt-1 text-slate-400">{LABELS[shown.to].note}</p>
        </div>
      )}
    </div>
  )
}
