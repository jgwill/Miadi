"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type MouseEvent } from "react"
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Expand,
  Eye,
  GitCommitHorizontal,
  Grid3x3,
  Info,
  Keyboard,
  LayoutGrid,
  Library,
  ListOrdered,
  Lock,
  Maximize2,
  MessagesSquare,
  Minimize2,
  Scale,
  ShieldCheck,
  Shrink,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react"
import {
  orderedBeats,
  primaryNarrative,
  storyCompleteness,
  toNcpDocument,
  validateNcpDocument,
  type Dynamic,
  type Perspective,
  type Player,
  type Story,
  type Storypoint,
  type ValidationResult,
} from "@miadi/ncp-story-studio/schema"
import {
  addStorybeat,
  removeElement,
  removeStorybeat,
  updateStorybeat,
  upsertDynamicSafe,
  upsertPerspective,
  upsertPlayer,
  upsertStorypoint,
} from "./mutations"
import { BeatScrubber, StoryGraph } from "@miadi/ncp-story-studio/graph/react"
import { TONE_LEGEND } from "@miadi/ncp-story-studio/graph"
// The second narrative engine, consumed as published packages like everything
// else here. The belt model itself never enters this file: the app talks to the
// bridge, which is the only place that knows both models.
import {
  beltLayoutWithReport,
  needsAuthoring,
  projectNarrative,
  type CrossingNote,
} from "@miadi/ncp-wampum-bridge"
import { AgentPanel, useAgentConversation } from "./agent-panel"
import { CredentialPanel } from "./credential-panel"
import { Chip, Field, Illustration, Meter, StudioButton, StudioHeading } from "./ui"
import { BeatsPanel, type BeatEdit } from "./beats-panel"
import { ElementsPanel } from "./elements-panel"
import { StudioSheet, StudioSheetStyles } from "./studio-sheet"
import { TerminologyPanel } from "./terminology-panel"
import { ValidationPanel } from "./validation-panel"
import { useMedia } from "./use-media"
import {
  CanvasToolbar,
  ChromeButton,
  MotionToggle,
  rememberChrome,
  SaveState,
  savedLabel,
  ShortcutsPanel,
  Switch,
  ToolbarDisclosure,
  useMounted,
  ViewTabs,
  type Shortcut,
  type TabItem,
} from "./studio-chrome"
import { saveStory } from "../lib/actions"
import { CHROME_COOKIES, DEFAULT_CHROME, readChrome, type ChromeState } from "../lib/chrome"

const VIEWS = [
  "overview",
  "graph",
  "belt",
  "storybeats",
  "perspectives",
  "players",
  "dynamics",
  "storypoints",
  "validation",
  "terminology",
] as const

type View = (typeof VIEWS)[number]

/** What each view is, in the words the views sheet shows beside it. */
const VIEW_META: Record<View, { icon: LucideIcon; blurb: string }> = {
  overview: { icon: BookOpen, blurb: "Title, logline, how complete the structure is" },
  graph: { icon: GitCommitHorizontal, blurb: "Every beat along one line, with its tones" },
  belt: { icon: Grid3x3, blurb: "The same beats placed on a field, where position carries the meaning" },
  storybeats: { icon: ListOrdered, blurb: "The beats in order, to read or edit" },
  perspectives: { icon: Eye, blurb: "Whose eyes the story is held through" },
  players: { icon: Users, blurb: "Who carries the story, and how they look and sound" },
  dynamics: { icon: Scale, blurb: "The forces the story turns on" },
  storypoints: { icon: Target, blurb: "The structural points the story makes" },
  validation: { icon: ShieldCheck, blurb: "What the protocol checks found" },
  terminology: { icon: Library, blurb: "The NCP vocabulary, searchable" },
}

/** The three views a phone's bottom bar carries directly; the rest are one tap into "more". */
const PRIMARY: readonly View[] = ["overview", "graph", "storybeats"]

/**
 * The phone's line: the card needs about 230px above the line once it is
 * clamped to three lines, and the tone panel about 150 below it plus its 52px
 * offset (three rows of label and value). The desk defaults leave more air than a 740px screen can
 * spare. Module-level so the graph's layout memo holds.
 */
const PHONE_GRAPH = { centerY: 250, height: 470 }

/**
 * A phone held sideways has 340px of height: the line goes compact — a ring, a
 * caption and the tone letters — so it is on screen at all, and the stepper row
 * gives its height to the line (the scrubber and a tap on a ring do its work).
 */
const SHORT_GRAPH = { centerY: 70, height: 190 }

/**
 * A desk's line. With cards, the tone panels end 6px past the package's 480px
 * canvas, which used to sit below the fold and now sits on screen. Compact,
 * the package's defaults put the marks 250px down an otherwise empty canvas.
 */
const DESK_CARDS = { height: 500 }
const DESK_COMPACT = { centerY: 120, height: 260 }

/** How long the view and beat must hold before the address bar is rewritten. */
const URL_SETTLE_MS = 400

/** How long "Saved at …" stands before the row returns to the save time. */
const SAVED_NOTE_MS = 4000

/** Where this browser keeps whether single-key shortcuts are on. */
const KEYS_KEY = "ncp.studio.keys"

/** The single keys, listed in the shortcuts panel; the views take 1–9 and 0 in tab order. */
const SHORTCUTS: readonly Shortcut[] = [
  { keys: "f", does: "Focus mode" },
  { keys: "c", does: "Show or hide the chat" },
  { keys: "m", does: "Start or stop the rings" },
  { keys: "1 … 0", does: "Open a view, in tab order" },
  { keys: "?", does: "This list" },
]

// Which chrome a screen gets is decided by width AND height. A phone turned
// sideways is 844 wide and 390 tall: by width alone it got the tablet's tab
// bar and ninety pixels of story. The desk chrome is written out in full as
// [@media(min-width:768px)_and_(min-height:501px)] because Tailwind reads class names from
// the source and cannot see a constant.

interface Props {
  projectId: string
  story: Story
  updatedAt: string
  editable: boolean
  /** What this browser's credential reaches: asking needs a reader. */
  tier: "writer" | "reader" | null
  /** Who is signed in on this site, when that is where the tier comes from. */
  signedInAs?: string | null
  /** One line on the store and whether this browser may write to it. */
  storeLabel: string
  initialValidation: ValidationResult
  readNotes: string[]
  /** Focus mode, the chat column and the rings as this browser last left them. */
  initialChrome?: ChromeState
}

/** Two beats belong to the same series when they answer to the same perspectives. */
function sameScope(a: { perspectives?: { perspective_id: string }[] }, b: { perspectives?: { perspective_id: string }[] }): boolean {
  const key = (beat: { perspectives?: { perspective_id: string }[] }) =>
    (beat.perspectives ?? [])
      .map((ref) => ref.perspective_id)
      .sort()
      .join("+")
  return key(a) === key(b)
}

