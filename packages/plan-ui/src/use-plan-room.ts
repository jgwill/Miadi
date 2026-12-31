"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { askAbout, carryDraft, emptyDraft, type AnswerDraft, type PlanRoom, type ReadingChange } from "@miadi/plan-insight/reading"
import type { PlanUiHost } from "./host.js"
import type { PlanRoomTransport } from "./transport.js"

const words = (e: unknown, otherwise: string) => (e instanceof Error && e.message ? e.message : otherwise)

/** Runs `load` now and every `ms` while the page is on screen. */
export function useEvery(load: () => Promise<void> | void, ms: number) {
  useEffect(() => {
    void load()
    const t = setInterval(() => { if (!document.hidden) void load() }, ms)
    return () => clearInterval(t)
  }, [load, ms])
}

/** One room, read again every six seconds while the page is visible, and its episodes once per reading. */
export function usePlanRoom(transport: PlanRoomTransport, id: string) {
  const [room, setRoom] = useState<PlanRoom | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [episodes, setEpisodes] = useState<{ path: string; number?: number }[]>([])
  const load = useCallback(async () => {
    try {
      setRoom(await transport.room(id))
      setError(null)
    } catch (e) {
      setError(words(e, "The plan could not be read."))
    }
  }, [transport, id])
  useEvery(load, 6_000)
  const readings = room?.reading?.version
  useEffect(() => {
    // The episodes come from another host: a page that cannot name them still shows the plan.
    if (readings) void transport.episodes?.(id).then(setEpisodes, () => {})
  }, [transport, id, readings])
  return { room, error, episodes, load }
}

export type EditDraft = (next: (d: AnswerDraft) => AnswerDraft) => void
type Kept = NonNullable<PlanUiHost["storage"]>

/** Where a draft is kept: what the host gives, else the browser's own storage when it lets us. */
const keptIn = (storage?: Kept): Kept | null => {
  try { return storage ?? (typeof window === "undefined" ? null : window.localStorage) } catch { return null }
}

/**
 * What the person decided so far, kept through a reload. When Miette files again meanwhile, a choice stays
 * only where the change still reads the same, and `carried` names the ones that are open again.
 */
export function useAnswerDraft(room: PlanRoom | null, id: string, storage?: Kept) {
  const key = `miadi-plan-answer:${id}`
  const [draft, setDraft] = useState<AnswerDraft>(() => emptyDraft(null, null))
  const [carried, setCarried] = useState<Omit<ReturnType<typeof carryDraft>, "draft"> | null>(null)
  const held = useRef<AnswerDraft | null>(null)
  const plan = room?.plan?.file ?? null
  const reading = room?.reading?.file ?? null
  const changes = room?.reading?.changes
  const keep = useCallback((d: AnswerDraft) => {
    held.current = d
    setDraft(d)
    try { keptIn(storage)?.setItem(key, JSON.stringify(d)) } catch { /* a private window keeps it in memory */ }
  }, [key, storage])
  useEffect(() => {
    if (!changes && !plan) return
    let from = held.current
    if (!from) try { from = { ...emptyDraft(plan, reading), ...(JSON.parse(keptIn(storage)?.getItem(key) ?? "null") as AnswerDraft | null) } } catch { /* unreadable: start again */ }
    const next = carryDraft(from ?? emptyDraft(plan, reading), { plan, reading, changes: changes ?? [] })
    if (next.draft === held.current) return
    keep(next.draft)
    setCarried(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the file names say when the changes are others
  }, [key, plan, reading, keep])
  const change = useCallback<EditDraft>((next) => { if (held.current) keep(next(held.current)) }, [keep])
  return { draft, change, carried }
}

/** What is typed to Miette, kept through a reload. Asking about a change adds to it. */
export function useAsk(id: string, storage?: Kept) {
  const key = `miadi-plan-ask:${id}`
  const [text, setKept] = useState("")
  const typed = useRef("")
  typed.current = text
  useEffect(() => { try { setKept(keptIn(storage)?.getItem(key) ?? "") } catch { /* a private window starts empty */ } }, [key, storage])
  const setText = useCallback((s: string) => {
    setKept(s)
    try { if (s) keptIn(storage)?.setItem(key, s); else keptIn(storage)?.removeItem(key) } catch { /* it stays in memory */ }
  }, [key, storage])
  const about = useCallback((c: ReadingChange) => setText(askAbout(typed.current, c)), [setText])
  return { text, setText, about }
}
