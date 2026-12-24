"use client"

/**
 * The episode's drawings, drawn in the room (jgwill/smcraft Specs 80–84, jgwill/Miadi#593).
 *
 * Every state machine, ERD and scenario the episode keeps under `diagrams/`, drawn with the
 * loom's own canvases (`@miadi/stateloom-canvas`), read-only: the loom is the editor. On top
 * of the drawing, what the conversation about it holds:
 *
 * - the marks people and agents left, pinned on what they point at, each opening its thread;
 *   a writer marks an element (or drags around several) and says what an agent should know,
 *   through `/api/chronicle/diagrams/marks`, into the same sidecar the loom writes, so a seat
 *   waiting with `await_marks` or `smcx marks await` wakes on it;
 * - the stage: when the loom's hub is configured, what an agent shows (`show_step`,
 *   `play_tour`) opens here too, lit, with its words as a caption;
 * - Mia's replies that walk the diagram: the companion card's "Walk it on the diagram"
 *   plays a reply's steps here, each step's drawing opened and lit while its voice plays;
 * - whether a Mia seat listens in this episode (lib/companionPresence.ts), in the header and
 *   under a thread that waits on her, asked again every twenty seconds and on focus; when
 *   nobody listens, a reader who may write opens her seat from here with the companion
 *   card's own opener, plan first;
 * - what waits on the person: the marks button and each drawing's chip count Mia's answers
 *   and her open questions in words ("2 answers"), and what waits on her more quietly; an
 *   answer not opened since it arrived is new on its pin and in the list (read state kept in
 *   this browser), and an answer arriving while the room is open says so in one line on the
 *   board, a tap opening its thread;
 * - for a reader who may write, the loom's Talk dock (RoomCompanion.tsx): a take recorded
 *   here carries what the board shows, and Mia's replies with steps walk the board.
 *
 * On a phone-sized board (under 600 px) a thread, the composer, the list, the opener and the
 * dock open one at a time as a sheet across the bottom of the board, in place of the caption;
 * a tap on empty board while marking does nothing (a drag still frames an area), and the
 * composer does not raise the keyboard until its box is touched.
 *
 * A ceremony's own drawings are drawn on the same board (`home`, rispecs/ceremony-drawings): their marks
 * go to the ceremony's route, the companion that answers is that ceremony's, and the stage and the loom,
 * which ask nobody who they are, are not told. The page around it hands in what changed.
 *
 * Data in, intent out: the server reads the drawings (lib/drawings.ts) and the hub's and the
 * loom's addresses; the board holds no root and no token.
 */

import "@miadi/stateloom-canvas/styles.css"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import {
  CloseIcon,
  EntityRelationshipCanvas,
  MarkComposer,
  MarkIcon,
  MarkThread,
  SequenceCanvas,
  StageCaption,
  StageOverlay,
  StateMachineCanvas,
  DecisionCanvas,
  childStatesAt,
  decisionPositions,
  drawableSequence,
  erdAutoLayout,
  fitToBoxes,
  findState,
  IDENTITY_VIEWPORT,
  markAnchor,
  sequenceLayout,
  themeStyle,
  type CanvasTheme,
  type MarkDraft,
  type Viewport,
} from "@miadi/stateloom-canvas"
import { autoLayout, browserDictation, browserVoice, findMarkedReply, replyTour as companionTour, takeContext, useMarkedReplies, useStage, type StageShown } from "@miadi/stateloom-react"
import {
  boxesOf,
  decisionElementBoxes,
  erdElementBoxes,
  machineElementBoxes,
  marksWaitingOn,
  parseFocus,
  sequenceElementBoxes,
  unionBox,
  worldToScreen,
  type Box,
  type DecisionModelDefinition,
  type ElementBox,
  type EntityRelationshipDefinition,
  type Mark,
  type MarkKind,
  type SequenceDefinition,
  type StateDef,
  type StateMachineDefinition,
  type TourDefinition,
} from "@miadi/stateloom-protocol"
import { Armchair, CircleCheck, CircleSlash, MapPin, Maximize2, Minimize2 } from "lucide-react"
import type { CompanionPresence } from "../lib/companionPresence"
import type { DrawingKind, EpisodeDrawing, EpisodeSystem } from "../lib/drawings"
import { FONT_MONO, PALETTE } from "../lib/theme"
import { COMPANION_BASE, RoomCompanion, withEpisode } from "./RoomCompanion"

/** The event the companion card sends to walk a reply on the board. */
export const WALK_EVENT = "miadi:stateloom-walk"

export interface WalkDetail {
  episode: string
  reply: { id: string; at: string; steps: WalkStep[] }
}

export type MarkedWalk = WalkDetail["reply"] & { text: string; mark: { id: string; doc: string } }

/** The event the rail's companion card sends to open "Talk with Mia" on the board (jgwill/Miadi#1225). */
export const TALK_EVENT = "miadi:stateloom-talk"

/** The event the companion card sends to open a mark on the board: its drawing, with its thread. */
export const MARK_EVENT = "miadi:stateloom-mark"

export interface MarkDetail {
  episode: string
  /** The mark's drawing, by absolute path (or the same file under this episode's `diagrams/`). */
  doc: string
  id: string
}

export interface WalkStep {
  say: string
  title?: string
  doc?: string
  focus?: string
  spotlight?: string[]
  region?: Box
}

export interface StateloomPlaces {
  /** The hub's address as a browser reaches it; null when the stage is not followed here. */
  bridgeUrl: string | null
  /** The loom's address, for "open on the loom". */
  canvasUrl: string | null
  stage: string
}

/** The ceremony these drawings belong to, when they are not the episode's (rispecs/ceremony-drawings/SPEC.md). */
export interface DiagramsHome {
  ceremony: string
  /** The companion that answers here, and whether its seat listens. Null: none is open in the ceremony. */
  companion: { name: string; state: CompanionPresence } | null
  /** Where a companion is opened in this ceremony, and where the open one is. */
  door: string
  /** The ceremony is closed: its drawings take no new mark. */
  closed?: boolean
  /** A drawing to turn to, as when one was just brought in. */
  turnTo?: { file: string; nonce: number }
  /** What the ceremony is about, said in full screen, which covers the page's header. */
  about?: string
}

export interface EpisodeDiagramsProps {
  episode: string
  drawings: EpisodeDrawing[]
  systems: EpisodeSystem[]
  places: StateloomPlaces
  /** A reply to walk, named by the page's `?walk=`: shown paused at its first step, ▶ plays it. */
  walk?: WalkDetail["reply"]
  markedWalks?: MarkedWalk[]
  /** A mark to open, named by the page's `?mark=`: its drawing opens on its thread. */
  mark?: { file: string; id: string }
  /** A drawing to open full screen, named by the page's `?diagram=` (jgwill/Miadi#1213). */
  full?: string
  /** A `?diagram=` that names no drawing of this episode: said, never dropped in silence. */
  missing?: string
  /** Whether a Mia seat listens in this episode, as the server read it; the board asks again. */
  presence?: CompanionPresence
  /** The ceremony the Talk dock shows: the episode's root ceremony, once its companion keeps the exchange there. */
  ceremony?: string
  /** The companion card's opener for this episode, given to a reader who may write. */
  opener?: (onOpened: () => void) => ReactNode
  /** The ceremony whose own drawings these are. Absent: the episode's. */
  home?: DiagramsHome
}

/** The loom's dark surface in the Chronicle's palette: gold where the loom is blue. */
const THEME: Partial<CanvasTheme> = {
  surface: PALETTE.canvas,
  nodeFill: PALETTE.card,
  nodeStroke: PALETTE.border,
  compositeFill: PALETTE.panelAlt,
  finalFill: PALETTE.cardAlt,
  accent: PALETTE.accent,
  accentFill: "#3a3020",
  accentInk: PALETTE.accentSoft,
  edge: PALETTE.muted,
  chipFill: PALETTE.panel,
  chipStroke: PALETTE.borderMid,
  label: PALETTE.textStrong,
  muted: PALETTE.muted,
  faint: PALETTE.faint2,
  panelBg: "rgb(28 28 28 / 0.96)",
  panelBorder: PALETTE.border,
  panelHover: PALETTE.cardAlt,
}

/** A decision model writes what each step is in the faint ink, so it is one that reads on its boxes. */
const DECISION_THEME: Partial<CanvasTheme> = { ...THEME, faint: PALETTE.faint }

const KIND_LABEL: Record<DrawingKind, string> = { machine: "state machine", erd: "data", sequence: "scenario", decision: "decision model" }

const PRESENCE_STATES: readonly CompanionPresence[] = ["listening", "answering", "answered", "away"]
const PRESENCE_POLL_MS = 20_000
/** On a phone the closed button of the companion stands above the canvas's zoom bar, not over its last control. */
const ZOOM_BAR_PX = 40
const LISTENING_GREEN = "#7fb685"
/** The canvas's tone for what waits on the person from an agent: an answer not yet opened. */
const NEW_TONE = "#a78bfa"
const NEW_INK = "#c4b5fd"

/** What the room says about the seat, in one line. */
function presenceLine(state: CompanionPresence, mayWrite: boolean): string {
  switch (state) {
    case "listening":
      return "Mia is listening in this episode: she answers here"
    case "answering":
      return "Mia is answering"
    case "answered":
      return "Mia has just answered: she listens again in a moment"
    default:
      return mayWrite ? "No seat listens in this episode: your mark waits until one does" : "No seat listens in this episode: a mark waits until one does"
  }
}

