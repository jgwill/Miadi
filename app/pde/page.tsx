"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import type { PdeListResponse, PdeSummary, PdeWorkspaceRef } from "@/lib/pde-types"
import { authenticatedFetch } from "@/lib/client-auth"
import { DecompositionCard } from "@/components/pde/decomposition-card"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const ALL_WORKSPACES = "all"

interface ListState {
  items: PdeSummary[]
  sources: { fs: number; redis: number } | null
  roots: string[]
  workspaces: PdeWorkspaceRef[]
}

const EMPTY: ListState = { items: [], sources: null, roots: [], workspaces: [] }

/** Tolerates a list response written before the API carried `workspaces`. */
function parseWorkspaces(raw: unknown): PdeWorkspaceRef[] {
  if (!Array.isArray(raw)) return []
  const out: PdeWorkspaceRef[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue
    const rec = entry as Record<string, unknown>
    const id = typeof rec.id === "string" ? rec.id : ""
    if (!id) continue
    out.push({
      id,
      label: typeof rec.label === "string" && rec.label ? rec.label : id,
      path: typeof rec.path === "string" ? rec.path : "",
      count: typeof rec.count === "number" ? rec.count : 0,
    })
  }
  return out
}

function WorkspaceSelect({
  workspaces,
  workspace,
  disabled,
  onChange,
}: {
  workspaces: PdeWorkspaceRef[]
  workspace: string
  disabled: boolean
  onChange: (id: string) => void
}) {
  const totalCount = workspaces.reduce((sum, w) => sum + w.count, 0)
  // An id the roster does not know about (stale link) shows as "all".
  const selected = workspaces.some((w) => w.id === workspace) ? workspace : ALL_WORKSPACES

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="pde-workspace-select"
        className="text-xs uppercase tracking-wide text-muted-foreground"
      >
        Workspace
      </label>
      <select
        id="pde-workspace-select"
        value={selected}
        disabled={disabled || workspaces.length === 0}
        onChange={(e) => onChange(e.target.value)}
        title="Scope the list to one workspace"
        className="rounded-md border border-input bg-background px-2 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value={ALL_WORKSPACES}>
          {workspaces.length === 0 ? "All workspaces" : `All workspaces (${totalCount})`}
        </option>
        {workspaces.map((w) => (
          <option key={w.id} value={w.id} title={w.path || w.id}>
            {w.label} ({w.count})
          </option>
        ))}
      </select>
    </div>
  )
}

function PdeDashboard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const workspace = searchParams.get("workspace") || ALL_WORKSPACES

  const [state, setState] = useState<ListState>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const query =
          workspace && workspace !== ALL_WORKSPACES
            ? `/api/pde/list?limit=50&workspace=${encodeURIComponent(workspace)}`
            : "/api/pde/list?limit=50"
        const res = await authenticatedFetch(query)
        if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`)
        const data: Partial<PdeListResponse> = await res.json()
        if (!Array.isArray(data.items)) {
          throw new Error("Unexpected response from /api/pde/list: missing items[]")
        }
        if (cancelled) return
        const roster = parseWorkspaces(data.workspaces)
        setState((prev) => ({
          items: data.items ?? [],
          sources: data.sources ?? null,
          roots: Array.isArray(data.roots) ? data.roots : [],
          // The roster is the full set regardless of the filter; keep the
          // previous one if this response predates the workspaces field.
          workspaces: roster.length > 0 ? roster : prev.workspaces,
        }))
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : "Failed to load decompositions")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [workspace])

  const onWorkspaceChange = useCallback(
    (id: string) => {
      router.replace(
        id === ALL_WORKSPACES ? "/pde" : `/pde?workspace=${encodeURIComponent(id)}`,
        { scroll: false }
      )
    },
    [router]
  )

  const { items, sources, roots, workspaces } = state
  const totalAmbiguities = items.reduce((sum, d) => sum + (d.ambiguityCount ?? 0), 0)
  const validatedCount = items.filter((d) => d.hasValidation).length

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="flex flex-wrap items-center gap-4">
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
        <WorkspaceSelect
          workspaces={workspaces}
          workspace={workspace}
          disabled={loading}
          onChange={onWorkspaceChange}
        />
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
            {workspace === ALL_WORKSPACES
              ? "Run a PDE decomposition to see results here"
              : "No decompositions in this workspace — pick another, or all workspaces"}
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

export default function PdeDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16">
          <p className="text-muted-foreground animate-pulse">Loading decompositions…</p>
        </div>
      }
    >
      <PdeDashboard />
    </Suspense>
  )
}
