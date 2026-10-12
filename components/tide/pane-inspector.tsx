"use client"

import { useState, useCallback, useEffect, useRef, type CSSProperties } from "react"
import type { PaneData, HerdrPaneData } from "./pane-card"
import { HERDR_ACCENT, paneTitle } from "./pane-card"
import { DomainBadge } from "./domain-badge"
import { ReplyAnnotator } from "./reply-annotator"
import { useAutoGrow } from "./use-autogrow"
import { isAgentBusy, startFollow, nextFollow, isFollowing, FOLLOW_POLL_MS, FOLLOW_TIMEOUT_MS, type FollowState } from "@/lib/tide-agent-activity"

/**
 * Inspector CSS, injected ONCE by app/tide/page.tsx alongside PANE_CARD_CSS.
 * Breakpoint 760px is shared with the page: below it this panel is rendered
 * inside a bottom sheet (`.tide-detail`), which is the scroll container the
 * sticky header here sticks to.
 *
 * Everything the phone needs that an inline style cannot express lives here:
 * media queries, `-webkit-overflow-scrolling`, and the 16px input rule that
 * stops iOS Safari zooming the page when the steer box takes focus.
 */
export const PANE_INSPECTOR_CSS = `
.tide-inspector { background: #1a1a1a; border: 1px solid #333; border-radius: 12px; overflow: hidden; font-family: monospace; }
.tide-inspector__head { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid #2a2a2a; background: #141414; }
.tide-inspector__body { padding: 14px 16px; }
.tide-copyrow { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 14px; border-bottom: 1px solid #1f1f1f; background: #161616; }
.tide-scrollback {
  background: #0a0a0a; border: 1px solid #2a2a2a; border-radius: 8px;
  padding: 10px 12px;
  max-height: 280px;
  overflow-y: auto;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}
.tide-peek { margin: 0; font-size: 11px; line-height: 1.55; color: #d0d0d0; white-space: pre; }
.tide-peek--wrap { white-space: pre-wrap; word-break: break-word; }
.tide-scrollback--dialogue { max-height: 62vh; max-height: 62dvh; }
.tide-viewtab { background: none; border: 1px solid #2a2a2a; color: #686868; border-radius: 6px; padding: 3px 10px; cursor: pointer; font-size: 11px; font-family: monospace; }
.tide-viewtab[aria-pressed="true"] { border-color: #404040; color: #d0d0d0; }
.tide-viewtab:disabled { cursor: default; opacity: .5; }
.tide-dlg { display: flex; flex-direction: column; gap: 10px; font-size: 12px; line-height: 1.55; }
.tide-dlg__human { border-left: 2px solid var(--tide-accent, #d4a843); padding: 2px 0 2px 10px; color: #f0e6cc; white-space: pre-wrap; word-break: break-word; }
.tide-dlg__who { display: block; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: #8a7a52; margin-bottom: 2px; }
.tide-dlg__agent { color: #d0d0d0; white-space: pre-wrap; word-break: break-word; }
.tide-dlg__tools { color: #6c6c6c; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tide-dlg__note summary { color: #8a8a8a; font-size: 11px; cursor: pointer; }
.tide-dlg__note div { color: #a0a0a0; white-space: pre-wrap; word-break: break-word; margin-top: 6px; }
.tide-follow { display: inline-flex; align-items: center; gap: 6px; font-size: 10px; color: #d4a843; }
.tide-follow--done { color: #63c077; }
.tide-follow__dot { width: 7px; height: 7px; border-radius: 50%; background: #d4a843; animation: tide-follow-pulse 1.2s ease-in-out infinite; }
@keyframes tide-follow-pulse { 0%, 100% { opacity: .35 } 50% { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .tide-follow__dot { animation: none; } }
@media (max-width: 760px) {
  /* Inside the sheet the panel is the sheet — its own frame would double the
     border, and its \`overflow: hidden\` would make the sticky header inert
     (an overflow container that cannot scroll never scrolls its sticky child). */
  .tide-inspector { border: none; border-radius: 0; background: transparent; overflow: visible; }
  .tide-inspector__head { position: sticky; top: 26px; z-index: 2; padding: 8px 12px; gap: 8px; }
  .tide-inspector__body { padding: 12px; }
  .tide-copyrow { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; padding: 6px 12px; }
  .tide-copyrow::-webkit-scrollbar { display: none; }
  .tide-copychip { flex: 0 0 auto; min-height: 44px; padding: 0 12px; font-size: 12px; }
  .tide-inspector__tap { min-height: 44px; }
  /* Scrollback is the headline on a phone: give it the room, keep the steer box
     reachable by thumb underneath. */
  .tide-scrollback { max-height: 46vh; max-height: 46dvh; padding: 8px 10px; }
  /* < 16px in a focused field is what makes iOS Safari zoom the whole page. */
  .tide-steer-input { font-size: 16px !important; }
  .tide-steer-opt { min-height: 44px; }
}
`

