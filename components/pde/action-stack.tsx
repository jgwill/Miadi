"use client"

import type { ActionItem } from "@/lib/pde-types"
import { DIRECTION_META } from "@/lib/pde-types"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

interface ActionStackProps {
  items: ActionItem[]
}

export function ActionStack({ items }: ActionStackProps) {
  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-6">
          <p className="text-sm text-muted-foreground italic">No action items</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Action Stack</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3">
          {items.map((item, i) => {
            const meta = item.direction ? DIRECTION_META[item.direction] : null
            const dirColor = meta?.color ?? "currentColor"

            return (
              <li
                key={i}
                className={`flex items-start gap-3 text-sm ${
                  item.completed ? "line-through opacity-50" : ""
                }`}
              >
                <span
                  className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold shrink-0 text-white"
                  style={{ backgroundColor: dirColor }}
                >
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {meta && <span className="text-sm">{meta.emoji}</span>}
                    <span className="font-medium">{item.text}</span>
                  </div>
                  {item.dependsOn && item.dependsOn.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      depends on: {item.dependsOn.join(", ")}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
