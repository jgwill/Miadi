"use client"

/**
 * The way from a ceremony's page to its drawings (rispecs/ceremony-drawings/SPEC.md D5, jgwill/Miadi#1197):
 * how many it holds and how many marks wait on the companion. Shown also when it holds none, since the first
 * one is brought in there. Nothing for a reader refused, nor for a ceremony held outside any episode.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, Shapes } from "lucide-react"

interface Summary { href: string; held: boolean; count: number; waiting: number; companion: { name: string } | null }

export function CeremonyDrawingsLink({ ceremonyId }: { ceremonyId: string }) {
  const [held, setHeld] = useState<Summary | null>(null)
  useEffect(() => {
    let live = true
    fetch(`/api/ceremony/${encodeURIComponent(ceremonyId)}/drawings?summary=1`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Summary>) : null))
      .then((summary) => live && setHeld(summary))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [ceremonyId])

  if (!held?.held) return null
  const facts = held.count === 0
    ? "None yet. Bring one in from an episode."
    : [`${held.count} drawing${held.count === 1 ? "" : "s"}`, held.waiting ? `${held.waiting} mark${held.waiting === 1 ? "" : "s"} waiting on ${held.companion?.name ?? "a companion"}` : ""].filter(Boolean).join(", ")
  return (
    <Link id="drawings" href={held.href} className="miadi-press flex min-h-[52px] scroll-mt-12 items-center gap-3 rounded-lg border bg-card px-4 py-2 text-card-foreground">
      <Shapes size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} className="text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">Drawings of this ceremony</span>
        <span className="block text-sm text-muted-foreground">{facts}</span>
      </span>
      <ArrowRight size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
    </Link>
  )
}