/**
 * What the inspector points at — one tmux pane or one herdr pane. The two id
 * grammars never mix: tmux "%56" (numeric index on the wire), herdr "w1:p2"
 * (session-scoped, sent verbatim, never stripped).
 */
export type InspectorTarget =
  | { kind: "tmux"; pane: PaneData }
  | { kind: "herdr"; pane: HerdrPaneData }

interface ResolvedTarget {
  session_name: string
  window_name: string
  pane_id: string
  cwd: string
  command: string
  domain_id: string | null
  domain_confidence: number
  attach_command: string
  switch_command?: string
  select_pane_command?: string
}

interface PeekData {
  target: string
  resolved: ResolvedTarget | null
  content: string
  /** ironsilk ≥ 0.9.43: the pane is on the alternate screen and `content` is its screen alone (jgwill/Miadi#774). */
  alternate_screen?: boolean
}

/** Scrollback asked of a pane on the normal screen. At least 100 lines (jgwill/Miadi#774). */
const PEEK_LINES = 150
/** While the inspector is open, the screen is read again this long after the last read ended. */
const LIVE_PEEK_MS = 3000
/** The dialogue costs a transcript parse, so it is read again less often. */
const LIVE_DIALOGUE_MS = 6000

const peekText = (p: PeekData | HerdrPeekData | null) =>
  !p ? null : "multiplexer" in p ? p.text : p.content
const dialogueMark = (d: DialogueData | null) => {
  const last = d?.entries[d.entries.length - 1]
  return d ? `${d.total}:${d.entries.length}:${last?.at ?? ""}:${last?.text.length ?? 0}` : null
}

/** herdr peek wire shape — has NO `resolved`/`content`; the text lives in `text`/`lines`. */
interface HerdrPeekData {
  multiplexer: "herdr"
  pane: string
  lines: string[]
  text: string
}

/** `/api/tide/transcript` — mirrors @miadi/tide's TideTranscriptResult (jgwill/Miadi#726). */
interface DialogueEntry {
  role: "human" | "agent" | "tools" | "note"
  kind: string
  text: string
  at: string
  tools?: { name: string; brief: string }[]
}
interface DialogueData {
  agent: { name?: string; state?: string } | null
  total: number
  entries: DialogueEntry[]
  error: string | null
}

const HUMAN_LABEL: Record<string, string> = { prompt: "you", queued: "you · while it worked", command: "command" }

/**
 * The agent's conversation as the transcript holds it. The screen view cannot
 * show this: a Claude TUI draws on the alternate screen, so tmux keeps one
 * screenful of it however many lines are asked for.
 */
function DialogueView({ entries }: { entries: DialogueEntry[] }) {
  return (
    <div className="tide-dlg">
      {entries.map((e, i) => {
        if (e.role === "human") {
          return (
            <div key={i} className="tide-dlg__human" title={e.at}>
              <span className="tide-dlg__who">{HUMAN_LABEL[e.kind] ?? "you"}</span>
              {e.text}
            </div>
          )
        }
        if (e.role === "tools") {
          const tools = e.tools ?? []
          const first = tools[0]
          return (
            <div key={i} className="tide-dlg__tools" title={tools.map(t => `${t.name}: ${t.brief}`).join("\n")}>
              ⎿ {tools.length === 1 ? "1 tool call" : `${tools.length} tool calls`}
              {first ? ` · ${first.name}${first.brief ? `: ${first.brief}` : ""}` : ""}
            </div>
          )
        }
        if (e.role === "note") {
          return (
            <details key={i} className="tide-dlg__note">
              <summary>conversation compacted · summary</summary>
              <div>{e.text}</div>
            </details>
          )
        }
        return <div key={i} className="tide-dlg__agent" title={e.at}>{e.text}</div>
      })}
    </div>
  )
}

interface SteerResult {
  mode: "sent" | "preview"
  result: {
    target?: string
    submitted?: boolean
    literal_command?: string[]
    submit_command?: string[] | null
    multiplexer?: string
    [key: string]: unknown
  }
}

/** Best-effort clipboard copy with a legacy execCommand fallback (file:// / http origins). */
async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement("textarea")
    ta.value = text
    ta.style.position = "fixed"
    ta.style.opacity = "0"
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

