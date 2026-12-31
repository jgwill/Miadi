"use client"

/** The conversation with Miette's seat, beside the plan she read: her last replies, and a box that writes to her. */

import { useCallback, useEffect, useRef, useState } from "react"
import { CircleDashed, Send, SquareTerminal, TriangleAlert } from "lucide-react"
import type { SeatPlace } from "@miadi/plan-insight/reading"
import { useHost } from "./host.js"
import { confirmStyle, FIELD, glyph, IconAction, Markdown, spinner, stamp, StateLine } from "./pieces.js"
import { FAILED, FONT_MONO, PALETTE } from "./tokens.js"
import type { PlanRoomTransport, TalkEntry } from "./transport.js"
import { useEvery } from "./use-plan-room.js"

const bare = (s: string) => s.replace(/\s+/g, " ").trim()

export function TalkPanel({ transport, seat, text, setText }: { transport: PlanRoomTransport; seat: SeatPlace; text: string; setText: (s: string) => void }) {
  const { hrefs } = useHost()
  const [talk, setTalk] = useState<{ busy: boolean; entries: TalkEntry[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [unread, setUnread] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  // More was said above or below what shows: that edge fades instead of cutting a sentence.
  const [cut, setCut] = useState({ above: false, below: false })
  const look = (el: HTMLElement) => setCut({ above: el.scrollTop > 4, below: el.scrollHeight - el.scrollTop - el.clientHeight > 4 })
  // The room is read every few seconds and gives a new object each time: the pane is what tells one seat from another.
  const at = useRef(seat)
  at.current = seat

  const load = useCallback(async () => {
    try {
      const said = await transport.conversation?.(at.current)
      if (said) setTalk(said)
      setUnread(false)
    } catch {
      setUnread(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- another pane is another conversation
  }, [transport, seat.pane])
  useEvery(load, 4_000)

  const said = (talk?.entries ?? []).slice(-8)
  const newest = said.at(-1)
  // The newest message opens at its first line: a long one scrolled to its end would hide who speaks.
  useEffect(() => {
    const el = box.current
    const last = el?.querySelector<HTMLElement>("[data-said]:last-of-type")
    if (!follow.current || !el || !last) return
    el.scrollTop = last.offsetHeight > el.clientHeight ? last.offsetTop - el.offsetTop : el.scrollHeight
    look(el)
  }, [newest?.at, newest?.text])
  // What was just sent is in view at once, also while she works and her conversation does not hold it yet.
  useEffect(() => { const el = box.current; if (sent && el) { el.scrollTop = el.scrollHeight; look(el) } }, [sent, newest?.at, newest?.text])
  // The words sent leave the box; they stay on screen until her conversation holds them.
  useEffect(() => { if (sent && said.some((e) => e.from === "person" && bare(e.text).includes(bare(sent).slice(0, 60)))) setSent(null) }, [sent, said])

  const send = async () => {
    const message = text.trim()
    if (!message || sending || !transport.say) return
    setSending(true)
    setError(null)
    try {
      await transport.say(seat, message)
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

  const door = hrefs?.seat?.(seat)
  return (
    <div>
      <div ref={box} onScroll={(e) => { const el = e.currentTarget; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; look(el) }} tabIndex={0} role="log" aria-label="What you and Miette said" style={{ maxHeight: 380, maskImage: cut.above || cut.below ? `linear-gradient(${cut.above ? "transparent" : "#000"}, #000 14px, #000 calc(100% - 26px), ${cut.below ? "transparent" : "#000"})` : undefined, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, padding: "4px 2px" }}>
        {!talk && <StateLine state={unread ? "failed" : "reading"}>{unread ? "Her conversation could not be read. It is tried again every few seconds, and you can still write to her." : "Reading her conversation…"}</StateLine>}
        {talk && !said.length && <StateLine state="quiet">She has not spoken yet.</StateLine>}
        {said.map((e, i) => {
          const person = e.from === "person"
          return (
            <div data-said key={`${e.at}-${i}`} style={{ borderLeft: `2px solid ${person ? PALETTE.textDim : PALETTE.border}`, padding: "1px 0 1px 11px", minWidth: 0 }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{person ? "To Miette" : "Miette"}{e.at ? ` · ${stamp(e.at)}` : ""}</span>
              {person ? <p style={{ margin: "2px 0 0", fontSize: 14.5, lineHeight: 1.5, color: PALETTE.text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.text}</p> : <Markdown small idPrefix={`said-${i}-`}>{e.text}</Markdown>}
            </div>
          )
        })}
        {sent && (
          <div data-sent style={{ borderLeft: `2px solid ${PALETTE.textDim}`, padding: "1px 0 1px 11px", minWidth: 0 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{glyph(CircleDashed, PALETTE.faint, 13)}To Miette · sent, not read yet</span>
            <p style={{ margin: "2px 0 0", fontSize: 14.5, lineHeight: 1.5, color: PALETTE.text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{sent}</p>
          </div>
        )}
      </div>
      {talk && unread && <div style={{ marginTop: 8 }}><StateLine state="failed">Her conversation is not read any more, so what is shown may be old. It is tried again every few seconds.</StateLine></div>}
      {talk?.busy && !unread && <p role="status" style={{ display: "flex", alignItems: "center", gap: 7, margin: "8px 0 0", fontSize: 13.5, color: PALETTE.textDim }}><span style={{ display: "inline-flex", color: PALETTE.live }}>{spinner(14)}</span>She is working. She reads what you send at her next step.</p>}
      {error && <p role="alert" style={{ display: "flex", gap: 7, margin: "8px 0 0", fontSize: 14, color: FAILED }}>{glyph(TriangleAlert, FAILED, 15)}{error}</p>}
      {transport.say && <textarea aria-label="Your words to Miette" rows={2} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); void send() } }} placeholder="Ask her, or tell her what she missed" style={{ ...FIELD, marginTop: 10, resize: "vertical" }} />}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
        {transport.say && <button type="button" className="plan-ui-press plan-ui-filled" disabled={!text.trim() || sending} onClick={() => void send()} aria-label="Send to Miette" style={confirmStyle(sending, !text.trim())}>{sending ? spinner(16) : <Send size={16} strokeWidth={2.2} aria-hidden />}Send</button>}
        <span style={{ flex: 1 }} />
        {door && <IconAction icon={SquareTerminal} label="Open her seat" href={door} />}
      </div>
    </div>
  )
}
