"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { AnnotatePresence } from "@miadi/annotate-core"

/** One person present on a pane's reply, as /api/tide/annotate/presence answers. */
interface PresenceEntry {
  person_id: string
  person_name: string
  client: "terminal" | "web"
  where: string
  doc: string
  block: number
  state: "writing" | "kept"
  chars: number
}

const WHERE = "the cockpit"

/** "is writing in the terminal annotating-t2:0.0", "kept a note, not sent, in the cockpit": read after the name. */
export function presenceLabel(entry: Pick<PresenceEntry, "state" | "client" | "where">): string {
  const where = entry.client === "terminal" ? `in the terminal ${entry.where}` : `in ${entry.where}`
  return `${entry.state === "writing" ? "is writing" : "kept a note, not sent,"} ${where}`
}

/**
 * Who is writing on which part of this pane's reply, for the annotator's
 * threads, and this cockpit's own note told to everyone else
 * (lib/tide-annotate-presence.ts, jgwill/Miadi#643).
 *
 * Read every five seconds. Only entries on the document the annotator holds
 * are drawn: the same reply keeps one document for every client (@miadi/tide
 * findReplyVessel), so an entry on another one is an earlier reply. The
 * person's own note in this cockpit is not drawn back to them. The words of
 * a note never travel: only its part and length.
 */
export function useReplyPresence(paneId: string, docOf: () => string | null, me: string | null) {
  const [entries, setEntries] = useState<PresenceEntry[]>([])
  const [doc, setDoc] = useState<string | null>(null)
  const docRef = useRef(docOf)
  docRef.current = docOf

  useEffect(() => {
    let live = true
    const read = async () => {
      const now = docRef.current()
      setDoc(now)
      if (!now) return
      try {
        const response = await fetch(`/api/tide/annotate/presence?pane=${encodeURIComponent(paneId)}`, { cache: "no-store" })
        if (!response.ok) return
        const data = (await response.json()) as { presence?: PresenceEntry[] }
        if (live) setEntries(data.presence ?? [])
      } catch {}
    }
    void read()
    const timer = setInterval(read, 5_000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [paneId])

  const presence: AnnotatePresence[] = entries
    .filter((entry) => entry.doc === doc && !(entry.client === "web" && entry.person_id === me && entry.where === WHERE))
    .map((entry) => ({ block: entry.block, who: entry.person_name, label: presenceLabel(entry) }))

  // This cockpit's own note: a change of part or a start or end goes at once, a change of length a second later.
  const told = useRef<{ doc: string; block: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const post = useCallback(
    (body: { doc: string; block: number; state: "writing" | "left"; chars: number }, keepalive = false) => {
      void fetch("/api/tide/annotate/presence", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pane: paneId, client: "web", where: WHERE, ...body }),
        keepalive,
      }).catch(() => {})
    },
    [paneId],
  )
  const onDraftChange = useCallback(
    (draft: { block: number; chars: number } | null) => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      const current = docRef.current()
      const was = told.current
      if (!draft || !current) {
        if (was) post({ ...was, state: "left", chars: 0 })
        told.current = null
        return
      }
      if (was && (was.block !== draft.block || was.doc !== current)) post({ ...was, state: "left", chars: 0 })
      const send = () => post({ doc: current, block: draft.block, state: "writing", chars: draft.chars })
      if (was && was.block === draft.block && was.doc === current) timer.current = setTimeout(send, 1_000)
      else send()
      told.current = { doc: current, block: draft.block }
    },
    [post],
  )
  // Leaving the cockpit or the pane while a note is open: nobody is writing here any more.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (told.current) post({ ...told.current, state: "left", chars: 0 }, true)
      told.current = null
    },
    [post],
  )

  return { presence, onDraftChange }
}
