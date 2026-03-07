"use client"

import type { AmbiguityFlag } from "@/lib/pde-types"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

interface AmbiguityFlagsProps {
  flags: AmbiguityFlag[]
}

export function AmbiguityFlags({ flags }: AmbiguityFlagsProps) {
  if (flags.length === 0) return null

  return (
    <Card className="border-amber-300 dark:border-amber-700">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <span>⚠️</span>
          Ambiguity Flags
          <span className="text-sm font-normal text-muted-foreground">
            ({flags.length})
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {flags.map((flag, i) => (
            <li
              key={i}
              className="rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3"
            >
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <span>⚠️</span>
                {flag.text}
              </p>
              {flag.suggestion && (
                <p className="text-sm text-muted-foreground mt-1 ml-6">
                  {flag.suggestion}
                </p>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
