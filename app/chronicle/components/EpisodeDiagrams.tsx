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
 *   card's own opener, plan first.
 *
 * Data in, intent out: the server reads the drawings (lib/drawings.ts) and the hub's and the
 * loom's addresses; the board holds no root and no token.
 */

import "@miadi/stateloom-canvas/styles.css"
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import {
  EntityRelationshipCanvas,
  MarkComposer,
  MarkIcon,
  MarksIcon,
  MarkThread,
  MarksPanel,
  SequenceCanvas,
  StageCaption,
  StageOverlay,
  StateMachineCanvas,
  childStatesAt,
  drawableSequence,
  erdAutoLayout,
  fitToBoxes,
  findState,
  IDENTITY_VIEWPORT,
  sequenceLayout,
  themeStyle,
  type CanvasTheme,
  type MarkDraft,
  type Viewport,
} from "@miadi/stateloom-canvas"
import { autoLayout, browserDictation, browserVoice, useStage, type StageShown } from "@miadi/stateloom-react"
import {
  boxesOf,
  erdElementBoxes,
  machineElementBoxes,
  marksWaitingOn,
  parseFocus,
  sequenceElementBoxes,
  unionBox,
  type Box,
  type ElementBox,
  type EntityRelationshipDefinition,
  type Mark,
  type MarkKind,
  type SequenceDefinition,
  type StateDef,
  type StateMachineDefinition,
  type TourDefinition,
} from "@miadi/stateloom-protocol"
import type { CompanionPresence } from "../lib/companionPresence"
import type { DrawingKind, EpisodeDrawing, EpisodeSystem } from "../lib/drawings"
import { FONT_MONO, PALETTE } from "../lib/theme"

/** The event the companion card sends to walk a reply on the board. */
export const WALK_EVENT = "miadi:stateloom-walk"

