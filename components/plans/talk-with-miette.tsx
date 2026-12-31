"use client"

/**
 * The conversation with Miette's seat, beside the plan she read: her last replies from her transcript
 * (/api/tide/transcript) and a box that writes to her (/api/tide/steer), with the session named in each
 * request so words for her never reach another pane.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { LoaderCircle, Send, SquareTerminal, TriangleAlert } from "lucide-react"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { PROSE_VARS } from "@/app/chronicle/lib/theme"
import { confirmStyle, FAILED, FIELD, glyph, IconAction, spinner } from "@/components/research/pieces"
import { stamp } from "./facts"
import type { DialogueEntry } from "@/components/tide/pane-inspector"
import { tideHref } from "@/lib/tide-missions"

interface Dialogue { agent?: { status?: string | null } | null; entries: DialogueEntry[]; total: number }

/** What a machine typed into her seat: tide's own wake line says that no person wrote it. */
const NOT_A_PERSON = /^(?:Tide woke this session, and no person typed this line|<task-notification>|MIETTE WAKE\b)/

/** Her words and what was written to her. Her tool calls stay in the cockpit, one press away. */
const spoken = (entries: DialogueEntry[]) => entries.filter((e) => (e.role === "agent" || e.role === "human") && e.text?.trim() && !NOT_A_PERSON.test(e.text.trim()))

export function TalkWithMiette({ pane, session, text, setText }: { pane: string; session: string; text: string; setText: (s: string) => void }) {
  const [talk, setTalk] = useState<Dialogue | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [unread, setUnread] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  // More was said above what shows: the top fades instead of cutting a sentence.
  const [above, setAbove] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch(`/api/tide/transcript?pane=${encodeURIComponent(pane)}&limit=60`).catch(() => null)
    const data = (await r?.json().catch(() => null)) as (Dialogue & { error?: string }) | null
    if (r?.ok && data?.entries) { setTalk(data); setUnread(false) } else setUnread(true)
  }, [pane])
  useEffect(() => {
    void load()
    const t = setInterval(() => { if (!document.hidden) void load() }, 4_000)
    return () => clearInterval(t)
  }, [load])

  const said = spoken(talk?.entries ?? []).slice(-8)
  const newest = said.at(-1)
  // The newest message opens at its first line: a long one scrolled to its end would hide who speaks.
  useEffect(() => {
    const el = box.current
    const last = el?.querySelector<HTMLElement>("[data-said]:last-of-type")
    if (!follow.current || !el || !last) return
    el.scrollTop = last.offsetHeight > el.clientHeight ? last.offsetTop - el.offsetTop : el.scrollHeight
    setAbove(el.scrollTop > 4)
  }, [newest?.at, newest?.text])
  // The words sent leave the box; they stay on screen until her transcript holds them.
  useEffect(() => { if (sent && said.some((e) => e.role === "human" && e.text.replace(/\s+/g, " ").includes(sent.replace(/\s+/g, " ").slice(0, 60)))) setSent(null) }, [sent, said])

  const send = async () => {
    const message = text.trim()
    if (!message || sending) return
    setSending(true)
    setError(null)
    try {
      const r = await fetch("/api/tide/steer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pane, message, submit: true, expect_session: session }) })
      const data = (await r.json().catch(() => null)) as { error?: string; message?: string } | null
      if (!r.ok || data?.error) throw new Error(data?.message ?? data?.error ?? `Your words were not sent (${r.status}).`)
      setSent(message)
      setText("")
      follow.current = true
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your words were not sent.")
    } finally {
      setSending(false)
    }
  }

  const busy = talk?.agent?.status === "busy"
  return (
    <div>
      <div ref={box} onScroll={(e) => { const el = e.currentTarget; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; setAbove(el.scrollTop > 4) }} tabIndex={0} aria-label="What you and Miette said" style={{ maxHeight: 380, maskImage: above ? "linear-gradient(transparent, #000 40px)" : undefined, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, padding: "4px 2px" }}>
        {!talk && <span role={unread ? "status" : undefined} style={{ fontSize: 14, color: PALETTE.faint }}>{unread ? "Her conversation could not be read. It is tried again every few seconds, and you can still write to her." : "Reading her conversation…"}</span>}
        {talk && !said.length && <span style={{ fontSize: 14, color: PALETTE.faint }}>She has not spoken yet.</span>}
        {said.map((e, i) => {
          const person = e.role === "human"
          return (
            <div data-said key={`${e.at}-${i}`} style={{ borderLeft: `2px solid ${person ? PALETTE.accent : PALETTE.border}`, padding: "1px 0 1px 11px", minWidth: 0 }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{person ? "To Miette" : "Miette"}{e.at ? ` · ${stamp(e.at)}` : ""}</span>
              {person ? <p style={{ margin: "2px 0 0", fontSize: 14.5, lineHeight: 1.5, color: PALETTE.text, whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 180, overflowY: "auto" }}>{e.text}</p> : <MarkdownDocument style={{ ...PROSE_VARS, fontSize: 14.5 }} idPrefix={`said-${i}-`} header={false}>{e.text}</MarkdownDocument>}
            </div>
          )
        })}
        {sent && <p style={{ margin: 0, borderLeft: `2px solid ${PALETTE.accent}`, paddingLeft: 11, fontSize: 14.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{sent}</p>}
      </div>
      {busy && <p role="status" style={{ display: "flex", alignItems: "center", gap: 7, margin: "8px 0 0", fontSize: 13.5, color: PALETTE.textDim }}><LoaderCircle size={14} strokeWidth={1.9} aria-hidden className="animate-spin motion-reduce:animate-none" style={{ color: "#6cc28a" }} />She is working. She reads what you send at her next step.</p>}
      {error && <p role="alert" style={{ display: "flex", gap: 7, margin: "8px 0 0", fontSize: 14, color: FAILED }}>{glyph(TriangleAlert, FAILED, 15)}{error}</p>}
      <textarea aria-label="Your words to Miette" rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); void send() } }} placeholder="Ask her, or tell her what she missed" style={{ ...FIELD, marginTop: 10, resize: "vertical" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
        <button type="button" className="miadi-press miadi-filled" disabled={!text.trim() || sending} onClick={() => void send()} aria-label="Send to Miette" style={confirmStyle(sending, !text.trim())}>{sending ? spinner(16) : <Send size={16} strokeWidth={2.2} aria-hidden />}Send</button>
        <span style={{ flex: 1 }} />
        <IconAction icon={SquareTerminal} label="Open her seat in the cockpit" href={tideHref({ tmux_session: session, pane_id: pane })} />
      </div>
    </div>
  )
}