/**
 * Small copy-to-clipboard chip that flashes its result.
 *
 * Three states, not two. `copyText` already had a failure return that nothing
 * read: on a phone over a non-secure origin the clipboard API is absent AND the
 * execCommand fallback is blocked, so a tap did nothing and said nothing. A
 * silent no-op reads as "copied" to the person holding the phone, which is the
 * same species of lie as a 401 rendered as an empty list. It says so now.
 */
function CopyChip({ label, value, title }: { label: string; value: string | undefined; title?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle")
  if (!value) return null
  const done = state === "done"
  const failed = state === "failed"
  const tone = done ? "#4a9e5c" : failed ? "#ef4444" : null
  return (
    <button
      className="tide-copychip"
      title={title ?? value}
      onClick={async () => {
        const ok = await copyText(value)
        setState(ok ? "done" : "failed")
        setTimeout(() => setState("idle"), ok ? 1600 : 2600)
      }}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        background: tone ? `${tone}22` : "#1a1a1a",
        border: `1px solid ${tone ? `${tone}80` : "#333"}`,
        color: tone ?? "#959595",
        borderRadius: 6, padding: "3px 9px", cursor: "pointer",
        fontFamily: "monospace", fontSize: 11, whiteSpace: "nowrap",
        transition: "background .15s, border-color .15s, color .15s",
      }}
    >
      <span aria-live="polite">
        {done ? "✓ copied" : failed ? "copy blocked" : `⧉ ${label}`}
      </span>
    </button>
  )
}