function isView(value: string | null): value is View {
  return value !== null && (VIEWS as readonly string[]).includes(value)
}

export function StudioClient({
  projectId,
  story,
  updatedAt,
  editable,
  tier,
  signedInAs = null,
  storeLabel,
  initialValidation,
  readNotes,
  initialChrome = DEFAULT_CHROME,
}: Props) {
  const router = useRouter()
  const params = useSearchParams()
  const [current, setCurrent] = useState<Story>(story)
  const [saved, setSaved] = useState<Story>(story)
  const [stamp, setStamp] = useState(updatedAt)
  // The view and the focused beat live in the URL, so a link can point at a
  // story's graph or at one beat inside it.
  const requestedView = params.get("view")
  const [view, setView] = useState<View>(isView(requestedView) ? requestedView : "overview")
  const [focusedBeatId, setFocusedBeatId] = useState<string | null>(params.get("beat"))
  // Where the reader is along the line — the beat centred in the graph, or the
  // one crossing the middle of the screen in the list. Kept apart from the
  // focus: reading past a beat is not choosing it, and a focus that followed
  // the scroll would scroll the list to itself under the reader's thumb.
  const [position, setPosition] = useState<string | null>(params.get("beat"))
  const [message, setMessage] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(null)
  const [conflict, setConflict] = useState(false)
  const [sheet, setSheet] = useState<"views" | "ask" | null>(null)
  /** `null` means "decide from the story"; see `showCards`. */
  const [density, setDensity] = useState<"cards" | "compact" | null>(null)
  const [pending, startTransition] = useTransition()
  const conversation = useAgentConversation(projectId)
  // Touch gets a line that snaps one beat to the centre, like a carousel; a
  // mouse keeps free panning.
  const coarse = useMedia("(pointer: coarse)")
  // A phone held sideways: 340px of height under the browser's own bars.
  const short = useMedia("(max-height: 500px)")
  const wide = useMedia("(min-width: 1024px)")
  // The desk chrome's own test, the one the class strings spell out.
  const desk = useMedia("(min-width: 768px) and (min-height: 501px)")
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)")

  // The chrome a desk author arranges around the work. Each is remembered in a
  // cookie the page reads, so the server draws the same layout (lib/chrome.ts).
  const [focus, setFocus] = useState(initialChrome.focus)
  const [chatOpen, setChatOpen] = useState(initialChrome.chatOpen)
  const [motionChosen, setMotionChosen] = useState(initialChrome.motion)
  // The system's reduced-motion setting already stills the rings in the
  // package; the switch shows that rather than claiming they turn.
  const motion = motionChosen && !reducedMotion
  const [fullscreen, setFullscreen] = useState(false)
  const [canFullscreen, setCanFullscreen] = useState(false)
  const [keysOn, setKeysOn] = useState(true)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const chatToggle = useRef<HTMLButtonElement>(null)
  const shortcutsToggle = useRef<HTMLButtonElement>(null)
  const [shortcutsAnchored, setShortcutsAnchored] = useState(false)
  const mounted = useMounted()

  const narrative = primaryNarrative(current)
  const narrativeId = narrative?.id
  // Every edit returns a new story object, so identity is the honest test —
  // and it costs nothing on a 97-beat document.
  const dirty = current !== saved
  const validation = useMemo(
    () => (dirty ? validateNcpDocument(toNcpDocument(current)) : initialValidation),
    [current, dirty, initialValidation],
  )
  const completeness = useMemo(() => storyCompleteness(current), [current])
  const beats = useMemo(() => (narrative ? orderedBeats(narrative) : []), [narrative])

  // The belt is derived on read and never stored. The studio holds one story;
  // this is a second way of looking at it, so opening the view costs the story
  // nothing and closing it leaves nothing behind. When a weave is eventually
  // authored it will be stored beside the story and passed in here instead.
  const belt = useMemo(() => {
    if (!narrative) return null
    const { belt: projected, crossing } = projectNarrative(narrative)
    const { layout } = beltLayoutWithReport(narrative, projected)
    return { projected, crossing, layout }
  }, [narrative])
  // How much each view holds, so the tab bar says where the story actually is.
  const counts = useMemo<Partial<Record<View, number>>>(() => {
    const first = primaryNarrative(current)
    if (!first) return {}
    return {
      storybeats: first.subtext.storybeats.length,
      perspectives: first.subtext.perspectives.length,
      players: first.subtext.players.length,
      dynamics: first.subtext.dynamics.length,
      storypoints: first.subtext.storypoints.length,
    }
  }, [current])

  // Cards are the default at every length: the card is what makes a beat
  // readable, and the line is navigable by dragging it. Compact stays one click
  // away for a long story someone wants to see the shape of.
  const showCards = density !== "compact"

  // Keep the address bar in step without a navigation: the state is already
  // here, and a reload should land on the same view.
  //
  // Written once the reader comes to rest, not on every change. A thumb along
  // the scrubber crosses ninety beats in a second, and WebKit — the engine of
  // every browser on an iPhone — throws a SecurityError once replaceState is
  // called more than 100 times in 10 seconds: a sweep to the end and back took
  // the page down (reported from a phone, 2026-09-19).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search)
      if (view === "overview") next.delete("view")
      else next.set("view", view)
      if (focusedBeatId) next.set("beat", focusedBeatId)
      else next.delete("beat")
      const query = next.toString()
      const search = query.length > 0 ? `?${query}` : ""
      if (search === window.location.search) return
      try {
        // The browser's own replaceState, not the one Next installs on
        // window.history. Next's wrapper also schedules a second write inside
        // its router, outside this try: in WebKit that second write is what
        // threw past the limit and put Next's "This page couldn't load" in
        // front of the reader. Next's own history state is carried over so
        // back and forward still restore the page without a reload.
        History.prototype.replaceState.call(window.history, window.history.state, "", search || window.location.pathname)
      } catch {
        // Rate-limited all the same: the next change that settles writes it.
      }
    }, URL_SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [view, focusedBeatId])

  // A phone held sideways has room for the line or for the page's headers, not
  // both: the graph view opens scrolled to the studio's own bar, with the
  // portal bar and the title above it, one swipe up.
  useEffect(() => {
    if (!short || view !== "graph") return
    const bar = document.querySelector("[data-ncp-sticky]")
    if (!bar) return
    const top = bar.getBoundingClientRect().top + window.scrollY
    if (window.scrollY < top - 1) window.scrollTo({ top })
  }, [short, view])

  // A screen that grows past the breakpoint shows the chat as a column again;
  // a sheet left open over it would be the same chat twice.
  useEffect(() => {
    if (wide && sheet === "ask") setSheet(null)
  }, [wide, sheet])

  /**
   * Change view and start it from its top. Without the scroll, leaving beat 60
   * for the players left the reader 30,000px down a page six cards long.
   */
  const changeView = useCallback((next: View) => {
    setView(next)
    setSheet(null)
    window.scrollTo({ top: 0 })
  }, [])

  /** Move to a beat: the focus and the reading position together. */
  const goToBeat = useCallback((beatId: string) => {
    setFocusedBeatId(beatId)
    setPosition(beatId)
  }, [])

  const openElement = useCallback(
    (kind: string, id: string) => {
      const target: Record<string, View> = {
        Beat: "storybeats",
        Player: "players",
        Perspective: "perspectives",
        Point: "storypoints",
      }
      changeView(target[kind] ?? "overview")
      if (kind === "Beat") goToBeat(id)
    },
    [changeView, goToBeat],
  )

  const editBeat = useCallback(
    ({ beatId, patch }: BeatEdit) => {
      if (!narrativeId) return
      setCurrent((story) => updateStorybeat(story, narrativeId, beatId, patch))
    },
    [narrativeId],
  )

  const addBeat = useCallback(() => {
    if (!narrative || !narrativeId) return
    const nextSequence = (beats[beats.length - 1]?.sequence ?? 0) + 1
    const id = `beat-${Date.now().toString(36)}`
    setCurrent((story) =>
      addStorybeat(story, narrativeId, {
        id,
        appreciation: "event",
        sequence: nextSequence,
        narrative_function: "past",
        summary: "",
      }),
    )
    goToBeat(id)
  }, [beats, goToBeat, narrative, narrativeId])

  /**
   * Move a beat within its own series. A beat's sequence numbers a series — one
   * throughline's signposts, or its progressions — so renumbering the whole
   * narrative would destroy that numbering wherever it is not a single 1..n run
   * (the Shawshank export is exactly that case). Two beats of the same series
   * swap their sequence numbers; nothing else moves.
   */
  const moveBeat = useCallback(
    (beatId: string, direction: -1 | 1) => {
      if (!narrative || !narrativeId) return
      const all = narrative.subtext.storybeats
      const beat = all.find((candidate) => candidate.id === beatId)
      if (!beat) return
      const series = all
        .filter((candidate) => candidate.appreciation === beat.appreciation && sameScope(candidate, beat))
        .sort((a, b) => a.sequence - b.sequence)
      const index = series.findIndex((candidate) => candidate.id === beatId)
      const neighbour = series[index + direction]
      if (!neighbour) return
      setCurrent((story) => {
        const swapped = updateStorybeat(story, narrativeId, beat.id, { sequence: neighbour.sequence })
        return updateStorybeat(swapped, narrativeId, neighbour.id, { sequence: beat.sequence })
      })
    },
    [narrative, narrativeId],
  )

  const save = (force = false) => {
    startTransition(async () => {
      const result = await saveStory({ projectId, story: current, expectedUpdatedAt: stamp, force })
      if (result.ok && result.data) {
        setSaved(current)
        setStamp(result.data.updatedAt)
        setConflict(false)
        setMessage({
          kind: result.note ? "warn" : "ok",
          text: result.note ?? `Saved at ${new Date(result.data.updatedAt).toLocaleTimeString()}.`,
        })
        return
      }
      const error = result.error ?? "Could not save."
      setConflict(error.includes("changed since it was read"))
      setMessage({ kind: "error", text: error })
    })
  }

  // "Saved at …" is news, not state: the row goes back to the save time. A
  // warning or an error stands until the next save says otherwise.
  useEffect(() => {
    if (message?.kind !== "ok") return
    const timer = window.setTimeout(() => setMessage(null), SAVED_NOTE_MS)
    return () => window.clearTimeout(timer)
  }, [message])

  // Leaving with unsaved edits asks first. A reload or a closed tab comes
  // through here; the studio's own back links ask through `guardLeave`, since a
  // client navigation never fires beforeunload.
  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onLeave)
    return () => window.removeEventListener("beforeunload", onLeave)
  }, [dirty])

  const guardLeave = (event: MouseEvent<HTMLAnchorElement>) => {
    if (dirty && !window.confirm("Leave this story without saving your changes?")) event.preventDefault()
  }

  const toggleFocus = () => {
    const next = !focus
    setFocus(next)
    rememberChrome(CHROME_COOKIES.focus, next ? "on" : null)
    if (!next && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void document.documentElement.requestFullscreen().catch(() => {})
  }

  /** The column on a wide screen; the sheet where the chat has no column. */
  const toggleChat = () => {
    if (!wide) {
      setSheet((current) => (current === "ask" ? null : "ask"))
      return
    }
    const next = !chatOpen
    setChatOpen(next)
    rememberChrome(CHROME_COOKIES.chat, next ? null : "closed")
    // A column closed from inside itself would leave focus nowhere.
    if (!next && document.getElementById("ncp-chat")?.contains(document.activeElement)) chatToggle.current?.focus()
  }

  const toggleMotion = () => {
    if (reducedMotion) return
    const next = !motionChosen
    setMotionChosen(next)
    rememberChrome(CHROME_COOKIES.motion, next ? null : "off")
  }

  // Back to a studio page replays what the server sent the first time, chrome
  // included; the cookies hold what the reader has chosen since.
  useEffect(() => {
    const jar = new Map(
      document.cookie.split("; ").map((pair) => {
        const at = pair.indexOf("=")
        return [pair.slice(0, at), decodeURIComponent(pair.slice(at + 1))] as const
      }),
    )
    const chosen = readChrome((name) => jar.get(name))
    setFocus(chosen.focus)
    setChatOpen(chosen.chatOpen)
    setMotionChosen(chosen.motion)
  }, [])

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement !== null)
    setCanFullscreen(document.fullscreenEnabled === true)
    document.addEventListener("fullscreenchange", sync)
    return () => document.removeEventListener("fullscreenchange", sync)
  }, [])

  useEffect(() => {
    try {
      setKeysOn(window.localStorage.getItem(KEYS_KEY) !== "off")
    } catch {
      // Storage refused: the keys stay on.
    }
  }, [])

  const changeKeys = useCallback((enabled: boolean) => {
    setKeysOn(enabled)
    try {
      if (enabled) window.localStorage.removeItem(KEYS_KEY)
      else window.localStorage.setItem(KEYS_KEY, "off")
    } catch {
      // Storage refused: the choice holds until the page is left.
    }
  }, [])
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), [])
  /** Under its button when the button is drawn; at the screen's corner when "?" opened it without one. */
  const openShortcuts = useCallback((open: boolean) => {
    setShortcutsAnchored(shortcutsToggle.current?.offsetParent != null)
    setShortcutsOpen(open)
  }, [])

  // An answer that arrives while the chat is out of sight marks its button
  // until the chat is seen again.
  const chatVisible = wide ? chatOpen : sheet === "ask"
  const [seenTurns, setSeenTurns] = useState(conversation.turns.length)
  useEffect(() => {
    if (chatVisible) setSeenTurns(conversation.turns.length)
  }, [chatVisible, conversation.turns.length])
  const unread = !chatVisible && conversation.turns.slice(seenTurns).some((turn) => turn.role === "agent")

  // The keyboard reads the latest of everything through one ref, so the
  // listener is added once rather than on every keystroke's render.
  const keyboard = useRef({ editable, dirty, pending, save, keysOn, desk, sheet, toggleFocus, toggleChat, toggleMotion, changeView, openShortcuts })
  useEffect(() => {
    keyboard.current = { editable, dirty, pending, save, keysOn, desk, sheet, toggleFocus, toggleChat, toggleMotion, changeView, openShortcuts }
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const now = keyboard.current
      // Ctrl/Cmd+S saves from anywhere, a text field included, and never
      // opens the browser's "save page" over a story that can be saved.
      if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.key ?? "").toLowerCase() === "s") {
        if (!now.editable) return
        event.preventDefault()
        if (now.dirty && !now.pending) now.save()
        return
      }
      if (!now.desk || now.sheet !== null || event.defaultPrevented) return
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      // A menu or a panel open under the keys owns them.
      if (document.querySelector('[role="menu"], [role="dialog"]:not([hidden])')) return
      // "?" opens the list even with the keys off: it is where they are turned back on.
      if (event.key === "?") {
        event.preventDefault()
        now.openShortcuts(true)
        return
      }
      if (!now.keysOn) return
      const digit = "1234567890".indexOf(event.key)
      if (digit >= 0 && digit < VIEWS.length) now.changeView(VIEWS[digit])
      else if (event.key === "f") now.toggleFocus()
      else if (event.key === "c") now.toggleChat()
      else if (event.key === "m") now.toggleMotion()
      else return
      event.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const tabItems = useMemo<TabItem[]>(
    () =>
      VIEWS.map((candidate) => ({
        id: candidate,
        label: candidate,
        count: counts[candidate],
        alert: candidate === "validation" && !validation.valid ? validation.errors.length : undefined,
      })),
    [counts, validation],
  )

  if (!narrative || !narrativeId) {
    return <p className="p-6 text-sm text-slate-400">This story has no narrative to show.</p>
  }

  // Where the line is: the reading position, else the focus, else the first beat.
  const lineIndex = Math.max(
    0,
    beats.findIndex((beat) => beat.id === (position ?? focusedBeatId)),
  )
  const lineBeat = beats[lineIndex]
  const alongTheLine = view === "graph" || view === "storybeats"
  const inMore = !PRIMARY.includes(view)
  const canvasView = view === "graph" || view === "belt"
  const shortcutsPanel = (
    <ShortcutsPanel
      shortcuts={SHORTCUTS}
      enabled={keysOn}
      onEnabledChange={changeKeys}
      onClose={closeShortcuts}
      anchored={shortcutsAnchored}
    />
  )

  // What the belt says about itself, drawn once and shown in two places: under
  // the field on a phone, and in the toolbar's panel at a desk.
  const unwoven = belt !== null && needsAuthoring(belt.crossing)
  const unwovenNote = belt
    ? `Nobody has woven this field. Position here is sequence wrapped at ${belt.projected.notation.columns}, which puts every beat somewhere to be looked at and claims nothing about what the places mean. A weave is authored, never worked out from a story.`
    : ""
  // The phone's list keeps its tones; the desk panel reads at 4.5:1 or more on its slate-900.
  const crossingList = (readable: boolean) =>
    belt ? (
      <ul className="flex flex-col gap-2.5">
        {belt.crossing.notes.map((note: CrossingNote) => (
          <li key={`${note.kind}-${note.subject}`}>
            <span className={`font-mono text-[10px] uppercase tracking-widest ${readable ? "text-slate-400" : "text-slate-600"}`}>
              {note.kind.replace(/_/g, " ")}
            </span>
            <span className={`block text-[11px] leading-relaxed ${readable ? "text-slate-300" : "text-slate-500"}`}>
              {note.message}
            </span>
          </li>
        ))}
      </ul>
    ) : null
  const crossingNotes = belt ? (
    <div>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-400">
        what did not carry across ({belt.crossing.notes.length})
      </p>
      {crossingList(true)}
    </div>
  ) : null

  return (
    // No width cap here: the graph and the belt take whatever the screen has,
    // and the reading views keep their own (see the view body below).
    <div
      data-ncp-studio=""
      data-ncp-focus={focus ? "on" : "off"}
      data-ncp-motion={motion ? "on" : "off"}
      className="flex flex-col gap-0 lg:flex-row"
    >
      <div className="min-w-0 flex-1">
        {/* The title, on one line inside the work's own column, so the chat
            column beside it starts right under the portal bar. A phone keeps
            the page's header instead; focus mode hides both. */}
        <div
          className={
            focus
              ? "hidden"
              : "hidden min-h-10 items-center justify-between gap-3 border-b border-slate-800 px-4 py-1 sm:px-6 [@media(min-width:768px)_and_(min-height:501px)]:flex"
          }
        >
          <div className="flex min-w-0 items-baseline gap-2">
            <Link
              href="/ncp"
              onClick={guardLeave}
              className="shrink-0 font-mono text-xs text-slate-500 underline-offset-4 hover:text-slate-300 hover:underline"
            >
              ← story projects
            </Link>
            <span aria-hidden="true" className="text-slate-700">
              /
            </span>
            <h1 className="min-w-0 truncate text-base font-bold text-white">{current.title}</h1>
          </div>
          <div className="flex min-h-8 shrink-0 items-center gap-3">
            <CredentialPanel tier={tier} signedInAs={signedInAs} />
            <p className="hidden font-mono text-xs text-slate-500 xl:block">{storeLabel}</p>
          </div>
        </div>

        {/* The bar stays while the story scrolls: the views, what state the
            work is in, the save, and — along the line — the scrubber. A save
            that lived at the top of a 30,000px list was a save nobody reached. */}
        <div
          data-ncp-sticky=""
          className={`sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 px-4 py-2 backdrop-blur-md supports-[backdrop-filter]:bg-slate-950/75 sm:px-6 [@media(min-width:768px)_and_(min-height:501px)]:py-0 ${
            editable || alongTheLine || message || conflict ? "" : "hidden [@media(min-width:768px)_and_(min-height:501px)]:block"
          }`}
        >
          {/* The desk's one row: the views, as many as fit and the rest under
              "more", then the save and the chrome. On a phone the views live
              in the bottom bar and this row is not drawn. */}
          <div className="hidden h-11 items-stretch gap-2 [@media(min-width:768px)_and_(min-height:501px)]:flex">
            {focus ? (
              <>
                <Link
                  href="/ncp"
                  onClick={guardLeave}
                  aria-label="Back to story projects"
                  title="Back to story projects"
                  className="-ml-2 flex w-8 shrink-0 items-center justify-center rounded text-slate-400 hover:text-slate-100"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
                <h1 className="sr-only">{current.title}</h1>
              </>
            ) : null}
            <ViewTabs items={tabItems} active={view} onSelect={(id) => changeView(id as View)} />
            <div className="flex shrink-0 items-center gap-1.5">
              <SaveState
                dirty={dirty}
                stamp={stamp}
                detail={`${beats.length} beats · structure ${Math.round(completeness.overall * 100)}%`}
                message={message}
              />
              {editable ? (
                <StudioButton
                  variant="primary"
                  onClick={() => save()}
                  disabled={!dirty || pending}
                  title="Save (Ctrl+S)"
                  className="ml-1 h-8 !py-0"
                >
                  {pending ? "Saving…" : "Save"}
                </StudioButton>
              ) : (
                <span className="flex items-center gap-1.5 font-mono text-xs text-slate-500" title={storeLabel}>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only xl:not-sr-only">read-only</span>
                </span>
              )}
              <span aria-hidden="true" className="mx-1 h-5 w-px bg-slate-800" />
              <ChromeButton
                icon={focus ? Minimize2 : Maximize2}
                label="Focus mode"
                pressed={focus}
                title={focus ? "Leave focus mode (f)" : "Focus mode: hide the site's bar and the title (f)"}
                onClick={toggleFocus}
              />
              {focus && canFullscreen ? (
                <ChromeButton
                  icon={fullscreen ? Shrink : Expand}
                  label="Full screen"
                  pressed={fullscreen}
                  title={fullscreen ? "Leave full screen (Esc)" : "Full screen"}
                  onClick={toggleFullscreen}
                />
              ) : null}
              {/* Not in focus mode: its 32px is what lets all ten views fit at
                  1280, and "?" opens the list without it. */}
              <div className={focus ? "hidden" : "relative hidden xl:block"}>
                <ChromeButton
                  ref={shortcutsToggle}
                  icon={Keyboard}
                  label="Keyboard shortcuts"
                  aria-haspopup="dialog"
                  aria-expanded={shortcutsOpen}
                  title="Keyboard shortcuts (?)"
                  data-ncp-shortcuts-toggle=""
                  onClick={() => openShortcuts(!shortcutsOpen)}
                />
                {shortcutsOpen && shortcutsAnchored ? shortcutsPanel : null}
              </div>
              {/* One chat button, two jobs: the column on a wide screen, the
                  sheet on a tablet, where the round floating button used to sit
                  over the canvas's last beat. */}
              <ChromeButton
                ref={chatToggle}
                icon={MessagesSquare}
                label={unread ? "Reading positions, new answer" : "Reading positions"}
                pressed={chatOpen}
                aria-controls="ncp-chat"
                title={chatOpen ? "Hide the chat (c)" : "Show the chat (c)"}
                onClick={toggleChat}
                badge={unread}
                className="hidden lg:flex"
              />
              <ChromeButton
                icon={MessagesSquare}
                label="Open the reading positions"
                aria-haspopup="dialog"
                title="Ask the reading positions (c)"
                onClick={() => setSheet("ask")}
                badge={unread}
                className="flex lg:hidden"
              />
            </div>
          </div>

          {/* On a phone the sentence repeated the header and the bottom bar;
              for an author it stays, as the dot and the save. */}
          <div
            className={`items-center justify-between gap-3 ${
              editable ? "flex [@media(min-width:768px)_and_(min-height:501px)]:hidden" : "hidden"
            }`}
          >
            <p className="flex min-w-0 items-center gap-2 font-mono text-xs text-slate-500">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${dirty ? "bg-amber-400" : "bg-emerald-500/70"}`}
              />
              <span suppressHydrationWarning className="truncate">
                <span className="hidden sm:inline">
                  {beats.length} beats · structure {Math.round(completeness.overall * 100)}% ·{" "}
                </span>
                {dirty ? "unsaved changes" : `saved ${savedLabel(stamp, mounted)}`}
              </span>
            </p>
            <div className="flex shrink-0 items-center gap-2">
              {message ? (
                <span
                  aria-hidden="true"
                  className={`hidden max-w-[16rem] truncate font-mono text-xs sm:inline ${
                    message.kind === "ok"
                      ? "text-emerald-400"
                      : message.kind === "warn"
                        ? "text-amber-400"
                        : "text-rose-400"
                  }`}
                >
                  {message.text}
                </span>
              ) : null}
              {editable ? (
                <StudioButton variant="primary" onClick={() => save()} disabled={!dirty || pending}>
                  {pending ? "Saving…" : "Save"}
                </StudioButton>
              ) : (
                <span className="font-mono text-xs text-slate-500">read-only</span>
              )}
            </div>
          </div>
          {/* Present from the first render, empty until there is news: a live
              region that arrives already holding its message is one many
              screen readers never announce. The visible lines are for eyes. */}
          <p role="status" aria-live="polite" className="sr-only">
            {message?.text ?? ""}
          </p>
          {message ? (
            <p
              aria-hidden="true"
              className={`mt-1 font-mono text-xs sm:hidden ${
                message.kind === "ok" ? "text-emerald-400" : message.kind === "warn" ? "text-amber-400" : "text-rose-400"
              }`}
            >
              {message.text}
            </p>
          ) : null}
          {conflict ? (
            <div className="mt-2 flex flex-wrap gap-2 [@media(min-width:768px)_and_(min-height:501px)]:mt-0 [@media(min-width:768px)_and_(min-height:501px)]:pb-2">
              <StudioButton onClick={() => router.refresh()}>Reload theirs</StudioButton>
              <StudioButton
                onClick={() => save(true)}
                className="!border-amber-500/50 text-amber-400 hover:!border-amber-400"
              >
                Save mine anyway
              </StudioButton>
            </div>
          ) : null}
          {alongTheLine && beats.length > 1 ? (
            <BeatScrubber
              narrative={narrative}
              currentBeatId={lineBeat?.id}
              onScrub={goToBeat}
              label={`Move along the ${beats.length} beats`}
              height={coarse ? 30 : 22}
              className={`${editable ? "mt-2" : ""} [@media(min-width:768px)_and_(min-height:501px)]:mb-2 [@media(min-width:768px)_and_(min-height:501px)]:mt-0`}
            />
          ) : null}
        </div>

        {/* The reading views keep the width the studio always had; the graph
            and the belt take the screen, with the canvas close under the row. */}
        <div
          className={`bg-slate-950 p-4 pb-28 text-slate-200 sm:p-6 sm:pb-28 [@media(min-width:768px)_and_(min-height:501px)]:pb-6 ${
            canvasView ? "[@media(min-width:768px)_and_(min-height:501px)]:pt-3" : "mx-auto w-full max-w-7xl"
          }`}
        >
          {view === "overview" ? (
            <div className="mx-auto max-w-4xl space-y-6 sm:space-y-8">
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-8">
                <h2 className="mb-4 border-b border-slate-800 pb-3 text-xl font-bold text-white sm:mb-6 sm:pb-4 sm:text-2xl">
                  Story metadata
                </h2>
                <div className="grid gap-6 md:grid-cols-2">
                  <Field label="Title">
                    <span className="text-base font-medium sm:text-lg">{current.title}</span>
                  </Field>
                  <Field label="Genre">
                    <span className="text-base font-medium sm:text-lg">{current.genre ?? "—"}</span>
                  </Field>
                  <Field label="Logline" className="md:col-span-2">
                    {current.logline ? (
                      <span className="text-base italic leading-relaxed text-slate-300 sm:text-lg">
                        &ldquo;{current.logline}&rdquo;
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </Field>
                  <Field label="Created">
                    <span className="font-mono text-sm text-slate-400">{current.created_at ?? "—"}</span>
                  </Field>
                  <Field label="Protocol">
                    <span className="font-mono text-sm text-indigo-400">NCP v1.1</span>
                  </Field>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-8">
                <StudioHeading>{narrative.title}</StudioHeading>
                <ul className="space-y-2">
                  {(
                    [
                      ["perspectives", completeness.perspectives],
                      ["players", completeness.players],
                      ["dynamics", completeness.dynamics],
                      ["storypoints", completeness.storypoints],
                      ["storybeats", completeness.storybeats],
                      ["toned beats", completeness.toned_beats],
                      ["moments", completeness.moments],
                    ] as const
                  ).map(([label, value]) => (
                    <Meter key={label} label={label} value={value} />
                  ))}
                </ul>

                {narrative.storytelling.overviews.length > 0 ? (
                  <div className="mt-6 space-y-4">
                    {narrative.storytelling.overviews.map((overview) => (
                      <div
                        key={overview.id}
                        className="rounded-lg border border-slate-800/60 bg-slate-950/50 p-4"
                      >
                        <p className="text-slate-300">{overview.summary ?? overview.id}</p>
                        {overview.storytelling ? (
                          <p className="mt-2 text-sm italic text-slate-400">{overview.storytelling}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {narrative.storytelling.moments.length > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-8">
                  <StudioHeading>
                    Moments <span className="font-mono text-sm text-slate-500">({narrative.storytelling.moments.length})</span>
                  </StudioHeading>
                  <ul className="space-y-3">
                    {narrative.storytelling.moments.map((moment) => (
                      <li key={moment.id} className="rounded-lg border border-slate-800/60 bg-slate-950/50 p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-medium text-slate-200">{moment.summary ?? moment.id}</p>
                          <span className="flex gap-2">
                            {moment.setting ? <Chip>{moment.setting}</Chip> : null}
                            <Chip tone="indigo">
                              {(moment.storybeats ?? []).length} beat
                              {(moment.storybeats ?? []).length === 1 ? "" : "s"}
                            </Chip>
                          </span>
                        </div>
                        {moment.synopsis ? (
                          <p className="mt-2 text-sm leading-relaxed text-slate-400">{moment.synopsis}</p>
                        ) : null}
                        {moment.imperatives ? (
                          <div className="mt-2">
                            <Illustration>{moment.imperatives}</Illustration>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          {view === "graph" ? (
            <div className="flex flex-col gap-4">
              {/* A narrow window with a mouse keeps the sentence; on touch the
                  stepper takes this row, and a desk reads it from the canvas's
                  own toolbar. */}
              <p
                className={`font-mono text-[11px] text-slate-500 sm:text-xs ${coarse ? "hidden" : "block"} [@media(min-width:768px)_and_(min-height:501px)]:hidden`}
              >
                {beats.length} beats along one line — drag to pan, click a beat to open it
              </p>
              <div className="relative">
                <CanvasToolbar label="Line controls">
                  {/* Compact is for seeing the shape of a long story at a desk;
                      on touch the line keeps its cards. */}
                  {!coarse ? (
                    <span className="flex overflow-hidden rounded border border-slate-800">
                      {(["cards", "compact"] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setDensity(option)}
                          aria-pressed={showCards === (option === "cards")}
                          className={`h-7 px-2.5 font-mono text-xs transition-colors ${
                            showCards === (option === "cards")
                              ? "bg-indigo-500/20 text-indigo-300"
                              : "text-slate-500 hover:text-slate-300"
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </span>
                  ) : null}
                  <ToolbarDisclosure label="About the line" trigger={<Info className="h-4 w-4" aria-hidden="true" />} className="text-slate-400">
                    <p className="text-xs leading-relaxed text-slate-300">
                      {beats.length} beats along one line.{" "}
                      {coarse ? "Swipe along it, tap a card to read the beat." : "Drag to pan, click a beat to open it."}
                    </p>
                  </ToolbarDisclosure>
                  <MotionToggle motion={motion} reduced={reducedMotion} onToggle={toggleMotion} />
                </CanvasToolbar>
                <div className="-mx-4 overflow-hidden border-y border-slate-800 bg-slate-950 sm:mx-0 sm:rounded-xl sm:border">
                  <StoryGraph
                    narrative={narrative}
                    focusedBeatId={focusedBeatId}
                    centerBeatId={lineBeat?.id ?? null}
                    cards={(showCards || coarse) && !short}
                    options={short ? SHORT_GRAPH : coarse ? PHONE_GRAPH : showCards ? DESK_CARDS : DESK_COMPACT}
                    snap={coarse}
                    onCenteredBeatChange={setPosition}
                    onBeatClick={(beatId) => {
                      goToBeat(beatId)
                      changeView("storybeats")
                    }}
                    className="text-slate-400"
                  />
                </div>
              </div>

              {/* One beat at a time, with targets a thumb can hit, and a way
                  from the line into the beat's full telling. */}
              {lineBeat ? (
                <div
                  className={`flex items-stretch gap-2 ${coarse ? "order-first" : ""} ${
                    short ? "hidden" : ""
                  }`}
                >
                  <StudioButton
                    aria-label="Previous beat"
                    disabled={lineIndex === 0}
                    onClick={() => {
                      const previous = beats[lineIndex - 1]
                      if (previous) goToBeat(previous.id)
                    }}
                    className="flex items-center"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </StudioButton>
                  <button
                    type="button"
                    onClick={() => {
                      goToBeat(lineBeat.id)
                      changeView("storybeats")
                    }}
                    className="min-h-10 min-w-0 flex-1 rounded border border-slate-800 bg-slate-900 px-3 py-1.5 text-left transition-colors hover:border-indigo-500/50"
                  >
                    <span className="block font-mono text-[10px] uppercase tracking-widest text-slate-500">
                      {lineBeat.appreciation} {lineBeat.sequence} · read it
                    </span>
                    <span className="block truncate text-sm text-slate-200">
                      {lineBeat.summary ?? (lineBeat.custom_narrative_function ?? lineBeat.narrative_function).replace(/_/g, " ")}
                    </span>
                  </button>
                  <StudioButton
                    aria-label="Next beat"
                    disabled={lineIndex >= beats.length - 1}
                    onClick={() => {
                      const next = beats[lineIndex + 1]
                      if (next) goToBeat(next.id)
                    }}
                    className="flex items-center"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </StudioButton>
                </div>
              ) : null}

              <ToneLegend />
            </div>
          ) : null}

          {/* The same beats, placed rather than ordered. Every mark is the one
              the line draws — only position differs — so nothing here is a
              second renderer. `onCenteredBeatChange` is deliberately not passed:
              every anchor in a column shares one x, so the studio's centre
              search resolves the whole column to its topmost beat. */}
          {view === "belt" && belt ? (
            <div className="flex flex-col gap-4">
              {/* A phone reads the field's size and state above it; a desk
                  reads them from the toolbar in the canvas's empty corner. */}
              <div className="flex flex-wrap items-baseline justify-between gap-3 [@media(min-width:768px)_and_(min-height:501px)]:hidden">
                <p className="font-mono text-[11px] text-slate-500 sm:text-xs">
                  {belt.projected.anchors.length} anchors on a {belt.projected.notation.rows} × {belt.projected.notation.columns} field
                  {coarse ? " — tap a beat to read it" : " — drag to pan, click a beat to open it"}
                </p>
                {unwoven ? (
                  <span className="rounded border border-amber-500/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-amber-400">
                    unwoven
                  </span>
                ) : null}
              </div>

              <div className="relative">
                <CanvasToolbar label="Belt controls">
                  <span
                    className="px-1.5 font-mono text-xs text-slate-400"
                    title={`${belt.projected.anchors.length} anchors on a ${belt.projected.notation.rows} × ${belt.projected.notation.columns} field`}
                  >
                    {belt.projected.notation.rows} × {belt.projected.notation.columns}
                  </span>
                  <ToolbarDisclosure
                    label={unwoven ? "Unwoven: what that means" : `Notes ${belt.crossing.notes.length}: what did not carry across`}
                    trigger={
                      <>
                        {unwoven ? "unwoven" : `notes ${belt.crossing.notes.length}`}
                        <Info className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    }
                    className={unwoven ? "border border-amber-500/40 text-amber-400" : "text-slate-400"}
                  >
                    <div className="space-y-3 text-xs leading-relaxed">
                      <p className="text-slate-300">
                        {belt.projected.anchors.length} anchors on a {belt.projected.notation.rows} ×{" "}
                        {belt.projected.notation.columns} field.{" "}
                        {coarse ? "Tap a beat to read it." : "Drag to pan, arrow keys scroll, click a beat to open it."}
                      </p>
                      {unwoven ? <p className="text-slate-300">{unwovenNote}</p> : null}
                      {crossingNotes}
                    </div>
                  </ToolbarDisclosure>
                  <MotionToggle motion={motion} reduced={reducedMotion} onToggle={toggleMotion} />
                </CanvasToolbar>
                <div className="-mx-4 overflow-hidden border-y border-slate-800 bg-slate-950 sm:mx-0 sm:rounded-xl sm:border">
                  <StoryGraph
                    narrative={narrative}
                    layout={belt.layout}
                    focusedBeatId={focusedBeatId}
                    cards={false}
                    spine={false}
                    windowed={false}
                    regionLabel={`Belt: ${belt.projected.anchors.length} anchors on a ${belt.projected.notation.rows} by ${belt.projected.notation.columns} field. Drag to pan, arrow keys to scroll.`}
                    onBeatClick={(beatId) => {
                      goToBeat(beatId)
                      changeView("storybeats")
                    }}
                    className="text-slate-400"
                  />
                </div>
              </div>

              {unwoven ? (
                <p className="text-[11px] leading-relaxed text-slate-500 [@media(min-width:768px)_and_(min-height:501px)]:hidden">
                  {unwovenNote}
                </p>
              ) : null}

              <details className="rounded border border-slate-800 bg-slate-900/50 [@media(min-width:768px)_and_(min-height:501px)]:hidden">
                <summary className="min-h-9 cursor-pointer px-3 py-2 font-mono text-[11px] uppercase tracking-widest text-slate-400">
                  what did not carry across ({belt.crossing.notes.length})
                </summary>
                <div className="border-t border-slate-800 px-3 py-3">{crossingList(false)}</div>
              </details>

              <ToneLegend />
            </div>
          ) : null}

          {view === "storybeats" ? (
            <BeatsPanel
              narrative={narrative}
              focusedBeatId={focusedBeatId}
              editable={editable}
              onFocus={goToBeat}
              onReadingBeatChange={setPosition}
              onEdit={editBeat}
              onAdd={addBeat}
              onRemove={(beatId) => setCurrent((story) => removeStorybeat(story, narrativeId, beatId))}
              onMove={moveBeat}
              motion={motion}
            />
          ) : null}

          {(["perspectives", "players", "dynamics", "storypoints"] as const).includes(view as never) ? (
            <ElementsPanel
              narrative={narrative}
              collection={view as "perspectives" | "players" | "dynamics" | "storypoints"}
              editable={editable}
              onUpsertPerspective={(perspective: Perspective) =>
                setCurrent((story) => upsertPerspective(story, narrativeId, perspective))
              }
              onUpsertPlayer={(player: Player) => setCurrent((story) => upsertPlayer(story, narrativeId, player))}
              onUpsertStorypoint={(storypoint: Storypoint) =>
                setCurrent((story) => upsertStorypoint(story, narrativeId, storypoint))
              }
              onUpsertDynamic={(dynamic: Dynamic) =>
                setCurrent((story) => upsertDynamicSafe(story, narrativeId, dynamic))
              }
              onRemove={(collection, id) => setCurrent((story) => removeElement(story, narrativeId, collection, id))}
              onAdd={(collection) => {
                const id = `${collection.replace(/s$/, "")}-${Date.now().toString(36)}`
                setCurrent((story) => {
                  if (collection === "perspectives") return upsertPerspective(story, narrativeId, { id })
                  if (collection === "players") return upsertPlayer(story, narrativeId, { id, name: "", role: "" })
                  if (collection === "dynamics") return upsertDynamicSafe(story, narrativeId, { id })
                  return upsertStorypoint(story, narrativeId, {
                    id,
                    appreciation: "domain",
                    narrative_function: "universe",
                  })
                })
              }}
            />
          ) : null}

          {view === "validation" ? (
            <ValidationPanel
              validation={validation}
              readNotes={readNotes}
              narrative={narrative}
              onOpenBeat={(beatId) => {
                goToBeat(beatId)
                changeView("storybeats")
              }}
            />
          ) : null}
          {view === "terminology" ? <TerminologyPanel /> : null}
        </div>
      </div>

      {/* A wide screen keeps the chat as a column beside the work, closable
          from the studio row. Narrower screens open it as a sheet, from the
          bottom bar on a phone and from the studio row on a tablet. Closed is
          hidden, not unmounted, so the transcript keeps its place. Its height
          is the screen less the portal bar, or the whole screen in focus mode
          (layout.tsx), so the ask box is on screen without scrolling. */}
      <aside
        id="ncp-chat"
        aria-label="Reading positions"
        className={chatOpen ? "hidden bg-slate-950 lg:block lg:w-96 lg:shrink-0 lg:border-l lg:border-slate-800" : "hidden"}
      >
        <div className="ncp-chat-column">
          <AgentPanel conversation={conversation} onOpenElement={openElement} tier={tier} motion={motion} />
        </div>
      </aside>

      {shortcutsOpen && !shortcutsAnchored ? shortcutsPanel : null}

      {/* A phone's views live under the thumb. Three are direct; "more" opens
          the rest with what each holds, and names the one you are on. */}
      <nav
        aria-label="Studio views"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md [@media(min-width:768px)_and_(min-height:501px)]:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5">
          {PRIMARY.map((candidate) => (
            <BottomTab
              key={candidate}
              icon={VIEW_META[candidate].icon}
              label={candidate === "storybeats" ? "beats" : candidate}
              active={view === candidate && sheet === null}
              count={counts[candidate]}
              onClick={() => changeView(candidate)}
            />
          ))}
          <BottomTab
            icon={MessagesSquare}
            label="ask"
            active={sheet === "ask"}
            onClick={() => setSheet("ask")}
          />
          <BottomTab
            icon={inMore ? VIEW_META[view].icon : LayoutGrid}
            label={inMore ? view : "more"}
            active={sheet === "views" || (inMore && sheet === null)}
            alert={!validation.valid ? validation.errors.length : undefined}
            onClick={() => setSheet("views")}
          />
        </div>
      </nav>

      <StudioSheetStyles />

      {sheet === "views" ? (
        <StudioSheet label="the story's views" onClose={() => setSheet(null)}>
          <div className="px-4 pb-4">
            <p className="mb-3 truncate text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {current.title}
            </p>
            <ul className="grid grid-cols-2 gap-2">
              {VIEWS.map((candidate) => {
                const Icon = VIEW_META[candidate].icon
                const active = view === candidate
                return (
                  <li key={candidate}>
                    <button
                      type="button"
                      onClick={() => changeView(candidate)}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-full min-h-[5.5rem] w-full flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? "border-indigo-500 bg-indigo-500/10"
                          : "border-slate-800 bg-slate-900 active:border-indigo-500/50"
                      }`}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-medium text-slate-100">
                          <Icon className={`h-4 w-4 ${active ? "text-indigo-300" : "text-slate-500"}`} aria-hidden="true" />
                          {candidate}
                        </span>
                        {candidate === "validation" && !validation.valid ? (
                          <span className="font-mono text-xs text-rose-400">{validation.errors.length}</span>
                        ) : counts[candidate] !== undefined ? (
                          <span className="font-mono text-xs text-slate-500">{counts[candidate]}</span>
                        ) : null}
                      </span>
                      <span className="text-[11px] leading-snug text-slate-500">{VIEW_META[candidate].blurb}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <p className="min-w-0 font-mono text-[11px] text-slate-500">{storeLabel}</p>
              <CredentialPanel tier={tier} signedInAs={signedInAs} />
            </div>
            {/* The rings turn on the phone's graph and belt too. */}
            <Switch
              checked={motion}
              disabled={reducedMotion}
              onChange={toggleMotion}
              className="mt-3 min-h-11 border-t border-slate-800 pt-3 text-sm text-slate-300"
            >
              <span>
                Ring animation
                {reducedMotion ? (
                  <span className="block text-[11px] text-slate-400">Your system asks for reduced motion</span>
                ) : null}
              </span>
            </Switch>
          </div>
        </StudioSheet>
      ) : null}

      {sheet === "ask" ? (
        <StudioSheet label="the reading positions" tall onClose={() => setSheet(null)}>
          <AgentPanel
            conversation={conversation}
            onOpenElement={openElement}
            tier={tier}
            motion={motion}
            onClose={() => setSheet(null)}
          />
        </StudioSheet>
      ) : null}
    </div>
  )
}

function BottomTab({
  icon: Icon,
  label,
  active,
  count,
  alert,
  onClick,
}: {
  icon: LucideIcon
  label: string
  active: boolean
  count?: number
  alert?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 pb-1.5 pt-2 transition-colors ${
        active ? "text-indigo-300" : "text-slate-500 active:text-slate-300"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-4 top-0 h-0.5 rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-opacity ${
          active ? "opacity-100" : "opacity-0"
        }`}
      />
      <span className="relative">
        <Icon className="h-5 w-5" aria-hidden="true" />
        {alert ? (
          <span className="absolute -right-2.5 -top-1.5 rounded-full bg-rose-500 px-1 font-mono text-[9px] leading-[14px] text-white">
            {alert}
          </span>
        ) : null}
      </span>
      <span className="max-w-full truncate text-[10px] font-medium">
        {label}
        {count !== undefined ? <span className="ml-1 font-mono text-slate-600">{count}</span> : null}
      </span>
    </button>
  )
}

/** What the rings mean: open beside the line on a wide screen, one tap away on a phone. */
function ToneLegend() {
  const axes = (["abstraction", "spatial", "temporal"] as const).map((axis) => {
    const entries = TONE_LEGEND.filter((entry) => entry.axis === axis)
    const ring = entries[0]?.ring
    return { axis, entries, where: ring === 1 ? "centre" : ring === 2 ? "middle ring" : "outer ring" }
  })
  const grid = (
    <div className="grid gap-3 sm:grid-cols-3">
      {axes.map(({ axis, entries, where }) => (
        <div key={axis} className="rounded-xl border border-slate-800 bg-slate-900 p-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            {axis} · {where}
          </p>
          <ul className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-1">
            {entries.map((entry) => (
              <li key={entry.value} className="flex items-center gap-2 text-sm text-slate-300">
                <span
                  className="inline-block h-3 w-3 shrink-0 rounded-full border border-slate-700"
                  style={{ background: entry.color }}
                />
                {entry.value}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
  const note = (
    <p className="text-xs text-slate-500">
      Each beat is three rings: the filled centre is its abstraction, the middle ring its spatial tone, the outer
      ring its temporal tone. A grey ring means that axis is unset.
    </p>
  )
  return (
    <>
      <div className="hidden space-y-3 [@media(min-width:768px)_and_(min-height:501px)]:block">
        {grid}
        {note}
      </div>
      <details className="group rounded-xl border border-slate-800 bg-slate-900/60 [@media(min-width:768px)_and_(min-height:501px)]:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm text-slate-300">
          What the colours mean
          <ChevronRight className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <div className="space-y-3 px-3 pb-3">
          {grid}
          {note}
        </div>
      </details>
    </>
  )
}
