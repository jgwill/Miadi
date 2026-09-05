"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import type { PdeListResponse, PdeSummary } from "@/lib/pde-types"
import { authenticatedFetch } from "@/lib/client-auth"
import { DecompositionCard } from "@/components/pde/decomposition-card"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

interface ListState {
  items: PdeSummary[]
  sources: { fs: number; redis: number } | null
  roots: string[]
}

const EMPTY: ListState = { items: [], sources: null, roots: [] }

export default function PdeDashboard() {
  const [state, setState] = useState<ListState>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const res = await authenticatedFetch("/api/pde/list?limit=50")
        if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`)
        const data: Partial<PdeListResponse> = await res.json()
        if (!Array.isArray(data.items)) {
          throw new Error("Unexpected response from /api/pde/list: missing items[]")
        }
        setState({
          items: data.items,
          sources: data.sources ?? null,
          roots: Array.isArray(data.roots) ? data.roots : [],
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load decompositions")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const { items, sources, roots } = state
  const totalAmbiguities = items.reduce((sum, d) => sum + (d.ambiguityCount ?? 0), 0)
  const validatedCount = items.filter((d) => d.hasValidation).length

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="flex flex-wrap gap-4">
        <Card className="flex-1 min-w-[140px]">
          <CardContent className="pt-6 text-center">
            <p className="text-3xl font-bold">{loading ? "—" : items.length}</p>
            <p className="text-sm text-muted-foreground">Decompositions</p>
          </CardContent>
        </Card>
        <Card className="flex-1 min-w-[140px]">
          <CardContent className="pt-6 text-center">
            <p className="text-3xl font-bold">{loading ? "—" : validatedCount}</p>
            <p className="text-sm text-muted-foreground">Validated</p>
          </CardContent>
        </Card>
        <Card className="flex-1 min-w-[140px]">
          <CardContent className="pt-6 text-center">
            <p className="text-3xl font-bold text-amber-600 dark:text-amber-400">
              {loading ? "—" : totalAmbiguities}
            </p>
            <p className="text-sm text-muted-foreground">Ambiguities</p>
          </CardContent>
        </Card>
      </div>

      {/* Sources line */}
      {!loading && !error && (sources || roots.length > 0) && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none">
            {sources && <>sources: fs {sources.fs} · redis {sources.redis}</>}
            {sources && roots.length > 0 && " · "}
            {roots.length > 0 && <>{roots.length} root{roots.length === 1 ? "" : "s"} scanned</>}
          </summary>
          {roots.length > 0 && (
            <ul className="mt-1 font-mono space-y-0.5 break-all">
              {roots.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </details>
      )}

      {/* Workbench CTA */}
      <Card className="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950">
        <CardContent className="pt-6 flex items-center gap-4">
          <div className="flex-1">
            <p className="font-semibold text-amber-900 dark:text-amber-200">PDE Workbench — interactive UI</p>
            <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
              Full-viewport workbench: decompose prompts, run inquiry chains, visualise lineage, send steers.
            </p>
          </div>
          <Link
            href="/pde/workbench"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-amber-700 text-white text-sm font-medium hover:bg-amber-800 transition-colors"
          >
            Open Workbench →
          </Link>
        </CardContent>
      </Card>

      <Separator />

      {/* Content */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <p className="text-muted-foreground animate-pulse">Loading decompositions…</p>
        </div>
      )}

      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-destructive text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="text-center py-16">
          <p className="text-muted-foreground">No decompositions yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Run a PDE decomposition to see results here
          </p>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((summary) => (
            <DecompositionCard key={summary.id} summary={summary} />
          ))}
        </div>
      )}
    </div>
  )
}
