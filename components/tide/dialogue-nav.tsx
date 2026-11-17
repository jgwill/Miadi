"use client"

/* Moving through an agent's history inside the pane: a search over the whole
 * dialogue, an index of what a person sent and of each reply (each with its time),
 * and the two ends.
 * The rules are lib/tide-dialogue-nav.ts; this file draws the bar over the
 * conversation and the words a search found. Every action an icon
 * (skills/miadi-ui-signature); gold only on the entry the search stands on.
 */

import { type ReactNode } from "react"
import { ArrowDownToLine, ArrowUpToLine, Bot, ChevronDown, ChevronUp, ListOrdered, MessageSquare, MessageSquareDashed, Search, SearchX, SquareSlash, X, type LucideIcon } from "lucide-react"
import { PopMenu } from "./pop-menu"
import { entryClock, type HistoryRow } from "@/lib/tide-dialogue-nav"

const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true } as const
/* Each row of the index leads with what it is: a person's message (dashed when it was
   sent while the agent worked), a command, or the agent's reply. */
const ROW_KIND: Record<string, { icon: LucideIcon; word: string; color: string }> = {
  prompt: { icon: MessageSquare, word: "a person sent", color: "#d4a843" },
  queued: { icon: MessageSquareDashed, word: "a person sent while it worked", color: "#d4a843" },
  command: { icon: SquareSlash, word: "a command", color: "#d0d0d0" },
  reply: { icon: Bot, word: "the agent's reply", color: "#959595" },
}

export const DIALOGUE_NAV_CSS = `
.tide-conv { position: relative; }
.tide-hist { flex: 0 0 auto; display: flex; align-items: center; gap: 6px; margin-bottom: 8px; min-width: 0; }
.tide-hist__find { position: relative; flex: 1 1 auto; min-width: 0; display: flex; align-items: center; }
.tide-hist__find > svg { position: absolute; left: 9px; color: #959595; pointer-events: none; }
.tide-hist__input { width: 100%; min-width: 0; height: 32px; box-sizing: border-box; padding: 0 8px 0 30px; background: #0e0e0e; border: 1px solid #333; border-radius: 8px; color: #f0f0f0; font-family: monospace; font-size: 12px; outline: none; }
.tide-hist__input:focus { border-color: #d4a843; }
.tide-hist__input::-webkit-search-cancel-button { display: none; }
.tide-hist__count { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px; font-family: monospace; font-size: 11px; color: #959595; white-space: nowrap; }
.tide-hist .tide-icon { min-width: 32px; height: 32px; }
.tide-hist__nav { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; }
.tide-hist__turns { gap: 5px; font-size: 12px; }
.tide-hist__turn { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; text-align: left; background: none; border: 1px solid #2a2a2a; border-radius: 6px; padding: 6px 9px; cursor: pointer; color: #d0d0d0; font-family: inherit; font-size: 11px; }
.tide-hist__turn:hover { border-color: #4a4a4a; }
.tide-hist__clock { flex: 0 0 auto; min-width: 5ch; font-family: monospace; color: #959595; }
/* A history over several days names the day on the other days: one width for every row's time (critic U21). */
.tide-hist__list[data-days] .tide-hist__clock { min-width: 11ch; }
.tide-hist__words { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tide-hist__list { display: flex; flex-direction: column; gap: 4px; width: min(460px, 86vw); }
/* The shared menu stops at 360px; the history's rows need the room for their words. */
.tide-pop__panel:has(> .tide-hist__list) { max-width: min(480px, 92vw); max-height: max(240px, calc(100vh - 330px)); }
/* The inspector's body clips what leaves it; while the history is open, its panel may lie over the frame and the composer. */
.tide-inspector__body:has(.tide-hist .tide-pop__panel) { overflow: visible; }
/* The words a search found: a dim gold under white text (4.9:1, the mark 4:1 on the
   ground), and the gold itself, under dark text, in the entry the search stands on. */
mark.tide-hit { background: #8a6d1f; color: #f9f9f9; border-radius: 2px; padding: 0 1px; }
.tide-dlg [data-hit="current"] mark.tide-hit { background: #d4a843; color: #1c1c1c; }
/* The time beside what a person sent and beside each group of calls. */
.tide-dlg__clock { font-family: monospace; font-size: 10px; color: #959595; letter-spacing: 0; text-transform: none; }
.tide-dlg__tools .tide-dlg__clock { margin-right: 7px; }
.tide-dlg__tool-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-left: 14px; }
/* New entries arrived while the reader was up in the history. */
.tide-newest { position: absolute; right: 16px; bottom: 14px; z-index: 4; display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid #4a3f22; background: rgba(14, 14, 14, .94); color: #d4a843; font-family: monospace; font-size: 11px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.5); }
@media (max-width: 760px) {
  .tide-hist { padding: 6px 8px 0; margin-bottom: 4px; }
  .tide-hist__input { font-size: 16px; height: 38px; }
  .tide-hist .tide-icon { min-width: 38px; height: 38px; }
  /* While typing a message the bar steps aside; while typing a search it stays. */
  html[data-tide-keyboard] .tide-hist:not(:focus-within) { display: none; }
  .tide-pop__panel:has(> .tide-hist__list) { max-height: calc(var(--tide-vvh, 100dvh) - 180px); }
  /* A search takes the bar's width; the turns and the two ends come back when it is cleared. */
  .tide-hist[data-searching] .tide-hist__nav { display: none; }
  .tide-newest { right: 10px; bottom: 10px; height: 36px; }
}
`

