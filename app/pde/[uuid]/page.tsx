"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, CircleCheck, CircleDashed, FileText, FolderOpen, LoaderCircle, ScrollText } from "lucide-react"
import { PdeReading } from "@miadi/pde-ui"
import type { StoredDecomposition } from "@miadi/pde-core"
import type { PdeDetailResponse } from "@/lib/pde-types"
import { normalizeStructuralValidation } from "@/lib/pde-types"
import { shortEpisode, formatBytes } from "@/lib/pde-view"
import { authenticatedFetch } from "@/lib/client-auth"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

function metaString(meta: Record<string, unknown> | undefined, key: string): string | null {
  const v = meta?.[key]
  return typeof v === "string" && v.length > 0 ? v : null
}

export default function PdeDetailPage() {
  const params = useParams<{ uuid: string }>()
  const uuid = params.uuid

  const [data, setData] = useState<PdeDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!uuid) return
    async function load() {
      try {
        const res = await authenticatedFetch(`/api/pde/${uuid}`)
        if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`)
        const json: PdeDetailResponse = await res.json()
        if (!json || typeof json !== "object" || !json.decomposition?.result) {
          throw new Error(`Unexpected response from /api/pde/${uuid}: missing decomposition.result`)
        }
        setData(json)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load decomposition")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [uuid])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="flex items-center gap-2 text-muted-foreground">
          <LoaderCircle size={16} strokeWidth={1.9} aria-hidden="true" className="motion-safe:animate-spin" />
          Loading the decomposition
        </p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link href="/pde">
          <Button variant="ghost" size="sm" className="miadi-press" aria-label="Back to the decompositions">
            <ArrowLeft size={16} strokeWidth={1.9} aria-hidden="true" />
            Back
          </Button>
        </Link>
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-destructive text-sm">{error ?? "Decomposition not found"}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const { decomposition, meta, artifacts } = data
  // Validations stored before jgwill/Miadi#676 carry threeUniverseAnalysis; read both.
  const validation = normalizeStructuralValidation(data.validation)
  const decomposedAt = decomposition.timestamp ?? data.timestamp

  const engine = metaString(meta, "engine")
  const model = metaString(meta, "model")
  const sessionId = metaString(meta, "session_id")
  const engineModel = [engine, model].filter(Boolean).join("/")
  const provenance: Array<{ label: string; value: string; title?: string }> = []
  if (decomposedAt) provenance.push({ label: "decomposed", value: new Date(decomposedAt).toLocaleString() })
  if (data.episode) provenance.push({ label: "episode", value: shortEpisode(data.episode), title: data.episode })
  // Where it was found: the workspace, and the branch of the linked git worktree when it was made in one.
  const clip = (s: string) => (s.length > 40 ? `${s.slice(0, 39)}…` : s)
  if (data.workspace && !data.episode) provenance.push({ label: "workspace", value: clip(data.workspace), title: `workspace ${data.workspace}` })
  if (data.worktree && data.branch) {
    provenance.push({ label: "branch", value: clip(data.branch), title: `branch ${data.branch}, made in the git worktree ${data.worktree}` })
  } else if (data.worktree) {
    const name = data.worktree.split("/").filter(Boolean).pop() ?? data.worktree
    provenance.push({ label: "worktree", value: clip(name), title: `made in the git worktree ${data.worktree}, which is on no branch` })
  }
  if (engineModel) provenance.push({ label: "engine", value: engineModel })
  if (sessionId) provenance.push({ label: "session", value: sessionId.slice(0, 8), title: sessionId })
  if (data.folderPath) provenance.push({ label: "folder", value: (data.folderPath.split("/").slice(-1)[0] ?? data.folderPath).slice(0, 20), title: data.folderPath })
  if (data.source) provenance.push({ label: "source", value: data.source })

  // StructuralValidation keeps questions under structuralObservation, grouped by kind.
  const openQuestions: Array<{ kind: string; text: string }> = validation?.structuralObservation?.questions
    ? Object.entries(validation.structuralObservation.questions).flatMap(([kind, qs]) =>
        Array.isArray(qs) ? qs.map((text) => ({ kind, text })) : [],
      )
    : []

  // Bare commit hashes in the evidence belong to the repository that holds the .pde root.
  const links = data.workspace === "jgwill-miadi" ? { commitBase: "https://github.com/jgwill/Miadi/commit/" } : {}
  // Where the author's answers go: the issue the decomposition's provenance names, when it names one.
  const prov = (meta?.provenance ?? null) as Record<string, unknown> | null
  const issueUrl = typeof prov?.issueUrl === "string" ? prov.issueUrl
    : typeof prov?.repository === "string" && typeof prov?.issueNumber === "number" ? `https://github.com/${prov.repository}/issues/${prov.issueNumber}` : undefined
  const issueLabel = typeof prov?.repository === "string" && typeof prov?.issueNumber === "number" ? `${prov.repository}#${prov.issueNumber}` : issueUrl

  return (
    <div className="space-y-6">
      {/* Back link + ceremony link */}
      <div className="flex items-center justify-between gap-2">
        <Link href="/pde">
          <Button variant="ghost" size="sm" className="miadi-press" aria-label="Back to the decompositions">
            <ArrowLeft size={16} strokeWidth={1.9} aria-hidden="true" />
            Decompositions
          </Button>
        </Link>
        <Link href={`/pde/${uuid}/ceremony`}>
          <Button variant="outline" size="sm" className="miadi-press" aria-label="Open the ceremony view of this decomposition">
            <ScrollText size={16} strokeWidth={1.9} aria-hidden="true" />
            Ceremony
          </Button>
        </Link>
      </div>

      <h2 className="text-xl font-semibold">
        Decomposition <span className="font-mono text-base" title={decomposition.id ?? uuid}>{(decomposition.id ?? uuid).slice(0, 8)}</span>
      </h2>

      {/* Provenance */}
      {provenance.length > 0 && (
        <p className="miadi-facts flex flex-wrap items-center text-xs font-mono text-muted-foreground">
          {provenance.map((p) => (
            <span key={p.label} title={p.title ?? p.value} className="whitespace-nowrap">
              {p.label} {p.value}
            </span>
          ))}
        </p>
      )}

      {/* The reading: @miadi/pde-ui (rispecs/pde/04) */}
      <PdeReading
        stored={{ ...(decomposition as unknown as StoredDecomposition), id: decomposition.id ?? uuid }}
        links={links}
        answerHref={issueUrl}
        answerLabel={issueLabel}
      />

      {decomposition.prompt && (
        <details className="text-sm rounded-[10px] border bg-card px-4 py-3">
          <summary className="miadi-press flex cursor-pointer select-none items-center gap-2 rounded-md text-muted-foreground" aria-label="Show the request, word for word">
            <FileText size={16} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
            The request, word for word
            <span className="ml-auto font-mono text-xs">{decomposition.prompt.length} characters</span>
          </summary>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-md border bg-muted/40 p-3 text-xs font-mono">
            {decomposition.prompt}
          </pre>
        </details>
      )}

      {/* Folder artifacts */}
      {artifacts && artifacts.length > 0 && (
        <section>
          <Card className="rounded-[10px]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-[0.95rem] font-semibold">
                <FolderOpen size={16} strokeWidth={1.9} aria-hidden="true" className="shrink-0 text-muted-foreground" />
                Files in the folder
                <span className="ml-auto font-mono text-xs font-normal text-muted-foreground">{artifacts.length}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-sm space-y-1">
                {artifacts.map((a) => (
                  <li key={a.path} className="flex items-center gap-2 min-w-0">
                    <span className="font-mono truncate" title={a.path}>{a.name}</span>
                    <Badge variant="outline" className="text-[10px] shrink-0">{a.kind}</Badge>
                    <span className="text-xs text-muted-foreground shrink-0">{formatBytes(a.size_bytes)}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Structural Validation */}
      {validation && (
        <section>
          <Card className="rounded-[10px]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-[0.95rem] font-semibold">
                <CircleCheck size={16} strokeWidth={1.9} aria-hidden="true" className="shrink-0 text-muted-foreground" />
                Structural validation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {validation.reactiveScore !== undefined && (
                <div>
                  <p className="text-sm font-medium mb-1">Reactive Score</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full overflow-hidden ring-1 ring-inset ring-muted-foreground">
                      <div
                        className="h-full rounded-full bg-muted-foreground"
                        style={{ width: `${Math.min(validation.reactiveScore * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-sm font-mono">
                      {Math.round(validation.reactiveScore * 100)}%
                    </span>
                  </div>
                </div>
              )}

              {validation.threePerspectiveAnalysis && (
                <div>
                  <p className="text-sm font-medium mb-1">Three-Perspective Analysis</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {Object.entries(validation.threePerspectiveAnalysis).map(([perspective, analysis]) => (
                      <div
                        key={perspective}
                        className="rounded-md border p-3 text-sm"
                      >
                        <p className="font-medium capitalize mb-1">{perspective}</p>
                        <p className="text-muted-foreground text-xs">{String(analysis)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {openQuestions.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Questions the validation raised</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {openQuestions.map((q, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CircleDashed size={14} strokeWidth={1.9} aria-label="open" className="mt-0.5 shrink-0" />
                        <span>
                          <span className="text-xs uppercase tracking-wide mr-1.5 text-muted-foreground">{q.kind}</span>
                          {q.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Separator />

              <p className="text-xs text-muted-foreground">
                Validated at {new Date(validation.timestamp).toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  )
}
