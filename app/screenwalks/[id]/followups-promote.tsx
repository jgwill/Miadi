"use client"

// One press promotes a candidate to an open follow-up (Guillaume's hybrid of 2026-12-21, jgwill/Miadi#1323). It is the
// lifecycle's own `confirm` act (jgwill/Miadi#1241), a named confirmation: candidate → open, recorded with who promoted
// it and in what capacity. There is no plan to unfold first: one gesture is the decision, and the candidate's words and
// its segment are on the row the button sits in. A candidate someone else already moved is refused by its state (409).
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { ChevronsUp, CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const LINE = { alignItems: "flex-start", color: PALETTE.textDim, display: "flex", flex: "1 1 100%", fontSize: 13, gap: 6, lineHeight: 1.45, margin: 0, minWidth: 0 } as const

export function PromoteFollowUp({ walk, id, text, candidate, actor, capacity }: { walk: string; id: string; text: string; candidate: boolean; actor: string; capacity: { capacity: string; mandate_source: string } }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [promoted, setPromoted] = useState<{ owed: string | null } | null>(null)
  const said = useRef<HTMLParagraphElement>(null)

  // The button leaves the page with the candidate: the focus goes to what was said in its place.
  useEffect(() => {
    if (promoted) said.current?.focus()
  }, [promoted])

  async function promote() {
    setBusy(true)
    setError(null)
    const res = await fetch(`/api/screenwalks/registrations/${encodeURIComponent(walk)}/followups/${encodeURIComponent(id)}`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ act: "confirm", capacity }),
    }).catch(() => null)
    const answer = ((await res?.json().catch(() => null)) ?? {}) as { message?: string; landing?: { state: string; observed?: string } }
    setBusy(false)
    if (!res?.ok) {
      setError(answer.message ?? (res ? `Refused (HTTP ${res.status}).` : "The registry did not answer. Try again."))
      // Refused because it moved meanwhile: the row is read again, so it shows where the follow-up stands.
      if (res?.status === 409) router.refresh()
      return
    }
    setPromoted({ owed: answer.landing?.state === "owed" ? (answer.landing.observed ?? "see the server log") : null })
    router.refresh()
  }

  if (promoted) {
    return (
      <p ref={said} tabIndex={-1} role="status" style={{ ...LINE, outline: "none" }}>
        {promoted.owed ? <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} /> : <CircleCheck aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}
        <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          {id} is open, promoted under your name, {actor}. Nobody has claimed it yet.{promoted.owed ? ` Not yet landed in the chronicle: ${promoted.owed}.` : ""}
        </span>
      </p>
    )
  }
  if (!candidate) return null
  return (
    <>
      <button
        type="button"
        className="miadi-press"
        disabled={busy}
        aria-busy={busy}
        onClick={promote}
        aria-label={`Promote ${id} to an open follow-up: ${text}`}
        title={`Promote ${id} to an open follow-up, under your name`}
        style={{ alignItems: "center", border: `1px solid ${busy ? PALETTE.muted2 : PALETTE.borderMid}`, borderRadius: 8, color: busy ? PALETTE.faint : PALETTE.accent, display: "inline-flex", flex: "0 0 auto", fontSize: 13, gap: 6, marginLeft: "auto", minHeight: 34, outlineColor: PALETTE.accent, padding: "4px 10px" }}
      >
        {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <ChevronsUp aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
        Promote
      </button>
      {error && (
        <p role="alert" style={{ ...LINE, color: PALETTE.text }}>
          <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{error}</span>
        </p>
      )}
    </>
  )
}