/** The same, for the companion of a ceremony. */
function seatLine({ companion, closed }: DiagramsHome): string {
  if (closed) return "This ceremony is closed: its drawings stay as they are"
  if (!companion) return "No companion is open in this ceremony: a mark waits until one is"
  switch (companion.state) {
    case "listening":
      return `${companion.name} is listening in this ceremony, and answers here`
    case "answering":
      return `${companion.name} is answering`
    case "answered":
      return `${companion.name} has just answered, and listens again in a moment`
    default:
      return `${companion.name} is not listening now: a mark waits`
  }
}

/** A drawn dot, never a glyph: filled while a seat is there, a ring when nobody is. */
function PresenceDot({ state }: { state: CompanionPresence }) {
  const color = state === "listening" ? LISTENING_GREEN : state === "away" ? PALETTE.muted : PALETTE.accent
  return (
    <span
      aria-hidden
      style={{ flex: "none", width: 7, height: 7, marginTop: 5, borderRadius: 999, border: `1.5px solid ${color}`, background: state === "away" ? "transparent" : color }}
    />
  )
}

/** The last word on a mark is a person's, and it is not closed: it waits on an agent. */
function waitsOnAgent(mark: Mark): boolean {
  if (mark.status === "resolved") return false
  const last = mark.replies?.length ? mark.replies[mark.replies.length - 1].author : mark.author
  return last.role === "person"
}

/** The last word on a mark is an agent's (an answer, or her question), and it is not closed. */
function lastWordByAgent(mark: Mark): boolean {
  if (mark.status === "resolved") return false
  const last = mark.replies?.length ? mark.replies[mark.replies.length - 1].author : mark.author
  return last.role === "agent"
}

/** What a drawing's marks hold: answers and questions waiting on the person, marks waiting on Mia. */
function tally(marks: readonly Mark[]): { answers: number; questions: number; forMia: number } {
  const forYou = marksWaitingOn(marks, "person")
  const answers = forYou.filter((m) => m.author.role === "person").length
  return { answers, questions: forYou.length - answers, forMia: marksWaitingOn(marks, "agent").length }
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`

/** "2 answers · 1 question": what waits on the person, in words; empty when nothing does. */
function forYouLabel(t: { answers: number; questions: number }): string {
  return [t.answers ? plural(t.answers, "answer") : "", t.questions ? plural(t.questions, "question") : ""].filter(Boolean).join(" · ")
}

function tallyTitle(t: { answers: number; questions: number; forMia: number }, total: number, partner: string): string {
  const parts = [forYouLabel(t) ? `${forYouLabel(t)} for you` : "", t.forMia ? `${t.forMia} waiting on ${partner}` : ""].filter(Boolean)
  return `${plural(total, "mark")}${parts.length ? `: ${parts.join(", ")}` : ""}`
}

/** What a mark points at, in a few plain words. */
function anchorWords(mark: Mark): string {
  const names = (mark.elements ?? []).map((e) => (e.startsWith("message:") ? `#${e.slice(8)}` : e.slice(e.indexOf(":") + 1)))
  if (names.length) return names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2}`
  return mark.region ? "an area" : "the drawing"
}

const firstWords = (text: string, max = 72) => {
  const flat = text.replace(/\s+/g, " ").trim()
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat
}

/** Below this board width the cards open as one sheet across the bottom of the board. */
const NARROW_PX = 600
/** A notice that an answer arrived stays this long. */
const NOTICE_MS = 9000

const coarse = () => {
  try {
    return window.matchMedia("(pointer: coarse)").matches
  } catch {
    return false
  }
}

/**
 * Which answers this browser has opened: per episode, `<file>|<mark id>` → how many replies
 * the thread held when it was last open. A mark whose last word is an agent's is new while
 * it holds more replies than that (or, an agent's own question, until it is opened once).
 */
type ReadState = Record<string, number>
const readKey = (episode: string) => `miadi.diagrams.read.${episode}`

function loadRead(episode: string): ReadState | null {
  try {
    const raw = window.localStorage.getItem(readKey(episode))
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === "object" ? (parsed as ReadState) : null
  } catch {
    return null
  }
}

function saveRead(episode: string, state: ReadState): void {
  try {
    window.localStorage.setItem(readKey(episode), JSON.stringify(state))
  } catch {
    // Private mode or a full store: the read state holds for this page only.
  }
}

/**
 * The offset that keeps the interval [lo, hi] (screen pixels at offset 0) inside [pad, size - pad]:
 * moved as little as possible, or its start at the edge when it is longer than the window.
 */
function shiftInto(offset: number, lo: number, hi: number, size: number, pad: number): number {
  const a = lo + offset
  const b = hi + offset
  if (b - a > size - 2 * pad) return pad - lo
  if (a < pad) return offset + (pad - a)
  if (b > size - pad) return offset - (b - (size - pad))
  return offset
}

/** The marks on the drawing, as the canvas's list draws them, each saying whether it holds a new answer. */
function RoomMarksList({
  marks,
  selected,
  isNew,
  onSelect,
  onClose,
  theme,
  style,
}: {
  marks: readonly Mark[]
  selected: string | null
  isNew: (mark: Mark) => boolean
  onSelect: (id: string) => void
  onClose: () => void
  theme: Partial<CanvasTheme>
  style?: CSSProperties
}) {
  const [all, setAll] = useState(false)
  const numbered = marks.map((m, i) => ({ m, n: i + 1 }))
  const shown = all ? numbered : numbered.filter(({ m }) => m.status !== "resolved")
  const open = marks.filter((m) => m.status !== "resolved").length
  const tone = (m: Mark) => (m.status === "resolved" ? "resolved" : m.author.role === "agent" && m.status === "open" ? "question" : m.status)
  return (
    <div className="slc-stage-card slc-stage-panel" style={{ ...themeStyle(theme), ...style }} onPointerDown={(e) => e.stopPropagation()}>
      <div className="slc-stage-card-row">
        <span className="slc-stage-card-label">Marks on this drawing</span>
        <span className="slc-stage-spacer" />
        <span className="slc-stage-segment" role="group" aria-label="Which marks to list">
          <button type="button" className={`slc-stage-segment-btn${all ? "" : " slc-stage-segment-btn--on"}`} aria-pressed={!all} onClick={() => setAll(false)}>
            Open {open}
          </button>
          <button type="button" className={`slc-stage-segment-btn${all ? " slc-stage-segment-btn--on" : ""}`} aria-pressed={all} onClick={() => setAll(true)}>
            All {marks.length}
          </button>
        </span>
        <button type="button" className="slc-stage-btn slc-stage-btn--quiet" onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
      </div>
      {shown.length === 0 && (
        <div className="slc-stage-empty">{marks.length ? "Every mark is resolved." : "No marks yet. Turn on marking and tap or draw around what you mean."}</div>
      )}
      <ul className="slc-stage-panel-list">
        {shown.map(({ m, n }) => {
          const fresh = isNew(m)
          const replies = m.replies?.length ?? 0
          return (
            <li key={m.id}>
              <button
                type="button"
                className={`slc-stage-panel-item miadi-row${m.id === selected ? " slc-stage-panel-item--selected" : ""}`}
                onClick={() => onSelect(m.id)}
                aria-label={`Mark ${n}${fresh ? ", new answer" : ""}: ${m.text}`}
              >
                <span className={`slc-stage-pin slc-stage-pin--inline slc-stage-pin--${tone(m)}`}>{n}</span>
                <span className="slc-stage-panel-text">
                  <span className="slc-stage-panel-said">{m.text}</span>
                  <span className="slc-stage-panel-meta">
                    {m.author.name} · {anchorWords(m)}
                    {replies ? ` · ${replies} repl${replies === 1 ? "y" : "ies"}` : ""}
                  </span>
                </span>
                {fresh && <span className="miadi-new">new</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const AUTHOR_KEY = "miadi.diagrams.author"
const VOICE_KEY = "miadi.diagrams.voice"

function readLocal(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? ""
  } catch {
    return ""
  }
}

function writeLocal(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Private mode: the choice holds for this page only.
  }
}

/** The composite states above a state, root excluded: the level it is drawn at. */
function levelOf(root: StateDef | undefined, name: string): string[] | null {
  if (!root) return null
  const walk = (state: StateDef, path: string[]): string[] | null => {
    for (const child of state.states ?? []) {
      if (child.name === name) return path
      const deeper = walk(child, [...path, child.name])
      if (deeper) return deeper
    }
    return null
  }
  return walk(root, [])
}

/** A step's drawing is one of these: same path, or the same file in their folder (`<episode>/diagrams`, or a ceremony's). */
function drawingOf(drawings: EpisodeDrawing[], folder: string, doc: string | undefined): EpisodeDrawing | null {
  if (!doc) return null
  return drawings.find((d) => {
    const relative = `${folder}/${d.file}`
    return d.path === doc || doc === relative || doc.endsWith(`/${relative}`)
  }) ?? null
}

interface Lit {
  file: string
  spotlight?: string[]
  region?: Box | null
  focus?: string
  nonce: number
}

/** A reply's steps as a tour, each step heard in the voice the phone page rendered for it. */
function replyTour(episode: string, reply: WalkDetail["reply"], partner: string, ceremony?: string): TourDefinition {
  const when = new Date(reply.at)
  return {
    settings: {
      namespace: "companion",
      name: Number.isNaN(when.getTime()) ? `${partner}'s reply` : `Reply at ${when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      author: partner,
    },
    steps: reply.steps.map((s, i) => ({
      ...s,
      audio: withEpisode(`${COMPANION_BASE}replies/${encodeURIComponent(reply.id)}/steps/${i}/audio`, episode, ceremony),
    })),
  }
}

