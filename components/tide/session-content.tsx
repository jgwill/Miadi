"use client"

/**
 * What one agent session was doing, in a Sessions tab row (jgwill/Miadi#1190): its mission, the
 * person's last words, its last reply, its last plan, and what it committed, pushed and wrote, from
 * GET /api/tide/sessions/content. "Read the conversation" opens its dialogue from its transcript in
 * the pane inspector's own view. A cut or closed session is known by more than its name before it
 * is restored or closed (Guillaume, 2026-12-04).
 *
 * No motion: a wait is said in words.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { BookOpen, GitCommitHorizontal, MessageSquareText } from "lucide-react"
import { DialogueView, type DialogueEntry } from "@/components/tide/pane-inspector"
import { SESSION_CEREMONIES_CSS, SessionCeremonies } from "@/components/tide/session-ceremonies"
import type { SessionContent } from "@/lib/tide-session-content"

const ICON = { size: 13, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const FIRST_ENTRIES = 60

interface Dialogue {
  total: number
  entries: DialogueEntry[]
  error: string | null
}

/** One reading per session for as long as the page is open: unfolding a row again shows it at once. */
const contents = new Map<string, SessionContent>()

export const SESSION_CONTENT_CSS = `
.tide-sc { display: flex; flex-direction: column; gap: 8px; }
.tide-sc h4 { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #959595; }
.tide-sc__block { display: flex; flex-direction: column; gap: 3px; }
.tide-sc__label { font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: #8a7a52; }
.tide-sc__person { border-left: 2px solid var(--tide-accent, #d4a843); padding: 2px 0 2px 10px; color: #f0e6cc; font-size: 12.5px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.tide-sc__agent { color: #d0d0d0; font-size: 12.5px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 22em; overflow-y: auto; padding: 6px 9px; border: 1px solid #333; border-radius: 8px; background: #161616; }
.tide-sc__clamp { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.tide-sc__more { align-self: flex-start; padding: 0; border: 0; background: none; color: #d4a843; font: inherit; font-size: 12px; cursor: pointer; text-decoration: underline; }
.tide-sc__facts { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12px; color: #b8b8b8; }
.tide-sc__commit { display: flex; gap: 8px; font-size: 12px; color: #d0d0d0; overflow-wrap: anywhere; }
.tide-sc__commit code { color: #959595; }
.tide-sc__dialogue { border: 1px solid #333; border-radius: 8px; background: #161616; padding: 8px 10px; max-height: 60vh; overflow-y: auto; }
${SESSION_CEREMONIES_CSS}`

