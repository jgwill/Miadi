"use client"

import Link from "next/link"
import type { PdeSummary } from "@/lib/pde-types"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface DecompositionCardProps {
  summary: PdeSummary
}

function formatTimestamp(ts: string): string {
  try {
    const d = new Date(ts)
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return ts
  }
}

export function DecompositionCard({ summary }: DecompositionCardProps) {
  return (
    <Link href={`/pde/${summary.id}`} className="block group">
      <Card className="transition-shadow hover:shadow-md group-hover:border-primary/40 h-full">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-base leading-snug">
              {summary.primaryAction}{" "}
              <span className="text-muted-foreground font-normal">
                {summary.primaryTarget}
              </span>
            </CardTitle>
            {summary.hasValidation ? (
              <span className="text-green-600 dark:text-green-400 shrink-0" title="Validated">
                ✓
              </span>
            ) : (
              <span className="text-muted-foreground/40 shrink-0" title="Not validated">
                ○
              </span>
            )}
          </div>
          <CardDescription className="text-xs">
            {formatTimestamp(summary.timestamp)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            {summary.secondaryCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                +{summary.secondaryCount} secondary
              </Badge>
            )}
            {summary.ambiguityCount > 0 && (
              <Badge variant="outline" className="text-xs border-amber-400 text-amber-600 dark:text-amber-400">
                ⚠ {summary.ambiguityCount} ambiguit{summary.ambiguityCount === 1 ? "y" : "ies"}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