export function EpisodeDiagrams({ episode, drawings, systems, places, walk, markedWalks = [], mark: markAtLoad, presence: presenceAtLoad, ceremony: rootCeremony, opener, full: fullAtLoad, missing, home }: EpisodeDiagramsProps) {
  const ceremony = home?.ceremony ?? rootCeremony
  // The ceremony a reply was said in: the episode's own replies are the episode's, its root ceremony included.
  const saidIn = home?.ceremony
  const partner = home ? (home.companion?.name ?? "a companion") : "Mia"
  const folder = home ? `${episode}/ceremonies/${home.ceremony}/diagrams` : `${episode}/diagrams`
  const readAs = home ? home.ceremony : episode
  const episodeNumber = /-episode-(\d+)-/.exec(episode)?.[1]
  const fullFile = fullAtLoad && drawings.some((d) => d.file === fullAtLoad) ? fullAtLoad : null
  // A ceremony's page opens on a drawing where an answer waits on the person: its row there counted it.
  const [active, setActive] = useState(() =>
    markAtLoad && drawings.some((d) => d.file === markAtLoad.file)
      ? markAtLoad.file
      : (fullFile ?? ((home && drawings.find((d) => marksWaitingOn(d.marks, "person").length > 0)) || drawings[0])?.file ?? ""),
  )
  // Full screen: the board over the whole page, opened by `?diagram=` or its control.
  const [full, setFull] = useState(!!fullFile)
  const drawing = drawings.find((d) => d.file === active) ?? drawings[0]
  const [marksByFile, setMarksByFile] = useState<Record<string, Mark[]>>(() => Object.fromEntries(drawings.map((d) => [d.file, d.marks])))
  const marks = marksByFile[drawing?.file ?? ""] ?? []
  const [viewport, setViewport] = useState<Viewport>(IDENTITY_VIEWPORT)
  const [path, setPath] = useState<string[]>([])
  const [lit, setLit] = useState<Lit | null>(null)
  const [marking, setMarking] = useState(false)
  const [draft, setDraft] = useState<(MarkDraft & { listen?: boolean }) | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [panel, setPanel] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [writer, setWriter] = useState<{ mayWrite: boolean; author: { id: string; name: string } | null }>({ mayWrite: false, author: null })
  const [typedName, setTypedName] = useState("")
  const [voiceOn, setVoiceOn] = useState(false)
  const [seat, setPresence] = useState<CompanionPresence | null>(presenceAtLoad ?? null)
  const presence = home ? (home.companion?.state ?? "away") : seat
  const [asking, setAsking] = useState(false)
  const [dockOpen, setDockOpen] = useState(false)
  const [notice, setNotice] = useState<{ file: string; id: string; text: string; nonce: number } | null>(null)
  const [read, setRead] = useState<ReadState>({})
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 })
  const [captionHeight, setCaptionHeight] = useState(0)
  const board = useRef<HTMLDivElement>(null)
  const boardControls = useRef<HTMLDivElement>(null)
  const selectedMark = marks.find((m) => m.id === selected) ?? null
  const markedReplies = useMarkedReplies(COMPANION_BASE, writer.mayWrite && !home ? episode : null, selectedMark?.id ?? null, selectedMark?.replies?.length ?? 0)
  const marksRef = useRef(marksByFile)
  marksRef.current = marksByFile
  /** The thread open now: an answer arriving in it needs no notice. */
  const openThreadRef = useRef<{ file: string; id: string | null }>({ file: active, id: null })
  openThreadRef.current = { file: drawing?.file ?? "", id: selected }
  /** The last press on the board: a touch that did not move is a tap. */
  const press = useRef<{ type: string; x: number; y: number; moved: boolean } | null>(null)
  /** When the composer opened, so the focus it gives itself on a phone can be taken back. */
  const composerAt = useRef(0)

  useEffect(() => {
    setTypedName(readLocal(AUTHOR_KEY))
    setVoiceOn(readLocal(VOICE_KEY) === "1")
  }, [])

  // ── The board's size: a phone-sized board opens its cards as one sheet ──
  useEffect(() => {
    const el = board.current
    if (!el || typeof ResizeObserver === "undefined") return
    const measure = () => {
      const r = el.getBoundingClientRect()
      setBoardSize((s) => (Math.round(r.width) === s.width && Math.round(r.height) === s.height ? s : { width: Math.round(r.width), height: Math.round(r.height) }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const narrow = boardSize.width > 0 && boardSize.width < NARROW_PX

  // ── Which answers this browser has opened ────────────────────────────
  // The first visit to an episode takes what is already there as read: what arrives after is new.
  useEffect(() => {
    const kept = loadRead(readAs)
    if (kept) {
      setRead(kept)
      return
    }
    const seeded: ReadState = {}
    for (const [file, list] of Object.entries(marksRef.current)) for (const m of list) if (lastWordByAgent(m)) seeded[`${file}|${m.id}`] = m.replies?.length ?? 0
    saveRead(readAs, seeded)
    setRead(seeded)
  }, [readAs])
  const isNewIn = useCallback((file: string, m: Mark) => lastWordByAgent(m) && (read[`${file}|${m.id}`] ?? -1) < (m.replies?.length ?? 0), [read])
  const markRead = useCallback(
    (file: string, m: Mark) => {
      setRead((r) => {
        const key = `${file}|${m.id}`
        const count = m.replies?.length ?? 0
        if (r[key] === count) return r
        const next = { ...r, [key]: count }
        saveRead(readAs, next)
        return next
      })
    },
    [readAs],
  )

  // ── An agent's word arriving: one line on the board, never a card over it ──
  /** Take a drawing's marks as read from the server or the hub; say what an agent just added. */
  const takeMarks = useCallback(
    (file: string, next: Mark[], hint?: string) => {
      const before = marksRef.current[file]
      marksRef.current = { ...marksRef.current, [file]: next }
      setMarksByFile((m) => ({ ...m, [file]: next }))
      if (!before) return
      const fresh = next
        .map((m) => {
          const old = before.find((x) => x.id === m.id)
          const n = m.replies?.length ?? 0
          const last = n ? m.replies![n - 1] : null
          if (last && last.author.role === "agent" && (old?.replies?.length ?? 0) < n) return { m, text: `${last.author.name} answered: ${firstWords(last.text)}` }
          if (!old && m.author.role === "agent" && m.status === "open") return { m, text: `${m.author.name} asks: ${firstWords(m.text)}` }
          return null
        })
        .filter((x): x is { m: Mark; text: string } => x !== null)
      if (!fresh.length) return
      const chosen = fresh.find((f) => f.m.id === hint) ?? fresh[fresh.length - 1]
      if (openThreadRef.current.file === file && openThreadRef.current.id === chosen.m.id) return
      setNotice({ file, id: chosen.m.id, text: chosen.text, nonce: Date.now() })
    },
    [],
  )
  // The page of a ceremony reads its drawings again when one changed: what they hold now is shown.
  const inCeremony = !!home
  const shownDrawings = useRef(drawings)
  useEffect(() => {
    if (!inCeremony || shownDrawings.current === drawings) return
    shownDrawings.current = drawings
    for (const d of drawings) takeMarks(d.file, d.marks)
  }, [inCeremony, drawings, takeMarks])
  const turnTo = home?.turnTo
  useEffect(() => {
    if (turnTo) setActive(turnTo.file)
  }, [turnTo])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice((n) => (n?.nonce === notice.nonce ? null : n)), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  // ── The drawing on the board ─────────────────────────────────────────
  const kind = drawing?.kind
  const machine = kind === "machine" ? (drawing!.definition as StateMachineDefinition) : null
  const erd = kind === "erd" ? (drawing!.definition as EntityRelationshipDefinition) : null
  const sequence = useMemo(() => (kind === "sequence" ? drawableSequence(drawing!.definition as SequenceDefinition) : null), [kind, drawing])

  const decision = kind === "decision" ? (drawing!.definition as DecisionModelDefinition) : null
  const decisionBoxes = useMemo(() => (decision ? safely(() => decisionPositions(decision), {}) : {}), [decision])
  const machinePositions = useMemo(() => (machine ? safely(() => autoLayout(machine), {}) : {}), [machine])
  const erdPositions = useMemo(() => (erd ? safely(() => erdAutoLayout(erd), {}) : {}), [erd])
  const layout = useMemo(() => (sequence ? safely(() => sequenceLayout(sequence), null) : null), [sequence])

  const boxes = useMemo<ElementBox[]>(() => {
    if (machine?.state) return safely(() => machineElementBoxes(childStatesAt(machine.state, path), machinePositions), [])
    if (erd) return safely(() => erdElementBoxes(erd, erdPositions, { rows: true }), [])
    if (sequence && layout) return safely(() => sequenceElementBoxes(sequence, layout), [])
    if (decision) return safely(() => decisionElementBoxes(decision, decisionBoxes), [])
    return []
  }, [machine, erd, sequence, layout, decision, path, machinePositions, erdPositions, decisionBoxes])

  // A new drawing opens at its top level.
  const openOn = useRef<string | null>(markAtLoad && drawings.some((d) => d.file === markAtLoad.file) ? markAtLoad.id : null)
  // The drawing these resets were made for: React's development mount runs an effect twice,
  // and the second run would close the thread a `?mark=` opened on the first.
  const openedFile = useRef<string | null>(null)
  useEffect(() => {
    if (openedFile.current === active) return
    openedFile.current = active
    setPath([])
    // A notice tapped on another drawing opens that drawing on its thread.
    setSelected(openOn.current)
    openOn.current = null
    setDraft(null)
    setPanel(false)
  }, [active])

  // Each drawing, and each level of a machine, opens fitted to the board — unless a step is
  // lighting part of it, which fits what it lights instead.
  const shownAt = `${drawing?.file}:${path.join("/")}:${full ? "full" : ""}`
  const fittedAt = useRef("")
  useEffect(() => {
    if (!boxes.length || fittedAt.current === shownAt) return
    if (lit && lit.file === drawing?.file) {
      fittedAt.current = shownAt
      return
    }
    const rect = board.current?.getBoundingClientRect()
    if (!rect?.width) return
    fittedAt.current = shownAt
    const tops = boxes.filter((b) => !b.focus.startsWith("attribute:") && !b.focus.startsWith("event:")).map((b) => b.box)
    const targets = tops.length ? tops : boxes.map((b) => b.box)
    const fitted = fitToBoxes(targets, rect.width, rect.height, { padding: 28, maxScale: 1 })
    // A whole drawing fitted to the board can be too small to read: it opens legible instead,
    // and the person pans or pinches to the rest. On a phone at its top and centred, on a wide
    // board at its top-left content. Either way the marks pinned here stay in view.
    const phone = rect.width < NARROW_PX
    // A decision model's small print needs more, and it opens clear of the controls above it.
    const legible = drawing?.kind === "decision" ? 0.7 : phone ? 0.55 : 0.6
    const clear = drawing?.kind === "decision" ? 64 : 0
    const all = unionBox(targets)
    if (fitted.scale >= legible || !all) {
      setViewport(fitted)
      return
    }
    const s = legible
    // Full screen, the drawing stands in the middle of the board, not in its corner.
    let x = phone || full ? rect.width / 2 - (all.x + all.width / 2) * s : 24 - all.x * s
    let y = (clear ? Math.max(clear, (rect.height - all.height * s) / 2) : phone ? 16 : 24) - all.y * s
    // A pin stands at the top-right corner of what it marks: those corners are kept in view.
    const pins = (marksRef.current[drawing?.file ?? ""] ?? [])
      .filter((m) => m.status !== "resolved")
      .map((m) => markAnchor(m, boxes))
      .filter((b): b is Box => !!b)
      .map((b) => ({ x: b.x + b.width, y: b.y, width: 0, height: 0 }))
    const around = unionBox(pins)
    if (around) {
      x = shiftInto(x, around.x * s, (around.x + around.width) * s, rect.width, 40)
      y = shiftInto(y, around.y * s, (around.y + around.height) * s, rect.height, Math.max(48, clear))
    }
    setViewport({ scale: s, x, y })
  }, [boxes, shownAt, lit, drawing, full])

  // ── Who may mark, and as whom ────────────────────────────────────────
  const marksAt = home ? `/api/ceremony/${encodeURIComponent(home.ceremony)}/drawings/marks?file=` : `/api/chronicle/diagrams/marks?episode=${encodeURIComponent(episode)}&file=`
  const loadMarks = useCallback(
    (file: string) => {
      fetch(`${marksAt}${encodeURIComponent(file)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return
          if (Array.isArray(data.marks)) takeMarks(file, data.marks)
          setWriter({ mayWrite: data.mayWrite === true, author: data.author ?? null })
        })
        .catch(() => {})
    },
    [marksAt, takeMarks],
  )
  useEffect(() => {
    if (!drawing) return
    loadMarks(drawing.file)
    const again = () => loadMarks(drawing.file)
    window.addEventListener("focus", again)
    return () => window.removeEventListener("focus", again)
  }, [drawing, loadMarks])

  // ── Whether a Mia seat listens here ──────────────────────────────────
  // Asked every twenty seconds while the page is in view, and on focus: one small file read.
  const loadPresence = useCallback(() => {
    if (inCeremony) return
    fetch(`/api/chronicle/companion/presence?episode=${encodeURIComponent(episode)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && PRESENCE_STATES.includes(data.state)) setPresence(data.state)
      })
      .catch(() => {})
  }, [episode, inCeremony])
  const askedAtLoad = presenceAtLoad !== undefined
  useEffect(() => {
    if (inCeremony) return
    if (!askedAtLoad) loadPresence()
    const inView = () => {
      if (document.visibilityState === "visible") loadPresence()
    }
    const timer = setInterval(inView, PRESENCE_POLL_MS)
    window.addEventListener("focus", loadPresence)
    document.addEventListener("visibilitychange", inView)
    return () => {
      clearInterval(timer)
      window.removeEventListener("focus", loadPresence)
      document.removeEventListener("visibilitychange", inView)
    }
  }, [loadPresence, askedAtLoad, inCeremony])

  // ── The stage: what an agent shows, and Mia's walks ──────────────────
  const voice = useMemo(() => (voiceOn ? browserVoice() : null), [voiceOn])
  const herVoice = useMemo(() => browserVoice({ recordings: true, speech: false }), [])
  const listener = useMemo(() => browserDictation(), [])

  const show = useCallback(
    (shown: StageShown | null) => {
      if (!shown) {
        setLit(null)
        return
      }
      const { step } = shown
      const target = drawingOf(drawings, folder, step.doc) ?? (step.doc ? null : drawings.find((d) => d.file === activeRef.current) ?? null)
      if (!target) {
        // A drawing of another episode: the caption still says it; the board stays.
        setLit(null)
        return
      }
      setActive(target.file)
      // A machine drills to the level of the first lit state.
      if (target.kind === "machine") {
        const def = target.definition as StateMachineDefinition
        const state = [...(step.spotlight ?? []), ...(step.focus ? [step.focus] : [])].map(parseFocus).find((f) => f?.kind === "state")
        const level = state ? levelOf(def.state, state.name) : null
        if (level) setTimeout(() => setPath(level), 0)
      }
      setLit({ file: target.file, spotlight: step.spotlight ?? (step.focus ? [step.focus] : undefined), region: step.region ?? null, focus: step.focus, nonce: shown.nonce })
    },
    [drawings, folder],
  )
  const activeRef = useRef(active)
  useEffect(() => {
    activeRef.current = active
  }, [active])

  const stage = useStage({
    url: places.bridgeUrl ?? "",
    stage: places.stage,
    name: "miadi-episode-room",
    voice,
    enabled: !!places.bridgeUrl,
    onShow: show,
    onMarks: (e) => {
      const d = drawings.find((x) => x.path === e.docId || e.docId.endsWith(`/${folder}/${x.file}`))
      if (d && Array.isArray(e.marks)) takeMarks(d.file, e.marks, e.change?.id)
    },
  })

  // Mia's reply, walked on the board: the companion card asks, the stage plays it here.
  const present = stage.present
  useEffect(() => {
    const onWalk = (event: Event) => {
      const detail = (event as CustomEvent<WalkDetail>).detail
      if (!detail || detail.episode !== episode || !detail.reply?.steps?.length) return
      setSelected(null)
      setPanel(false)
      document.getElementById("diagrams")?.scrollIntoView({ behavior: "smooth", block: "start" })
      void present(replyTour(episode, detail.reply, partner, saidIn), { voice: herVoice, origin: partner })
    }
    window.addEventListener(WALK_EVENT, onWalk)
    return () => window.removeEventListener(WALK_EVENT, onWalk)
  }, [episode, present, herVoice, partner, saidIn])

  // A mark opened from the companion card: that drawing, that thread. One the board does not
  // draw (a drawing in a subfolder, another episode's) leaves the board as it is.
  const openMarkRef = useRef<(detail: MarkDetail) => void>(() => {})
  useEffect(() => {
    const onMark = (event: Event) => {
      const detail = (event as CustomEvent<MarkDetail>).detail
      if (!detail || detail.episode !== episode || !detail.id) return
      openMarkRef.current(detail)
    }
    window.addEventListener(MARK_EVENT, onMark)
    return () => window.removeEventListener(MARK_EVENT, onMark)
  }, [episode])

  // Opened from the conversation page on one mark: the board comes into view with its thread.
  useEffect(() => {
    if (!markAtLoad || !drawings.some((d) => d.file === markAtLoad.file)) return
    const t = setTimeout(() => document.getElementById("diagrams")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120)
    return () => clearTimeout(t)
  }, [markAtLoad, drawings])

  // ── Full screen ───────────────────────────────────────────────────────
  // The page under it does not scroll while the board covers it.
  useEffect(() => {
    if (!full) return
    const before = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = before
    }
  }, [full])
  // The address follows: `?diagram=<file>` while full screen, so it can be copied and opened again.
  const fullAt = full ? (drawing?.file ?? null) : null
  useEffect(() => {
    const url = new URL(window.location.href)
    if ((url.searchParams.get("diagram") ?? null) === fullAt) return
    if (fullAt) url.searchParams.set("diagram", fullAt)
    else url.searchParams.delete("diagram")
    // Next wraps history.replaceState and WebKit counts both calls: the native one, once.
    History.prototype.replaceState.call(window.history, window.history.state, "", url.toString())
  }, [fullAt])
  // The open drawing's chip stays in view in its row, which scrolls sideways on a phone: a page
  // opened on one drawing (`?diagram=`) shows which it is.
  const chipsRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = chipsRef.current
    const chip = nav?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!nav || !chip) return
    const n = nav.getBoundingClientRect()
    const c = chip.getBoundingClientRect()
    if (c.left < n.left || c.right > n.right) nav.scrollLeft += c.left - n.left
  }, [active, full])
  // Escape leaves full screen when no card is open on the board and no field has the keys. A walk's
  // caption on the board closes first, then the next Escape leaves.
  const cardShown = !!draft || !!selected || panel || asking || dockOpen
  const dismissStage = stage.dismiss
  useEffect(() => {
    if (!full || cardShown) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return
      if (board.current?.querySelector(".slc-stage-caption")) {
        dismissStage()
        return
      }
      setFull(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [full, cardShown, dismissStage])
  // Full screen holds the keyboard: focus starts on the board itself, so Space pans it as its zoom
  // bar says (a focused button would take the Space), and Tab stays inside.
  const sectionRef = useRef<HTMLElement>(null)
  const fullControl = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!full) return
    sectionRef.current?.focus({ preventScroll: true })
    const onTab = (e: KeyboardEvent) => {
      const root = sectionRef.current
      if (e.key !== "Tab" || !root) return
      const items = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.getClientRects().length > 0)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const at = document.activeElement
      const inside = !!at && root.contains(at)
      if (e.shiftKey && (at === first || at === root || !inside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (at === last || !inside)) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener("keydown", onTab)
    return () => window.removeEventListener("keydown", onTab)
  }, [full])
  // Leaving full screen hands the keyboard back to the control that opens it again.
  const wasFull = useRef(false)
  useEffect(() => {
    if (full) {
      wasFull.current = true
      return
    }
    if (!wasFull.current) return
    wasFull.current = false
    const at = document.activeElement
    if (!at || at === document.body || sectionRef.current?.contains(at)) fullControl.current?.focus({ preventScroll: true })
  }, [full])
  // A card for a drawing this episode does not hold: the board comes into view with the notice.
  useEffect(() => {
    if (!missing) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const t = setTimeout(() => document.getElementById("diagrams")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }), 120)
    return () => clearTimeout(t)
  }, [missing])

  // Opened from a companion card to walk one reply (`?walk=`): it plays from step 1 at once. A browser
  // that refuses sound before a tap on this page (iOS Safari after the card's navigation) stops at
  // step 1 and the caption says "Press Play to hear this step."; one tap on ▶ walks it (jgwill/Miadi#1224).
  useEffect(() => {
    if (!walk?.steps?.length) return
    void present(replyTour(episode, walk, partner, saidIn), { voice: herVoice, origin: partner })
  }, [walk, episode, present, herVoice, partner, saidIn])

  // Fit what the step lights above the caption and, on narrow boards, below the controls.
  const litHere = lit && lit.file === drawing?.file ? lit : null
  const litBoxes = useMemo(() => (litHere?.spotlight?.length ? boxesOf(boxes, litHere.spotlight) : []), [boxes, litHere])
  const fitted = useRef("")
  const refit = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!litHere) return
    const frameKey = `${litHere.nonce}:${boardSize.width}:${boardSize.height}`
    if (fitted.current === frameKey) return
    const targets = [...litBoxes, ...(litHere.region ? [litHere.region] : [])]
    if (!targets.length) return
    const fit = (): boolean => {
      const rect = board.current?.getBoundingClientRect()
      if (!rect?.width) return false
      const caption = board.current?.querySelector(".slc-stage-caption")?.getBoundingClientRect()
      const covered = caption ? Math.max(0, rect.bottom - caption.top + 8) : 0
      const toolbar = narrow ? boardControls.current?.getBoundingClientRect() : null
      const top = toolbar ? Math.max(0, toolbar.bottom - rect.top + 8) : 0
      const height = Math.max(1, Math.max(rect.height * 0.4, rect.height - covered) - top)
      const frame = fitToBoxes(targets, rect.width, height, { padding: narrow ? 24 : 32, maxScale: 1 })
      setViewport({ ...frame, y: frame.y + top })
      return true
    }
    if (!fit()) return
    fitted.current = frameKey
    // Again once the caption has its height. Not cleared when the boxes are recomputed under
    // it (a drawing that just opened settles a moment later), only when the board goes.
    if (refit.current) clearTimeout(refit.current)
    refit.current = setTimeout(fit, 480)
  }, [litHere, litBoxes, narrow, boardSize])
  useEffect(() => () => {
    if (refit.current) clearTimeout(refit.current)
  }, [])

  // What the person is looking at in the room, told to the agents on the stage a moment
  // after it settles: the drawing, the level, the area in view.
  const sendContext = stage.sendContext
  const who = writer.author?.name || typedName || undefined
  useEffect(() => {
    if (!drawing || !places.bridgeUrl) return
    const timer = setTimeout(() => {
      const rect = board.current?.getBoundingClientRect()
      const s = viewport.scale || 1
      const visible = rect?.width
        ? { x: Math.round(-viewport.x / s), y: Math.round(-viewport.y / s), width: Math.round(rect.width / s), height: Math.round(rect.height / s) }
        : undefined
      const system = systems.find((x) => x.members.includes(drawing.file))?.path
      sendContext({ doc: drawing.path, kind: drawing.kind, ...(system ? { system } : {}), focus: null, ...(visible ? { visible } : {}), ...(who ? { who } : {}) })
    }, 500)
    return () => clearTimeout(timer)
  }, [drawing, path, viewport, systems, who, places.bridgeUrl, sendContext])

  // ── Marks ────────────────────────────────────────────────────────────
  const author = writer.author ? writer.author.name : typedName
  const write = async (body: Record<string, unknown>, name: string = typedName): Promise<boolean> => {
    if (!drawing) return false
    setBusy(true)
    setError(null)
    try {
      const r = await fetch(`${marksAt}${encodeURIComponent(drawing.file)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        // A signed or tailnet-named person is known to the route; anyone else says who they are.
        body: JSON.stringify(writer.author ? body : { ...body, author: { name } }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data?.error ?? `the mark was not kept (${r.status})`)
      takeMarks(drawing.file, data.marks)
      // The loom's canvases and agents on the stage hear it at once; the sidecar is already written.
      stage.sendMarks({ docId: drawing.path, marks: data.marks, change: data.change })
      loadPresence()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  // One thing open at a time: a card closes the dock and the dock closes the cards (both stand
  // at the board's right); on a phone the opener joins them in the one sheet.
  const openDraft = (d: MarkDraft & { listen?: boolean }) => {
    composerAt.current = performance.now()
    setSelected(null)
    setPanel(false)
    setDockOpen(false)
    if (narrow) setAsking(false)
    setDraft(d)
  }
  const openThread = (id: string | null) => {
    setDraft(null)
    setPanel(false)
    if (id) {
      setDockOpen(false)
      if (narrow) setAsking(false)
    }
    setSelected(id)
  }
  const openDock = (open: boolean) => {
    if (open) {
      setDraft(null)
      setSelected(null)
      setPanel(false)
      if (narrow) setAsking(false)
    }
    setDockOpen(open)
  }
  // The rail's card points a writer here: the board comes into view with "Talk with Mia" open.
  useEffect(() => {
    const onTalk = (event: Event) => {
      if ((event as CustomEvent<{ episode: string }>).detail?.episode !== episode) return
      openDock(true)
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      document.getElementById("diagrams")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" })
      // The keyboard follows: the open conversation takes focus, so the next Tab is inside it.
      setTimeout(() => {
        const talk = document.querySelector<HTMLElement>("#diagrams .slc-talk-panel")
        if (!talk) return
        if (!talk.hasAttribute("tabindex")) talk.setAttribute("tabindex", "-1")
        talk.focus({ preventScroll: true })
      }, 150)
    }
    window.addEventListener(TALK_EVENT, onTalk)
    return () => window.removeEventListener(TALK_EVENT, onTalk)
  })

  // Answer on the caption: a composer on what is lit.
  const answer = () => {
    if (!writer.mayWrite) return
    const elements = litHere?.spotlight?.length ? [...litHere.spotlight] : litHere?.focus ? [litHere.focus] : []
    openDraft({ elements, region: litHere?.region ?? undefined, listen: !!listener })
  }

  // The notice tapped: that drawing, that thread.
  const openNotice = () => {
    if (!notice) return
    setNotice(null)
    setDockOpen(false)
    setAsking(false)
    if (notice.file === drawing?.file) {
      openThread(notice.id)
      return
    }
    openOn.current = notice.id
    setActive(notice.file)
  }

  openMarkRef.current = (detail: MarkDetail) => {
    const target = drawingOf(drawings, folder, detail.doc)
    if (!target) return
    document.getElementById("diagrams")?.scrollIntoView({ behavior: "smooth", block: "start" })
    setNotice(null)
    setDockOpen(false)
    setAsking(false)
    if (target.file === drawing?.file) {
      openThread(detail.id)
      return
    }
    openOn.current = detail.id
    setActive(target.file)
  }

  // A take recorded here carries what the board shows: the drawing, the area in view, the
  // step on stage and what it lights, the marks waiting on Mia.
  const takeContextRef = useRef<() => Record<string, unknown> | null>(() => null)
  takeContextRef.current = () => {
    if (!drawing) return null
    const rect = board.current?.getBoundingClientRect()
    const s = viewport.scale || 1
    const visible = rect?.width
      ? { x: Math.round(-viewport.x / s), y: Math.round(-viewport.y / s), width: Math.round(rect.width / s), height: Math.round(rect.height / s) }
      : undefined
    const system = systems.find((x) => x.members.includes(drawing.file))?.path
    const on = stage.shown
    const here = on && (on.step.doc ? !!drawingOf(drawings, folder, on.step.doc) : !on.caught) ? on : null
    const step = here
      ? {
          ...(here.title || here.step.title ? { title: [here.title, here.step.title].filter(Boolean).join(" · ") } : {}),
          say: here.step.say.slice(0, 400),
          ...(here.index !== null && here.count !== null ? { index: here.index, count: here.count } : {}),
          ...(here.origin ? { by: here.origin } : {}),
        }
      : undefined
    const waitingIds = marksWaitingOn(marksRef.current[drawing.file] ?? [], "agent").map((m) => m.id)
    return takeContext(
      { stage: places.stage, doc: drawing.path, kind: drawing.kind, ...(system ? { system } : {}), ...(visible ? { visible } : {}), ...(who ? { who } : {}) },
      {
        ...(waitingIds.length ? { marks: waitingIds } : {}),
        ...(litHere?.spotlight?.length ? { spotlight: [...litHere.spotlight] } : {}),
        ...(step ? { step } : {}),
        url: `${window.location.origin}${window.location.pathname}#diagrams`,
      },
    )
  }
  const takeContextNow = useCallback(() => takeContextRef.current(), [])

  // An answer read in its open thread is read.
  useEffect(() => {
    if (!drawing || !selected) return
    const m = (marksByFile[drawing.file] ?? []).find((x) => x.id === selected)
    if (m && isNewIn(drawing.file, m)) markRead(drawing.file, m)
  }, [drawing, selected, marksByFile, isNewIn, markRead])

  // The caption's height, so the dock's button stands above it.
  useLayoutEffect(() => {
    const h = board.current?.querySelector<HTMLElement>(".slc-stage-caption")?.offsetHeight ?? 0
    setCaptionHeight((c) => (c === h ? c : h))
  })

  if (!drawing) return null

  // The caption speaks in this room only for this episode's drawings: a step another episode's
  // seat shows (or one the hub kept from earlier) stays on the loom.
  const shownHere = stage.shown && (stage.shown.step.doc ? !!drawingOf(drawings, folder, stage.shown.step.doc) : !stage.shown.caught)

  const counts = tally(marks)
  const forYou = forYouLabel(counts)
  const newHere = marks.filter((m) => isNewIn(drawing.file, m))
  const loomHref = places.canvasUrl ? `${places.canvasUrl.replace(/\/$/, "")}/?doc=${encodeURIComponent(drawing.path)}` : null
  const systemOf = systems.find((s) => s.members.includes(drawing.file))
  const seatDoor = home && !home.closed && writer.mayWrite && presence === "away" ? (
    <a
      href={home.door}
      className="miadi-ask miadi-press"
      title={home.companion ? `On the ceremony's page: the seat where ${home.companion.name} is woken` : "On the ceremony's page: where a companion is opened"}
      style={{ ...askStyle, display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
    >
      <Armchair size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      {home.companion ? `Wake ${home.companion.name}` : "Open a companion"}
    </a>
  ) : null
  const askButton = seatDoor ?? ((presence === "away" && opener) || asking ? (
    <button
      type="button"
      className="miadi-ask"
      aria-expanded={asking}
      onClick={() => {
        if (!asking && narrow) {
          setDraft(null)
          setSelected(null)
          setPanel(false)
          setDockOpen(false)
        }
        setAsking((a) => !a)
      }}
      style={askStyle}
    >
      {asking ? "close" : "Ask Mia to listen"}
    </button>
  ) : null)

  // On a phone-sized board one sheet holds what is open, in place of the caption.
  const sheetOpen = narrow && (!!draft || !!selectedMark || panel || (asking && !!opener))
  const cardOpen = !narrow && (!!draft || !!selectedMark || panel)
  const captionShown = !!(shownHere && stage.shown) && !(narrow && (sheetOpen || dockOpen))
  const lift = captionShown ? captionHeight + 20 : 8
  const cardStyle: CSSProperties = narrow
    ? { width: "100%", maxHeight: "none", overflow: "visible", border: 0, borderRadius: 0, boxShadow: "none", background: "transparent", padding: 0, backdropFilter: "none" }
    : { width: "100%", maxHeight: "none", overflow: "visible" }
  const newPins = newHere
    .map((m) => {
      const at = markAnchor(m, boxes)
      if (!at) return null
      const p = worldToScreen(viewport, { x: at.x + at.width, y: at.y })
      return { id: m.id, x: p.x, y: p.y }
    })
    .filter((p): p is { id: string; x: number; y: number } => p !== null)
  const noticeOn = notice ? drawings.find((d) => d.file === notice.file) : undefined

  const content = draft ? (
    // The composer focuses its box when it opens; on a touch screen that raises the keyboard
    // over the board, so the box waits for a touch unless the person asked to speak.
    <div
      style={{ display: "contents" }}
      onFocusCapture={(e) => {
        if (!draft.listen && e.target instanceof HTMLTextAreaElement && performance.now() - composerAt.current < 700 && coarse()) e.target.blur()
      }}
    >
      <MarkComposer
        key={`${draft.elements.join(",")}|${draft.region ? JSON.stringify(draft.region) : ""}`}
        elements={draft.elements}
        region={draft.region}
        author={author}
        onAuthorChange={
          writer.author
            ? undefined
            : (name: string) => {
                setTypedName(name)
                writeLocal(AUTHOR_KEY, name)
              }
        }
        listener={listener}
        listenAtOnce={!!draft.listen}
        busy={busy}
        error={error}
        theme={THEME}
        style={cardStyle}
        onCancel={() => {
          setDraft(null)
          setError(null)
        }}
        onSubmit={async ({ text, kind: markKind, author: signedAs }: { text: string; kind: MarkKind; author: string }) => {
          const level = machine ? (path.length ? path[path.length - 1] : machine.state?.name) : undefined
          const ok = await write({ action: "add", mark: { text, kind: markKind, elements: draft.elements, region: draft.region, level } }, signedAs)
          if (ok) setDraft(null)
        }}
      />
    </div>
  ) : selectedMark ? (
    <>
      <MarkThread
        mark={selectedMark}
        playReply={(answer) => {
          const live = findMarkedReply(markedReplies, drawing.path, selectedMark.id, answer)
          const saved = findMarkedReply(markedWalks, drawing.path, selectedMark.id, answer)
          const tour = live ? companionTour(live, COMPANION_BASE, answer.author.name) : saved ? replyTour(episode, saved, partner, saidIn) : null
          if (!tour) return
          return () => {
            setSelected(null)
            tour.steps = tour.steps.map((s) => s.audio ? { ...s, audio: withEpisode(s.audio, episode, saidIn) } : s)
            void present(tour, { voice: herVoice, origin: answer.author.name })
          }
        }}
        number={marks.indexOf(selectedMark) + 1}
        listener={writer.mayWrite ? listener : null}
        busy={busy}
        error={error}
        theme={THEME}
        style={cardStyle}
        onClose={() => setSelected(null)}
        onReply={writer.mayWrite ? (text) => void write({ action: "reply", id: selectedMark.id, text }) : undefined}
        onResolve={writer.mayWrite ? () => void write({ action: "resolve", id: selectedMark.id }) : undefined}
        onReopen={writer.mayWrite ? () => void write({ action: "reopen", id: selectedMark.id }) : undefined}
        onRemove={
          writer.mayWrite
            ? async () => {
                if (await write({ action: "remove", id: selectedMark.id })) setSelected(null)
              }
            : undefined
        }
      />
      {presence && waitsOnAgent(selectedMark) && (
        <div role="status" style={threadNote}>
          <span style={presencePair}>
            <PresenceDot state={presence} />
            <span style={{ minWidth: 0 }}>{home ? seatLine(home) : presenceLine(presence, writer.mayWrite || !!opener)}</span>
          </span>
          {presence === "away" && opener && !asking && (
            <button
              type="button"
              className="miadi-ask"
              onClick={() => {
                if (narrow) {
                  // The sheet turns to the opener.
                  setSelected(null)
                  setDockOpen(false)
                  setAsking(true)
                  return
                }
                setAsking(true)
                document.getElementById("diagrams")?.scrollIntoView({ behavior: "smooth", block: "start" })
              }}
              style={askStyle}
            >
              Ask Mia to listen
            </button>
          )}
        </div>
      )}
    </>
  ) : panel ? (
    <RoomMarksList
      marks={marks}
      selected={selected}
      isNew={(m) => isNewIn(drawing.file, m)}
      theme={THEME}
      style={cardStyle}
      onSelect={(id) => {
        setPanel(false)
        setSelected(id)
      }}
      onClose={() => setPanel(false)}
    />
  ) : asking && opener && narrow ? (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: PALETTE.text }}>Ask Mia to listen</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="miadi-chrome" aria-label="Close" onClick={() => setAsking(false)} style={chrome}>
          <CloseIcon />
        </button>
      </div>
      {opener(loadPresence)}
    </div>
  ) : null

  return (
    <section
      id="diagrams"
      ref={sectionRef}
      aria-label={full ? `${home ? "Drawings of this ceremony" : `Diagrams of ${episodeNumber ? `Episode ${episodeNumber}` : episode}`}, full screen` : home ? "Drawings of this ceremony" : "Diagrams"}
      {...(full ? { role: "dialog", "aria-modal": true, tabIndex: -1 } : {})}
      className="miadi-diagrams"
      style={full ? { ...section, ...fullSection } : section}
    >
      <style>{ROOM_CSS}</style>
      {home?.companion && home.companion.name !== "Mia" && <style>{`.miadi-diagrams .miadi-dock .slc-talk-fab:not(.slc-talk-fab--live):not(.slc-talk-fab--speaking)::after { content: "Talk with ${home.companion.name.replace(/[^\p{L}\p{N} -]/gu, "")}"; }`}</style>}
      <header style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 12px", marginBottom: 10 }}>
        {/* The ceremony's page says which ceremony it is above the board; full screen covers that page. */}
        {full && home && (
          <div style={{ flex: "1 1 100%", minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: PALETTE.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={home.about}>{home.about ?? "Drawings of this ceremony"}</div>
            <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", whiteSpace: "nowrap", fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>
              <span title={home.ceremony}>ceremony {home.ceremony.slice(0, 8)}</span>
              {episodeNumber && <span>Episode {episodeNumber}</span>}
              <span>{drawings.length} drawing{drawings.length === 1 ? "" : "s"}</span>
            </div>
          </div>
        )}
        {full && !home && (
          <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.textDim2 }}>{episodeNumber ? `Episode ${episodeNumber}` : episode}</span>
        )}
        {!home && (
          <>
            <span style={{ fontSize: 14, fontWeight: 800, color: PALETTE.text }}>Diagrams</span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>
              {drawings.length} drawing{drawings.length === 1 ? "" : "s"}
              {systemOf ? ` · ${systemOf.name}` : ""}
            </span>
          </>
        )}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 11.5, color: places.bridgeUrl ? (stage.status === "connected" ? "#7fb685" : PALETTE.muted) : PALETTE.muted2 }}>
          {places.bridgeUrl ? (stage.status === "connected" ? "following the loom's stage" : "reaching the loom…") : ""}
        </span>
        {loomHref && (
          <a href={loomHref} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: PALETTE.accent }} title="Edit, talk with Mia and present on the loom">
            open on the loom ⇄
          </a>
        )}
        {presence && (
          <div role="status" style={presenceRow}>
            <span style={{ ...presencePair, color: presence === "away" ? PALETTE.muted : PALETTE.textDim2 }}>
              {home?.closed ? <CircleCheck size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 1 }} /> : <PresenceDot state={presence} />}
              <span style={{ minWidth: 0 }}>{home ? seatLine(home) : presenceLine(presence, writer.mayWrite || !!opener)}</span>
            </span>
            {askButton}
          </div>
        )}
        {missing && (
          <div role="status" style={{ flexBasis: "100%", display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12, lineHeight: 1.4, color: PALETTE.textDim2 }}>
            <CircleSlash size={15} strokeWidth={1.9} aria-hidden color={PALETTE.muted} style={{ flex: "0 0 auto", marginTop: 1 }} />
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              {home ? "This ceremony" : "This episode"} holds no drawing named <span style={{ fontFamily: FONT_MONO }}>{missing}</span>. Its drawings are below.
            </span>
          </div>
        )}
      </header>

      {asking && opener && !narrow && <div style={askBox}>{opener(loadPresence)}</div>}

      {/* One row that scrolls sideways on a phone, so the board stays near the top. Each chip
          says, in words, what waits on the person there, and what waits on Mia more quietly. */}
      <nav ref={chipsRef} aria-label="Drawings" style={{ display: "flex", flexWrap: "nowrap", overflowX: "auto", gap: 6, marginBottom: 10, paddingBottom: 2 }}>
        {drawings.map((d) => {
          const on = d.file === drawing.file
          const list = marksByFile[d.file] ?? []
          const t = tally(list)
          const label = forYouLabel(t)
          const fresh = list.some((m) => isNewIn(d.file, m))
          return (
            <button
              key={d.file}
              type="button"
              className="miadi-chip"
              onClick={() => setActive(d.file)}
              aria-pressed={on}
              title={`${d.file}${list.length ? ` · ${tallyTitle(t, list.length, partner)}` : ""}`}
              style={{
                display: "inline-flex", flex: "none", whiteSpace: "nowrap", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit",
                border: `1px solid ${on ? PALETTE.accent : PALETTE.borderMid}`, background: on ? "#3a302033" : "transparent",
                color: on ? PALETTE.text : PALETTE.textDim2, fontSize: 12.5, fontWeight: on ? 700 : 500,
              }}
            >
              {d.name}
              <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: PALETTE.muted }}>{KIND_LABEL[d.kind]}</span>
              {label && <span style={{ fontSize: 11.5, fontWeight: 700, color: PALETTE.text }}>· {label}</span>}
              {t.forMia > 0 && <span style={{ fontSize: 11, color: PALETTE.muted }}>· {t.forMia} for {partner}</span>}
              {fresh && <span className="miadi-new-dot miadi-new-dot--inline" aria-label="new answer" />}
            </button>
          )
        })}
      </nav>

      <div
        ref={board}
        className="miadi-diagram-board"
        style={{ ...themeStyle(THEME), ...boardBox, ...(full ? fullBoard : {}), ["--miadi-board-h" as string]: `${boardSize.height || 540}px`, ["--miadi-board-w" as string]: `${boardSize.width || 360}px` }}
      >
        {machine && (
          <StateMachineCanvas
            definition={machine}
            positions={machinePositions}
            path={path}
            viewport={viewport}
            onViewportChange={setViewport}
            readOnly
            showBreadcrumb
            onNavigateInto={(name) => setPath((p) => (findState(machine.state, name) ? [...p, name] : p))}
            onNavigateTo={(depth) => setPath((p) => p.slice(0, depth))}
            theme={THEME}
            pinchOwner="miadi-diagrams"
          />
        )}
        {erd && <EntityRelationshipCanvas definition={erd} positions={erdPositions} viewport={viewport} onViewportChange={setViewport} readOnly theme={THEME} />}
        {decision && <DecisionCanvas definition={decision} positions={decisionBoxes} viewport={viewport} onViewportChange={setViewport} readOnly theme={DECISION_THEME} />}
        {sequence && layout && <SequenceCanvas definition={sequence} layout={layout} viewport={viewport} onViewportChange={setViewport} theme={THEME} />}

        {/* Which press made a draft: on a touch screen a tap on empty board makes none. */}
        <div
          style={{ display: "contents" }}
          onPointerDownCapture={(e) => {
            press.current = { type: e.pointerType, x: e.clientX, y: e.clientY, moved: false }
          }}
          onPointerMoveCapture={(e) => {
            const p = press.current
            if (p && !p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) >= 6) p.moved = true
          }}
        >
          <StageOverlay
            viewport={viewport}
            boxes={boxes}
            spotlight={litHere?.spotlight}
            region={litHere?.region ?? null}
            marks={marks}
            selectedMark={selected}
            onSelectMark={(id) => openThread(selected === id ? null : id)}
            marking={marking}
            onDraft={(d) => {
              const p = press.current
              // While marking on a touch screen a tap on empty board does nothing: a drag
              // frames an area, a tap on an element names it.
              if (p && p.type === "touch" && !p.moved && d.elements.length === 0) return
              setMarking(false)
              openDraft(d)
            }}
            draft={draft}
            theme={THEME}
          />
        </div>

        {/* A pin whose answer was not opened since it arrived: a quiet dot at its corner. */}
        {newPins.length > 0 && (
          <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: 6, pointerEvents: "none", overflow: "hidden" }}>
            {newPins.map((p) => (
              <span key={p.id} className="miadi-pin-new" style={{ left: p.x, top: p.y }} />
            ))}
          </div>
        )}

        <div ref={boardControls} style={controls}>
          {writer.mayWrite && (
            <button
              type="button"
              className="miadi-chrome"
              aria-pressed={marking}
              onClick={() => {
                setDraft(null)
                setMarking((m) => !m)
              }}
              title={marking ? "Marking: tap an element, or drag around several" : "Mark something for the agent"}
              style={{ ...chrome, ...(marking ? { borderColor: PALETTE.accent, color: PALETTE.accent } : {}) }}
            >
              <MarkIcon />
              {marking && <span style={{ fontSize: 11 }}>marking</span>}
            </button>
          )}
          {/* The marks on this drawing, as pins: shown once there is one, so nothing on the board opens an
              empty list. The conversation with Mia is the dock at the bottom right (jgwill/Miadi#1225). */}
          {(marks.length > 0 || panel) && (
          <button
            type="button"
            className="miadi-chrome"
            aria-expanded={panel}
            onClick={() => {
              setDraft(null)
              setSelected(null)
              if (!panel) {
                setDockOpen(false)
                if (narrow) setAsking(false)
              }
              setPanel((p) => !p)
            }}
            title={panel ? "Close the marks on this drawing" : `Marks on this drawing: ${tallyTitle(counts, marks.length, partner)}`}
            aria-label={panel ? "Close the marks on this drawing" : `Marks on this drawing: ${tallyTitle(counts, marks.length, partner)}`}
            style={{ ...chrome, position: "relative" }}
          >
            <MapPin size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
            {forYou && <span style={{ fontSize: 12, fontWeight: 700, color: PALETTE.text }}>{forYou}</span>}
            {counts.forMia > 0 && (
              <span style={{ fontSize: 11, color: PALETTE.muted }}>
                {forYou ? "· " : ""}
                {counts.forMia} for {partner}
              </span>
            )}
            {newHere.length > 0 && <span className="miadi-new-dot" aria-hidden />}
          </button>
          )}
          <button
            ref={fullControl}
            type="button"
            className="miadi-chrome"
            onClick={() => setFull((f) => !f)}
            title={full ? "Leave full screen (Esc)" : "Open this drawing full screen"}
            aria-label={full ? "Leave full screen" : "Open this drawing full screen"}
            style={chrome}
          >
            {full ? <Minimize2 size={16} strokeWidth={1.9} aria-hidden /> : <Maximize2 size={16} strokeWidth={1.9} aria-hidden />}
          </button>
        </div>

        {notice && (
          <div role="status" aria-live="polite" style={{ ...noticeBox, maxWidth: cardOpen ? "calc(100% - 16px - min(22rem, 100%) - 8px)" : noticeBox.maxWidth }}>
            <button type="button" className="miadi-notice" onClick={openNotice} style={noticeButton} title="Open the thread">
              <span aria-hidden className="miadi-new-dot miadi-new-dot--inline" />
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {noticeOn && noticeOn.file !== drawing.file ? `${noticeOn.name} · ` : ""}
                {notice.text}
              </span>
            </button>
          </div>
        )}

        {marking && !draft && !notice && (
          <div style={hint}>Tap an element, or drag around several, to say something about it.</div>
        )}

        {sheetOpen ? (
          <div className="miadi-sheet" style={sheet}>
            {content}
          </div>
        ) : cardOpen ? (
          <div style={card}>{content}</div>
        ) : null}

        {captionShown && stage.shown && (
          <StageCaption
            shown={stage.shown}
            playing={stage.playing}
            speaking={stage.speaking}
            playbackError={stage.playbackError}
            voice={stage.ownVoice ? undefined : voiceOn}
            onToggleVoice={() => {
              const next = !voiceOn
              setVoiceOn(next)
              writeLocal(VOICE_KEY, next ? "1" : "0")
            }}
            onPlay={stage.play}
            onPause={stage.pause}
            onNext={stage.ownVoice ? () => stage.playFrom(stage.index + 1) : stage.next}
            onPrev={stage.ownVoice ? () => stage.playFrom(stage.index - 1) : stage.prev}
            onGoto={stage.ownVoice ? stage.playFrom : stage.goto}
            onClose={stage.dismiss}
            onAnswer={writer.mayWrite ? answer : undefined}
            theme={THEME}
          />
        )}

        {/* Talking with Mia, for a reader who may write: a button in the bottom-right corner (the
            canvas keeps its zoom at the bottom-left), lifted above the caption; open, a sheet on a
            phone and a panel beside the drawing elsewhere. */}
        {writer.mayWrite && (!home || home.companion) && (
          <RoomCompanion
            episode={episode}
            ceremony={ceremony}
            who={partner}
            stage={stage}
            context={takeContextNow}
            open={dockOpen}
            onOpenChange={openDock}
            narrow={narrow}
            theme={THEME}
            className={dockOpen ? (narrow ? "miadi-dock miadi-dock--sheet" : "miadi-dock miadi-dock--float") : "miadi-dock"}
            style={
              dockOpen && narrow
                ? { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 31 }
                : { position: "absolute", right: 8, bottom: narrow && !dockOpen ? lift + ZOOM_BAR_PX : lift, zIndex: 28, display: "flex", justifyContent: "flex-end", ["--miadi-dock-lift" as string]: `${lift}px` }
            }
          />
        )}
      </div>
    </section>
  )
}

