"use client"

/**
 * The way from a ceremony's page to its drawings (rispecs/ceremony-drawings/SPEC.md D5, jgwill/Miadi#1197):
 * how many it holds, how many answers wait on the person, and how many marks wait on the companion. Shown also when it holds none, since the first
 * one is brought in there. Nothing for a reader refused, nor for a ceremony held outside any episode.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, CircleDashed, MessageSquareText, Shapes } from "lucide-react"

interface Summary { href: string; held: boolean; count: number; waiting: number; answers: number; companion: { name: string } | null }

export function CeremonyDrawingsLink({ ceremonyId, onShown }: { ceremonyId: string; onShown?: (shown: boolean) => void }) {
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

  const shown = held?.held === true
  useEffect(() => { onShown?.(shown) }, [shown, onShown])

  if (!held?.held) return null
  const many = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
  return (
    <Link id="drawings" href={held.href} className="miadi-press flex min-h-[52px] scroll-mt-12 items-center gap-3 rounded-lg border bg-card px-4 py-2 text-card-foreground">
      <Shapes size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} className="text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">Drawings of this ceremony</span>
        <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          <span>{held.count === 0 ? "None yet. Bring one in from an episode." : many(held.count, "drawing")}</span>
          {held.answers > 0 && <span className="inline-flex items-center gap-1 font-semibold text-foreground"><MessageSquareText size={14} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />{many(held.answers, "answer")}</span>}
          {held.waiting > 0 && <span className="inline-flex items-center gap-1"><CircleDashed size={14} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />{held.waiting} waiting on {held.companion?.name ?? "a companion"}</span>}
        </span>
      </span>
      <ArrowUpRight size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} className="text-amber-700 dark:text-[#d4a843]" />
    </Link>
  )
}
