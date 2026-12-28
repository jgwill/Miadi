"use client"

/**
 * The conversation with a companion seat, as React: the person's takes, the seat's
 * replies and the marks on the episode's drawings (each with the thread the seat answered
 * in) in the order they happened, each reply with its playback, and the card an episode
 * room shows for it.
 *
 * Data in, intent out. The host builds the thread (`buildCompanionThread`), decides who
 * hears a take (`takeAudioUrl` answers null for a reader who may not), says where a
 * related card leads (`relatedHref`) and opens a mark on its board (`onOpenMark`). No
 * component fetches, holds a URL or knows a root.
 */

import { useRef, useState, type CSSProperties, type ReactNode } from "react"
import {
  drawingLabel,
  markElementNames,
  markOf,
  markState,
  personaLabel,
  sayMarks,
  stampOf,
  type CompanionMarkTurn,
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
  /**
   * Open a mark on the host's board: its drawing, with the mark's thread. Absent: a mark
   * reads as its words and its thread, and no button is offered.
   */
  onOpenMark?: (turn: CompanionMarkTurn) => void
  /** False for a mark whose drawing the host's board does not draw: no button is offered for it. */
  canOpenMark?: (turn: CompanionMarkTurn) => boolean
  /**
   * True when the reader is the person who marks the drawings (the episode's writer): a
   * person's mark reads "You marked …" and a reply "answers your mark …". Otherwise each
   * reads under its author's name.
   */
  readerMarks?: boolean
  /** The companion a mark waits on, by name. Default `Mia`. */
  companionName?: string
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
  if (turn.kind === "mark") return []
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
  /** The mark this reply answers, when it is in the thread. */
  answersMark?: CompanionMarkTurn
  playing?: Playing | null
  onPlay?: (turn: CompanionTurn, srcs: string[]) => void
  /** Show the whole text at once. */
  open?: boolean
  anchorPrefix?: string
}

/** A pin, drawn: the mark's sign on the board. */
function PinIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: "none" }}>
      <path d="M12 21.5s-6.5-6-6.5-11.5a6.5 6.5 0 1 1 13 0c0 5.5-6.5 11.5-6.5 11.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

/** A frame around a point, drawn: where on the drawing. */
function LocateIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: "none" }}>
      <circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

/** Who wrote a mark or a word in its thread, as this reader is told. */
function markWho(author: { name: string; role: string }, options: CompanionTurnOptions, subject: boolean): string {
  if (options.readerMarks && author.role === "person") return subject ? "You" : "you"
  return author.name
}

