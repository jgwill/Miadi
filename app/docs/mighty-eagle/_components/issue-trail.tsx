"use client"

import { useState } from "react"
import Link from "next/link"
import { IssuePill } from "./ui"

export interface TrailEntry {
  ref: string
  title: string
  track: "boundary" | "herd" | "platform" | "discipline"
  summary: string
  route?: string
}

const TRACKS: Array<{ id: TrailEntry["track"] | "all"; label: string }> = [
  { id: "all", label: "all" },
  { id: "boundary", label: "boundary" },
  { id: "herd", label: "herd" },
  { id: "platform", label: "platform" },
  { id: "discipline", label: "discipline" },
]

export function IssueTrail({ entries }: { entries: TrailEntry[] }) {
  const [track, setTrack] = useState<TrailEntry["track"] | "all">("all")
  const filtered = entries.filter((e) => track === "all" || e.track === track)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TRACKS.map((t) => {
          const isSelected = t.id === track
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTrack(t.id)}
              aria-pressed={isSelected}
              className={`rounded-full border px-3 py-1 font-mono text-xs transition-colors ${
                isSelected
                  ? "bg-emerald-500/10 border-emerald-500/60 text-emerald-400"
                  : "border-neutral-800 text-neutral-500 hover:border-neutral-600 hover:text-neutral-300"
              }`}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div className="space-y-3">
        {filtered.map((e) => (
          <div key={e.ref} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <IssuePill issue={e.ref} />
              <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-600">
                {e.track}
              </span>
            </div>
            <div className="font-semibold text-sm text-neutral-100 mb-1">{e.title}</div>
            <div className="text-sm text-neutral-400 leading-relaxed">{e.summary}</div>
            {e.route && (
              <Link
                href={e.route}
                className="inline-block font-mono text-xs text-emerald-400 hover:text-emerald-300 mt-2"
              >
                {e.route} →
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
