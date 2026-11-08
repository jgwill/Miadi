"use client"

/**
 * Begin an episode from a review: the episode door mints it with the review's
 * title, holds the review, and opens a talking circle about it for a signed-in
 * person. Shown only to a reader the door would let mint. jgwill/Miadi#682.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { PALETTE } from "../lib/theme"

type Hold = { state: "opened" | "already-open"; ceremony: string } | { state: "owed" | "skipped"; reason: string }

interface Minted {
  identity?: { name: string; number?: number }
  review?: { ceremony?: Hold } | null
  fromReview?: string[]
  message?: string
  error?: string
}

const field: React.CSSProperties = {
  flex: "1 1 260px",
  minWidth: 200,
  padding: "7px 10px",
  borderRadius: 7,
  background: PALETTE.card,
  border: `1px solid ${PALETTE.border}`,
  color: PALETTE.text,
  fontSize: 12.5,
  fontFamily: "inherit",
}

export function BeginFromReview() {
  const [canMint, setCanMint] = useState(false)
  const [open, setOpen] = useState(false)
  const [review, setReview] = useState("")
  const [title, setTitle] = useState("")
  const [withCircle, setWithCircle] = useState(true)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string; room?: string; ceremony?: string } | null>(null)

  useEffect(() => {
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { mint?: boolean } }) => setCanMint(body.capabilities?.mint === true))
      .catch(() => setCanMint(false))
  }, [])

  if (!canMint) return null

  async function begin(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setResult(null)
    try {
      const r = await fetch("/api/chronicle/episodes", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review: review.trim(), ...(title.trim() ? { title: title.trim() } : {}), ...(withCircle ? {} : { ceremony: false }) }),
      })
      const body = (await r.json().catch(() => ({}))) as Minted
      if (!r.ok || !body.identity) {
        setResult({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
        return
      }
      const hold = body.review?.ceremony
      const circle =
        hold && (hold.state === "opened" || hold.state === "already-open")
          ? "A talking circle about the review is open."
          : hold?.state === "skipped"
            ? "No talking circle was opened, as asked."
            : `The talking circle is owed: ${hold && "reason" in hold ? hold.reason : "no reason given"}`
      setResult({
        ok: true,
        text: `Episode ${body.identity.number ?? ""} is born from the review. ${circle}`,
        room: body.identity.name,
        ceremony: hold && "ceremony" in hold ? hold.ceremony : undefined,
      })
      setReview("")
      setTitle("")
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ marginBottom: 16 }}>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ padding: "6px 12px", borderRadius: 8, fontSize: 12.5, fontWeight: 700, cursor: "pointer", background: "transparent", color: PALETTE.faint, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
        >
          + Begin an episode from a review
        </button>
      ) : (
        <form onSubmit={begin} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <input aria-label="Review URL" required value={review} onChange={(e) => setReview(e.target.value)} placeholder="Review URL — https://miadi-review-service.vercel.app/review/…" style={field} />
          <input aria-label="Episode title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (default: the review's)" style={{ ...field, flex: "0 1 240px" }} />
          <label style={{ fontSize: 12.5, color: PALETTE.textDim, display: "flex", gap: 6, alignItems: "center" }}>
            <input id="begin-with-circle" type="checkbox" checked={withCircle} onChange={(e) => setWithCircle(e.target.checked)} />
            Open a talking circle
          </label>
          <button
            type="submit"
            disabled={busy}
            style={{ padding: "7px 13px", borderRadius: 7, fontSize: 12.5, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
          >
            {busy ? "Minting…" : "Begin the episode"}
          </button>
          <button type="button" onClick={() => setOpen(false)} style={{ padding: "7px 10px", borderRadius: 7, fontSize: 12.5, background: "transparent", color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer" }}>
            Cancel
          </button>
        </form>
      )}
      {result && (
        <div role="status" style={{ marginTop: 8, fontSize: 12.5, color: result.ok ? PALETTE.textDim : PALETTE.accentSoft }}>
          {result.text}{" "}
          {result.room && (
            <Link href={`/chronicle/${encodeURIComponent(result.room)}`} style={{ color: PALETTE.accent }}>
              Open the room →
            </Link>
          )}{" "}
          {result.ceremony && (
            <Link href={`/ceremony/${encodeURIComponent(result.ceremony)}`} style={{ color: PALETTE.accent }}>
              Enter the circle →
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
