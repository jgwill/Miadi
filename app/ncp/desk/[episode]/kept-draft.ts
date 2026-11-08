"use client"

// Keeps one slot of the desk (the card being written, or the frame) in this browser
// until it is saved or cleared. The rule and what it never does: lib/desk-draft.mjs.
// Ref: jgwill/Miadi#955.
import { useEffect, useRef, useState } from "react"
import { clearDraft, deskStorage, draftKey, readDraft, writeDraft, type KeptDraft } from "@/lib/desk-draft.mjs"

export type DraftOnPage = Omit<KeptDraft, "at">

export function useKeptDraft({
  episode,
  author,
  slot,
  enabled,
  draft,
  onRestore,
}: {
  episode: string
  author: string
  slot: string
  /** Only someone who can write this desk keeps a draft of it. */
  enabled: boolean
  /** What the page holds that differs from what is saved, or null when there is nothing to keep. */
  draft: DraftOnPage | null
  onRestore: (kept: KeptDraft) => void
}) {
  const key = draftKey(episode, author, slot)
  // Nothing is written for a key until it has been read, so an empty page never wipes what a closed tab left.
  const [readKey, setReadKey] = useState<string | null>(null)
  const [restored, setRestored] = useState<KeptDraft | null>(null)
  const [failed, setFailed] = useState(false)
  const [otherTab, setOtherTab] = useState(false)
  const serialized = draft ? JSON.stringify(draft) : null
  const latest = useRef({ onRestore, text: draft?.text ?? null })
  useEffect(() => {
    latest.current = { onRestore, text: draft?.text ?? null }
  })

  useEffect(() => {
    if (!enabled) return
    const storage = deskStorage()
    if (!storage) {
      setFailed(true)
      return
    }
    const kept = readDraft(storage, key)
    setRestored(kept)
    setOtherTab(false)
    if (kept) latest.current.onRestore(kept)
    setReadKey(key)
  }, [enabled, key])

  useEffect(() => {
    if (!enabled || readKey !== key) return
    const storage = deskStorage()
    if (!storage) return
    if (serialized === null) {
      clearDraft(storage, key)
      setRestored(null)
      setFailed(false)
      return
    }
    setFailed(!writeDraft(storage, key, { ...(JSON.parse(serialized) as DraftOnPage), at: new Date().toISOString() }))
  }, [enabled, key, readKey, serialized])

  // Another tab of this browser wrote the same slot, or saved or cleared it.
  useEffect(() => {
    if (!enabled) return
    const listen = (event: StorageEvent) => {
      if (event.key !== key) return
      if (event.newValue === null) {
        setOtherTab(false)
        return
      }
      try {
        setOtherTab((JSON.parse(event.newValue) as { text?: unknown }).text !== latest.current.text)
      } catch {
        setOtherTab(false)
      }
    }
    window.addEventListener("storage", listen)
    return () => window.removeEventListener("storage", listen)
  }, [enabled, key])

  return { restored, failed, otherTab }
}
