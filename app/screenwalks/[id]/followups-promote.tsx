"use client"

// One press promotes a candidate to an open follow-up (Guillaume's hybrid of 2026-12-21, jgwill/Miadi#1323). It is the
// lifecycle's own `confirm` act (jgwill/Miadi#1241), a named confirmation: candidate → open, recorded with who promoted
// it and in what capacity. There is no plan to unfold first: one gesture is the decision, and the candidate's words and
// its segment are on the row the button sits in, and the section says beforehand what the press records. A candidate
// someone else already moved is refused by its state (409).
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { ChevronsUp, Circle, LoaderCircle, TriangleAlert } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const LINE = { alignItems: "flex-start", color: PALETTE.textDim, display: "flex", flex: "1 1 100%", fontSize: 13, gap: 6, lineHeight: 1.45, margin: 0, minWidth: 0 } as const

export function PromoteFollowUp({ walk, id, text, candidate, agent, actor, capacity }: { walk: string; id: string; text: string; candidate: boolean; agent: boolean; actor: string; capacity: { capacity: string; mandate_source: string } }) {
  const router = useRouter()
  const [sending, setSending] = useState(false)
  // The row is read again after a promotion. Until it is, the button stays busy, so no row says "candidate" and "open".
  const [reading, startReading] = useTransition()
  const busy = sending || reading
  const [error, setError] = useState<string | null>(null)
  const [promoted, setPromoted] = useState<{ owed: string | null } | null>(null)
  const said = useRef<HTMLParagraphElement>(null)

  // The button leaves the page with the candidate: the focus goes to what was said in its place.
  useEffect(() => {
    if (promoted && !reading) said.current?.focus()
  }, [promoted, reading])

  async function promote() {
    setSending(true)
    setError(null)
    const res = await fetch(`/api/screenwalks/registrations/${encodeURIComponent(walk)}/followups/${encodeURIComponent(id)}`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ act: "confirm", capacity }),
    }).catch(() => null)
    const answer = ((await res?.json().catch(() => null)) ?? {}) as { message?: string; landing?: { state: string; observed?: string } }
    setSending(false)
    if (!res?.ok) {
      // Moved meanwhile: the row is not read again by itself, since it could leave this group and take these words with it.
      // An agent's refusal can be the model's answer instead, and the door says which.
      if (res?.status === 409 && !agent) setError(`${id} is no longer a candidate: someone moved it since this page was read. Reload the page to see where it stands.`)
      else setError(answer.message ?? (res ? `Refused (HTTP ${res.status}).` : "The registry did not answer. Try again."))
      return
    }
    setPromoted({ owed: answer.landing?.state === "owed" ? (answer.landing.observed ?? "see the server log") : null })
    startReading(() => router.refresh())
  }

  if (promoted && !reading) {
    return (
      <p ref={said} tabIndex={-1} role="status" style={{ ...LINE, outline: "none" }}>
        {promoted.owed ? <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} /> : <Circle aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}
        <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
          {id} is open. Nobody has claimed it yet.{candidate ? " Reload the page to see its row." : ""}{promoted.owed ? ` Not yet landed in the chronicle: ${promoted.owed}.` : ""}
        </span>
      </p>
    )
  }
  if (!candidate && !reading) return null
  return (
    <>
      <button
        type="button"
        className="miadi-press"
        disabled={busy}
        aria-busy={busy}
        onClick={promote}
        aria-label={`Promote ${id} to an open follow-up: ${text}`}
        title={`Promote ${id} to an open follow-up, under your name, ${actor}`}
        style={{ alignItems: "center", border: `1px solid ${busy ? PALETTE.muted2 : PALETTE.borderMid}`, borderRadius: 8, color: busy ? PALETTE.textDim : PALETTE.accent, display: "inline-flex", flex: "0 0 auto", fontSize: 13, gap: 6, marginLeft: "auto", minHeight: 34, outlineColor: PALETTE.accent, padding: "4px 10px" }}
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
