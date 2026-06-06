"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import type {
  PdeStoredEvent,
  StructuralValidation,
  Direction,
} from "@/lib/pde-types"
import { DIRECTIONS } from "@/lib/pde-types"
import { DirectionCard } from "@/components/pde/direction-card"
import { ActionStack } from "@/components/pde/action-stack"
import { AmbiguityFlags } from "@/components/pde/ambiguity-flags"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

interface DetailResponse {
  event: PdeStoredEvent
  validation: StructuralValidation | null
}

export default function PdeDetailPage() {
  const params = useParams<{ uuid: string }>()
  const uuid = params.uuid

  const [data, setData] = useState<DetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!uuid) return
    // NOTE: In production, add Authorization: Bearer <token> header
    async function load() {
      try {
        const res = await fetch(`/api/pde/${uuid}`)
        if (!res.ok) throw new Error(`Failed to fetch: ${res.status}`)
        const json: DetailResponse = await res.json()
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

  const { event, validation } = data
  const result = event.result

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
            {result.primaryIntent.action}{" "}
            <span className="text-muted-foreground font-normal">
              {result.primaryIntent.target}
            </span>
          </CardTitle>
          <CardDescription>
            Decomposed {new Date(event.timestamp).toLocaleString()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {result.primaryIntent.urgency && (
              <Badge variant={result.primaryIntent.urgency === "high" ? "destructive" : "secondary"}>
                urgency: {result.primaryIntent.urgency}
              </Badge>
            )}
            {result.primaryIntent.confidence !== undefined && (
              <Badge variant="outline">
                confidence: {Math.round(result.primaryIntent.confidence * 100)}%
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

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
      {result.actions && result.actions.length > 0 && (
        <section>
          <ActionStack items={result.actions} />
        </section>
      )}

      {/* Ambiguity Flags */}
      {result.ambiguityFlags && result.ambiguityFlags.length > 0 && (
        <section>
          <AmbiguityFlags flags={result.ambiguityFlags} />
        </section>
      )}

      {/* Secondary Intents */}
      {result.secondaryIntents && result.secondaryIntents.length > 0 && (
        <section>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Secondary Intents</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {result.secondaryIntents.map((intent, i) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <span className="text-muted-foreground shrink-0">•</span>
                    <div>
                      <span className="font-medium">{intent.action}</span>{" "}
                      <span className="text-muted-foreground">{intent.target}</span>
                      {intent.confidence !== undefined && (
                        <Badge variant="outline" className="ml-2 text-xs">
                          {Math.round(intent.confidence * 100)}%
                        </Badge>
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
      {result.context && (
        <section>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Context Requirements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.context.filesNeeded && result.context.filesNeeded.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Files Needed</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.context.filesNeeded.map((f, i) => (
                      <Badge key={i} variant="secondary" className="text-xs font-mono">
                        {f}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {result.context.toolsRequired && result.context.toolsRequired.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Tools Required</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.context.toolsRequired.map((t, i) => (
                      <Badge key={i} variant="outline" className="text-xs">
                        {t}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {result.context.assumptions && result.context.assumptions.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Assumptions</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {result.context.assumptions.map((a, i) => (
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
      {result.expectedOutputs && (
        <section>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Expected Outputs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.expectedOutputs.artifacts && result.expectedOutputs.artifacts.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Artifacts</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.expectedOutputs.artifacts.map((a, i) => (
                      <Badge key={i} variant="secondary" className="text-xs font-mono">
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {result.expectedOutputs.updates && result.expectedOutputs.updates.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Updates</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {result.expectedOutputs.updates.map((u, i) => (
                      <li key={i}>• {u}</li>
                    ))}
                  </ul>
                </div>
              )}
              {result.expectedOutputs.communications && result.expectedOutputs.communications.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Communications</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {result.expectedOutputs.communications.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
              )}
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

              {validation.threeUniverseAnalysis && (
                <div>
                  <p className="text-sm font-medium mb-1">Three-Universe Analysis</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {Object.entries(validation.threeUniverseAnalysis).map(([universe, analysis]) => (
                      <div
                        key={universe}
                        className="rounded-md border p-3 text-sm"
                      >
                        <p className="font-medium capitalize mb-1">{universe}</p>
                        <p className="text-muted-foreground text-xs">{String(analysis)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {validation.questions && validation.questions.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-1">Open Questions</p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {validation.questions.map((q, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-amber-500">?</span>
                        {q}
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