function safely<T>(fn: () => T, fallback: T): T {
  try {
    return fn()
  } catch {
    return fallback
  }
}

const section: CSSProperties = {
  marginTop: 18,
  border: `1px solid ${PALETTE.borderSubtle}`,
  borderRadius: 12,
  background: PALETTE.panel,
  padding: "14px 16px 16px",
}

const boardBox: CSSProperties = {
  position: "relative",
  height: "min(64vh, 600px)",
  minHeight: 340,
  borderRadius: 10,
  overflow: "hidden",
  border: `1px solid ${PALETTE.borderSubtle}`,
  background: PALETTE.canvas,
  touchAction: "none",
}

/** Full screen: the section over the whole page and its bar, the board taking what the header and chips leave. */
const fullSection: CSSProperties = {
  position: "fixed", inset: 0, zIndex: 70, margin: 0, borderRadius: 0, border: "none", overflow: "hidden", outline: "none",
  display: "flex", flexDirection: "column",
  padding: "10px max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left))",
}

const fullBoard: CSSProperties = { flex: "1 1 auto", height: "auto", minHeight: 0 }

const controls: CSSProperties = { position: "absolute", top: 8, right: 8, zIndex: 20, display: "flex", gap: 6 }

/** Sized by `.miadi-chrome` in ROOM_CSS: 34 px, 44 px under a coarse pointer. */
const chrome: CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 5, justifyContent: "center", padding: "0 8px", whiteSpace: "nowrap",
  borderRadius: 8, borderWidth: 1, borderStyle: "solid", borderColor: PALETTE.borderMid, background: "rgb(28 28 28 / 0.92)", color: PALETTE.textDim, cursor: "pointer",
}

