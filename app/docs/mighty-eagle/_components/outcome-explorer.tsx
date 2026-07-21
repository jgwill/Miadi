"use client"

import { useState } from "react"

export interface OutcomeEntry {
  id: string
  outcome: string
  cause: string
  receipt: string
  tone: "ok" | "degraded" | "skipped"
}

/** Literal class lookup — never interpolated, so Tailwind can see them. */
const TONE: Record<OutcomeEntry["tone"], { text: string; border: string; bg: string }> = {
  ok: { text: "text-emerald-400", border: "border-emerald-500/60", bg: "bg-emerald-500/10" },
  degraded: { text: "text-amber-400", border: "border-amber-500/60", bg: "bg-amber-500/10" },
  skipped: { text: "text-neutral-400", border: "border-neutral-600", bg: "bg-neutral-800/60" },
}

export function OutcomeExplorer({ outcomes }: { outcomes: OutcomeEntry[] }) {
  const [selectedId, setSelectedId] = useState<string>(outcomes[0]?.id ?? "")
  const selected = outcomes.find((o) => o.id === selectedId) ?? outcomes[0]

  if (!selected) return null

  const tone = TONE[selected.tone]

  return (
    <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl overflow-hidden">
      <div className="p-3 border-b border-neutral-800 flex gap-2 overflow-x-auto">
        {outcomes.map((o) => {
          const isSelected = o.id === selected.id
          const oTone = TONE[o.tone]
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => setSelectedId(o.id)}
              aria-pressed={isSelected}
              className={`shrink-0 rounded-full border px-3 py-1 font-mono text-xs transition-colors ${
                isSelected
                  ? `${oTone.bg} ${oTone.border} ${oTone.text}`
                  : "border-neutral-800 text-neutral-500 hover:border-neutral-600 hover:text-neutral-300"
              }`}
            >
              {o.outcome}
            </button>
          )
        })}
      </div>
      <div className="p-4 md:p-5 space-y-4">
        <div>
          <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-600 mb-2">
            What produced it
          </div>
          <div className="text-sm text-neutral-300 leading-relaxed">{selected.cause}</div>
        </div>
        <div>
          <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-600 mb-2">
            Receipt line
          </div>
          <div className="overflow-x-auto">
            <pre className={`font-mono text-xs whitespace-pre p-3 rounded-lg bg-neutral-950 ${tone.text}`}>
              {selected.receipt}
            </pre>
          </div>
        </div>
      </div>
    </div>
  )
}
