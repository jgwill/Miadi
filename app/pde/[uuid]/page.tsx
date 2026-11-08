"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import type { Direction, DecompositionResult, PdeDetailResponse } from "@/lib/pde-types"
import { DIRECTIONS, normalizeStructuralValidation } from "@/lib/pde-types"
import { shortEpisode, formatBytes } from "@/lib/pde-view"
import { authenticatedFetch } from "@/lib/client-auth"
import { DirectionCard } from "@/components/pde/direction-card"
import { ActionStack } from "@/components/pde/action-stack"
import { AmbiguityFlags } from "@/components/pde/ambiguity-flags"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

function metaString(meta: Record<string, unknown> | undefined, key: string): string | null {
  const v = meta?.[key]
  return typeof v === "string" && v.length > 0 ? v : null
}

function pct(n: number | undefined): string | null {
  return typeof n === "number" && Number.isFinite(n) ? `${Math.round(n * 100)}%` : null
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
        <p className="text-muted-foreground animate-pulse">Loading decomposition…</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link href="/pde">
          <Button variant="ghost" size="sm">← Back</Button>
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
  const result: DecompositionResult = decomposition.result
  const primary = result.primary
  const secondary = result.secondary ?? []
  const actionStack = result.actionStack ?? []
  const ambiguities = result.ambiguities ?? []
  const context = result.context
  const outputs = result.outputs
  const decomposedAt = decomposition.timestamp ?? data.timestamp

  const engine = metaString(meta, "engine")
  const model = metaString(meta, "model")
  const sessionId = metaString(meta, "session_id")
  const engineModel = [engine, model].filter(Boolean).join("/")
  const provenance: Array<{ label: string; value: string; mono?: boolean; title?: string }> = []
  if (data.episode) provenance.push({ label: "episode", value: shortEpisode(data.episode), mono: true, title: data.episode })
  if (data.folderPath) provenance.push({ label: "folder", value: data.folderPath, mono: true })
  if (engineModel) provenance.push({ label: "engine", value: engineModel, mono: true })
  if (sessionId) provenance.push({ label: "session", value: sessionId, mono: true })
  if (data.source) provenance.push({ label: "source", value: data.source })

  // StructuralValidation keeps questions under structuralObservation, grouped by kind.
  const openQuestions: Array<{ kind: string; text: string }> = validation?.structuralObservation?.questions
    ? Object.entries(validation.structuralObservation.questions).flatMap(([kind, qs]) =>
        Array.isArray(qs) ? qs.map((text) => ({ kind, text })) : [],
      )
    : []

  return (
    <div className="space-y-8">
      {/* Back link + ceremony link */}
      <div className="flex items-center justify-between">
        <Link href="/pde">
          <Button variant="ghost" size="sm">← Back to dashboard</Button>
        </Link>
        <Link href={`/pde/${uuid}/ceremony`}>
          <Button variant="outline" size="sm">View ceremony →</Button>
        </Link>
      </div>

      {/* Primary Intent */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">
            {primary?.action ?? "—"}{" "}
            <span className="text-muted-foreground font-normal">
              {primary?.target ?? ""}
            </span>
          </CardTitle>
          <CardDescription>
            Decomposed {decomposedAt ? new Date(decomposedAt).toLocaleString() : "—"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {primary?.urgency && (
              <Badge variant={primary.urgency === "immediate" ? "destructive" : "secondary"}>
                urgency: {primary.urgency}
              </Badge>
            )}
            {pct(primary?.confidence) && (
              <Badge variant="outline">confidence: {pct(primary.confidence)}</Badge>
            )}
          </div>
          {decomposition.prompt && (
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground select-none">
                Full prompt ({decomposition.prompt.length} chars)
              </summary>
              <pre className="mt-2 whitespace-pre-wrap break-words rounded-md border bg-muted/40 p-3 text-xs font-mono">
                {decomposition.prompt}
              </pre>
            </details>
          )}
        </CardContent>
      </Card>

      {/* Provenance */}
      {provenance.length > 0 && (
        <p className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
          {provenance.map((p) => (
            <span key={p.label} title={p.title}>
              {p.label}:{" "}
              <span className={p.mono ? "font-mono break-all" : undefined}>{p.value}</span>
            </span>
          ))}
        </p>
      )}

      {/* Four Directions Grid */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Four Directions</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {DIRECTIONS.map((dir: Direction) => (
            <DirectionCard
              key={dir}
              direction={dir}
              items={result.directions?.[dir] ?? []}
            />
          ))}
        </div>
      </section>

      {/* Action Stack */}
      {actionStack.length > 0 && (
        <section>
          <ActionStack items={actionStack} />
        </section>
      )}

      {/* Ambiguity Flags */}
      {ambiguities.length > 0 && (
        <section>
          <AmbiguityFlags flags={ambiguities} />
        </section>
      )}

      {/* Secondary Intents */}
      {secondary.length > 0 && (
        <section>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Secondary Intents</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {secondary.map((intent, i) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <span className="text-muted-foreground shrink-0">•</span>
                    <div className="min-w-0">
                      <span className="font-medium">{intent.action}</span>{" "}
                      <span className="text-muted-foreground">{intent.target}</span>
                      {intent.implicit && (
                        <span className="ml-2 text-xs italic text-muted-foreground">(implicit)</span>
                      )}
                      {pct(intent.confidence) && (
                        <Badge variant="outline" className="ml-2 text-xs">
                          {pct(intent.confidence)}
                        </Badge>
                      )}
                      {intent.dependency && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          depends on: {intent.dependency}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Context Requirements */}
      {context && (
        <section>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Context Requirements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {context.files_needed && context.files_needed.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Files Needed</p>
                  <div className="flex flex-wrap gap-1.5">
                    {context.files_needed.map((f, i) => (
                      <Badge key={i} variant="secondary" className="text-xs font-mono">
                        {f}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {context.tools_required && context.tools_required.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Tools Required</p>
                  <div className="flex flex-wrap gap-1.5">
                    {context.tools_required.map((t, i) => (
                      <Badge key={i} variant="outline" className="text-xs">
                        {t}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {context.assumptions && context.assumptions.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Assumptions</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {context.assumptions.map((a, i) => (
                      <li key={i}>• {a}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {/* Expected Outputs */}
      {outputs && (
        <section>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Expected Outputs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {outputs.artifacts && outputs.artifacts.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Artifacts</p>
                  <div className="flex flex-wrap gap-1.5">
                    {outputs.artifacts.map((a, i) => (
                      <Badge key={i} variant="secondary" className="text-xs font-mono">
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {outputs.updates && outputs.updates.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Updates</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {outputs.updates.map((u, i) => (
                      <li key={i}>• {u}</li>
                    ))}
                  </ul>
                </div>
              )}
              {outputs.communications && outputs.communications.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Communications</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {outputs.communications.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {/* Folder artifacts */}
      {artifacts && artifacts.length > 0 && (
        <section>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                Artifacts{" "}
                <span className="text-sm font-normal text-muted-foreground">({artifacts.length})</span>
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
          <Card className="border-green-300 dark:border-green-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <span className="text-green-600 dark:text-green-400">✓</span>
                Structural Validation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {validation.reactiveScore !== undefined && (
                <div>
                  <p className="text-sm font-medium mb-1">Reactive Score</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-green-500"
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
                  <p className="text-sm font-medium mb-1">Open Questions</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {openQuestions.map((q, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-amber-500">?</span>
                        <span>
                          <span className="text-xs uppercase tracking-wide mr-1.5 opacity-70">{q.kind}</span>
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