const hint: CSSProperties = {
  position: "absolute", left: 8, right: 8, top: 58, zIndex: 20, padding: "5px 10px", borderRadius: 999, pointerEvents: "none",
  border: `1px solid ${PALETTE.accent}77`, background: "rgb(21 21 21 / 0.92)", color: PALETTE.accentHover, fontSize: 12, textAlign: "center",
}

/** A wide board: the open card beside the drawing, under the controls, never past the board's edge. */
const card: CSSProperties = {
  position: "absolute", top: 58, right: 8, zIndex: 25, width: "min(22rem, calc(100% - 16px))", maxHeight: "calc(100% - 66px)",
  overflowX: "hidden", overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6,
}

/** A phone-sized board: one sheet across the bottom of the board, in place of the caption. */
const sheet: CSSProperties = {
  position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 30, maxHeight: "72%", overflowX: "hidden", overflowY: "auto", overscrollBehavior: "contain",
  display: "flex", flexDirection: "column", alignItems: "stretch", gap: 8, padding: "10px 10px calc(10px + env(safe-area-inset-bottom))",
  borderTop: `1px solid ${PALETTE.border}`, borderRadius: "12px 12px 0 0", background: PALETTE.panel, boxShadow: "0 -10px 28px rgb(0 0 0 / 0.5)",
  color: PALETTE.textStrong,
}

