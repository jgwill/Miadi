"use client"

import type { Direction, DirectionItem } from "@/lib/pde-types"
import { DIRECTION_META } from "@/lib/pde-types"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface DirectionCardProps {
  direction: Direction
  items: DirectionItem[]
}

function confidenceVariant(confidence: number): "default" | "secondary" | "outline" {
  if (confidence >= 0.8) return "default"
  if (confidence >= 0.5) return "secondary"
  return "outline"
}

export function DirectionCard({ direction, items }: DirectionCardProps) {
  const meta = DIRECTION_META[direction]

  return (
    <Card
      className="overflow-hidden"
      style={{ borderTopColor: meta.color, borderTopWidth: 3 }}
    >
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <span className="text-xl">{meta.emoji}</span>
          {meta.name}
        </CardTitle>
        <CardDescription>{meta.desc}</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No items in this direction</p>
        ) : (
          <ul className="space-y-2">
            {items.map((item, i) => (
              <li
                key={i}
                className={`flex items-start justify-between gap-2 text-sm ${
                  item.implicit ? "italic text-muted-foreground" : ""
                }`}
              >
                <span className="flex-1 min-w-0">
                  {item.implicit && (
                    <span className="text-xs mr-1 opacity-60">(implicit)</span>
                  )}
                  {item.text}
                </span>
                {item.confidence !== undefined && (
                  <Badge
                    variant={confidenceVariant(item.confidence)}
                    className="shrink-0 text-xs"
                  >
                    {Math.round(item.confidence * 100)}%
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