export function PaneInspector({ target, onClose }: { target: InspectorTarget; onClose: () => void }) {
  const isHerdr = target.kind === "herdr"
  // tmux steers by numeric index (id without "%"); herdr ids go verbatim — NEVER stripped.
  const paneParam = isHerdr ? target.pane.pane_id : target.pane.tmux_pane.replace("%", "")
  const displayId = isHerdr ? target.pane.pane_id : target.pane.tmux_pane
  // The pane's human name, if the list knew one. Same ordering rule the cards
  // follow — name leads, address follows — so the panel a person opens is
  // headed by the thing they clicked, not by the id they could not read.
  const displayTitle = isHerdr ? (target.pane.label ?? null) : paneTitle(target.pane)
  // Durable herdr label: always sent along so steering survives herdr restarts.
  const herdrLabel = isHerdr ? target.pane.label : undefined
  const accent = isHerdr ? HERDR_ACCENT : "#d4a843"
  const binName = isHerdr ? "herdr" : "tmux"

  const [peek, setPeek] = useState<PeekData | HerdrPeekData | null>(null)
  const [peekLoading, setPeekLoading] = useState(false)
  const [peekError, setPeekError] = useState<string | null>(null)
  // Soft wrap defaults ON — that is the behaviour this panel already had. OFF
  // is for TUI output whose columns only line up unwrapped; the horizontal
  // scroll it produces is contained by `.tide-scrollback`, never by the page.
  const [wrapPeek, setWrapPeek] = useState(true)

  // Dialogue vs screen. A tmux pane opens on its agent's dialogue, read from
  // the transcript; a pane with no agent session (a shell, a herdr pane) shows
  // the screen, which is all there is. jgwill/Miadi#726.
  const [view, setView] = useState<"dialogue" | "screen">(isHerdr ? "screen" : "dialogue")
  const [dialogue, setDialogue] = useState<DialogueData | null>(null)
  const [dialogueLoading, setDialogueLoading] = useState(false)
  const [dialogueError, setDialogueError] = useState<string | null>(null)
  const dialogueSeq = useRef(0)
  const loadDialogue = useCallback(async (quiet = false) => {
    if (isHerdr) return
    const seq = ++dialogueSeq.current
    if (!quiet) { setDialogueLoading(true); setDialogueError(null) }
    try {
      const r = await fetch(`/api/tide/transcript?pane=${paneParam}`)
      const data = await r.json().catch(() => null)
      if (seq !== dialogueSeq.current) return
      if (r.status === 404 && data?.error) {
        // No agent conversation in this pane: the screen is the whole story.
        setDialogue(null)
        setDialogueError(data.error)
        setView("screen")
        return
      }
      if (!r.ok || !data || data.error) throw new Error(data?.error ?? `transcript failed (${r.status})`)
      setDialogue(data)
      setDialogueError(null)
    } catch (e) {
      if (seq === dialogueSeq.current && !quiet) setDialogueError(e instanceof Error ? e.message : "transcript failed")
    } finally {
      if (seq === dialogueSeq.current) setDialogueLoading(false)
    }
  }, [isHerdr, paneParam])

  // Stick-to-bottom. A terminal's newest line is the one you came for, and the
  // container used to open scrolled to the OLDEST of forty. It follows the tail
  // on every refresh UNLESS the reader has scrolled up — then it holds position,
  // because yanking someone away from the line they are reading is worse than
  // making them scroll back down.
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const stickToBottom = useRef(true)
  const onPeekScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 28
  }, [])
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !stickToBottom.current) return
    el.scrollTop = el.scrollHeight
  }, [peek, wrapPeek, dialogue, view])

  const [message, setMessage] = useState("")
  const steerInputRef = useRef<HTMLTextAreaElement>(null)
  useAutoGrow(steerInputRef, message)
  const [submitEnter, setSubmitEnter] = useState(true)
  const [showPreview, setShowPreview] = useState(false)
  const [steerResult, setSteerResult] = useState<SteerResult | null>(null)
  const [steerLoading, setSteerLoading] = useState(false)
  const [steerError, setSteerError] = useState<string | null>(null)

  // Following the agent after the cockpit wrote to it (a send with Enter, or
  // delivered annotations). The scrollback refreshes every FOLLOW_POLL_MS while
  // the turn runs, and `replyEpoch` ticks once the agent has answered, so the
  // annotator loads the new reply. Before this the panel kept showing the old
  // screen and the old reply until both were refreshed by hand.
  const [follow, setFollow] = useState<FollowState | null>(null)
  const [replyEpoch, setReplyEpoch] = useState(0)
  const [followNow, setFollowNow] = useState(() => Date.now())
  const beginFollow = useCallback(() => {
    stickToBottom.current = true
    const t = Date.now()
    setFollowNow(t)
    setFollow(startFollow(t))
  }, [])

  // A peek cut off by a server restart is not a pane problem. systemd stops the
  // server's children with SIGTERM, and the route answers kind "killed"; while
  // the server is down, the fetch rejects or gets an answer that is not JSON.
  // Those ask again quietly, up to 6 times 1.5s apart. Every other error shows
  // at once. `peekSeq` drops a late answer for a pane that is no longer open.
  const peekSeq = useRef(0)
  const peekUrl = isHerdr
    ? `/api/tide/peek?pane=${encodeURIComponent(paneParam)}&lines=${PEEK_LINES}&multiplexer=herdr` +
      (herdrLabel ? `&paneLabel=${encodeURIComponent(herdrLabel)}` : "")
    : `/api/tide/peek?pane=${paneParam}&lines=${PEEK_LINES}`
  const loadPeek = useCallback(async () => {
    const seq = ++peekSeq.current
    const PEEK_RETRIES = 6
    const PEEK_RETRY_MS = 1500
    setPeekLoading(true)
    setPeekError(null)
    try {
      const url = peekUrl
      for (let attempt = 0; ; attempt++) {
        const data = await fetch(url).then(r => r.json()).catch(() => null)
        const transient = data === null || data.kind === "killed"
        if (transient && attempt < PEEK_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, PEEK_RETRY_MS))
          if (seq !== peekSeq.current) return
          continue
        }
        if (data === null) throw new Error("the server did not answer — it may be restarting; refresh to try again")
        if (data.error) throw new Error(data.error)
        if (seq === peekSeq.current) setPeek(data)
        return
      }
    } catch (e) {
      if (seq === peekSeq.current) setPeekError(e instanceof Error ? e.message : "peek failed")
    } finally {
      if (seq === peekSeq.current) setPeekLoading(false)
    }
  }, [peekUrl])

  // One poll per FOLLOW_POLL_MS while following. A poll that gets no screen
  // (a restart, a slow tmux) is time passing, not an answer.
  useEffect(() => {
    if (!follow || !isFollowing(follow)) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const data = await fetch(peekUrl).then(r => r.json()).catch(() => null)
      if (cancelled) return
      const t = Date.now()
      setFollowNow(t)
      if (!data || data.error) {
        setFollow(f => (f && isFollowing(f) ? { ...f, checkedAt: t, phase: t - f.startedAt > FOLLOW_TIMEOUT_MS ? "timeout" : f.phase } : f))
        return
      }
      setPeek(data)
      // The dialogue follows the turn too, once per poll, so replies appear
      // while the agent writes them.
      if (view === "dialogue") loadDialogue(true)
      const screen = typeof data.content === "string" ? data.content : typeof data.text === "string" ? data.text : ""
      setFollow(f => (f ? nextFollow(f, isAgentBusy(screen), t) : f))
    }, FOLLOW_POLL_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [follow, peekUrl, view, loadDialogue])
  useEffect(() => {
    if (follow?.phase === "done") setReplyEpoch(e => e + 1)
  }, [follow?.phase])

  // Live reading while the inspector is open. New output in the terminal used
  // to stay out of the panel until someone pressed refresh, so the panel showed
  // what was captured when the pane was opened (jgwill/Miadi#774). Each read is
  // scheduled after the previous one ends, a hidden tab reads nothing, and the
  // follow poll above takes over while it runs. A read that changed nothing
  // does not touch state, so a reader scrolled up keeps their place.
  const following = !!follow && isFollowing(follow)
  useEffect(() => {
    if (following || view !== "screen") return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      if (document.visibilityState === "visible") {
        const data = await fetch(peekUrl).then(r => r.json()).catch(() => null)
        if (cancelled) return
        if (data && !data.error) setPeek(prev => (peekText(prev) === peekText(data) ? prev : data))
      }
      if (!cancelled) timer = setTimeout(tick, LIVE_PEEK_MS)
    }
    timer = setTimeout(tick, LIVE_PEEK_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [following, view, peekUrl])
  useEffect(() => {
    if (following || view !== "dialogue" || isHerdr) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      if (document.visibilityState === "visible") {
        const r = await fetch(`/api/tide/transcript?pane=${paneParam}`).catch(() => null)
        const data = r?.ok ? await r.json().catch(() => null) : null
        if (cancelled) return
        if (data && !data.error) setDialogue(prev => (dialogueMark(prev) === dialogueMark(data) ? prev : data))
      }
      if (!cancelled) timer = setTimeout(tick, LIVE_DIALOGUE_MS)
    }
    timer = setTimeout(tick, LIVE_DIALOGUE_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [following, view, isHerdr, paneParam])
  // The agent's final words of the turn land after the last poll.
  useEffect(() => {
    if (follow?.phase === "done" && view === "dialogue") loadDialogue(true)
  }, [follow?.phase, view, loadDialogue])

  // Auto-load scrollback + resolved target metadata when the selected pane changes,
  // so the copy-session actions are immediately usable without a manual peek.
  useEffect(() => {
    setPeek(null)
    setSteerResult(null)
    setSteerError(null)
    setFollow(null)
    // A new pane is a new tail to follow, whatever the last one's scroll was.
    stickToBottom.current = true
    setDialogue(null)
    setDialogueError(null)
    setView(isHerdr ? "screen" : "dialogue")
    loadPeek()
    loadDialogue()
  }, [paneParam, isHerdr, loadPeek, loadDialogue])

  // Single direct steer — no proposal/confirm dance. `submit` carries the Enter toggle.
  const sendSteer = useCallback(async () => {
    if (!message.trim()) return
    setSteerLoading(true)
    setSteerError(null)
    setSteerResult(null)
    try {
      const body = isHerdr
        ? {
            pane: paneParam, message, submit: submitEnter,
            multiplexer: "herdr" as const,
            ...(herdrLabel ? { paneLabel: herdrLabel } : {}),
          }
        : { pane: paneParam, message, submit: submitEnter }
      const r = await fetch("/api/tide/steer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await r.json()
      if (data.error) throw new Error(data.error)
      setSteerResult(data)
      setMessage("")
      if (submitEnter) beginFollow()
    } catch (e) {
      setSteerError(e instanceof Error ? e.message : "send failed")
    } finally {
      setSteerLoading(false)
    }
  }, [isHerdr, paneParam, herdrLabel, message, submitEnter, beginFollow])

  // The two peek wire shapes never share keys: herdr carries `multiplexer`/`text`,
  // tmux carries `resolved`/`content`. Branch — the tmux `peek.content` guard
  // would silently render an empty herdr peek.
  const herdrPeek = peek && "multiplexer" in peek && peek.multiplexer === "herdr" ? peek : null
  const tmuxPeek = peek && !("multiplexer" in peek) ? peek : null
  const resolved = tmuxPeek?.resolved ?? null

  // Client-side command preview — instant, no server round-trip. Intentionally
  // mirrors @miadi/tide's buildSendKeysPlan / buildHerdrSendKeysPlan rather than
  // importing them: those helpers live alongside execFile/node:child_process in
  // the package client, which must not be pulled into this browser ("use client")
  // bundle.
  const previewCommands = (() => {
    if (target.kind === "herdr") {
      const t = target.pane.pane_id
      const literal = `herdr pane send-text ${t} ${JSON.stringify(message || "…")}`
      const submit = `herdr pane send-keys ${t} Enter`
      return submitEnter ? [literal, submit] : [literal]
    }
    const t = target.pane.tmux_pane
    const literal = `tmux send-keys -l -t ${t} ${JSON.stringify(message || "…")}`
    const submit = `tmux send-keys -t ${t} C-m`
    return submitEnter ? [literal, submit] : [literal]
  })()

  const resultBin = steerResult?.result.multiplexer === "herdr" ? "herdr" : "tmux"

  return (
    <div className="tide-inspector">
      {/* Header */}
      <div className="tide-inspector__head">
        {displayTitle ? (
          <>
            <span
              translate="no"
              title={
                isHerdr
                  ? "Durable pane label"
                  : `session ${target.pane.session_name ?? "?"} · window ${target.pane.window_name ?? "?"}`
              }
              style={{
                fontSize: 13, fontWeight: 700, color: accent,
                flex: "0 1 auto", minWidth: 0,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}
            >
              {displayTitle}
            </span>
            <span translate="no" style={{ fontSize: 11, color: "#6c6c6c", flexShrink: 0 }}>{displayId}</span>
          </>
        ) : (
          <span translate="no" style={{ fontSize: 13, fontWeight: 700, color: accent, flexShrink: 0 }}>{displayId}</span>
        )}
        {target.kind === "tmux" && (
          <DomainBadge domainId={target.pane.domain_id} confidence={target.pane.domain_confidence} />
        )}
        {target.kind === "herdr" && target.pane.label && (
          <span style={{
            fontSize: 10, padding: "1px 7px", borderRadius: 999,
            background: `${HERDR_ACCENT}18`, border: `1px solid ${HERDR_ACCENT}55`, color: HERDR_ACCENT,
          }}>{target.pane.label}</span>
        )}
        {/* `minWidth: 0` is what lets this actually ellipsize — a flex item's
            default min-width is auto, so without it the long path pushes the
            close button off the edge instead of truncating. */}
        <span title={target.pane.cwd ?? ""} style={{ color: "#555", fontSize: 11, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{target.pane.cwd ?? ""}</span>
        <button onClick={onClose} className="tide-inspector__tap" style={{
          background: "none", border: "1px solid #333", color: "#686868",
          borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontSize: 11,
          flexShrink: 0,
        }}>✕ close</button>
      </div>

      {/* Action menu — copy session / pane targets to the clipboard */}
      <div className="tide-copyrow">
        <span style={{ fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase", color: "#555", marginRight: 2, flexShrink: 0 }}>
          copy
        </span>
        {target.kind === "tmux" && (
          <>
            <CopyChip label="pane" value={target.pane.tmux_pane} title="Copy the tmux pane id" />
            {resolved && (
              <>
                <CopyChip label="session" value={resolved.session_name} title="Copy the tmux session name" />
                <CopyChip label="attach" value={resolved.attach_command} title={resolved.attach_command} />
                <CopyChip label="switch" value={resolved.switch_command} title={resolved.switch_command} />
                <CopyChip label="select pane" value={resolved.select_pane_command} title={resolved.select_pane_command} />
              </>
            )}
            {!resolved && !peekLoading && (
              <span style={{ fontSize: 10, color: "#555", flexShrink: 0, whiteSpace: "nowrap" }}>session targets load with scrollback</span>
            )}
          </>
        )}
        {target.kind === "herdr" && (
          <>
            <CopyChip label="pane" value={target.pane.pane_id} title="Copy the herdr pane id (session-scoped)" />
            <CopyChip label="label" value={target.pane.label} title="Copy the durable pane label" />
            <CopyChip label="workspace" value={target.pane.workspace_id} title="Copy the herdr workspace id" />
          </>
        )}
      </div>

      <div className="tide-inspector__body">

        {/* Peek section */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            {isHerdr ? (
              <span style={{ fontSize: 11, letterSpacing: ".1em", textTransform: "uppercase", color: "#555" }}>Scrollback</span>
            ) : (
              <>
                <button
                  className="tide-viewtab tide-inspector__tap"
                  aria-pressed={view === "dialogue"}
                  disabled={!dialogue && !!dialogueError && !dialogueLoading}
                  title={dialogueError ?? "The whole conversation, read from the agent's transcript"}
                  onClick={() => { stickToBottom.current = true; setView("dialogue"); if (!dialogue) loadDialogue() }}
                >
                  dialogue
                </button>
                <button
                  className="tide-viewtab tide-inspector__tap"
                  aria-pressed={view === "screen"}
                  title="What the terminal shows now: one screenful for an agent's TUI"
                  onClick={() => { stickToBottom.current = true; setView("screen") }}
                >
                  screen
                </button>
              </>
            )}
            <button
              onClick={() => { loadPeek(); if (view === "dialogue") loadDialogue() }}
              disabled={peekLoading || dialogueLoading}
              className="tide-inspector__tap"
              style={{
                background: "none", border: "1px solid #404040", color: accent,
                borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontSize: 11,
              }}
            >
              {peekLoading || dialogueLoading ? "loading…" : "↺ refresh"}
            </button>
            {view === "screen" && <button
              onClick={() => setWrapPeek(v => !v)}
              aria-pressed={wrapPeek}
              title={wrapPeek ? "Long lines wrap to the panel width" : "Long lines run off and scroll sideways inside the panel"}
              className="tide-inspector__tap"
              style={{
                background: "none", border: `1px solid ${wrapPeek ? "#404040" : "#2a2a2a"}`,
                color: wrapPeek ? "#959595" : "#686868",
                borderRadius: 6, padding: "3px 10px", cursor: "pointer", fontSize: 11,
              }}
            >
              wrap {wrapPeek ? "on" : "off"}
            </button>}
            {follow && isFollowing(follow) && (
              <span className="tide-follow" role="status" aria-live="polite">
                <span className="tide-follow__dot" />
                {follow.phase === "working" ? "agent working" : "waiting for the agent"} · {Math.max(0, Math.round((followNow - follow.startedAt) / 1000))}s
              </span>
            )}
            {follow?.phase === "done" && <span className="tide-follow tide-follow--done" role="status">✓ agent answered</span>}
            {follow?.phase === "timeout" && <span className="tide-follow" role="status">stopped following after 15 min · refresh by hand</span>}
            {resolved && (
              <span style={{ fontSize: 10, color: "#555" }}>
                {resolved.session_name} · {resolved.window_name}
              </span>
            )}
            {herdrPeek && (
              <span style={{ fontSize: 10, color: "#555" }}>
                {herdrPeek.pane} · {herdrPeek.lines.length} lines
              </span>
            )}
          </div>

          {peekError && (
            <div style={{ padding: "8px 10px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 6, fontSize: 11, color: "#ef4444", marginBottom: 8 }}>
              {peekError}
            </div>
          )}

          {/* One ref for both shapes: exactly one of these ever renders, so the
              tail-following effect above always has the live container. */}
          {view === "dialogue" && dialogueError && !dialogue && (
            <div style={{ padding: "8px 10px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 6, fontSize: 11, color: "#ef4444", marginBottom: 8 }}>
              {dialogueError}
            </div>
          )}

          {view === "dialogue" && dialogue && (
            <div
              ref={scrollRef}
              onScroll={onPeekScroll}
              className="tide-scrollback tide-scrollback--dialogue"
              style={{ "--tide-accent": accent } as CSSProperties}
            >
              <div style={{ fontSize: 10, color: "#555", marginBottom: 8, whiteSpace: "nowrap" }}>
                {dialogue.agent?.name ? `${dialogue.agent.name} · ` : ""}
                {dialogue.entries.length < dialogue.total
                  ? `newest ${dialogue.entries.length} of ${dialogue.total} entries`
                  : `${dialogue.total} entries`}
                {dialogue.agent?.state && dialogue.agent.state !== "running" ? ` · agent ${dialogue.agent.state}` : ""}
              </div>
              <DialogueView entries={dialogue.entries} />
            </div>
          )}

          {view === "screen" && tmuxPeek && tmuxPeek.content && (
            <div ref={scrollRef} onScroll={onPeekScroll} className="tide-scrollback">
              <div style={{ fontSize: 10, color: "#555", marginBottom: 6, whiteSpace: "nowrap" }}>
                {resolved
                  ? `${resolved.session_name} · ${resolved.window_name} · ${resolved.command}`
                  : tmuxPeek.target}
              </div>
              {tmuxPeek.alternate_screen && (
                <div style={{ fontSize: 10, color: "#959595", marginBottom: 6 }}>
                  Full-screen program: tmux keeps only its current screen ({tmuxPeek.content.split("\n").length} rows).
                  {dialogue ? " The whole conversation is in dialogue." : ""}
                </div>
              )}
              <pre className={wrapPeek ? "tide-peek tide-peek--wrap" : "tide-peek"}>{tmuxPeek.content}</pre>
            </div>
          )}

          {herdrPeek && herdrPeek.text && (
            <div ref={scrollRef} onScroll={onPeekScroll} className="tide-scrollback">
              <div style={{ fontSize: 10, color: "#555", marginBottom: 6, whiteSpace: "nowrap" }}>
                herdr · {herdrPeek.pane}
              </div>
              <pre className={wrapPeek ? "tide-peek tide-peek--wrap" : "tide-peek"}>{herdrPeek.text}</pre>
            </div>
          )}
        </div>

        {/* Steer section — one direct send, with an Enter toggle */}
        <div>
          <div style={{ fontSize: 11, letterSpacing: ".1em", textTransform: "uppercase", color: "#555", marginBottom: 8 }}>
            Send keys to terminal
          </div>
          <textarea
            ref={steerInputRef}
            value={message}
            onChange={e => setMessage(e.target.value)}
            onKeyDown={e => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault()
                sendSteer()
              }
            }}
            placeholder="Type text to send to this pane…  (⌘/Ctrl + Enter to send)"
            rows={3}
            className="tide-steer-input"
            style={{
              width: "100%", boxSizing: "border-box",
              background: "#0e0e0e", border: "1px solid #333", borderRadius: 8,
              color: "#f0f0f0", fontFamily: "monospace", fontSize: 12,
              padding: "10px 12px", resize: "vertical", outline: "none",
            }}
          />

          {/* Options row */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, marginTop: 8 }}>
            <label className="tide-steer-opt" style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12, color: "#d0d0d0" }}>
              <input
                type="checkbox"
                checked={submitEnter}
                onChange={e => setSubmitEnter(e.target.checked)}
                style={{ accentColor: "#d4a843", width: 16, height: 16, cursor: "pointer" }}
              />
              ⏎ send Enter after content
            </label>
            <label className="tide-steer-opt" style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 11, color: "#959595" }}>
              <input
                type="checkbox"
                checked={showPreview}
                onChange={e => setShowPreview(e.target.checked)}
                style={{ accentColor: "#686868", width: 16, height: 16, cursor: "pointer" }}
              />
              show command preview
            </label>
          </div>

          {showPreview && (
            <div style={{ marginTop: 8, background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, padding: "8px 12px" }}>
              <div style={{ fontSize: 9, letterSpacing: ".08em", color: "#555", marginBottom: 4 }}>
                {isHerdr ? "HERDR COMMANDS" : "TMUX COMMANDS"}
              </div>
              <pre style={{ margin: 0, fontSize: 10, color: "#9fc6a8", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {previewCommands.join("\n")}
              </pre>
              {isHerdr && herdrLabel && (
                <div style={{ fontSize: 10, color: "#555", marginTop: 6 }}>
                  label “{herdrLabel}” is re-resolved to the current pane id at send time.
                </div>
              )}
              {!submitEnter && (
                <div style={{ fontSize: 10, color: "#d4a843", marginTop: 6 }}>
                  Enter is OFF — text is typed into the pane but not submitted.
                </div>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button
              onClick={sendSteer}
              disabled={steerLoading || !message.trim()}
              className="tide-inspector__tap"
              style={{
                background: message.trim() ? "#d4a843" : "#2a2a2a",
                border: "none", color: message.trim() ? "#1c1c1c" : "#686868",
                borderRadius: 6, padding: "7px 18px",
                cursor: message.trim() && !steerLoading ? "pointer" : "default",
                fontSize: 12, fontWeight: 700,
              }}
            >
              {steerLoading ? "sending…" : submitEnter ? "Send + Enter →" : "Send (no Enter) →"}
            </button>
            {message && (
              <button
                onClick={() => setMessage("")}
                disabled={steerLoading}
                className="tide-inspector__tap"
                style={{
                  background: "none", border: "1px solid #404040", color: "#959595",
                  borderRadius: 6, padding: "7px 12px", cursor: "pointer", fontSize: 12,
                }}
              >
                Clear
              </button>
            )}
          </div>

          {steerError && (
            <div style={{ marginTop: 8, padding: "8px 10px", background: "#2a1a1a", border: "1px solid #5a1a1a", borderRadius: 6, fontSize: 11, color: "#ef4444" }}>
              {steerError}
            </div>
          )}

          {steerResult && (
            <div style={{ marginTop: 10, background: "#0e0e0e", border: "1px solid #2a2a2a", borderRadius: 8, padding: "10px 12px" }}>
              <div style={{ fontSize: 10, letterSpacing: ".08em", color: "#4a9e5c", marginBottom: 6 }}>
                {steerResult.result.submitted === false ? "✓ SENT (no Enter)" : "✓ SENT + ENTER"}
                <span style={{ color: "#555" }}> · {steerResult.result.target}</span>
              </div>
              <pre style={{ margin: 0, fontSize: 10, color: "#d0d0d0", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {`${resultBin} ` + (steerResult.result.literal_command ?? []).join(" ")}
                {steerResult.result.submit_command ? `\n${resultBin} ` + steerResult.result.submit_command.join(" ") : ""}
              </pre>
            </div>
          )}
        </div>

        {/* Annotate the agent's last reply — the cockpit client of the plannotator
            review loop (`tan <pane>` in a terminal). tmux only: no herdr leg. */}
        {target.kind === "tmux" && <ReplyAnnotator paneId={target.pane.tmux_pane} accent={accent} onDelivered={beginFollow} replyEpoch={replyEpoch} following={isFollowing(follow)} />}
      </div>
    </div>
  )
}