function ago(iso: string | null | undefined): string {
  if (!iso) return ""
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ""
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return "just now"
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} h ago`
  return `${Math.round(h / 24)} days ago`
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

function Clamped({ text, className }: { text: string; className: string }) {
  const [all, setAll] = useState(false)
  const [clipped, setClipped] = useState(false)
  const box = useRef<HTMLDivElement | null>(null)
  // Measured, not counted: four lines hold far fewer words on a phone than on a desk.
  useLayoutEffect(() => {
    const el = box.current
    if (el && !all) setClipped(el.scrollHeight > el.clientHeight + 1)
  }, [text, all])
  return (
    <>
      <div ref={box} className={`${className}${all ? "" : " tide-sc__clamp"}`}>{text}</div>
      {(clipped || all) && <button type="button" className="tide-sc__more" onClick={() => setAll(v => !v)}>{all ? "Show less" : "Show all"}</button>}
    </>
  )
}

export function SessionContentView({ sessionId }: { sessionId: string }) {
  const [content, setContent] = useState<SessionContent | null>(() => contents.get(sessionId) ?? null)
  const [error, setError] = useState<string | null>(null)
  const [dialogue, setDialogue] = useState<Dialogue | "reading" | null>(null)
  const [dialogueError, setDialogueError] = useState<string | null>(null)
  const dialogueBox = useRef<HTMLDivElement | null>(null)

  // The newest entries are where the session stopped: the conversation opens at its end.
  useEffect(() => {
    if (dialogue && dialogue !== "reading" && dialogueBox.current) dialogueBox.current.scrollTop = dialogueBox.current.scrollHeight
  }, [dialogue])

  useEffect(() => {
    if (contents.has(sessionId)) return
    let live = true
    void (async () => {
      try {
        const res = await fetch(`/api/tide/sessions/content?session=${encodeURIComponent(sessionId)}`, { cache: "no-store" })
        const body = await res.json().catch(() => null)
        if (!res.ok) throw new Error(body?.error || `the cockpit answered ${res.status}`)
        contents.set(sessionId, body.content)
        if (live) setContent(body.content)
      } catch (err) {
        if (live) setError(err instanceof Error ? err.message : String(err))
      }
    })()
    return () => { live = false }
  }, [sessionId])

  const readDialogue = useCallback(async (limit: number) => {
    setDialogue("reading")
    setDialogueError(null)
    try {
      const res = await fetch(`/api/tide/sessions/content?session=${encodeURIComponent(sessionId)}&dialogue=1&limit=${limit}`, { cache: "no-store" })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.error || `the cockpit answered ${res.status}`)
      const d = body.dialogue as Dialogue
      if (d.error && !d.entries.length) throw new Error(d.error)
      setDialogue(d)
    } catch (err) {
      setDialogue(null)
      setDialogueError(err instanceof Error ? err.message : String(err))
    }
  }, [sessionId])

  if (error) return <div className="tide-sessions__error">What it was doing could not be read: {error}</div>
  if (!content) return <div className="tide-sessions__note tide-sessions__note--muted">Reading what it was doing…</div>

  const lastWords = content.last_words?.text ?? null
  const offOrigin = content.commits.filter(c => c.on_origin === false).length
  const facts = [
    plural(content.prompts_from_person, "prompt") + " from you",
    content.commits.length ? `${plural(content.commits.length, "commit")}${offOrigin ? ` (${offOrigin} not on origin)` : ""}` : null,
    content.pushes ? plural(content.pushes, "push", "pushes") : null,
    content.prs.length ? plural(content.prs.length, "pull request") : null,
    content.published ? `${content.published} published` : null,
    content.files_written ? `${plural(content.files_written, "file")} written` : null,
  ].filter(Boolean) as string[]

  return (
    <div className="tide-sc">
      <h4><MessageSquareText {...ICON} />What it was doing</h4>
      {!content.captured ? (
        <div className="tide-sessions__note tide-sessions__note--muted">The hooks capture holds nothing for this session. Its conversation may still be readable below.</div>
      ) : (
        <>
          {content.mission && (
            <div className="tide-sc__block">
              <span className="tide-sc__label">Its mission</span>
              <Clamped text={content.mission} className="tide-sc__person" />
            </div>
          )}
          {lastWords && lastWords !== content.mission && (
            <div className="tide-sc__block">
              <span className="tide-sc__label">Your last words{content.last_words?.at ? ` · ${ago(content.last_words.at)}` : ""}</span>
              <Clamped text={lastWords} className="tide-sc__person" />
            </div>
          )}
          {content.last_plan && (
            <div className="tide-sc__block">
              <span className="tide-sc__label">Its last plan{content.last_plan.at ? ` · ${ago(content.last_plan.at)}` : ""}</span>
              <Clamped text={content.last_plan.summary} className="tide-sc__agent" />
            </div>
          )}
          {content.last_reply && (
            <div className="tide-sc__block">
              <span className="tide-sc__label">Its last reply{content.last_at ? ` · ${ago(content.last_at)}` : ""}{content.last_reply.truncated ? " · its start and end" : ""}</span>
              <div className="tide-sc__agent">{content.last_reply.text}</div>
            </div>
          )}
          <div className="tide-sc__facts">{facts.map(f => <span key={f}>{f}</span>)}</div>
          {content.commits.slice(-5).map(c => (
            <div key={c.sha} className="tide-sc__commit">
              <GitCommitHorizontal {...ICON} />
              <span><code>{c.sha.slice(0, 8)}</code> {c.subject ?? ""}{c.repo ? ` · ${c.repo}` : ""}{c.on_origin === false ? " · not on origin" : ""}</span>
            </div>
          ))}
        </>
      )}
      <SessionCeremonies sessionId={sessionId} />
      {dialogue === null && (
        <button type="button" className="tide-sessions__plain miadi-press" style={{ alignSelf: "flex-start" }} onClick={() => void readDialogue(FIRST_ENTRIES)}>
          <BookOpen {...ICON} size={15} />Read the conversation
        </button>
      )}
      {dialogueError && <div className="tide-sessions__error">The conversation could not be read: {dialogueError}</div>}
      {dialogue === "reading" && <div className="tide-sessions__note tide-sessions__note--muted">Reading the conversation…</div>}
      {dialogue && dialogue !== "reading" && (
        <>
          <span className="tide-sc__label">
            The conversation · {dialogue.entries.length < dialogue.total ? `the newest ${dialogue.entries.length} of ${dialogue.total} entries` : plural(dialogue.total, "entry", "entries")}
          </span>
          {dialogue.entries.length < dialogue.total && (
            <button type="button" className="tide-sc__more" onClick={() => void readDialogue(0)}>Show the whole conversation</button>
          )}
          <div className="tide-sc__dialogue" ref={dialogueBox}><DialogueView entries={dialogue.entries} /></div>
          <button type="button" className="tide-sc__more" onClick={() => setDialogue(null)}>Hide the conversation</button>
        </>
      )}
    </div>
  )
}
