"use client"

/**
 * The belts of the episode a ceremony is bound to, for reading during the
 * ceremony (`@miadi/wampum-ui`): as the bridge draws them, and arranged by
 * thread as a reading view. Shown only when the episode holds a crossing.
 * Nothing here weaves or chooses. Ref: jgwill/Miadi#780.
 */

import { useEffect, useState } from "react"
import type { BeltData } from "@miadi/wampum-ui"
import { BeltViews } from "@miadi/wampum-ui/react"
import "@miadi/wampum-ui/styles.css"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function EpisodeBelts({ episodePath, episodeNumber }: { episodePath: string; episodeNumber?: number }) {
  const [belts, setBelts] = useState<BeltData[]>([])
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    let live = true
    fetch(`/api/chronicle/episodes/${encodeURIComponent(episodePath)}/belts`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { belts: [] }))
      .then((body) => {
        if (!live || !Array.isArray(body.belts)) return
        setBelts(body.belts)
        setIndex(Math.max(0, body.belts.length - 1))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [episodePath])

  if (belts.length === 0) return null
  const current = belts[index] ?? belts[0]!
  return (
    <Card>
      <CardHeader>
        <CardTitle>The belt of episode {episodeNumber ?? episodePath}</CardTitle>
        <CardDescription>
          {belts.length === 1 ? "One belt" : `${belts.length} belts`} made by the bridge from this episode&apos;s records, to read during the ceremony. Its
          notation, shape and category wait for the people who weave it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? "Close the belt" : "Open the belt"}
          </Button>
          {open &&
            belts.length > 1 &&
            belts.map((b, i) => (
              <Button key={b.key} variant={i === index ? "secondary" : "ghost"} aria-pressed={i === index} onClick={() => setIndex(i)}>
                {b.caption?.split(" · ")[1]?.split(",")[0] ?? `belt ${i + 1}`}
              </Button>
            ))}
        </div>
        {open && (
          <BeltViews
            key={current.key}
            data={current}
            positionsLabel="the engine's four seeded positions; this episode has registered none of its own yet"
          />
        )}
      </CardContent>
    </Card>
  )
}
