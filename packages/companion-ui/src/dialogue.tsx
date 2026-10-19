"use client"

/**
 * The conversation with a companion seat, as React: the person's takes and the seat's
 * replies in the order they happened, each with its playback, and the card an episode
 * room shows for it.
 *
 * Data in, intent out. The host builds the thread (`buildCompanionThread`), decides who
 * hears a take (`takeAudioUrl` answers null for a reader who may not), and says where a
 * related card leads (`relatedHref`). No component fetches, holds a URL or knows a root.
 */

import { useRef, useState, type CSSProperties, type ReactNode } from "react"
import {
  personaLabel,
  stampOf,
  type CompanionReplyTurn,
  type CompanionTakeTurn,
  type CompanionThread,
  type CompanionTurn,
} from "./thread.js"

/** The fields `@miadi/episode-ui`'s `EpisodeUITheme` carries, so `CHRONICLE_THEME` fits as it is. */
export interface CompanionTheme {
  background: string
  card: string
  text: string
  textDim: string
  muted: string
  accent: string
  border: string
  success: string
  warning: string
  mono: string
}

/** The Chronicle's surface (the values of `@miadi/episode-ui/chronicle-theme`), every text colour at 4.5:1 or better. */
export const COMPANION_THEME: CompanionTheme = {
  background: "#151515",
  card: "#242424",
  text: "#f9f9f9",
  textDim: "#c8c8c8",
  muted: "#959595",
  accent: "#d4a843",
  border: "#404040",
  success: "#5ac37d",
  warning: "#e0a458",
  mono: "'JetBrains Mono', ui-monospace, monospace",
}

export interface CompanionTurnOptions {
  /** A take's audio URL, or null when this reader does not hear takes. */
  takeAudioUrl?: (take: CompanionTakeTurn) => string | null
  /** The name a take is shown under. */
  takeSpeaker?: string
  /** Where a related card leads; the card's own href when absent, text when it answers null. */
  relatedHref?: (href: string) => string | null
  /** False when the host could not read the voices, so a reply without one is not called unvoiced. */
  voicesRead?: boolean
  /**
   * Walk a reply's steps on the host's board (jgwill/smcraft Spec 84). Absent: a reply with
   * steps reads as its words, and no walk is offered.
   */
  onWalk?: (turn: CompanionReplyTurn) => void
  theme?: Partial<CompanionTheme>
}

// ---------- playback ----------

interface Playing {
  turn: string
  part: number
  parts: number
  paused: boolean
}

/** One audio element per surface; a reply plays its voices one after another. */
function usePlayer() {
  const audio = useRef<HTMLAudioElement>(null)
  const queue = useRef<string[]>([])
  const [playing, setPlaying] = useState<Playing | null>(null)

  const start = (turn: string, srcs: string[], part = 0) => {
    const a = audio.current
    const src = srcs[part]
    if (!a || !src) return
    queue.current = srcs
    setPlaying({ turn, part, parts: srcs.length, paused: false })
    a.src = src
    a.play().catch(() => {})
  }
  const play = (turn: string, srcs: string[]) => {
    const a = audio.current
    if (playing?.turn === turn && a) {
      if (a.paused) a.play().catch(() => {})
      else a.pause()
      return
    }
    start(turn, srcs)
  }
  const onEnded = () => {
    if (!playing) return
    if (playing.part + 1 < queue.current.length) start(playing.turn, queue.current, playing.part + 1)
    else setPlaying(null)
  }
  const onPause = () => setPlaying((p) => (p && !p.paused ? { ...p, paused: true } : p))
  const onResume = () => setPlaying((p) => (p && p.paused ? { ...p, paused: false } : p))
  return { audio, playing, play, events: { onEnded, onPause, onPlay: onResume } }
}

function sourcesOf(turn: CompanionTurn, options: CompanionTurnOptions): string[] {
  if (turn.kind === "take") {
    const url = options.takeAudioUrl?.(turn)
    return url ? [url] : []
  }
  return turn.audio.map((v) => v.src).filter((src): src is string => Boolean(src))
}

