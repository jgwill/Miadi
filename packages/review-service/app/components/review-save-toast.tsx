"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Check, CircleAlert, Info, X } from "lucide-react"
import { cn } from "@/lib/utils"

type Tone = "success" | "info" | "error"

type ReviewSaveToastProps = {
  saved?: string
  unchanged?: string
  deleted?: string
  urlUpdated?: string
  error?: string
}

function resolveStatus({
  saved,
  unchanged,
  deleted,
  urlUpdated,
  error,
}: ReviewSaveToastProps): { tone: Tone; message: string } | null {
  if (saved) return { tone: "success", message: `Saved — now on version ${saved}` }
  if (urlUpdated)
    return { tone: "success", message: "Source video URL updated" }
  if (unchanged)
    return { tone: "info", message: `No changes — still on version ${unchanged}` }
  if (deleted)
    return {
      tone: "success",
      message: `Deleted (${deleted} version${deleted === "1" ? "" : "s"})`,
    }
  if (error === "missing-video")
    return { tone: "error", message: "No YouTube link found in the first lines" }
  if (error === "invalid-url")
    return { tone: "error", message: "That YouTube URL could not be parsed" }
  if (error === "generation-failed")
    return { tone: "error", message: "Could not auto-generate — try again" }
  if (error) return { tone: "error", message: "That action could not be completed" }
  return null
}

// Keys the toast reacts to; everything else in the URL is preserved on cleanup.
const STATUS_KEYS = ["saved", "unchanged", "deleted", "urlUpdated", "error"] as const

export function ReviewSaveToast(props: ReviewSaveToastProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // A signature so re-triggering the same status (e.g. saving twice in a row)
  // re-shows the toast even though the resolved message is identical.
  const status = resolveStatus(props)
  const signature = status
    ? `${props.saved ?? ""}|${props.unchanged ?? ""}|${props.deleted ?? ""}|${props.urlUpdated ?? ""}|${props.error ?? ""}`
    : ""

  // Capture the status into local state so the toast survives the URL cleanup
  // below (which strips the params and would otherwise clear the props and
  // unmount the toast immediately).
  const [shown, setShown] = useState<{ tone: Tone; message: string } | null>(null)
  const [leaving, setLeaving] = useState(false)
  const lastSignature = useRef<string | null>(null)

  useEffect(() => {
    if (!signature || !status) return
    if (lastSignature.current === signature) return
    lastSignature.current = signature

    setShown(status)
    setLeaving(false)

    // Strip the status params from the URL so a refresh won't replay the toast
    // and it reads as a transient confirmation rather than persistent state.
    const next = new URLSearchParams(searchParams.toString())
    let mutated = false
    for (const key of STATUS_KEYS) {
      if (next.has(key)) {
        next.delete(key)
        mutated = true
      }
    }
    if (mutated) {
      const query = next.toString()
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
    }

    const fadeTimer = setTimeout(() => setLeaving(true), 2200)
    const hideTimer = setTimeout(() => setShown(null), 2600)
    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(hideTimer)
    }
  }, [signature, status, pathname, router, searchParams])

  if (!shown) return null

  const Icon =
    shown.tone === "success" ? Check : shown.tone === "error" ? CircleAlert : Info

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed left-1/2 top-4 z-[100000] flex -translate-x-1/2 items-center gap-2 rounded-full py-1.5 pl-2.5 pr-2 text-xs font-medium shadow-md ring-1",
        "duration-300 animate-in fade-in slide-in-from-top-2",
        leaving && "duration-500 animate-out fade-out slide-out-to-top-2",
        shown.tone === "success" &&
          "bg-primary text-primary-foreground ring-primary/20",
        shown.tone === "info" && "bg-secondary text-secondary-foreground ring-border",
        shown.tone === "error" && "bg-destructive text-white ring-destructive/30",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{shown.message}</span>
      <button
        type="button"
        onClick={() => {
          setLeaving(true)
          setTimeout(() => setShown(null), 400)
        }}
        aria-label="Dismiss"
        className="pointer-events-auto flex size-5 items-center justify-center rounded-full opacity-60 transition hover:opacity-100"
      >
        <X className="size-3" aria-hidden="true" />
      </button>
    </div>
  )
}