/** A mark on a drawing, its words, the thread under it, where it stands, and the way to it on the board. */
function MarkTurnView({ turn, open, anchorPrefix, options }: { turn: CompanionMarkTurn; open: boolean; anchorPrefix: string; options: CompanionTurnOptions }) {
  const t = { ...COMPANION_THEME, ...options.theme }
  const [expanded, setExpanded] = useState(open)
  const byPerson = turn.author.role === "person"
  const state = markState(turn)
  const names = markElementNames(turn)
  const drawing = drawingLabel(turn)
  const companion = options.companionName ?? "Mia"
  const long = turn.text.length + turn.replies.reduce((n, r) => n + r.text.length, 0) > LONG
  const openable = !!options.onOpenMark && (options.canOpenMark?.(turn) ?? true)
  const standing =
    state === "answered" ? "answered" : state === "waiting" ? `waits for ${companion}` : state === "resolved" ? "resolved" : "waits for an answer"

  const bubble: CSSProperties = {
    alignSelf: byPerson ? "flex-end" : "flex-start",
    width: "min(100%, 680px)",
    boxSizing: "border-box",
    background: t.card,
    border: `1px solid ${byPerson ? `${t.accent}55` : t.border}`,
    borderRadius: byPerson ? "12px 12px 4px 12px" : "12px 12px 12px 4px",
    padding: "10px 12px",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  }

  return (
    <article id={`${anchorPrefix}${turn.id}`} data-turn="mark" data-turn-id={turn.id} data-mark-state={state} style={bubble}>
      <header style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, lineHeight: 1.45 }}>
        <span style={{ color: byPerson ? t.accent : t.textDim, display: "inline-flex", marginTop: 1 }}><PinIcon /></span>
        <span style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "2px 10px" }}>
          <span style={{ color: t.text, overflowWrap: "anywhere" }}>
            <strong style={{ color: byPerson ? t.accent : t.text }}>{markWho(turn.author, options, true)}</strong> marked{" "}
            <strong>{names}</strong> on <strong>{drawing}</strong>
          </span>
          <span style={{ color: t.muted, fontFamily: t.mono, fontSize: 11 }}>{stampOf(turn.at)}</span>
        </span>
      </header>

      <div
        style={{
          display: "flex", flexDirection: "column", gap: 8,
          ...(long && !expanded ? { maxHeight: "13em", overflow: "hidden", WebkitMaskImage: "linear-gradient(#000 70%, transparent)", maskImage: "linear-gradient(#000 70%, transparent)" } : {}),
        }}
      >
        <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
          <Prose text={turn.text} color={t.text} />
        </div>
        {turn.replies.length > 0 && (
          <ol aria-label="the mark's thread" style={{ listStyle: "none", margin: 0, padding: "0 0 0 10px", borderLeft: `2px solid ${t.border}`, display: "flex", flexDirection: "column", gap: 8 }}>
            {turn.replies.map((reply, i) => (
              <li key={i} data-mark-reply={reply.author.role}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "2px 8px", fontSize: 12 }}>
                  <strong style={{ color: reply.author.role === "agent" ? t.text : t.accent }}>{markWho(reply.author, options, true)}</strong>
                  <span style={{ color: t.muted, fontFamily: t.mono, fontSize: 11 }}>{stampOf(reply.at)}</span>
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                  <Prose text={reply.text} color={reply.author.role === "agent" ? t.text : t.textDim} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          style={{ alignSelf: "flex-start", background: "none", border: "none", padding: 0, cursor: "pointer", color: t.accent, fontSize: 12, fontFamily: "inherit" }}
        >
          {expanded ? "Show less" : "Read all"}
        </button>
      )}

      <footer style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", fontSize: 11.5 }}>
        <span data-mark-standing="" style={{ color: state === "waiting" ? t.warning : t.muted }}>{standing}</span>
        {turn.voiced.length > 0 && (
          <a href={`#${anchorPrefix}${turn.voiced[0]}`} style={{ color: t.textDim }}>
            also answered by voice
          </a>
        )}
        {openable && (
          <button
            type="button"
            onClick={() => options.onOpenMark?.(turn)}
            title={`Opens ${drawing} on the board, with this mark's thread`}
            style={{
              marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 32, padding: "4px 12px", borderRadius: 999, cursor: "pointer",
              border: `1px solid ${t.accent}`, background: "transparent", color: t.accent, fontSize: 12, fontWeight: 700, fontFamily: "inherit",
            }}
          >
            <LocateIcon />
            See it on the drawing
          </button>
        )}
      </footer>
    </article>
  )
}

export function CompanionTurnView(props: CompanionTurnViewProps) {
  if (props.turn.kind === "mark") {
    const { turn, open = false, anchorPrefix = "turn-", answers: _a, answersMark: _m, playing: _p, onPlay: _o, ...options } = props
    return <MarkTurnView turn={turn} open={open} anchorPrefix={anchorPrefix} options={options} />
  }
  return <SpokenTurnView {...props} turn={props.turn} />
}