// ---------- text ----------

/** Paragraphs, with `**bold**` kept as emphasis and every other character as written. */
function Prose({ text, color }: { text: string; color: string }) {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={i} style={{ margin: i === 0 ? 0 : "8px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere", color }}>
          {p.split(/(\*\*[^*]+\*\*)/g).map((piece, j) =>
            /^\*\*[^*]+\*\*$/.test(piece) ? <strong key={j}>{piece.slice(2, -2)}</strong> : <span key={j}>{piece}</span>,
          )}
        </p>
      ))}
    </>
  )
}

const LONG = 520

// ---------- one turn ----------

export interface CompanionTurnViewProps extends CompanionTurnOptions {
  turn: CompanionTurn
  /** The take this reply answers, when it is not the turn just before. */
  answers?: CompanionTakeTurn
  playing?: Playing | null
  onPlay?: (turn: CompanionTurn, srcs: string[]) => void
  /** Show the whole text at once. */
  open?: boolean
  anchorPrefix?: string
}

export function CompanionTurnView({ turn, answers, playing, onPlay, open = false, anchorPrefix = "turn-", ...options }: CompanionTurnViewProps) {
  const t = { ...COMPANION_THEME, ...options.theme }
  const [expanded, setExpanded] = useState(open)
  const take = turn.kind === "take"
  const srcs = sourcesOf(turn, options)
  const on = playing?.turn === turn.id
  const sounding = on && !playing?.paused
  const long = turn.text.length > LONG
  const who = take ? (options.takeSpeaker ?? "Take") : personaLabel(turn.persona)

  const bubble: CSSProperties = {
    alignSelf: take ? "flex-end" : "flex-start",
    width: "min(100%, 680px)",
    boxSizing: "border-box",
    background: t.card,
    border: `1px solid ${on ? t.accent : take ? `${t.accent}55` : t.border}`,
    borderRadius: take ? "12px 12px 4px 12px" : "12px 12px 12px 4px",
    padding: "10px 12px",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  }

  return (
    <article id={`${anchorPrefix}${turn.id}`} data-turn={turn.kind} data-turn-id={turn.id} style={bubble}>
      <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", fontSize: 12 }}>
        {srcs.length > 0 && (
          <button
            type="button"
            onClick={() => onPlay?.(turn, srcs)}
            aria-label={`${sounding ? "Pause" : "Play"} ${who} ${stampOf(turn.at)}`}
            style={{
              width: 26, height: 26, flex: "none", borderRadius: 999, border: "none", cursor: "pointer",
              background: on ? t.accent : t.muted, color: t.background, fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            {sounding ? "❚❚" : "▶"}
          </button>
        )}
        <strong style={{ color: take ? t.accent : t.text }}>{who}</strong>
        <span style={{ color: t.muted, fontFamily: t.mono, fontSize: 11 }}>{stampOf(turn.at)}</span>
        {on && playing && playing.parts > 1 && (
          <span style={{ color: t.accent, fontFamily: t.mono, fontSize: 11 }}>part {playing.part + 1} of {playing.parts}</span>
        )}
        {!take && answers && (
          <a href={`#${anchorPrefix}${answers.id}`} style={{ color: t.textDim, fontSize: 11 }}>
            answers the take of {stampOf(answers.at)}
          </a>
        )}
        {!take && turn.feedback && (
          <span title={turn.feedback === "up" ? "marked as working" : "marked as not working"} style={{ fontSize: 12 }}>
            {turn.feedback === "up" ? "👍" : "👎"}
          </span>
        )}
      </header>

      {turn.text ? (
        <div
          style={{
            fontSize: 13.5, lineHeight: 1.55,
            ...(long && !expanded ? { maxHeight: "9.5em", overflow: "hidden", WebkitMaskImage: "linear-gradient(#000 70%, transparent)", maskImage: "linear-gradient(#000 70%, transparent)" } : {}),
          }}
        >
          <Prose text={turn.text} color={t.text} />
        </div>
      ) : (
        <div style={{ fontSize: 12.5, fontStyle: "italic", color: t.textDim }}>{take ? "No transcript yet." : "No text."}</div>
      )}
      {long && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          style={{ alignSelf: "flex-start", background: "none", border: "none", padding: 0, cursor: "pointer", color: t.accent, fontSize: 12, fontFamily: "inherit" }}
        >
          {expanded ? "Show less" : "Read all"}
        </button>
      )}

      {!take && turn.steps?.length && options.onWalk ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <button
            type="button"
            onClick={() => options.onWalk?.(turn)}
            title="Each step opens its drawing and lights what it is about while its voice plays"
            style={{
              alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 999, cursor: "pointer",
              border: `1px solid ${t.accent}`, background: "transparent", color: t.accent, fontSize: 12, fontWeight: 700, fontFamily: "inherit",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13l10-6.5z" fill="currentColor" /></svg>
            Walk it on the diagram · {turn.steps.length} step{turn.steps.length === 1 ? "" : "s"}
          </button>
          <ol style={{ margin: 0, paddingLeft: 18, fontSize: 11.5, color: t.textDim, lineHeight: 1.45 }}>
            {turn.steps.map((step, i) => (
              <li key={i}>{step.title ?? step.say.slice(0, 80)}</li>
            ))}
          </ol>
        </div>
      ) : null}

      {!take && turn.related?.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {turn.related.map((card) => {
            const href = options.relatedHref ? options.relatedHref(card.href) : card.href
            const chip: CSSProperties = { fontSize: 11.5, padding: "3px 8px", borderRadius: 999, border: `1px solid ${t.border}`, color: t.textDim, textDecoration: "none" }
            return href ? (
              <a key={`${card.label}-${card.href}`} href={href} style={{ ...chip, color: t.accent }} title={card.href}>{card.label}</a>
            ) : (
              <span key={`${card.label}-${card.href}`} style={chip} title={card.href}>{card.label}</span>
            )
          })}
        </div>
      ) : null}

      {!take && turn.fromVoices && (
        <div style={{ fontSize: 11, color: t.muted }}>Shown from its voice: the reply's own record is not on this host.</div>
      )}
      {!take && srcs.length === 0 && !turn.fromVoices && (
        <div style={{ fontSize: 11, color: t.muted }}>{options.voicesRead === false ? "Its voice could not be read just now." : "Not voiced."}</div>
      )}
    </article>
  )
}

// ---------- the whole conversation ----------

export interface CompanionDialogueProps extends CompanionTurnOptions {
  thread: CompanionThread
  /** How many of the latest turns show before "show earlier". Default 12; 0 shows all. */
  initialTurns?: number
  /** A line above the turns, for instance why the takes are not shown to this reader. */
  note?: ReactNode
  anchorPrefix?: string
}

export function CompanionDialogue({ thread, initialTurns = 12, note, anchorPrefix = "turn-", ...options }: CompanionDialogueProps) {
  const t = { ...COMPANION_THEME, ...options.theme }
  const { audio, playing, play, events } = usePlayer()
  const [shown, setShown] = useState(initialTurns > 0 ? initialTurns : thread.turns.length)
  const from = Math.max(0, thread.turns.length - shown)
  const turns = thread.turns.slice(from)

  return (
    <section data-companion-dialogue={thread.turns.length} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <audio ref={audio} {...events} controls preload="none" style={{ width: "100%", height: 36, display: playing ? "block" : "none" }} />
      {note ? <div style={{ fontSize: 12.5, color: t.textDim }}>{note}</div> : null}
      {thread.turns.length === 0 && <div style={{ fontSize: 13, color: t.textDim, fontStyle: "italic" }}>No conversation with a companion yet.</div>}
      {from > 0 && (
        <button
          type="button"
          onClick={() => setShown(thread.turns.length)}
          style={{ alignSelf: "center", background: "transparent", border: `1px solid ${t.border}`, borderRadius: 999, color: t.accent, padding: "6px 14px", cursor: "pointer", fontSize: 12.5, fontFamily: "inherit" }}
        >
          Show {from} earlier turn{from === 1 ? "" : "s"}
        </button>
      )}
      {turns.map((turn, i) => {
        const before = i > 0 ? turns[i - 1] : from > 0 ? thread.turns[from - 1] : undefined
        const answers = turn.kind === "reply" && turn.take && !(before?.kind === "take" && before.id === turn.take)
          ? (thread.turns.find((x) => x.kind === "take" && x.id === turn.take) as CompanionTakeTurn | undefined)
          : undefined
        return (
          <CompanionTurnView
            key={`${turn.kind}-${turn.id}`}
            turn={turn}
            answers={answers}
            playing={playing}
            onPlay={(x, srcs) => play(x.id, srcs)}
            anchorPrefix={anchorPrefix}
            {...options}
          />
        )
      })}
    </section>
  )
}

// ---------- the card an episode room shows ----------

export interface CompanionLink {
  label: string
  href: string
  /** Opens in a new tab. */
  external?: boolean
}

export interface CompanionCardProps extends CompanionTurnOptions {
  thread: CompanionThread
  /** The page that shows the whole conversation. */
  conversationHref?: string
  /** Other places the reader may go: the seat's pane, the page that records a take. */
  links?: CompanionLink[]
  /** Shown under the links, for instance `<CompanionOpener>` for a person who may open a seat. */
  children?: ReactNode
  /** How many of the latest turns the card shows. Default 2. */
  latest?: number
  title?: string
}

export function CompanionCard({ thread, conversationHref, links = [], children, latest = 2, title = "Companion", ...options }: CompanionCardProps) {
  const t = { ...COMPANION_THEME, ...options.theme }
  const { audio, playing, play, events } = usePlayer()
  const personas = [...new Set(thread.turns.flatMap((x) => (x.kind === "reply" ? [personaLabel(x.persona)] : [])))]
  const turns = thread.turns.slice(-latest)
  const counts = [
    thread.takes ? `${thread.takes} take${thread.takes === 1 ? "" : "s"}` : "",
    thread.replies ? `${thread.replies} repl${thread.replies === 1 ? "y" : "ies"}` : "",
  ].filter(Boolean).join(" · ")

  return (
    <section data-companion-card={thread.turns.length} style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 10, padding: 15, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: t.muted }}>{title}</div>
        {(personas.length > 0 || counts) && (
          <div style={{ fontSize: 11.5, color: t.textDim }}>{[personas.join(", "), counts].filter(Boolean).join(" · ")}</div>
        )}
      </div>
      <audio ref={audio} {...events} controls preload="none" style={{ width: "100%", height: 32, display: playing ? "block" : "none" }} />
      {turns.length === 0 ? (
        <div style={{ fontSize: 12.5, color: t.textDim, fontStyle: "italic" }}>No conversation with a companion yet.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {turns.map((turn) => (
            <CompanionTurnView
              key={`${turn.kind}-${turn.id}`}
              turn={turn}
              playing={playing}
              onPlay={(x, srcs) => play(x.id, srcs)}
              anchorPrefix="companion-card-"
              {...options}
            />
          ))}
        </div>
      )}
      {(conversationHref || links.length > 0) && (
        <nav style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
          {conversationHref && thread.turns.length > 0 && (
            <a href={conversationHref} style={{ color: t.accent, fontWeight: 700, textDecoration: "none" }}>
              Open the whole conversation →
            </a>
          )}
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}
              style={{ color: t.accent, textDecoration: "none" }}
            >
              {link.label}{link.external ? " ↗" : " →"}
            </a>
          ))}
        </nav>
      )}
      {children}
    </section>
  )
}