const noticeBox: CSSProperties = { position: "absolute", top: 58, left: 8, zIndex: 26, maxWidth: "min(30rem, calc(100% - 16px))" }

const noticeButton: CSSProperties = {
  display: "flex", alignItems: "center", gap: 8, maxWidth: "100%", padding: "7px 12px", borderRadius: 999, border: `1px solid ${NEW_TONE}88`,
  background: "rgb(28 28 28 / 0.96)", color: PALETTE.textStrong, fontSize: 13, fontFamily: "inherit", textAlign: "left", cursor: "pointer",
  boxShadow: "0 6px 18px rgb(0 0 0 / 0.45)",
}

const presenceRow: CSSProperties = { flexBasis: "100%", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", fontSize: 12, lineHeight: 1.4 }

/** The dot and its words stay together and wrap inside on a phone; the button goes under them. */
const presencePair: CSSProperties = { display: "flex", alignItems: "flex-start", gap: 8, flex: "0 1 auto", minWidth: 0 }

const threadNote: CSSProperties = {
  display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", padding: "7px 10px", borderRadius: 8,
  border: `1px solid ${PALETTE.border}`, background: "rgb(28 28 28 / 0.96)", color: PALETTE.textDim2, fontSize: 12, lineHeight: 1.4,
}

/** Sized by `.miadi-ask` in ROOM_CSS. */
const askStyle: CSSProperties = {
  padding: "3px 10px", borderRadius: 999, border: `1px solid ${PALETTE.accent}`, background: "transparent",
  color: PALETTE.accent, fontSize: 12, fontFamily: "inherit", cursor: "pointer",
}

/** The opener draws its own frame. */
const askBox: CSSProperties = { marginBottom: 10 }

/**
 * What inline styles cannot say: sizes for a coarse pointer (44 px targets), the dot of a new
 * answer, and the dock's panel held inside the board.
 */
const ROOM_CSS = `
.miadi-diagrams .miadi-chrome { height: 34px; min-width: 34px; }
.miadi-diagrams .miadi-chip { min-height: 30px; }
.miadi-diagrams .miadi-ask { min-height: 26px; }
.miadi-diagrams .miadi-new {
  flex: none; align-self: center; margin-left: auto; padding: 0 7px; border-radius: 999px;
  border: 1px solid ${NEW_TONE}; color: ${NEW_INK}; font-size: 11px; line-height: 18px;
}
.miadi-diagrams .miadi-new-dot {
  position: absolute; top: -3px; right: -3px; width: 9px; height: 9px; border-radius: 50%;
  background: ${NEW_TONE}; border: 1.5px solid ${PALETTE.panel};
}
.miadi-diagrams .miadi-new-dot--inline { position: static; display: inline-block; flex: none; }
.miadi-diagrams .miadi-pin-new {
  position: absolute; width: 9px; height: 9px; border-radius: 50%; background: ${NEW_TONE};
  border: 1.5px solid ${PALETTE.canvas}; transform: translate(calc(-50% - 9px), calc(-50% - 13px));
}
/* Ink on the gold of the main acts (play a walk, record a take): white on #d4a843 is 2.2:1, ground ink 8:1. */
.miadi-diagrams .slc-stage-btn--main,
.miadi-diagrams .slc-talk-record:not(.slc-talk-record--live):not(.slc-talk-record--retry) { color: ${PALETTE.bg}; }
/* The dock, closed, says what it holds: the conversation with Mia (takes, replies, walks). */
.miadi-diagrams .miadi-dock .slc-talk-fab:not(.slc-talk-fab--live):not(.slc-talk-fab--speaking) {
  width: auto; border-radius: 26px; padding: 0 18px 0 15px; gap: 8px;
}
.miadi-diagrams .miadi-dock .slc-talk-fab:not(.slc-talk-fab--live):not(.slc-talk-fab--speaking)::after {
  content: "Talk with Mia"; font: 600 14px/1 system-ui, sans-serif; color: ${PALETTE.text}; white-space: nowrap;
}
.miadi-diagrams .miadi-dock--sheet .slc-talk-panel {
  width: auto; max-height: calc(var(--miadi-board-h, 540px) * 0.72); border-radius: 12px 12px 0 0;
}
.miadi-diagrams .miadi-dock--float .slc-talk-panel {
  width: min(23rem, calc(var(--miadi-board-w, 360px) - 16px));
  max-height: calc(var(--miadi-board-h, 540px) - var(--miadi-dock-lift, 8px) - 66px);
}
@media (pointer: coarse) {
  .miadi-diagrams .miadi-chrome { height: 44px; min-width: 44px; }
  .miadi-diagrams .miadi-chip,
  .miadi-diagrams .miadi-ask,
  .miadi-diagrams .miadi-notice,
  .miadi-diagrams .miadi-row { min-height: 44px; }
  .miadi-diagrams .slc-stage-btn,
  .miadi-diagrams .slc-talk-play,
  .miadi-diagrams .slc-talk-thumb { min-height: 44px; min-width: 44px; }
  .miadi-diagrams .slc-stage-segment-btn { min-height: 40px; }
  .miadi-diagrams .miadi-sheet button { min-height: 44px !important; }
  .miadi-diagrams .miadi-sheet input[type="checkbox"] { width: 22px; height: 22px; }
  .miadi-diagrams .slc-stage > .slc-stage-pin::after { content: ""; position: absolute; inset: -7px; }
  .miadi-diagrams .miadi-pin-new { transform: translate(calc(-50% - 12px), calc(-50% - 18px)); }
}
`

