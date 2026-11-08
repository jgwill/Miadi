"use client"

/**
 * "Say something" (jgwill/Miadi#868, K7d): one turn, with the addresses it is about, posted to the
 * episode's root circle as the signed-in person. An episode with no circle that answers gets the
 * words as an open item in its Attention card instead. Closed until opened, so a list of missions
 * stays a list until someone asks to speak.
 */

import { useState } from "react"
import { LoaderCircle, MessageSquarePlus, Send, X } from "lucide-react"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface MainCircle {
  circle?: { name?: string }
  ceremony?: { id?: string } | null
}

export function SaySomething({ episode, addresses, label = "Say something" }: {
  /** The episode's folder name, as the room opens at it. */
  episode: string
  /** Addresses the words are about; each goes on its own line after the words. */
  addresses: string[]
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)
  const base = `/api/chronicle/episodes/${encodeURIComponent(episode)}`

  async function send(event: React.FormEvent) {
    event.preventDefault()
    const words = text.trim()
    if (!words) return
    setBusy(true)
    setOutcome(null)
    try {
      const read = await fetch(`${base}/circle`, { credentials: "include", cache: "no-store" })
      const circle = (await read.json().catch(() => ({}))) as { main?: MainCircle | null; message?: string; error?: string }
      if (!read.ok) throw new Error(circle.message ?? circle.error ?? `HTTP ${read.status}`)
      const ceremony = circle.main?.ceremony?.id
      if (circle.main && !ceremony) throw new Error(`${circle.main.circle?.name ?? "The root circle"} has no open ceremony to speak in yet.`)
      if (ceremony) {
        const said = [words, ...addresses].join("\n\n")
        const r = await fetch(`/api/ceremony/${encodeURIComponent(ceremony)}/turns`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ said }),
        })
        const turn = (await r.json().catch(() => ({}))) as { error?: string }
        if (!r.ok) throw new Error(turn.error ?? `HTTP ${r.status}`)
        setOutcome({ ok: true, text: `Said in ${circle.main?.circle?.name ?? "the root circle"}.` })
      } else {
        const r = await fetch(`${base}/attention`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: words, depth: addresses }),
        })
        const item = (await r.json().catch(() => ({}))) as { message?: string; error?: string }
        if (!r.ok) throw new Error(item.message ?? item.error ?? `HTTP ${r.status}`)
        setOutcome({ ok: true, text: "No root circle answers here, so the words are an open item in the room's Attention card." })
      }
      setText("")
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="miadi-press"
        style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 7, padding: "5px 12px 5px 10px", borderRadius: 10, fontSize: 12, fontWeight: 700, color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", minHeight: 34 }}
      >
        <MessageSquarePlus size={15} strokeWidth={1.9} color={PALETTE.accent} aria-hidden style={{ flex: "0 0 auto" }} />
        {label}
      </button>
    )
  }

  return (
    <form onSubmit={send} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <textarea
        required
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="What you want the circle to hear"
        style={{ width: "100%", boxSizing: "border-box", padding: "7px 10px", borderRadius: 7, background: PALETTE.cardAlt, border: `1px solid ${PALETTE.border}`, color: PALETTE.text, fontSize: 14, fontFamily: "inherit", resize: "vertical" }}
      />
      {addresses.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, overflowWrap: "anywhere" }}>
          {addresses.map((a) => (
            <span key={a}>{a}</span>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="submit"
          disabled={busy || !text.trim()}
          style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "6px 14px", borderRadius: 10, fontSize: 12.5, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit", minHeight: 34 }}
        >
          {busy ? <LoaderCircle size={15} aria-hidden className="animate-spin motion-reduce:animate-none" style={{ flex: "0 0 auto" }} /> : <Send size={15} aria-hidden style={{ flex: "0 0 auto" }} />}
          {busy ? "Saying…" : "Say it"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            setOutcome(null)
          }}
          title="Cancel"
          aria-label="Cancel"
          className="miadi-press"
          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 10, color: PALETTE.faint, border: `1px solid ${PALETTE.border}`, cursor: "pointer" }}
        >
          <X size={16} strokeWidth={1.9} aria-hidden />
        </button>
      </div>
      {outcome && (
        <div role="status" style={{ fontSize: 12.5, color: outcome.ok ? PALETTE.textDim : PALETTE.accentSoft }}>
          {outcome.text}
        </div>
      )}
    </form>
  )
}
