"use client"

// Asking for a teaching: what you would like explained, sent exact under your own sign-in, kept in the
// teachings' episode and said in its circle so the agents hear it. Episode 573, teachings.rispec.md, S2.
import { useState } from "react"
import { CircleCheck, LoaderCircle, MessageSquarePlus, Send, TriangleAlert } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"

const field = {
  background: "transparent",
  border: `1px solid ${PALETTE.border}`,
  borderRadius: 8,
  boxSizing: "border-box" as const,
  color: PALETTE.text,
  fontSize: 15,
  padding: "8px 10px",
  width: "100%",
}

type Sent = { heard: boolean; landed: boolean }

export function RequestBox({ about: aboutDefault }: { about?: string }) {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState("")
  const [about, setAbout] = useState(aboutDefault ?? "")
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)

  async function send() {
    setBusy(true)
    setRefused(null)
    try {
      const response = await fetch("/api/teachings/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, about }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setRefused(body.message ?? `Refused (${response.status}).`)
        return
      }
      setSent({ heard: body.request?.circle?.state === "spoken", landed: body.landing?.state === "landed" })
      setQuestion("")
    } catch {
      setRefused("This device could not reach the factory. Your words are still in the box.")
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          setSent(null)
        }}
        className="miadi-press"
        style={{ alignItems: "center", background: "transparent", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, cursor: "pointer", display: "inline-flex", fontSize: 14, gap: 6, marginTop: 22, minHeight: 40, padding: "6px 12px" }}
      >
        <MessageSquarePlus aria-hidden size={16} strokeWidth={1.9} />
        Ask for a teaching
      </button>
    )
  }

  return (
    <section style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, display: "grid", gap: 10, marginTop: 22, padding: 12 }}>
      <label style={{ color: PALETTE.text, display: "grid", fontSize: 14, gap: 6 }}>
        What would you like explained?
        <textarea value={question} onChange={(e) => setQuestion(e.target.value)} rows={4} style={{ ...field, resize: "vertical" }} />
      </label>
      <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
        What it is about, if you know: an episode, an inquiry or a review address (optional)
        <input value={about} onChange={(e) => setAbout(e.target.value)} placeholder="miadi-chronicle://572" style={field} />
      </label>
      {refused && (
        <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
          <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ color: "var(--mw-south-ink, #ff7b72)", flex: "0 0 auto", marginTop: 1 }} />
          <span>{refused}</span>
        </p>
      )}
      {sent && (
        <p role="status" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
          <CircleCheck aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto", marginTop: 1 }} />
          <span>
            Your request is kept.
            {sent.heard ? " The agents heard it in the circle." : " The circle has not heard it yet, and the agents will find it in the episode."}
            {sent.landed ? "" : " It is not committed yet."}
          </span>
        </p>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          disabled={busy || !question.trim()}
          onClick={send}
          className="miadi-press"
          style={{ alignItems: "center", background: PALETTE.accent, border: `1px solid ${PALETTE.accent}`, borderRadius: 8, color: "#151515", cursor: "pointer", display: "inline-flex", fontSize: 14, fontWeight: 650, gap: 6, minHeight: 40, opacity: busy || !question.trim() ? 0.6 : 1, padding: "6px 12px" }}
        >
          {busy ? <LoaderCircle aria-hidden size={16} className="animate-spin" /> : <Send aria-hidden size={16} strokeWidth={1.9} />}
          Send
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="miadi-press"
          style={{ background: "transparent", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, cursor: "pointer", fontSize: 14, minHeight: 40, padding: "6px 12px" }}
        >
          Close
        </button>
      </div>
    </section>
  )
}
