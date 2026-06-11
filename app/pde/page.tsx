"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import type { PdeSummary } from "@/lib/pde-types"
import { DecompositionCard } from "@/components/pde/decomposition-card"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

export default function PdeDashboard() {
  const [items, setItems] = useState<PdeSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // NOTE: In production, this fetch would need an Authorization: Bearer <token> header.
    // The /api/ routes bypass basic auth middleware, but the PDE API checks for Bearer token.
    // In development/non-production the API allows unauthenticated access.
    async function load() {
      try {
        const res = await fetch("/api/pde/list?limit=20")
        if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`)
        const data: PdeSummary[] = await res.json()
        setItems(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load decompositions")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const totalAmbiguities = items.reduce((sum, d) => sum + d.ambiguityCount, 0)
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

      <Card className="border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950">
        <CardContent className="pt-6">
          <p className="font-semibold text-blue-900 dark:text-blue-200">Execution-layer prompt handoff</p>
          <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
            Use <code className="font-mono">POST /api/pde/execution-prompt</code> to separate explicit lexical signal,
            implicit semantic intent, QMD retrieval context, ambiguity resolution, and the final downstream prompt.
          </p>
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