/** A take or a reply: what was said, with its playback. */
function SpokenTurnView({ turn, answers, answersMark, playing, onPlay, open = false, anchorPrefix = "turn-", ...options }: CompanionTurnViewProps & { turn: CompanionTakeTurn | CompanionReplyTurn }) {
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
        {take && turn.written && <span style={{ color: t.textDim, fontSize: 11 }}>written</span>}
        {on && playing && playing.parts > 1 && (
          <span style={{ color: t.accent, fontFamily: t.mono, fontSize: 11 }}>part {playing.part + 1} of {playing.parts}</span>
        )}
        {!take && answers && (
          <a href={`#${anchorPrefix}${answers.id}`} style={{ color: t.textDim, fontSize: 11 }}>
            answers the {answers.written ? "message" : "take"} of {stampOf(answers.at)}
          </a>
        )}
        {!take && answersMark && (
          <a href={`#${anchorPrefix}${answersMark.id}`} data-answers-mark={answersMark.id} style={{ color: t.textDim, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 4 }}>
            <PinIcon size={11} />
            answers {options.readerMarks && answersMark.author.role === "person" ? "your" : `${answersMark.author.name}'s`} mark on {markElementNames(answersMark)}
          </a>
        )}
        {!take && !answersMark && turn.mark && (
          <span data-answers-mark={turn.mark.id} style={{ color: t.textDim, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 4 }}>
            <PinIcon size={11} />
            answers a mark on the drawings
          </span>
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
            // Named by its label: a reading tool names a link by its title when it has one and cuts a long one,
            // which turned a review's address into a prefix an agent completed by guessing (jgwill/Miadi#1032).
            return href ? (
              <a key={`${card.label}-${card.href}`} href={href} style={{ ...chip, color: t.accent }} title={card.href} aria-label={card.label}>{card.label}</a>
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
        const answersMark = turn.kind === "reply" ? markOf(thread, turn) : undefined
        return (
          <CompanionTurnView
            key={`${turn.kind}-${turn.id}`}
            turn={turn}
            answers={answers}
            answersMark={answersMark}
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
  const personas = [
    ...new Set([
      ...thread.turns.flatMap((x) => (x.kind === "reply" ? [personaLabel(x.persona)] : [])),
      ...(thread.markCounts ?? []).flatMap((c) => c.answeredBy),
    ]),
  ]
  const turns = thread.turns.slice(-latest)
  const marks = thread.marks ?? 0
  const counts = [
    thread.takes ? `${thread.takes} take${thread.takes === 1 ? "" : "s"}` : "",
    thread.replies ? `${thread.replies} repl${thread.replies === 1 ? "y" : "ies"}` : "",
    marks ? `${marks} mark${marks === 1 ? "" : "s"}` : "",
  ].filter(Boolean).join(" · ")
  // What the drawings hold, said even when the latest turns are takes and replies.
  const onDrawings = thread.markCounts?.length ? sayMarks(thread, options.companionName ?? "Mia") : ""

  return (
    <section data-companion-card={thread.turns.length} style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 10, padding: 15, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: t.muted }}>{title}</div>
        {(personas.length > 0 || counts) && (
          <div style={{ fontSize: 11.5, color: t.textDim }}>{[personas.join(", "), counts].filter(Boolean).join(" · ")}</div>
        )}
      </div>
      <audio ref={audio} {...events} controls preload="none" style={{ width: "100%", height: 32, display: playing ? "block" : "none" }} />
      {onDrawings && (
        <div data-companion-marks={marks} style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 12.5, color: t.textDim, lineHeight: 1.45 }}>
          <span style={{ color: t.accent, display: "inline-flex", marginTop: 2 }}><PinIcon size={13} /></span>
          <span>{onDrawings}</span>
        </div>
      )}
      {turns.length === 0 ? (
        onDrawings ? null : <div style={{ fontSize: 12.5, color: t.textDim, fontStyle: "italic" }}>No conversation with a companion yet.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {turns.map((turn) => (
            <CompanionTurnView
              key={`${turn.kind}-${turn.id}`}
              turn={turn}
              answersMark={turn.kind === "reply" ? markOf(thread, turn) : undefined}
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