/** The words of `text` with every place holding `query` marked, case aside. */
export function Highlight({ text, query }: { text: string; query: string }): ReactNode {
  const q = query.trim()
  if (!q) return text
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const parts: ReactNode[] = []
  let from = 0
  for (let at = lower.indexOf(needle); at >= 0; at = lower.indexOf(needle, at + needle.length)) {
    if (at > from) parts.push(text.slice(from, at))
    parts.push(<mark key={at} className="tide-hit">{text.slice(at, at + needle.length)}</mark>)
    from = at + needle.length
  }
  if (!parts.length) return text
  if (from < text.length) parts.push(text.slice(from))
  return parts
}

export function DialogueNavBar({
  query,
  onQuery,
  hits,
  hitPos,
  onStep,
  rows,
  onJump,
  onTop,
  onBottom,
  placeholder = "Find in the conversation",
}: {
  /** A phone's field is narrow: the bar there says "Find". */
  placeholder?: string
  query: string
  onQuery: (q: string) => void
  /** Entry indexes the search found, oldest first. */
  hits: number[]
  /** Which of `hits` is shown, or -1. */
  hitPos: number
  /** -1 an older match, +1 a newer one. */
  onStep: (dir: -1 | 1) => void
  /** What a person sent and each reply, oldest first. */
  rows: HistoryRow[]
  onJump: (index: number) => void
  onTop: () => void
  onBottom: () => void
}) {
  const searching = query.trim().length > 0
  const now = new Date()
  return (
    <div className="tide-hist" role="search" aria-label="The agent's history" data-searching={searching ? "" : undefined}>
      <span className="tide-hist__find">
        <Search size={14} strokeWidth={1.9} aria-hidden />
        <input
          type="search"
          className="tide-hist__input"
          value={query}
          onChange={e => onQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") { e.preventDefault(); onStep(e.shiftKey ? 1 : -1) }
            else if (e.key === "Escape" && query) { e.preventDefault(); e.stopPropagation(); onQuery("") }
          }}
          placeholder={placeholder}
          aria-label="Find in the conversation"
          title="Enter goes to the match before, Shift+Enter to the one after, Esc clears"
        />
      </span>
      {searching && (
        <>
          <span className="tide-hist__count" aria-live="polite" title={hits.length ? `match ${hitPos + 1} of ${hits.length}` : "nothing in the conversation holds these words"}>
            {hits.length ? `${hitPos + 1}/${hits.length}` : <><SearchX size={14} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />0</>}
          </span>
          <button type="button" className="tide-icon miadi-press" disabled={!hits.length} onClick={() => onStep(-1)} title="The match before (Enter)" aria-label="Go to the match before">
            <ChevronUp {...ICON} />
          </button>
          <button type="button" className="tide-icon miadi-press" disabled={!hits.length} onClick={() => onStep(1)} title="The match after (Shift+Enter)" aria-label="Go to the match after">
            <ChevronDown {...ICON} />
          </button>
          <button type="button" className="tide-icon miadi-press" onClick={() => onQuery("")} title="Clear the search (Esc)" aria-label="Clear the search">
            <X {...ICON} />
          </button>
        </>
      )}
      <span className="tide-hist__nav">
      <PopMenu
        label={<><ListOrdered {...ICON} /><span>{rows.length}</span></>}
        title={`The history: what a person sent and each reply, ${rows.length} in all, each with its time`}
        ariaLabel="The history of the conversation"
        buttonClassName="tide-icon tide-hist__turns miadi-press"
      >
        {close => (
          <div className="tide-hist__list" data-days={rows.some(r => (entryClock(r.at, now) ?? "").includes("/")) ? "" : undefined}>
            <div className="tide-pop__label">history, oldest first</div>
            {rows.length === 0 && <span className="tide-pop__note">Nothing was sent or answered in this dialogue yet.</span>}
            {rows.map(r => {
              const clock = entryClock(r.at, now)
              const kind = ROW_KIND[r.kind] ?? ROW_KIND.prompt
              const Icon = kind.icon
              return (
                <button
                  key={r.index}
                  type="button"
                  className="tide-hist__turn miadi-press"
                  title={`${kind.word}${r.at ? ` · ${new Date(r.at).toLocaleString()}` : ""}\n${r.words}`}
                  aria-label={`${kind.word}${clock ? ` at ${clock}` : ""}: ${r.words || "no words"}`}
                  onClick={() => { onJump(r.index); close() }}
                >
                  <Icon size={14} strokeWidth={1.9} aria-hidden color={kind.color} style={{ flex: "0 0 auto" }} />
                  <span className="tide-hist__clock">{clock ?? "--:--"}</span>
                  <span className="tide-hist__words" style={r.kind === "reply" ? { color: "#b8b8b8" } : undefined}>{r.words || "(no words)"}</span>
                </button>
              )
            })}
          </div>
        )}
      </PopMenu>
      <button type="button" className="tide-icon miadi-press" onClick={onTop} title="Go to the start of the conversation" aria-label="Go to the start of the conversation">
        <ArrowUpToLine {...ICON} />
      </button>
      <button type="button" className="tide-icon miadi-press" onClick={onBottom} title="Go to the newest entry" aria-label="Go to the newest entry">
        <ArrowDownToLine {...ICON} />
      </button>
      </span>
    </div>
  )
}
