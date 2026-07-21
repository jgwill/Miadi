"use client"

import { useState } from "react"

export interface PackageEntry {
  name: string
  version: string
  seam: string
  role: string
  group: "event" | "ingress" | "registration" | "navigator" | "provider" | "manifest"
  note?: string
}

const GROUPS: Array<{ id: PackageEntry["group"] | "all"; label: string }> = [
  { id: "all", label: "all" },
  { id: "event", label: "event substrate" },
  { id: "ingress", label: "ingress" },
  { id: "registration", label: "registration" },
  { id: "navigator", label: "navigator" },
  { id: "provider", label: "provider" },
  { id: "manifest", label: "manifest" },
]

export function PackageTable({ packages }: { packages: PackageEntry[] }) {
  const [group, setGroup] = useState<PackageEntry["group"] | "all">("all")
  const [query, setQuery] = useState("")

  const q = query.trim().toLowerCase()
  const filtered = packages.filter((p) => {
    const groupOk = group === "all" || p.group === group
    const queryOk =
      q === "" || p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q)
    return groupOk && queryOk
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {GROUPS.map((g) => {
          const isSelected = g.id === group
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              aria-pressed={isSelected}
              className={`rounded-full border px-3 py-1 font-mono text-xs transition-colors ${
                isSelected
                  ? "bg-emerald-500/10 border-emerald-500/60 text-emerald-400"
                  : "border-neutral-800 text-neutral-500 hover:border-neutral-600 hover:text-neutral-300"
              }`}
            >
              {g.label}
            </button>
          )
        })}
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="filter by package name or role…"
        aria-label="Filter packages"
        className="w-full rounded-lg bg-neutral-900 border border-neutral-800 px-3 py-2 font-mono text-sm text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-emerald-500/60"
      />

      <div className="font-mono text-xs text-neutral-600">
        {filtered.length} of {packages.length} packages
      </div>

      <div className="space-y-3">
        {filtered.map((p) => (
          <div key={p.name} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
            <div className="flex flex-wrap items-baseline gap-2 mb-2">
              <span className="font-mono text-sm font-semibold text-emerald-400 break-all">{p.name}</span>
              <span className="font-mono text-xs text-neutral-500">{p.version}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-600 ml-auto">
                {p.group}
              </span>
            </div>
            <div className="font-mono text-xs text-neutral-400 mb-2">{p.seam}</div>
            <div className="text-sm text-neutral-300 leading-relaxed">{p.role}</div>
            {p.note && (
              <div className="text-xs text-amber-400/80 mt-2 leading-relaxed">{p.note}</div>
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-sm text-neutral-500 py-6 text-center">
            No package matches that filter.
          </div>
        )}
      </div>
    </div>
  )
}
