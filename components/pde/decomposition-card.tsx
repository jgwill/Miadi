"use client"

import Link from "next/link"
import { FolderGit2, GitBranch } from "lucide-react"
import type { PdeSummary } from "@/lib/pde-types"
import { shortEpisode } from "@/lib/pde-view"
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
  const engineModel = [summary.engine, summary.model].filter(Boolean).join("/")

  return (
    <Link href={`/pde/${summary.id}`} className="block group min-w-0">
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
        <CardContent className="space-y-2">
          {summary.promptExcerpt && (
            <p className="text-xs text-muted-foreground line-clamp-2" title={summary.promptExcerpt}>
              {summary.promptExcerpt}
            </p>
          )}
          <div className="flex gap-1.5 flex-wrap">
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
          {(summary.episode || summary.workspace || engineModel || summary.source || summary.childKind) && (
            <div className="flex gap-1.5 flex-wrap">
              {summary.episode && (
                <Badge variant="outline" className="text-[10px] font-mono" title={summary.episode}>
                  {shortEpisode(summary.episode)}
                </Badge>
              )}
              {summary.workspace && !summary.worktree && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-mono"
                  title={`workspace: ${summary.workspace}`}
                >
                  {summary.workspace}
                </Badge>
              )}
              {summary.workspace && summary.worktree && (
                // Made in a linked git worktree: the workspace and the branch are one identity and stay on one line.
                <span className="flex min-w-0 max-w-full gap-1.5">
                  <Badge
                    variant="outline"
                    className="max-w-[60%] min-w-0 shrink-0 text-[10px] font-mono"
                    title={`workspace: ${summary.workspace}`}
                  >
                    <span className="truncate">{summary.workspace}</span>
                  </Badge>
                  <Badge
                    variant="outline"
                    className="min-w-0 gap-1 text-[10px] font-mono"
                    title={
                      summary.branch
                        ? `made in the git worktree ${summary.worktree}, on branch ${summary.branch}`
                        : `made in the git worktree ${summary.worktree}, which is on no branch`
                    }
                  >
                    {summary.branch ? (
                      <GitBranch size={13} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
                    ) : (
                      <FolderGit2 size={13} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
                    )}
                    <span className="truncate">
                      {summary.branch ?? `worktree ${summary.worktree.split("/").filter(Boolean).pop() ?? summary.worktree}`}
                    </span>
                  </Badge>
                </span>
              )}
              {engineModel && (
                <Badge variant="outline" className="text-[10px] font-mono">
                  {engineModel}
                </Badge>
              )}
              {summary.childKind && (
                <Badge variant="secondary" className="text-[10px]">
                  {summary.childKind}
                </Badge>
              )}
              {summary.source && (
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  {summary.source}
                </Badge>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  )
}