export interface WalkDetail {
  episode: string
  reply: { id: string; at: string; steps: WalkStep[] }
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

export interface EpisodeDiagramsProps {
  episode: string
  drawings: EpisodeDrawing[]
  systems: EpisodeSystem[]
  places: StateloomPlaces
  /** A reply to walk, named by the page's `?walk=`: shown paused at its first step, ▶ plays it. */
  walk?: WalkDetail["reply"]
  /** Whether a Mia seat listens in this episode, as the server read it; the board asks again. */
  presence?: CompanionPresence
  /** The companion card's opener for this episode, given to a reader who may write. */
  opener?: (onOpened: () => void) => ReactNode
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

const KIND_LABEL: Record<DrawingKind, string> = { machine: "state machine", erd: "data", sequence: "scenario" }

const PRESENCE_STATES: readonly CompanionPresence[] = ["listening", "answering", "answered", "away"]
const PRESENCE_POLL_MS = 20_000
const LISTENING_GREEN = "#7fb685"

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

/** A step's drawing is one of this episode's: same path, or the same file in this episode's folder. */
function drawingOf(drawings: EpisodeDrawing[], episode: string, doc: string | undefined): EpisodeDrawing | null {
  if (!doc) return null
  return drawings.find((d) => d.path === doc || doc.endsWith(`/${episode}/diagrams/${d.file}`)) ?? null
}

interface Lit {
  file: string
  spotlight?: string[]
  region?: Box | null
  focus?: string
  nonce: number
}

/** A reply's steps as a tour, each step heard in the voice the phone page rendered for it. */
function replyTour(episode: string, reply: WalkDetail["reply"]): TourDefinition {
  const when = new Date(reply.at)
  return {
    settings: {
      namespace: "companion",
      name: Number.isNaN(when.getTime()) ? "Mia's reply" : `Reply at ${when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      author: "Mia",
    },
    steps: reply.steps.map((s, i) => ({
      ...s,
      audio: `/api/chronicle/companion/replies/${encodeURIComponent(reply.id)}/steps/${i}/audio?episode=${encodeURIComponent(episode)}`,
    })),
  }
}

export function EpisodeDiagrams({ episode, drawings, systems, places, walk, presence: presenceAtLoad, opener }: EpisodeDiagramsProps) {
  const [active, setActive] = useState(drawings[0]?.file ?? "")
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
  const [presence, setPresence] = useState<CompanionPresence | null>(presenceAtLoad ?? null)
  const [asking, setAsking] = useState(false)
  const board = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setTypedName(readLocal(AUTHOR_KEY))
    setVoiceOn(readLocal(VOICE_KEY) === "1")
  }, [])

  // ── The drawing on the board ─────────────────────────────────────────
  const kind = drawing?.kind
  const machine = kind === "machine" ? (drawing!.definition as StateMachineDefinition) : null
  const erd = kind === "erd" ? (drawing!.definition as EntityRelationshipDefinition) : null
  const sequence = useMemo(() => (kind === "sequence" ? drawableSequence(drawing!.definition as SequenceDefinition) : null), [kind, drawing])

  const machinePositions = useMemo(() => (machine ? safely(() => autoLayout(machine), {}) : {}), [machine])
  const erdPositions = useMemo(() => (erd ? safely(() => erdAutoLayout(erd), {}) : {}), [erd])
  const layout = useMemo(() => (sequence ? safely(() => sequenceLayout(sequence), null) : null), [sequence])

  const boxes = useMemo<ElementBox[]>(() => {
    if (machine?.state) return safely(() => machineElementBoxes(childStatesAt(machine.state, path), machinePositions), [])
    if (erd) return safely(() => erdElementBoxes(erd, erdPositions, { rows: true }), [])
    if (sequence && layout) return safely(() => sequenceElementBoxes(sequence, layout), [])
    return []
  }, [machine, erd, sequence, layout, path, machinePositions, erdPositions])

  // A new drawing opens at its top level.
  useEffect(() => {
    setPath([])
    setSelected(null)
    setDraft(null)
    setPanel(false)
  }, [active])

  // Each drawing, and each level of a machine, opens fitted to the board — unless a step is
  // lighting part of it, which fits what it lights instead.
  const shownAt = `${drawing?.file}:${path.join("/")}`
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
    // On a phone a whole drawing fitted to the board is too small to read: it opens legible
    // instead, at its top and centred, and a pinch shows the rest.
    const legible = rect.width < 600 ? 0.55 : 0
    const all = unionBox(targets)
    setViewport(
      fitted.scale >= legible || !all
        ? fitted
        : { scale: legible, x: rect.width / 2 - (all.x + all.width / 2) * legible, y: 16 - all.y * legible },
    )
  }, [boxes, shownAt, lit, drawing])

  // ── Who may mark, and as whom ────────────────────────────────────────
  const loadMarks = useCallback(
    (file: string) => {
      fetch(`/api/chronicle/diagrams/marks?episode=${encodeURIComponent(episode)}&file=${encodeURIComponent(file)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return
          if (Array.isArray(data.marks)) setMarksByFile((m) => ({ ...m, [file]: data.marks }))
          setWriter({ mayWrite: data.mayWrite === true, author: data.author ?? null })
        })
        .catch(() => {})
    },
    [episode],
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
    fetch(`/api/chronicle/companion/presence?episode=${encodeURIComponent(episode)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && PRESENCE_STATES.includes(data.state)) setPresence(data.state)
      })
      .catch(() => {})
  }, [episode])
  const askedAtLoad = presenceAtLoad !== undefined
  useEffect(() => {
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
  }, [loadPresence, askedAtLoad])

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
      const target = drawingOf(drawings, episode, step.doc) ?? (step.doc ? null : drawings.find((d) => d.file === activeRef.current) ?? null)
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
    [drawings, episode],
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
      const d = drawings.find((x) => x.path === e.docId || e.docId.endsWith(`/${episode}/diagrams/${x.file}`))
      if (d && Array.isArray(e.marks)) setMarksByFile((m) => ({ ...m, [d.file]: e.marks }))
    },
  })

  // Mia's reply, walked on the board: the companion card asks, the stage plays it here.
  const present = stage.present
  useEffect(() => {
    const onWalk = (event: Event) => {
      const detail = (event as CustomEvent<WalkDetail>).detail
      if (!detail || detail.episode !== episode || !detail.reply?.steps?.length) return
      document.getElementById("diagrams")?.scrollIntoView({ behavior: "smooth", block: "start" })
      void present(replyTour(episode, detail.reply), { voice: herVoice, origin: "Mia" })
    }
    window.addEventListener(WALK_EVENT, onWalk)
    return () => window.removeEventListener(WALK_EVENT, onWalk)
  }, [episode, present, herVoice])

  // Opened from the conversation page to walk one reply: shown paused, since a phone plays
  // a voice only after a tap. ▶ on the caption walks it.
  const walked = useRef(false)
  useEffect(() => {
    if (!walk?.steps?.length || walked.current) return
    walked.current = true
    void present(replyTour(episode, walk), { voice: herVoice, origin: "Mia", autoplay: false })
  }, [walk, episode, present, herVoice])

  // What the step lights here, fitted above the caption.
  const litHere = lit && lit.file === drawing?.file ? lit : null
  const litBoxes = useMemo(() => (litHere?.spotlight?.length ? boxesOf(boxes, litHere.spotlight) : []), [boxes, litHere])
  const fitted = useRef(-1)
  const refit = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!litHere || fitted.current === litHere.nonce) return
    const targets = [...litBoxes, ...(litHere.region ? [litHere.region] : [])]
    if (!targets.length) return
    const fit = (): boolean => {
      const rect = board.current?.getBoundingClientRect()
      if (!rect?.width) return false
      const caption = board.current?.querySelector(".slc-stage-caption")?.getBoundingClientRect()
      const covered = caption ? Math.max(0, rect.bottom - caption.top + 8) : 0
      setViewport(fitToBoxes(targets, rect.width, Math.max(rect.height * 0.4, rect.height - covered), { padding: 32, maxScale: 1 }))
      return true
    }
    if (!fit()) return
    fitted.current = litHere.nonce
    // Again once the caption has its height. Not cleared when the boxes are recomputed under
    // it (a drawing that just opened settles a moment later), only when the board goes.
    if (refit.current) clearTimeout(refit.current)
    refit.current = setTimeout(fit, 480)
  }, [litHere, litBoxes])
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
      const r = await fetch(`/api/chronicle/diagrams/marks?episode=${encodeURIComponent(episode)}&file=${encodeURIComponent(drawing.file)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        // A signed or tailnet-named person is known to the route; anyone else says who they are.
        body: JSON.stringify(writer.author ? body : { ...body, author: { name } }),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data?.error ?? `the mark was not kept (${r.status})`)
      setMarksByFile((m) => ({ ...m, [drawing.file]: data.marks }))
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

  // Answer on the caption: a composer on what is lit.
  const answer = () => {
    if (!writer.mayWrite) return
    const elements = litHere?.spotlight?.length ? [...litHere.spotlight] : litHere?.focus ? [litHere.focus] : []
    setPanel(false)
    setSelected(null)
    setDraft({ elements, region: litHere?.region ?? undefined, listen: !!listener })
  }

  if (!drawing) return null

  // The caption speaks in this room only for this episode's drawings: a step another episode's
  // seat shows (or one the hub kept from earlier) stays on the loom.
  const shownHere = stage.shown && (stage.shown.step.doc ? !!drawingOf(drawings, episode, stage.shown.step.doc) : !stage.shown.caught)

  const waiting = marksWaitingOn(marks, "agent").length
  const questions = marks.filter((m) => m.status === "open" && m.author.role === "agent").length
  const selectedMark = marks.find((m) => m.id === selected) ?? null
  const loomHref = places.canvasUrl ? `${places.canvasUrl.replace(/\/$/, "")}/?doc=${encodeURIComponent(drawing.path)}` : null
  const systemOf = systems.find((s) => s.members.includes(drawing.file))
  const askButton = (presence === "away" && opener) || asking ? (
    <button type="button" aria-expanded={asking} onClick={() => setAsking((a) => !a)} style={askStyle}>
      {asking ? "close" : "Ask Mia to listen"}
    </button>
  ) : null

  return (
    <section id="diagrams" aria-label="Diagrams" style={section}>
      <header style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 12px", marginBottom: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 800, color: PALETTE.text }}>Diagrams</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>
          {drawings.length} drawing{drawings.length === 1 ? "" : "s"}
          {systemOf ? ` · ${systemOf.name}` : ""}
        </span>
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
              <PresenceDot state={presence} />
              <span style={{ minWidth: 0 }}>{presenceLine(presence, writer.mayWrite || !!opener)}</span>
            </span>
            {askButton}
          </div>
        )}
      </header>

      {asking && opener && <div style={askBox}>{opener(loadPresence)}</div>}

      {/* One row that scrolls sideways on a phone, so the board stays near the top. */}
      <nav aria-label="Drawings" style={{ display: "flex", flexWrap: "nowrap", overflowX: "auto", gap: 6, marginBottom: 10, paddingBottom: 2 }}>
        {drawings.map((d) => {
          const on = d.file === drawing.file
          const open = (marksByFile[d.file] ?? []).filter((m) => m.status !== "resolved").length
          return (
            <button
              key={d.file}
              type="button"
              onClick={() => setActive(d.file)}
              aria-pressed={on}
              title={d.file}
              style={{
                display: "inline-flex", flex: "none", whiteSpace: "nowrap", alignItems: "baseline", gap: 6, padding: "5px 10px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit",
                border: `1px solid ${on ? PALETTE.accent : PALETTE.borderMid}`, background: on ? "#3a302033" : "transparent",
                color: on ? PALETTE.text : PALETTE.textDim2, fontSize: 12.5, fontWeight: on ? 700 : 500,
              }}
            >
              {d.name}
              <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: PALETTE.muted }}>{KIND_LABEL[d.kind]}</span>
              {open > 0 && <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: PALETTE.accent }}>{open}</span>}
            </button>
          )
        })}
      </nav>

      <div ref={board} className="miadi-diagram-board" style={{ ...themeStyle(THEME), ...boardBox }}>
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
        {sequence && layout && <SequenceCanvas definition={sequence} layout={layout} viewport={viewport} onViewportChange={setViewport} theme={THEME} />}

        <StageOverlay
          viewport={viewport}
          boxes={boxes}
          spotlight={litHere?.spotlight}
          region={litHere?.region ?? null}
          marks={marks}
          selectedMark={selected}
          onSelectMark={(id) => {
            setDraft(null)
            setPanel(false)
            setSelected((s) => (s === id ? null : id))
          }}
          marking={marking}
          onDraft={(d) => {
            setMarking(false)
            setSelected(null)
            setPanel(false)
            setDraft(d)
          }}
          draft={draft}
          theme={THEME}
        />

        <div style={controls}>
          {writer.mayWrite && (
            <button
              type="button"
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
          <button
            type="button"
            aria-expanded={panel}
            onClick={() => {
              setDraft(null)
              setSelected(null)
              setPanel((p) => !p)
            }}
            title="Marks on this drawing"
            style={chrome}
          >
            <MarksIcon />
            {waiting + questions > 0 && <span style={{ fontSize: 11, color: PALETTE.accent }}>{waiting + questions}</span>}
          </button>
        </div>

        {marking && !draft && <div style={hint}>Tap an element, or drag around several, to say something about it.</div>}

        {(draft || selectedMark || panel) && (
          <div style={card}>
            {draft ? (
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
            ) : selectedMark ? (
              <>
              <MarkThread
                mark={selectedMark}
                number={marks.indexOf(selectedMark) + 1}
                listener={writer.mayWrite ? listener : null}
                busy={busy}
                error={error}
                theme={THEME}
                style={{ maxWidth: "100%" }}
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
                    <span style={{ minWidth: 0 }}>{presenceLine(presence, writer.mayWrite || !!opener)}</span>
                  </span>
                  {presence === "away" && opener && !asking && (
                    <button
                      type="button"
                      onClick={() => {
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
            ) : (
              <MarksPanel
                marks={marks}
                selected={selected}
                theme={THEME}
                onSelect={(id) => {
                  setPanel(false)
                  setSelected(id)
                }}
                onClose={() => setPanel(false)}
              />
            )}
          </div>
        )}

        {shownHere && stage.shown && (
          <StageCaption
            shown={stage.shown}
            playing={stage.playing}
            speaking={stage.speaking}
            voice={stage.ownVoice ? undefined : voiceOn}
            onToggleVoice={() => {
              const next = !voiceOn
              setVoiceOn(next)
              writeLocal(VOICE_KEY, next ? "1" : "0")
            }}
            onPlay={stage.play}
            onPause={stage.pause}
            onNext={stage.next}
            onPrev={stage.prev}
            onGoto={stage.goto}
            onClose={stage.dismiss}
            onAnswer={writer.mayWrite ? answer : undefined}
            theme={THEME}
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

const controls: CSSProperties = { position: "absolute", top: 8, right: 8, zIndex: 20, display: "flex", gap: 6 }

const chrome: CSSProperties = {
  display: "inline-flex", alignItems: "center", gap: 4, height: 34, minWidth: 34, justifyContent: "center", padding: "0 8px",
  borderRadius: 8, borderWidth: 1, borderStyle: "solid", borderColor: PALETTE.borderMid, background: "rgb(28 28 28 / 0.92)", color: PALETTE.textDim, cursor: "pointer",
}

const hint: CSSProperties = {
  position: "absolute", left: 10, right: 100, top: 10, zIndex: 20, padding: "5px 10px", borderRadius: 999, pointerEvents: "none",
  border: `1px solid ${PALETTE.accent}77`, background: "rgb(21 21 21 / 0.92)", color: PALETTE.accentHover, fontSize: 12, textAlign: "center",
}

const card: CSSProperties = {
  position: "absolute", top: 50, right: 8, left: "auto", zIndex: 25, maxWidth: "calc(100% - 16px)",
  display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6,
}

const presenceRow: CSSProperties = { flexBasis: "100%", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", fontSize: 12, lineHeight: 1.4 }

/** The dot and its words stay together and wrap inside on a phone; the button goes under them. */
const presencePair: CSSProperties = { display: "flex", alignItems: "flex-start", gap: 8, flex: "0 1 auto", minWidth: 0 }

const threadNote: CSSProperties = {
  display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", padding: "7px 10px", borderRadius: 8,
  border: `1px solid ${PALETTE.border}`, background: "rgb(28 28 28 / 0.96)", color: PALETTE.textDim2, fontSize: 12, lineHeight: 1.4,
}

const askStyle: CSSProperties = {
  padding: "3px 10px", minHeight: 26, borderRadius: 999, border: `1px solid ${PALETTE.accent}`, background: "transparent",
  color: PALETTE.accent, fontSize: 12, fontFamily: "inherit", cursor: "pointer",
}

/** The opener draws its own frame. */
const askBox: CSSProperties = { marginBottom: 10 }
