/**
 * The terminal browser's screen. It draws the panes and routes keys; every
 * read goes through `data.ts` and `attention.ts`, every operation through the
 * action registry, every printed string through `text.ts`.
 *
 * State lives in one ref and is read from there, so keys that arrive together
 * (fast typing, a paste, ssh) each act on the state the previous one left, not
 * on the last render (jgwill/Miadi#706 UI review, F5 and F13).
 *
 * Keys are plain letters, arrows, Tab, Enter and Esc. No Ctrl or Meta chord is
 * taken, so tmux (C-b) and herdr (prefix+…) keep all of theirs.
 */

import React, { useEffect, useMemo, useReducer, useRef } from "react"
import stringWidth from "string-width"
import { Box, Text, useApp, useInput, usePaste, useWindowSize, type Key } from "ink"
import { MAX_FILES, type SearchResult } from "@miadi/episode-vessel"
import {
  DEFAULT_ACTIONS,
  actionFor,
  newSessionForm,
  openNewSession,
  refreshShown,
  enterCeremony,
  enterCircle,
  type ActionContext,
  type ChronicleAction,
  type Overlay,
  type OverlayHost,
  type View,
} from "./actions.js"
import { applyCandidate, sharedStart } from "./draft.js"
import { REQUEST_WORDS, askImplication, freshIds, loadShown, relationsOf, shownLine } from "./shown.js"
import { ApiError, PERSON_TOKEN_ENV, TOKEN_ENV, answerAttention, connectApi, holds, type MiadiApi, type Reader } from "./api.js"
import {
  BOARD_LABELS,
  ROOM_LABELS,
  answeredMessage,
  checkAnswer,
  filterBoard,
  loadBoard,
  loadEpisodePanel,
  panelView,
  readOnlyLabel,
  type BoardItem,
} from "./attention.js"
import {
  CEREMONY_TYPES,
  DIARY_PHASES,
  DIRECTIONS,
  ENTRY_TYPES,
  PHASE_LABELS,
  ceremonyHeadline,
  ceremonyLines,
  circleEntries,
  closeCeremony,
  mayWitness,
  openCeremony,
  readCeremony,
  readCircle,
  scrollTo,
  speak,
  splitLearnings,
  typeLabel,
  whenOf,
  witness,
  writeDiary,
  type CeremonyView,
  type Tone,
} from "./circles.js"
import { ISSUE_REF, weaveInquiry, wovenMessage, previewLines, readInquiries, type ShelfItem } from "./inquiries.js"
import { companionLines, companionPlan, planActs, ranMessage, runCompanion } from "./tide.js"
import { HOLDING_MARK, artefactDoors, holdingsSummary, type Holding } from "./holdings.js"
import { agentDigest, agentOf, hooksCommand, latestTime, liveAgents, type AgentDigest, type LiveAgent } from "./agents.js"
import { readForge, type ForgeState } from "./forge.js"
import { padTo, pageReply, replyLayout, revealDraft, revealPart, shownScroll, type PendingNote, type ReplyLayout } from "./reply.js"
import {
  alive,
  clearResume,
  dropNote,
  earlierWithNotes,
  findReply,
  loadPlace,
  noteResume,
  readNotes,
  rememberReply,
  resumeCommand,
  saveNote,
  savePlace,
  thisInstance,
  type Instance,
  type UnsentNote,
} from "./resume.js"
import { MARK_PERMISSIONS, REACTIONS, SUBMIT_ON_DELIVER_ENV, addMark, deliverMarks, deliveryMessage, fetchReply, postPresence, presenceLabel, previewDelivery, reactionOf, readMarks, readPresence, sameMachine, submitOnDeliver } from "./marks.js"
import {
  attachHere,
  closePane,
  focusPane,
  idleFor,
  insideTmux,
  listSessions,
  openBeside,
  markWindow,
  labelSplit,
  unmarkSplit,
  returnKey,
  keyLabel,
  bindReturnKey,
  unbindReturnKey,
  type SplitMark,
  orderSessions,
  paneAlive,
  tmuxEnv,
  type SessionRow,
  type TmuxSession,
} from "./sessions.js"
import { findTextReferences, type Destination } from "@miadi/inquiry-weave"
import {
  VISITOR,
  episodeDoors,
  loadRemoteChronicle,
  episodeOfReference,
  referenceDoors,
  wheelDoors,
  loadChronicle,
  loadDetail,
  loadText,
  openUrl,
  qrLines,
  search,
  visibleRows,
  type Access,
  type Chronicle,
  type EpisodeDetail,
} from "./data.js"
import {
  ageOf,
  clamp,
  fileView,
  filterRows,
  formatDate,
  screenLineOf,
  windowOf,
  wrapSegments,
  type EpisodeRow,
  type FileView,
  type Segment,
} from "./model.js"
import { clean, cleanLine, link } from "./text.js"

export interface AppProps {
  root: string
  /** Start with this title filter. */
  query?: string
  /** Start in full-text mode with this query. */
  search?: string
  /** Start on this episode (number, epNNN or folder name). */
  episode?: string
  /** Start on the chronicle's attention board. */
  attention?: boolean
  /** Open on a new session: the teams, or the form of the team named (`mct new`, `--new [team]`). */
  newSession?: boolean | string
  /** Operations beyond the built-in ones. */
  actions?: readonly ChronicleAction[]
  /** The Miadi app to act through. Default: the local app, then the tailnet one. */
  url?: string
  /** Environment keys `--env` loaded: an opener never inherits them. */
  withheld?: readonly string[]
  /**
   * Keep where this browser is and the notes it has not sent, in `dir`
   * (src/resume.ts), and note on its tmux pane how to come back. `resume`
   * opens the place kept for this pane. Absent, nothing is kept: bin.tsx
   * passes it, a test that renders the App does not.
   */
  state?: { dir: string; argv: readonly string[]; resume?: boolean }
}

/** One tmux session shown on the right of the browser. */
interface BesideSlot {
  session: string
  paneId: string
  episode?: string
  info?: TmuxSession
}

/** How many sessions the right side holds, one above the other. */
export const MAX_BESIDE = 2

interface OpenFile {
  name: string
  path: string
  view: FileView
  scroll: number
  refSel: number
  from: View
  empty: boolean
}

interface Place {
  view: View
  open: OpenFile | null
  listSel: number
  fileSel: number
  query: string
  searchMode: "title" | "full"
}

interface UiState {
  chronicle: Chronicle | null
  loadError: string | null
  query: string
  inputMode: boolean
  searchMode: "title" | "full"
  view: View
  listSel: number
  fileSel: number
  hits: SearchResult | null
  hitSel: number
  searching: boolean
  open: OpenFile | null
  overlays: Array<{ id: number; overlay: Overlay }>
  status: string
  api: MiadiApi | null
  reader: Reader | null
  access: Access
  mayAnswer: boolean
  mayMint: boolean
  /** The fire in the forge (#747), when the app answered. */
  forge?: ForgeState | null
  /** The drafts shown to this reader (`w`): where the next ask starts, and which changed since the window was open. */
  shown?: { cursor?: string; fresh: Set<string> } | null
  /** The episode a lineage edge starts from, once `L` marked it. */
  relateFrom?: string
  board: BoardItem[] | null
  boardSel: number
  /** Where Esc returns after a reference took the reader elsewhere. */
  history: Place[]
  /** A tmux session open in a split beside the browser. */
  beside?: {
    /** The sessions on the right, top first. */
    slots: BesideSlot[]
    /** The window's border as it was before the splits were marked. */
    mark?: SplitMark
    /** The key bound to come back from a split, when it could be. */
    returnKey?: string
    /** The slot `F` focused last. */
    focus: number
  }
  pendingEpisode?: string
}

const DIRECTION_MARK: Record<string, string> = { east: "E", south: "S", west: "W", north: "N" }
const DIRECTION_COLOR: Record<string, string> = { east: "yellow", south: "red", west: "blue", north: "white" }

function Segments({ segments, selectedRef }: { segments: Segment[]; selectedRef: number }) {
  return (
    <Text wrap="truncate-end">
      {segments.map((segment, index) => {
        if (segment.style === "ref") {
          const selected = segment.ref === selectedRef
          return (
            <Text key={index} color="cyan" inverse={selected} bold={selected}>
              {segment.text}
            </Text>
          )
        }
        if (segment.style === "heading") return <Text key={index} bold color="yellow">{segment.text}</Text>
        if (segment.style === "code") return <Text key={index} color="gray">{segment.text}</Text>
        if (segment.style === "quote") return <Text key={index} italic>{segment.text}</Text>
        return <Text key={index}>{segment.text}</Text>
      })}
    </Text>
  )
}

/** Rows an episode argument names: the folder name, a number (all folders with it), or a slug fragment. */
function matchRows(rows: readonly EpisodeRow[], ref: string): number[] {
  const wanted = ref.trim().toLowerCase()
  const exact = rows.findIndex((row) => row.name.toLowerCase() === wanted)
  if (exact !== -1) return [exact]
  const number = Number(wanted.replace(/^ep/, ""))
  if (Number.isInteger(number)) {
    const byNumber = rows.flatMap((row, index) => (row.number === number ? [index] : []))
    if (byNumber.length) return byNumber
  }
  const bySlug = rows.findIndex((row) => row.name.toLowerCase().includes(wanted))
  return bySlug === -1 ? [] : [bySlug]
}

/** A path cut in the middle, keeping its file name. */
function middle(text: string, width: number): string {
  if (text.length <= width) return text
  const keep = Math.max(4, width - 1)
  const tail = Math.ceil(keep * 0.6)
  return `${text.slice(0, keep - tail)}…${text.slice(text.length - tail)}`
}

const PLAIN_KEY: Key = {
  upArrow: false,
  downArrow: false,
  leftArrow: false,
  rightArrow: false,
  pageDown: false,
  pageUp: false,
  home: false,
  end: false,
  return: false,
  escape: false,
  ctrl: false,
  shift: false,
  tab: false,
  backspace: false,
  delete: false,
  meta: false,
  super: false,
  hyper: false,
  capsLock: false,
  numLock: false,
} as Key

export function App(props: AppProps) {
  const { root, actions: extra = [], url, withheld = [] } = props
  const { exit, suspendTerminal } = useApp()
  const { columns, rows } = useWindowSize()
  const [, render] = useReducer((n: number) => n + 1, 0)
  const ui = useRef<UiState>({
    chronicle: null,
    loadError: null,
    query: props.search ?? props.query ?? "",
    inputMode: false,
    searchMode: props.search ? "full" : "title",
    view: props.attention ? "attention" : props.search ? "hits" : "list",
    listSel: 0,
    fileSel: 0,
    hits: null,
    hitSel: 0,
    searching: false,
    open: null,
    overlays: [],
    status: "",
    api: null,
    reader: null,
    access: VISITOR,
    mayAnswer: false,
    mayMint: false,
    board: null,
    boardSel: 0,
    history: [],
    pendingEpisode: props.episode,
  })
  const details = useRef(new Map<string, EpisodeDetail>())
  const overlaySeq = useRef(0)
  /** Where this browser runs, once known; its place and notes are kept under its key. */
  const instanceRef = useRef<Instance | null>(null)
  const placeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const savedPlace = useRef("")
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** The presence last told to the app, and the pending one while typing. */
  const presenceSent = useRef("")
  const presenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** A --resume is applied in two steps: the list once the chronicle is read, the marks once the reader is known. */
  const resumed = useRef({ list: !props.state?.resume, marks: !props.state?.resume })
  /** The app has answered (or not) and, with a token, who the reader is: a resumed marks window waits for both. */
  const settled = useRef({ api: false, reader: false })
  const searchTurn = useRef(0)
  const searchTimer = useRef<NodeJS.Timeout | null>(null)
  const searchAbort = useRef<AbortController | null>(null)
  const actions = useMemo(() => [...DEFAULT_ACTIONS, ...extra], [extra])

  /** Change state; a new view or episode clears a stale status line (UI review, F22). */
  const set = (patch: Partial<UiState>) => {
    const before = ui.current
    const next = { ...before, ...patch }
    if (patch.status === undefined && (next.view !== before.view || next.listSel !== before.listSel || next.open !== before.open)) next.status = ""
    ui.current = next
    render()
  }

  // ── derived state, always from the ref ───────────────────────────────────
  const derive = () => {
    const s = ui.current
    const visible = s.chronicle ? visibleRows(s.chronicle.rows, s.access) : []
    const visibleNames = new Set(visible.map((row) => row.name))
    const filtered = s.searchMode === "title" ? filterRows(visible, s.query) : visible
    const board = filterBoard((s.board ?? []).filter((item) => visibleNames.has(item.episode)), s.view === "attention" ? s.query : "")
    const boardItem = board[clamp(s.boardSel, board.length)]
    const rowByName = (name: string) => visible.find((row) => row.name === name)
    const hit = s.view === "hits" || s.open?.from === "hits" ? s.hits?.hits[s.hitSel] : undefined
    const currentRow: EpisodeRow | undefined =
      s.view === "file" && s.open
        ? rowByName(s.open.name)
        : s.view === "hits"
          ? hit && rowByName(hit.episodePath)
          : s.view === "attention"
            ? boardItem && rowByName(boardItem.episode)
            : filtered[clamp(s.listSel, filtered.length)]
    let detail: EpisodeDetail | null = null
    if (s.chronicle && currentRow && s.view !== "attention") {
      const key = `${s.access.mayWrite}:${currentRow.name}`
      detail = details.current.get(key) ?? null
      if (!detail) {
        detail = loadDetail(s.chronicle.root, currentRow.name, s.access)
        details.current.set(key, detail)
      }
    }
    const files = detail?.files ?? []
    const openCount = (s.board ?? []).filter((item) => visibleNames.has(item.episode)).length
    return { s, visible, filtered, board, boardItem, rowByName, hit, currentRow, detail, files, openCount }
  }

  const compact = columns < 90
  const bodyHeight = Math.max(3, rows - 4)

  // ── loading: the chronicle, the board, the app ───────────────────────────
  const resolvePending = () => {
    const { s, filtered } = derive()
    if (!s.pendingEpisode || !s.chronicle) return
    const matches = matchRows(filtered, s.pendingEpisode)
    if (matches.length === 0) {
      // Not under the filter: look without it (UI review, F12).
      const all = visibleRows(s.chronicle.rows, s.access)
      const unfiltered = matchRows(all, s.pendingEpisode)
      if (unfiltered.length === 0) {
        if (s.api === null || s.access.signedIn) set({ status: `No episode you can see matches ${cleanLine(s.pendingEpisode)}.`, pendingEpisode: undefined })
        return
      }
      set({ query: "", searchMode: "title" })
      return resolvePending()
    }
    const names = matches.map((index) => filtered[index]!.number ?? filtered[index]!.name)
    set({
      listSel: matches[0]!,
      fileSel: 0,
      view: "files",
      pendingEpisode: undefined,
      status: matches.length > 1 ? `${cleanLine(s.pendingEpisode)} names ${matches.length} folders; showing the first of ${names.join(", ")}.` : "",
    })
  }

  useEffect(() => {
    const loaded = (chronicle: Chronicle) => {
      set({ chronicle })
      resolvePending()
      loadBoard(chronicle.root).then(
        (board) => set({ board }),
        () => set({ board: [] }),
      )
    }
    const failed = (error: Error) => set({ loadError: error.message })
    // No chronicle on this host: the episodes come from the app, once it answers a token (S4).
    if (root) loadChronicle(root).then(loaded, failed)
    let live = true
    connectApi(url)
      .then(async ({ api, warning }) => {
        if (!live) return
        settled.current.api = true
        set({ api, status: warning ? cleanLine(warning) : ui.current.status })
        if (!root) {
          if (api?.signed) loadRemoteChronicle(api).then(loaded, (error: Error) => failed(new Error(`No chronicle on this host, and ${api.base} did not list its episodes: ${error.message}`)))
          else failed(new Error("No chronicle on this host, and no app with a token to read one from: pass --root <dir>, or --url with a person token (--env <file>)."))
        }
        if (!api?.signed) {
          settled.current.reader = true
          return set({})
        }
        try {
          const reader = await api.me()
          const [mayAnswer, mayMint] = await Promise.all([api.mayAnswer(), api.mayMint()])
          if (!live) return
          // Signing in can show more episodes (community ones), so the selection is kept by name, not by row.
          const before = derive()
          const keep = before.s.view === "attention" ? undefined : before.currentRow?.name
          const keepItem = before.boardItem
          details.current.clear()
          set({ reader, mayAnswer, mayMint, access: { signedIn: Boolean(reader), mayWrite: mayAnswer } })
          const after = derive()
          const listSel = keep ? after.filtered.findIndex((row) => row.name === keep) : -1
          const boardSel = keepItem ? after.board.findIndex((item) => item.episode === keepItem.episode && item.id === keepItem.id) : -1
          if (listSel !== -1 || boardSel !== -1) {
            set({ ...(listSel !== -1 ? { listSel } : {}), ...(boardSel !== -1 ? { boardSel } : {}), status: ui.current.status })
          }
          resolvePending()
        } catch (error) {
          if (live) set({ status: cleanLine(`The token was refused by ${api.base}: ${(error as Error).message}`) })
        }
        settled.current.reader = true
        if (live) set({})
      })
      .catch(() => {
        settled.current.api = true
        settled.current.reader = true
        if (!root) failed(new Error(`No chronicle on this host, and the app${url ? ` at ${url}` : ""} did not answer.`))
      })
    return () => {
      live = false
    }
  }, [root, url])

  // The fire in the forge: asked once the app answers, then every thirty seconds.
  useEffect(() => {
    void refreshForge()
    const timer = setInterval(() => void refreshForge(), 30_000)
    return () => clearInterval(timer)
  }, [ui.current.api, ui.current.reader])

  // The drafts shown to this reader: asked once the app answers, then every thirty seconds, only with a token.
  useEffect(() => {
    void refreshShownCount()
    const timer = setInterval(() => void refreshShownCount(), 30_000)
    return () => clearInterval(timer)
  }, [ui.current.api, ui.current.reader])

  /** Ask what changed among the drafts shown to me; the Drafts window, when open, reads it again instead of counting. */
  async function refreshShownCount(): Promise<void> {
    const api = ui.current.api
    if (!api?.signed || ui.current.shown === null) return
    const before = ui.current.shown ?? { fresh: new Set<string>() }
    try {
      const answer = await loadShown(api, before.cursor)
      const top = ui.current.overlays[ui.current.overlays.length - 1]
      if (top?.overlay.type === "drafts") {
        if (answer.drafts.length) void refreshShown({ api, replace: replaceOverlay }, top.id, top.overlay.selected)
        return set({ shown: { cursor: answer.cursor, fresh: new Set() }, status: ui.current.status })
      }
      set({ shown: { cursor: answer.cursor, fresh: freshIds(before.fresh, answer) }, status: ui.current.status })
    } catch (error) {
      // An app without the route, or a token that names no person: nothing to count, and nothing asked again.
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) set({ shown: null, status: ui.current.status })
    }
  }

  // ── full-text search: debounced, cancelled when superseded ───────────────
  const scheduleSearch = () => {
    const turn = ++searchTurn.current
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchAbort.current?.abort()
    const s = ui.current
    if (!s.chronicle || s.searchMode !== "full" || s.query.trim().length < 2) {
      if (s.searching) set({ searching: false })
      return
    }
    searchTimer.current = setTimeout(() => {
      const controller = new AbortController()
      searchAbort.current = controller
      set({ searching: true })
      const now = ui.current
      search(now.chronicle!.root, now.query.trim(), now.chronicle!.rows, now.access, controller.signal).then(
        (result) => {
          if (turn !== searchTurn.current || ui.current.searchMode !== "full") return
          const view = ui.current.view === "file" || ui.current.view === "attention" ? ui.current.view : "hits"
          set({ hits: result, hitSel: 0, searching: false, view })
        },
        (error: Error) => {
          if (turn !== searchTurn.current || error.name === "AbortError") return
          set({ searching: false, status: cleanLine(error.message) })
        },
      )
    }, 250)
  }
  useEffect(() => {
    if (props.search) scheduleSearch()
  }, [ui.current.chronicle])

  // ── overlays: a stack, with ids so a late result never lands on the wrong one
  const topId = () => ui.current.overlays[ui.current.overlays.length - 1]?.id ?? 0
  const openOverlay = (overlay: Overlay): number => {
    const id = ++overlaySeq.current
    set({ overlays: [...ui.current.overlays, { id, overlay }] })
    return id
  }
  const replaceOverlay = (id: number, overlay: Overlay): boolean => {
    const stack = ui.current.overlays
    if (stack[stack.length - 1]?.id !== id) return false
    set({ overlays: [...stack.slice(0, -1), { id, overlay }] })
    return true
  }
  const updateTop = (overlay: Overlay) => {
    const stack = ui.current.overlays
    const top = stack[stack.length - 1]
    if (top) set({ overlays: [...stack.slice(0, -1), { id: top.id, overlay }] })
  }
  const closeTop = () => set({ overlays: ui.current.overlays.slice(0, -1) })

  const refreshBoard = async () => {
    const chronicle = ui.current.chronicle
    if (!chronicle) return
    set({ board: await loadBoard(chronicle.root) })
  }

  const place = (): Place => {
    const s = ui.current
    return { view: s.view, open: s.open, listSel: s.listSel, fileSel: s.fileSel, query: s.query, searchMode: s.searchMode }
  }

  const jumpTo = (name: string) => {
    const s = ui.current
    const history = [...s.history, place()]
    let { filtered } = derive()
    let index = filtered.findIndex((row) => row.name === name)
    if (index === -1) {
      ui.current = { ...ui.current, query: "", searchMode: "title" }
      filtered = derive().filtered
      index = filtered.findIndex((row) => row.name === name)
    }
    details.current.delete(`${s.access.mayWrite}:${name}`)
    set({ history, listSel: Math.max(0, index), fileSel: 0, open: null, view: "files", overlays: [] })
  }

  const contextFor = (): ActionContext | null => {
    const d = derive()
    const s = d.s
    if (!s.chronicle) return null
    return {
      view: s.view,
      chronicle: s.chronicle,
      rows: d.visible,
      access: s.access,
      episode: d.currentRow,
      file: s.view === "file" ? s.open?.path : s.view === "files" ? d.files[clamp(s.fileSel, d.files.length)]?.relativePath : d.hit?.file,
      reference: s.view === "file" && s.open && s.open.refSel >= 0 ? s.open.view.refs[s.open.refSel] : undefined,
      hit: d.hit,
      open: openOverlay,
      replace: replaceOverlay,
      topId,
      status: (message) => set({ status: cleanLine(message) }),
      jumpTo,
      api: s.api,
      reader: s.reader,
      mayAnswer: s.mayAnswer,
      mayMint: s.mayMint,
      relateFrom: s.relateFrom,
      setRelateFrom: (name) => set({ relateFrom: name }),
      reload: reloadChronicle,
      forge: s.forge,
      refreshForge,
      seenShown: () => set({ shown: ui.current.shown === null ? null : { cursor: ui.current.shown?.cursor, fresh: new Set() } }),
    }
  }

  // `mct new` and `--new`: the workflow is open as soon as there is a chronicle to return to.
  const newSessionOpened = useRef(false)
  useEffect(() => {
    if (!props.newSession || newSessionOpened.current) return
    const context = contextFor()
    if (!context) return
    newSessionOpened.current = true
    void openNewSession(context, typeof props.newSession === "string" ? props.newSession : undefined)
  })

  /** Ask the app whether the fire in the forge is lit, and whether this reader may tend it. */
  async function refreshForge(): Promise<void> {
    const api = ui.current.api
    if (!api) return
    try {
      set({ forge: await readForge(api), status: ui.current.status })
    } catch {
      set({ forge: null, status: ui.current.status })
    }
  }

  /** Read the chronicle again after a write landed in it, keeping the episode in focus. */
  async function reloadChronicle(): Promise<void> {
    const keep = derive().currentRow?.name
    const chronicle = await loadChronicle(root)
    details.current.clear()
    set({ chronicle, status: ui.current.status })
    const index = keep ? derive().filtered.findIndex((row) => row.name === keep) : -1
    if (index !== -1) set({ listSel: index, status: ui.current.status })
  }

  const openFile = (name: string, file: string, from: View, line?: number) => {
    const s = ui.current
    const text = loadText(s.chronicle!.root, name, file, s.access)
    if ("error" in text) return set({ status: cleanLine(text.error) })
    const shaped = fileView(text.content, columns - 2)
    set({
      open: { name, path: file, view: shaped, scroll: line ? Math.max(0, screenLineOf(shaped, line) - 2) : 0, refSel: -1, from, empty: text.content.length === 0 },
      view: "file",
      status: shaped.refs.length ? `${shaped.refs.length} reference(s): Tab moves between them, Enter follows.` : "",
    })
  }

  const move = (delta: number, key: Key) => {
    const d = derive()
    const s = d.s
    const step = key.pageDown || key.pageUp ? Math.max(1, bodyHeight - 1) : 1
    const by = delta * step
    if (s.view === "list") set({ listSel: clamp(s.listSel + by, d.filtered.length) })
    else if (s.view === "files") set({ fileSel: clamp(s.fileSel + by, d.files.length) })
    else if (s.view === "hits") set({ hitSel: clamp(s.hitSel + by, s.hits?.hits.length ?? 0) })
    else if (s.view === "attention") set({ boardSel: clamp(s.boardSel + by, d.board.length) })
    else if (s.view === "file" && s.open)
      set({ open: { ...s.open, scroll: clamp(s.open.scroll + by, Math.max(1, s.open.view.lines.length - bodyHeight + 1)) } })
  }

  const back = () => {
    const s = ui.current
    const last = s.history[s.history.length - 1]
    if (last && s.view === "files") {
      set({ ...last, history: s.history.slice(0, -1) })
      return
    }
    if (s.view === "file" && s.open) set({ view: s.open.from, open: null })
    else if (s.view === "files" || s.view === "hits" || s.view === "attention") set({ view: "list" })
  }

  const showItem = (item: BoardItem) => {
    // The board lists open items without context; the item shows what it cites.
    const chronicle = ui.current.chronicle!
    const id = openOverlay({ type: "item", item })
    loadEpisodePanel(chronicle.root, item.episode).then(
      (panel) => {
        const full = panel.items.find((candidate) => candidate.id === item.id)
        if (full) replaceOverlay(id, { type: "item", item: full })
      },
      () => {},
    )
  }

  const forward = () => {
    const d = derive()
    const s = d.s
    if (s.view === "list" && d.currentRow) {
      details.current.delete(`${s.access.mayWrite}:${d.currentRow.name}`)
      set({ fileSel: 0, view: "files" })
    } else if (s.view === "files" && d.currentRow) {
      const file = d.files[clamp(s.fileSel, d.files.length)]
      if (!file) return
      if (file.kind !== "text") return set({ status: `${cleanLine(file.relativePath)} is ${file.kind}: press o for its doors.` })
      openFile(d.currentRow.name, file.relativePath, "files")
    } else if (s.view === "hits" && d.hit) openFile(d.hit.episodePath, d.hit.file, "hits", d.hit.line)
    else if (s.view === "attention" && d.boardItem) showItem(d.boardItem)
  }

  const answerInput = (item: BoardItem): Overlay => ({
    type: "input",
    title: `Answer · ${cleanLine(item.id)}`,
    hint: cleanLine(item.question),
    value: "",
    submit: async (value) => {
      const checked = checkAnswer(value)
      if (!checked.ok) throw new Error(checked.message)
      const result = await answerAttention(ui.current.api!, item.episode, item.id, checked.answer)
      return answeredMessage(result.result).message
    },
    after: async () => {
      await refreshBoard()
      // The item and the panel under it show the recorded answer.
      const chronicle = ui.current.chronicle!
      const panel = await loadEpisodePanel(chronicle.root, item.episode)
      const stack = ui.current.overlays.map((entry) => {
        const o = entry.overlay
        if (o.type === "item" && o.item.episode === item.episode && o.item.id === item.id) {
          const fresh = panel.items.find((candidate) => candidate.id === item.id)
          return fresh ? { id: entry.id, overlay: { type: "item", item: fresh } as Overlay } : entry
        }
        if (o.type === "panel" && o.episode === item.episode) return { id: entry.id, overlay: { ...o, items: panel.items } as Overlay }
        return entry
      })
      set({ overlays: stack })
    },
  })

  // ── talking circles: the overlays, and the person's acts in them ─────────
  const host: OverlayHost = { open: openOverlay, replace: replaceOverlay }
  const topHandle = () => ui.current.overlays[ui.current.overlays.length - 1]?.id ?? 0
  /** Change overlay `handle` wherever it sits in the stack; a closed one is left alone. */
  const updateById = (handle: number, change: (overlay: Overlay) => Overlay) => {
    const stack = ui.current.overlays
    if (!stack.some((entry) => entry.id === handle)) return
    set({ overlays: stack.map((entry) => (entry.id === handle ? { id: handle, overlay: change(entry.overlay) } : entry)) })
  }
  const episodeLabel = (path: string | undefined) => {
    if (!path) return ""
    const row = derive().rowByName(path)
    return row?.number !== undefined ? `ep ${row.number}` : path
  }

  /**
   * How a ceremony fills the overlay: inside the border, a title, its
   * intention, a line of where it is held, the tabs, the lines, the keys.
   * Shared by the keys and the screen, so a scroll is measured as drawn.
   */
  const ceremonyLayout = (view: CeremonyView, tab: "turns" | "diary") => {
    const inner = Math.max(10, columns - 4)
    const intention = view.intentions.join(" · ")
    const intentLines = intention ? Math.min(compact ? 2 : 3, wrapSegments([{ text: intention, style: "text" }], inner).length) : 0
    const room = Math.max(1, bodyHeight - 2 - (4 + intentLines))
    return { inner, intention, intentLines, room, screen: ceremonyLines(view, tab, inner - 1) }
  }

  const refreshing = useRef(false)
  /** Read the ceremony again. A reader on the newest turn stays on the newest, so new turns come into view. */
  const reloadCeremony = async (handle: number) => {
    const entry = ui.current.overlays.find((candidate) => candidate.id === handle)
    if (!entry || entry.overlay.type !== "ceremony" || !ui.current.api || refreshing.current) return
    refreshing.current = true
    try {
      const view = await readCeremony(ui.current.api, entry.overlay.id)
      updateById(handle, (o) => {
        if (o.type !== "ceremony") return o
        const count = o.tab === "turns" ? (o.view?.turns.length ?? 0) : (o.view?.diary.length ?? 0)
        const following = o.selected < 0 || (o.tab === "turns" && o.selected >= count - 1)
        return { ...o, view, error: undefined, selected: following && o.tab === "turns" ? -1 : o.selected }
      })
    } catch (error) {
      updateById(handle, (o) => (o.type === "ceremony" ? { ...o, error: cleanLine((error as Error).message) } : o))
    } finally {
      refreshing.current = false
    }
  }
  const reloadCircle = async (handle: number) => {
    const entry = ui.current.overlays.find((candidate) => candidate.id === handle)
    if (!entry || entry.overlay.type !== "circle" || !ui.current.api) return
    const view = await readCircle(ui.current.api, entry.overlay.id)
    updateById(handle, (o) => (o.type === "circle" ? { ...o, view, error: undefined } : o))
  }

  // A talking circle is live: the ceremony on top is read again every ten seconds.
  useEffect(() => {
    const timer = setInterval(() => {
      const top = ui.current.overlays[ui.current.overlays.length - 1]
      if (top?.overlay.type === "ceremony" && top.overlay.view) void reloadCeremony(top.id)
    }, 10_000)
    return () => clearInterval(timer)
  }, [])

  const speakInput = (handle: number, view: CeremonyView): Overlay => ({
    type: "input",
    title: `Your turn · ${typeLabel(view.type)}${view.circle ? ` · ${view.circle.name}` : ""}`,
    hint: "Speak. The talking piece is yours. A paste keeps its lines.",
    value: "",
    submit: async (value) => {
      await speak(ui.current.api!, view.id, value.trim())
      return "Spoken in the circle."
    },
    after: () => reloadCeremony(handle),
  })

  const diaryInput = (handle: number, view: CeremonyView): Overlay => ({
    type: "input",
    title: `Diary · ${typeLabel(view.type)}`,
    hint: "In your own voice. One entry is one voice, in one phase.",
    value: "",
    choices: [
      { label: "phase", values: DIARY_PHASES, shown: DIARY_PHASES.map((phase) => PHASE_LABELS[phase] ?? phase), index: 1 },
      { label: "kind", values: ENTRY_TYPES, index: ENTRY_TYPES.indexOf("reflection") },
    ],
    submit: async (value, [phase, entryType]) => {
      await writeDiary(ui.current.api!, view.id, { phase: phase!, entryType: entryType!, content: value.trim() })
      return `Written in the diary (${phase}, ${entryType}).`
    },
    after: () => reloadCeremony(handle),
  })

  const closeInput = (handle: number, view: CeremonyView): Overlay => ({
    type: "input",
    title: `Close the circle · ${typeLabel(view.type)}${view.circle ? ` · ${view.circle.name}` : ""}`,
    hint: "What the circle learned: one per line (a paste keeps its lines) or separated by ' | '. Nothing is fine. Enter closes it; Esc keeps it open.",
    value: "",
    allowEmpty: true,
    submit: async (value) => {
      const result = await closeCeremony(ui.current.api!, view.id, splitLearnings(value))
      return result.already ? "It was already closed." : "The circle is closed."
    },
    after: () => reloadCeremony(handle),
  })

  const openInput = (handle: number, circle: { id: string; name: string; direction?: string; episode?: string }, focus?: string): Overlay => {
    const episodes = [...new Set([focus, circle.episode].filter((path): path is string => Boolean(path))), ""]
    const directions = DIRECTIONS as readonly string[]
    let opened = ""
    return {
      type: "input",
      title: `Open a ceremony · ${circle.name}`,
      hint: "Its intention, in your words. The circle's members are its participants.",
      value: "",
      choices: [
        { label: "kind", values: CEREMONY_TYPES, shown: CEREMONY_TYPES.map(typeLabel), index: 0 },
        { label: "direction", values: DIRECTIONS, index: Math.max(0, directions.indexOf(circle.direction ?? "east")) },
        { label: "episode", values: episodes, shown: episodes.map((path) => (path ? episodeLabel(path) : "none")), index: 0 },
      ],
      submit: async (value, [type, direction, episode]) => {
        const result = await openCeremony(ui.current.api!, circle.id, { type: type!, direction: direction!, intention: value.trim(), ...(episode ? { episode_path: episode } : {}) })
        opened = result.ceremony.id
        return `Opened a ${typeLabel(type)} in ${circle.name}${episode ? `, bound to ${episodeLabel(episode)}` : ""}.`
      },
      after: async () => {
        await reloadCircle(handle)
        if (opened) enterCeremony(host, ui.current.api!, opened)
      },
    }
  }

  const witnessTurn = (handle: number, view: CeremonyView, index: number) => {
    const turn = view.turns[index]
    if (!turn) return
    if (!mayWitness(view, turn)) {
      const why = !view.can.witness
        ? view.closed
          ? "The ceremony is closed."
          : "Your seat does not witness here."
        : turn.speaker === view.me?.id
          ? "You spoke this turn; another witnesses it."
          : "You witnessed this turn."
      return set({ status: why })
    }
    set({ status: `Witnessing ${turn.speakerName}'s turn…` })
    witness(ui.current.api!, view.id, turn.id).then(
      async () => {
        set({ status: `Witnessed ${turn.speakerName}'s turn.` })
        await reloadCeremony(handle)
      },
      (error: Error) => set({ status: cleanLine(error.message) }),
    )
  }

  // ── inquiries and the companion seat: a plan or a dry run, then `y` ───────
  const reloadInquiries = async (handle: number) => {
    const entry = ui.current.overlays.find((candidate) => candidate.id === handle)
    if (!entry || entry.overlay.type !== "inquiries" || !ui.current.api) return
    const view = await readInquiries(ui.current.api, entry.overlay.episode, entry.overlay.query)
    updateById(handle, (o) => (o.type === "inquiries" ? { ...o, view, error: undefined, selected: clamp(o.selected, view.shelf?.items.length ?? 0) } : o))
  }

  const filterInput = (handle: number, episode: string, query: string): Overlay => ({
    type: "input",
    title: "Filter the shelf by name",
    hint: "Enter filters; an empty filter shows the newest.",
    value: query,
    allowEmpty: true,
    submit: async (value) => {
      const q = value.trim()
      const view = await readInquiries(ui.current.api!, episode, q)
      updateById(handle, (o) => (o.type === "inquiries" ? { ...o, view, query: q, selected: 0 } : o))
      return `${view.shelf?.items.length ?? 0} of ${view.shelf?.total ?? 0} on the shelf${q ? ` for “${cleanLine(q)}”` : ""}, newest first.`
    },
  })

  const weaveInput = (handle: number, episode: string, label: string, item: ShelfItem): Overlay => ({
    type: "input",
    title: `Weave ${cleanLine(item.artefact)} into ${label}`,
    hint: "The GitHub issue its inquiry is followed in (optional, owner/repo#number). Enter shows what weaving does; nothing is written yet.",
    value: item.issue ?? "",
    allowEmpty: true,
    submit: async (value) => {
      const issue = value.trim()
      if (issue && !ISSUE_REF.test(issue)) throw new Error("An issue is owner/repo#number, or nothing.")
      const api = ui.current.api!
      const preview = await weaveInquiry(api, episode, { artefact: item.artefact, issue, dryRun: true })
      return {
        next: {
          type: "confirm",
          title: `Weave ${cleanLine(item.artefact)} into ${label}?${issue ? ` · ${issue}` : ""}`,
          lines: previewLines(preview, item.artefact),
          ...(preview.ok === false ? {} : { yes: "weave" }),
          run: async () => wovenMessage(await weaveInquiry(api, episode, { artefact: item.artefact, issue, dryRun: false }), item.artefact),
          after: () => reloadInquiries(handle),
        },
      }
    },
  })

  const askCompanion = (handle: number, archive: boolean) => {
    const entry = ui.current.overlays.find((candidate) => candidate.id === handle)
    if (!entry || entry.overlay.type !== "companion" || !ui.current.api) return
    const episode = entry.overlay.episode
    updateById(handle, (o) => (o.type === "companion" ? { ...o, archive, busy: "plan", answer: undefined, error: undefined } : o))
    companionPlan(ui.current.api, episode, { archive }).then(
      (answer) => updateById(handle, (o) => (o.type === "companion" ? { ...o, busy: undefined, answer } : o)),
      (error: Error) => updateById(handle, (o) => (o.type === "companion" ? { ...o, busy: undefined, error: cleanLine(error.message) } : o)),
    )
  }

  const runPlan = (handle: number) => {
    const entry = ui.current.overlays.find((candidate) => candidate.id === handle)
    if (!entry || entry.overlay.type !== "companion" || !ui.current.api) return
    const { episode, archive, answer } = entry.overlay
    if (!planActs(answer)) return set({ status: `Nothing to run: ${cleanLine(answer?.plan?.state ?? "no plan on screen")}.` })
    updateById(handle, (o) => (o.type === "companion" ? { ...o, busy: "run", error: undefined } : o))
    set({ status: "Opening the seat: up to a few minutes. Esc leaves this open; the outcome comes here." })
    runCompanion(ui.current.api, episode, { archive }).then(
      (ran) => {
        updateById(handle, (o) => (o.type === "companion" ? { ...o, busy: undefined, ran } : o))
        set({ status: ranMessage(ran) })
      },
      (error: Error) => {
        updateById(handle, (o) => (o.type === "companion" ? { ...o, busy: undefined, error: cleanLine(error.message) } : o))
        set({ status: cleanLine(`The seat did not open: ${error.message}`) })
      },
    )
  }

  // ── a tmux session beside the chronicle ───────────────────────────────────
  const sessionRowsOf = (o: { sessions?: TmuxSession[]; episode?: string; own?: string }): SessionRow[] => {
    const d = derive()
    return o.sessions && d.s.chronicle ? orderSessions(o.sessions, d.visible, d.s.chronicle.root, o.episode, o.own) : []
  }

  const env = () => tmuxEnv(process.env, withheld)

  // ── what an agent session did, for the session selected in the list ──────
  const agentsRef = useRef<{ at: number; list: LiveAgent[]; loading: boolean; error?: string }>({ at: 0, list: [], loading: false })
  const digestsRef = useRef(new Map<string, { at: number; loading: boolean; digest?: AgentDigest; error?: string }>())

  /** The agents running now, read again when ten seconds old. */
  const ensureAgents = () => {
    const known = agentsRef.current
    if (known.loading || Date.now() - known.at < 10_000) return
    agentsRef.current = { ...known, loading: true }
    liveAgents(env()).then(
      (list) => {
        agentsRef.current = { at: Date.now(), list, loading: false }
        render()
      },
      (error: Error) => {
        agentsRef.current = { at: Date.now(), list: [], loading: false, error: cleanLine(error.message) }
        render()
      },
    )
  }

  /** What the agent in a session did, read again when fifteen seconds old. */
  const ensureDigest = (agent: LiveAgent | undefined) => {
    if (!agent) return
    const known = digestsRef.current.get(agent.sessionId)
    if (known?.loading || (known && Date.now() - known.at < 15_000)) return
    digestsRef.current.set(agent.sessionId, { ...(known ?? { at: 0 }), loading: true })
    agentDigest(agent.sessionId, env()).then(
      (digest) => {
        digestsRef.current.set(agent.sessionId, { at: Date.now(), loading: false, digest })
        render()
      },
      (error: Error) => {
        digestsRef.current.set(agent.sessionId, { at: Date.now(), loading: false, error: cleanLine(error.message) })
        render()
      },
    )
  }

  /** Every split is gone: the window's border goes back as it was, and the return key is unbound unless another split uses it. */
  const endBeside = async (message: string) => {
    const beside = ui.current.beside
    if (!beside) return
    set({ beside: undefined, status: message })
    if (beside.mark) await unmarkSplit(beside.mark, env())
    if (beside.returnKey) await unbindReturnKey(beside.returnKey, env())
  }

  /** `X`: detach every session on the right; they go on. */
  const closeBeside = async () => {
    const beside = ui.current.beside
    if (!beside) return
    for (const slot of beside.slots) await closePane(slot.paneId, env())
    const names = beside.slots.map((slot) => slot.session).join(" and ")
    await endBeside(`Detached ${names}; ${beside.slots.length > 1 ? "they go" : "it goes"} on.`)
  }

  /** The sessions list shows what is on the right: read tmux again after a change. */
  const refreshSessionsList = async () => {
    const sessions = await listSessions(env())
    const stack = ui.current.overlays.map((entry) => (entry.overlay.type === "sessions" ? { id: entry.id, overlay: { ...entry.overlay, sessions } } : entry))
    set({ overlays: stack, status: ui.current.status })
  }

  /**
   * Show a session on the right. `below` adds it under the ones there (up to
   * MAX_BESIDE); otherwise it takes the right side alone, detaching what was
   * there. The sessions list stays open, so the next one is a key away.
   */
  const openSession = async (row: SessionRow, below = false) => {
    const name = row.session.name
    if (row.own) return set({ status: `${name} is this browser's own session.` })
    if (!insideTmux()) {
      // Outside tmux the terminal itself is handed over, and comes back on detach.
      let outcome: { ok: boolean; message?: string } = { ok: false }
      await suspendTerminal(() => {
        outcome = attachHere(name, env())
      })
      return set({ status: outcome.ok ? `Back from ${name}.` : cleanLine(outcome.message ?? `Could not attach ${name}.`) })
    }
    const current = ui.current.beside
    if (current?.slots.some((slot) => slot.session === name)) return set({ status: `${name} is already on the right.` })
    if (below && current && current.slots.length >= MAX_BESIDE) {
      return set({ status: `${MAX_BESIDE} sessions are on the right already: Enter shows ${name} alone, X detaches them.` })
    }
    const adding = below && current && current.slots.length > 0
    try {
      let slots = current?.slots ?? []
      if (!adding) {
        for (const slot of slots) await closePane(slot.paneId, env())
        slots = []
      }
      const paneId = adding ? await openBeside(name, { below: true, pane: slots[slots.length - 1]!.paneId, env: env() }) : await openBeside(name, { env: env() })
      // The border names the session and says how to come back; a window that refuses it still works.
      const mark = current?.mark ?? (await markWindow(paneId, env()).catch(() => undefined))
      const wanted = returnKey()
      const key = current?.returnKey ?? (wanted && (await bindReturnKey(wanted, env()).catch(() => false)) ? wanted : undefined)
      await labelSplit(paneId, name, { returnTo: process.env.TMUX_PANE, returnKey: key, env: env() }).catch(() => {})
      const slot: BesideSlot = { session: name, paneId, episode: row.episode, info: row.session }
      set({ beside: { slots: [...slots, slot], mark, returnKey: key, focus: 0 } })
      const back = key ? `${keyLabel(key)} in it comes back here` : "prefix ; comes back here"
      set({ status: `${name} is on the right${adding ? ", below" : ""} · F focuses it, ${back} · X detaches ${adding ? "both" : "it"}.` })
      await refreshSessionsList()
    } catch (error) {
      set({ status: cleanLine(`Could not open ${name}: ${(error as Error).message}`) })
    }
  }

  /** `F`: focus the sessions on the right in turn. */
  const focusBeside = () => {
    const beside = ui.current.beside
    if (!beside?.slots.length) return
    const slot = beside.slots[beside.focus % beside.slots.length]!
    set({ beside: { ...beside, focus: beside.focus + 1 } })
    focusPane(slot.paneId, env()).catch((error: Error) => set({ status: cleanLine(error.message) }))
  }

  // The sessions list reads which agent runs in the selected session, and what it did.
  const topOverlay = ui.current.overlays[ui.current.overlays.length - 1]?.overlay
  const selectedSession = topOverlay?.type === "sessions" ? sessionRowsOf(topOverlay)[clamp(topOverlay.selected, sessionRowsOf(topOverlay).length)]?.session : undefined
  useEffect(() => {
    if (topOverlay?.type !== "sessions") return
    ensureAgents()
    if (selectedSession) ensureDigest(agentOf(agentsRef.current.list, selectedSession.name, selectedSession.paneId))
  }, [topOverlay?.type, selectedSession?.name, agentsRef.current.at])

  // While sessions are on the right: every second, which splits are still there (a detach inside one closes it);
  // every five, what each session runs and what changed in its episode.
  const besideTick = useRef(0)
  useEffect(() => {
    const timer = setInterval(async () => {
      const beside = ui.current.beside
      if (!beside) return
      const alive = await Promise.all(beside.slots.map((slot) => paneAlive(slot.paneId, env())))
      if (ui.current.beside !== beside) return
      const gone = beside.slots.filter((_, index) => !alive[index])
      if (gone.length) {
        const left = beside.slots.filter((_, index) => alive[index])
        const names = gone.map((slot) => slot.session).join(" and ")
        if (left.length === 0) await endBeside(`Detached from ${names}; back in the chronicle. ${gone.length > 1 ? "They go" : "It goes"} on.`)
        else set({ beside: { ...beside, slots: left }, status: `Detached from ${names}; ${left.map((slot) => slot.session).join(" and ")} stays on the right.` })
        void refreshSessionsList()
        return
      }
      if (++besideTick.current % 5 !== 0) return
      const sessions = await listSessions(env())
      if (ui.current.beside !== beside) return
      for (const slot of beside.slots) if (slot.episode) details.current.delete(`${ui.current.access.mayWrite}:${slot.episode}`)
      const slots = beside.slots.map((slot) => ({ ...slot, info: sessions.find((session) => session.name === slot.session) ?? slot.info }))
      set({ beside: { ...beside, slots }, status: ui.current.status })
    }, 1_000)
    return () => {
      clearInterval(timer)
      const beside = ui.current.beside
      if (beside) {
        for (const slot of beside.slots) void closePane(slot.paneId, env())
        if (beside.mark) void unmarkSplit(beside.mark, env())
        if (beside.returnKey) void unbindReturnKey(beside.returnKey, env())
      }
    }
  }, [])

  // ── marks on an agent's reply, and delivering them (Episode 120's marks spec) ──
  /** The reply each session's marks were made on in this run, so `D` delivers what was marked. */
  const vesselsRef = useRef(new Map<string, { pane: string; doc: string }>())

  /** Why marks are not offered here, or null when they are. */
  const marksRefusal = (permission: string): string | null => {
    const s = ui.current
    if (!s.api?.asPerson) return `Marks are signed by a person: set ${PERSON_TOKEN_ENV}.`
    if (s.api.accepted === false) return "The app refused the token."
    if (!sameMachine(s.api)) return `Marks act on the tmux of the app's machine; this browser reaches the app at ${s.api.base}, not on this machine.`
    if (!holds(s.reader, permission)) return `${s.reader?.name ?? "This reader"} does not hold ${permission}.`
    return null
  }

  const loadMarks = async (handle: number) => {
    const entry = ui.current.overlays.find((candidate) => candidate.id === handle)
    if (!entry || entry.overlay.type !== "marks" || !entry.overlay.vessel || !ui.current.api) return
    const marks = await readMarks(ui.current.api, entry.overlay.vessel.doc)
    updateById(handle, (o) => (o.type === "marks" ? { ...o, marks } : o))
  }

  // ── kept on this host: where this browser is, its unsent notes, the replies it fetched (src/resume.ts) ──
  const kept = props.state

  /** This instance's own note: its key, and written by this process or by one no longer running (a resume). */
  const isOwn = (note: UnsentNote) => {
    const me = instanceRef.current
    return Boolean(me && note.instance.key === me.key && (note.instance.pid === me.pid || !alive(note.instance.pid)))
  }

  /** Unsent notes on the window's reply, read again from every miadi-chronicle on this host, and another reply of the session that holds some. */
  const refreshPending = (handle: number) => {
    const entry = ui.current.overlays.find((candidate) => candidate.id === handle)
    const o = entry?.overlay
    if (!o || o.type !== "marks" || !o.vessel) return
    const doc = o.vessel.doc
    // Who the app says is on this pane's reply: the cockpit, people on other hosts.
    const api = ui.current.api
    if (api) {
      void readPresence(api, o.vessel.pane).then((presence) => {
        const now = ui.current.overlays.find((candidate) => candidate.id === handle)?.overlay
        if (now?.type !== "marks" || now.vessel?.doc !== doc || JSON.stringify(presence) === JSON.stringify(now.presence ?? [])) return
        updateById(handle, (o2) => (o2.type === "marks" && o2.vessel?.doc === doc ? { ...o2, presence } : o2))
      })
    }
    if (!kept) return
    let pending: UnsentNote[] = []
    let other: { doc: string; count: number } | undefined
    try {
      pending = readNotes(kept.dir, doc)
      const elsewhere = earlierWithNotes(kept.dir, o.session, doc)[0]
      if (elsewhere) other = { doc: elsewhere.reply.doc, count: elsewhere.notes.length }
    } catch {
      return
    }
    if (JSON.stringify([pending, other]) === JSON.stringify([o.pending ?? [], o.other])) return
    updateById(handle, (now) => (now.type === "marks" && now.vessel?.doc === doc ? { ...now, pending, other } : now))
  }

  /** Keep the note being written, or drop it once emptied: its words outlive a closed window, a crash and a reboot. */
  const keepNote = (handle: number) => {
    const me = instanceRef.current
    if (noteTimer.current) clearTimeout(noteTimer.current)
    noteTimer.current = null
    const o = ui.current.overlays.find((candidate) => candidate.id === handle)?.overlay
    if (!kept || !me || !o || o.type !== "marks" || !o.vessel || !o.note) return
    const block = o.vessel.blocks[clamp(o.selected, o.vessel.blocks.length)]
    if (!block) return
    try {
      if (o.note.value.trim()) saveNote(kept.dir, { doc: o.vessel.doc, session: o.session, block: block.index, text: o.note.value, author: ui.current.reader?.name, instance: me })
      else dropNote(kept.dir, o.vessel.doc, block.index, me.key)
    } catch (error) {
      set({ status: cleanLine(`The note could not be kept: ${(error as Error).message}`) })
    }
    refreshPending(handle)
  }
  const keepNoteSoon = (handle: number) => {
    if (!kept) return
    if (noteTimer.current) clearTimeout(noteTimer.current)
    noteTimer.current = setTimeout(() => keepNote(handle), 300)
  }

  /** This instance's kept note on a block of the window's reply. */
  const ownNoteOn = (o: Extract<Overlay, { type: "marks" }>, block: number) => (o.pending ?? []).find((note) => note.block === block && isOwn(note))

  /**
   * Tell the app who is writing on which block of the pane's reply (src/marks.ts,
   * postPresence): a change of state at once, a change of length a second later.
   */
  const announce = (handle: number, state: "writing" | "kept" | "left", soon = false) => {
    if (presenceTimer.current) clearTimeout(presenceTimer.current)
    presenceTimer.current = null
    const send = () => {
      const o = ui.current.overlays.find((candidate) => candidate.id === handle)?.overlay
      const api = ui.current.api
      if (!api || !o || o.type !== "marks" || !o.vessel) return
      const block = o.vessel.blocks[clamp(o.selected, o.vessel.blocks.length)]
      if (!block) return
      const update = { pane: o.vessel.pane, doc: o.vessel.doc, block: block.index, state, chars: o.note && state !== "left" ? Array.from(o.note.value.trim()).length : 0, where: instanceRef.current?.where ?? "a terminal" }
      const key = JSON.stringify(update)
      if (key === presenceSent.current) return
      presenceSent.current = key
      void postPresence(api, update)
    }
    if (soon) presenceTimer.current = setTimeout(send, 1_000)
    else send()
  }

  /** `m`: fetch the agent's last reply from the session's pane into a vessel, and show its blocks and marks. */
  const openMarks = (row: SessionRow) => {
    const refusal = marksRefusal(MARK_PERMISSIONS.annotate)
    if (refusal) return set({ status: refusal })
    if (row.own) return set({ status: `${row.session.name} is this browser's own session.` })
    const api = ui.current.api!
    const overlay: Overlay = { type: "marks", session: row.session.name, pane: row.session.paneId, selected: 0 }
    const handle = openOverlay(overlay)
    fetchReply(api, row.session.paneId).then(
      async (fetched) => {
        // The reply kept for this session when the agent has not answered since: its marks and notes are on it.
        let vessel = fetched
        let reused = false
        if (kept) {
          try {
            ;({ reply: vessel, reused } = rememberReply(kept.dir, row.session.name, fetched))
          } catch {}
        }
        vesselsRef.current.set(row.session.name, { pane: vessel.pane, doc: vessel.doc })
        updateById(handle, (o) => (o.type === "marks" ? { ...o, vessel } : o))
        refreshPending(handle)
        if (reused) set({ status: `${row.session.name}'s agent has not answered since: the same reply, with its marks and the notes not sent yet.` })
        await loadMarks(handle).catch((error: Error) => updateById(handle, (o) => (o.type === "marks" ? { ...o, error: cleanLine(error.message) } : o)))
      },
      (error: Error) => updateById(handle, (o) => (o.type === "marks" ? { ...o, error: cleanLine(error.message) } : o)),
    )
  }

  /**
   * Enter in the marks window: send the note written beside the block, signed
   * as the person. The marks are read again before the note box closes, so the
   * mark takes the box's place without a gap.
   */
  const sendNote = (handle: number, doc: string, block: number, value: string) => {
    addMark(ui.current.api!, doc, block, value.trim()).then(
      async (result) => {
        await loadMarks(handle).catch(() => undefined)
        if (noteTimer.current) clearTimeout(noteTimer.current)
        const me = instanceRef.current
        if (kept && me) {
          try {
            dropNote(kept.dir, doc, block, me.key)
          } catch {}
        }
        announce(handle, "left")
        updateById(handle, (o) => (o.type === "marks" ? { ...o, note: undefined } : o))
        refreshPending(handle)
        set({ status: `Marked block ${block}${result.author ? ` as ${result.author}` : ""}${result.basis ? ` (${result.basis})` : ""} · ${result.count} mark${result.count === 1 ? "" : "s"} on this reply.` })
      },
      (error: Error) => updateById(handle, (o) => (o.type === "marks" && o.note ? { ...o, note: { ...o.note, busy: false, error: cleanLine(error.message) } } : o)),
    )
  }

  /** `D`: read the review a delivery would paste, then paste it on `y`, never pressing Enter. */
  const deliverSession = async (session: string) => {
    const refusal = marksRefusal(MARK_PERMISSIONS.deliver)
    if (refusal) return set({ status: refusal })
    const vessel = vesselsRef.current.get(session)
    if (!vessel) return set({ status: `Mark ${session} first (m): a delivery carries the marks of a reply fetched here.` })
    const api = ui.current.api!
    let preview: { review: string; count: number }
    try {
      preview = await previewDelivery(api, vessel.doc)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return set({ status: "This app cannot show a delivery before it is made (/api/tide/annotate/export), so the browser does not deliver." })
      return set({ status: cleanLine((error as Error).message) })
    }
    if (preview.count === 0) return set({ status: `No marks on ${session}'s reply to deliver.` })
    const where = `${session} (${vessel.pane})`
    const marks = `${preview.count} mark${preview.count === 1 ? "" : "s"}`
    const review: Array<{ text: string; tone?: "warn" | "meta" }> = preview.review.split("\n").filter((line) => line.trim()).map((text) => ({ text, tone: "meta" as const }))
    // Notes still in their box are not marks yet: say so before the delivery, not after.
    let unsent: UnsentNote[] = []
    try {
      unsent = kept ? readNotes(kept.dir, vessel.doc) : []
    } catch {}
    if (unsent.length) {
      const blocks = [...new Set(unsent.map((note) => note.block))].sort((a, b) => a - b).join(", ")
      review.unshift({ text: `${unsent.length} note${unsent.length === 1 ? "" : "s"} not sent yet (block ${blocks}) ${unsent.length === 1 ? "is" : "are"} not in this delivery: ⏎ on the block opens it, ⏎ again makes it a mark.`, tone: "warn" })
    }
    // Enter after the paste is its own permission: offered, and on by default, only to a reader who holds it.
    const submitRefusal = marksRefusal(MARK_PERMISSIONS.submit)
    const describe = (submit: boolean) => ({
      title: submit ? `Deliver ${marks} into ${where} and press Enter there?` : `Deliver ${marks} into ${where}?`,
      lines: [
        submit
          ? { text: "It is pasted into the agent's prompt and Enter is pressed: the agent starts on it at once.", tone: "warn" as const }
          : { text: `It is pasted into the agent's prompt and waits there: Enter is not pressed.${submitRefusal ? ` ${submitRefusal}` : ""}`, tone: "warn" as const },
        ...review,
      ],
      yes: submit ? "deliver and press Enter" : "deliver",
      run: async () => deliveryMessage(await deliverMarks(api, vessel.pane, vessel.doc, submit), where),
    })
    const submit = !submitRefusal && submitOnDeliver()
    openOverlay({ type: "confirm", ...describe(submit), ...(submitRefusal ? {} : { choice: { key: "s", label: "Enter after the paste", on: submit, describe } }) })
  }

  /** What `D` will do, for the keys lines: paste, and press Enter when the reader may and the setting is not off. */
  const deliverWord = () => (!marksRefusal(MARK_PERMISSIONS.submit) && submitOnDeliver() ? "D deliver and press Enter" : "D deliver (Enter is not pressed)")

  /** The doors of something an episode holds: the app's open door, GitHub for a spec, a screenwalk's video and its file in the room. */
  const openHoldingDoors = async (episode: string, item: Holding) => {
    const chronicle = ui.current.chronicle
    if (!chronicle) return
    const own = item.kind === "screenwalk" ? { title: item.ref, doors: [] as Destination[] } : artefactDoors(item.ref)
    const room = item.file ? (await episodeDoors(chronicle, episode, item.file)).doors.filter((door) => door.kind === "room") : []
    const doors = [...own.doors, ...(item.extra ?? []), ...room]
    if (doors.length === 0) return set({ status: `No door opens ${cleanLine(item.ref)} from here.` })
    openOverlay({ type: "doors", doors: { title: cleanLine(item.ref), doors, note: "note" in own ? own.note : undefined }, selected: 0 })
  }

  /** The doors of one relation of a draft shown to me: an address opens as a reference in a file does. */
  const openRelationDoors = async (relation: string) => {
    const chronicle = ui.current.chronicle
    const ref = findTextReferences(relation)[0]
    if (!chronicle || !ref) return set({ status: `No door opens ${cleanLine(relation)} from here.` })
    try {
      const doors = await referenceDoors(chronicle, ref, derive().visible)
      if (doors.doors.length === 0) return set({ status: `No door opens ${cleanLine(relation)} from here.` })
      openOverlay({ type: "doors", doors, selected: 0 })
    } catch (error) {
      set({ status: cleanLine(`No door opens ${relation}: ${(error as Error).message}`) })
    }
  }

  /** Ask what a draft shown to me implies; the window shows the request as it goes. */
  const askAbout = async (draft: string, mayAsk: boolean) => {
    const api = ui.current.api
    if (!api) return
    if (!mayAsk) return set({ status: "A question about this draft already waits, or it is no longer being prepared." })
    const handle = topHandle()
    updateById(handle, (o) => (o.type === "drafts" || o.type === "draft" ? { ...o, busy: true, error: undefined } : o))
    try {
      await askImplication(api, draft)
      set({ status: "Asked. The author's side decides, and the answer comes back here in the words they approve." })
    } catch (error) {
      updateById(handle, (o) => (o.type === "drafts" || o.type === "draft" ? { ...o, busy: false, error: cleanLine((error as Error).message) } : o))
      return
    }
    // The list and the open draft show the request: read them again.
    const answer = await loadShown(api).catch(() => null)
    for (const entry of ui.current.overlays) {
      if (entry.overlay.type === "drafts" && answer) {
        updateById(entry.id, (o) => (o.type === "drafts" ? { ...o, answer, busy: false } : o))
      }
      if (entry.overlay.type === "draft") {
        const fresh = answer?.drafts.find((d) => d.draft.id === draft)
        updateById(entry.id, (o) => (o.type === "draft" ? { ...o, entry: fresh ?? o.entry, busy: false } : o))
      }
    }
  }

  // ── where this browser runs, its place kept, and --resume ────────────────
  useEffect(() => {
    if (!kept) return
    let live = true
    thisInstance(process.env).then((instance) => {
      if (!live) return
      instanceRef.current = instance
      // How to come back, for `tide agents resume` in this pane after a crash; a quit removes it.
      if (instance.pane) void noteResume(instance.pane, resumeCommand(kept.argv), tmuxEnv(process.env, withheld))
      set({})
    })
    return () => {
      live = false
    }
  }, [])

  /** What is kept of this browser's place: the episode, and the reply being marked with its block. */
  const placeNow = () => {
    const me = instanceRef.current
    if (!me) return null
    const s = ui.current
    const marks = [...s.overlays].reverse().find((entry) => entry.overlay.type === "marks")?.overlay
    const m = marks?.type === "marks" && marks.vessel ? { session: marks.session, pane: marks.vessel.pane, doc: marks.vessel.doc, selected: marks.selected, scroll: marks.scroll ?? 0, writing: Boolean(marks.note) } : undefined
    return { instance: me, view: s.view, episode: derive().currentRow?.name, query: s.query, searchMode: s.searchMode, ...(m ? { marks: m } : {}) }
  }
  function savePlaceNow(): void {
    if (placeTimer.current) clearTimeout(placeTimer.current)
    placeTimer.current = null
    const place = placeNow()
    if (!kept || !place) return
    try {
      savePlace(kept.dir, place)
      savedPlace.current = JSON.stringify(place)
    } catch {}
  }

  // Every change of place is written, once things settle; never before a --resume has read the place it replaces.
  useEffect(() => {
    if (!kept || !resumed.current.list || !resumed.current.marks) return
    const place = placeNow()
    if (!place || JSON.stringify(place) === savedPlace.current) return
    if (placeTimer.current) clearTimeout(placeTimer.current)
    placeTimer.current = setTimeout(savePlaceNow, 400)
  })

  // --resume: the episode once the chronicle is read, then the reply being marked once the reader is known.
  useEffect(() => {
    const me = instanceRef.current
    const s = ui.current
    if (!kept?.resume || !me || !s.chronicle || (resumed.current.list && resumed.current.marks)) return
    const place = loadPlace(kept.dir, me.key)
    if (!resumed.current.list) {
      resumed.current.list = true
      if (!place) {
        resumed.current.marks = true
        return set({ status: `Nothing is kept to resume in ${me.where}.` })
      }
      if (place.searchMode !== "full") ui.current = { ...ui.current, query: place.query ?? "", searchMode: "title" }
      const at = place.episode ? derive().filtered.findIndex((row) => row.name === place.episode) : -1
      set({ listSel: Math.max(0, at), view: place.view === "files" && at !== -1 ? "files" : "list", status: `Back where ${me.where} was${place.episode ? `, at ${place.episode}` : ""}.` })
    }
    const m = place?.marks
    if (!m) {
      resumed.current.marks = true
      return
    }
    if (!settled.current.api || !settled.current.reader) return
    resumed.current.marks = true
    const refusal = marksRefusal(MARK_PERMISSIONS.annotate)
    if (refusal) return set({ status: `The marks on ${m.session}'s reply wait: ${refusal}` })
    const saved = findReply(kept.dir, m.session, m.doc)
    if (!saved) return set({ status: `The reply of ${m.session} you were marking is no longer kept here; m in the sessions list (T) fetches its last one.` })
    const selected = clamp(m.selected, saved.blocks.length)
    const block = saved.blocks[selected]
    let own: UnsentNote | undefined
    try {
      own = block ? readNotes(kept.dir, saved.doc).find((note) => note.block === block.index && isOwn(note)) : undefined
    } catch {}
    const handle = openOverlay({ type: "marks", session: m.session, pane: m.pane, vessel: saved, selected, scroll: m.scroll ?? 0, ...(m.writing ? { note: { value: own?.text ?? "" } } : {}) })
    vesselsRef.current.set(m.session, { pane: saved.pane, doc: saved.doc })
    refreshPending(handle)
    if (m.writing) announce(handle, "writing")
    void loadMarks(handle).catch((error: Error) => updateById(handle, (o) => (o.type === "marks" ? { ...o, error: cleanLine(error.message) } : o)))
    set({ status: `Back to marking ${m.session}'s reply of ${whenOf(saved.fetchedAt)}${m.writing && block ? `, your note on block ${block.index} in its box` : ""}. If its agent has answered since, m fetches the new reply.` })
  })

  // Notes other miadi-chronicles on this host are writing on the open reply appear as they are typed,
  // and who the app says is writing there (the cockpit).
  useEffect(() => {
    const timer = setInterval(() => {
      const top = ui.current.overlays[ui.current.overlays.length - 1]
      if (top?.overlay.type === "marks" && top.overlay.vessel) refreshPending(top.id)
    }, 3_000)
    return () => clearInterval(timer)
  }, [])

  // ── keys ─────────────────────────────────────────────────────────────────
  // A paste into an input arrives whole, line breaks kept (bracketed paste).
  const pasteTarget = ui.current.overlays[ui.current.overlays.length - 1]?.overlay
  const pasteActive = pasteTarget?.type === "input" || (pasteTarget?.type === "marks" && pasteTarget.note !== undefined)
  usePaste(
    (text) => {
      const top = ui.current.overlays[ui.current.overlays.length - 1]?.overlay
      const added = text.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
      if (!added) return
      if (top?.type === "marks" && top.note && !top.note.busy) {
        updateTop({ ...top, note: { ...top.note, value: top.note.value + added, error: undefined } })
        announce(topHandle(), "writing", true)
        return keepNoteSoon(topHandle())
      }
      if (top?.type !== "input" || top.busy) return
      updateTop({ ...top, value: top.value + added, error: undefined, completion: undefined })
      top.keep?.(top.value + added)
    },
    { isActive: pasteActive },
  )

  useInput((input, key) => {
    if (key.ctrl || key.meta) return
    // Several keys in one read: each character is its own press (UI review, F13).
    const special = key.upArrow || key.downArrow || key.leftArrow || key.rightArrow || key.pageUp || key.pageDown || key.return || key.escape || key.tab || key.backspace || key.delete || key.home || key.end
    if (!special && input.length > 1) {
      for (const char of input) {
        if (char === "\t") handleKey("", { ...PLAIN_KEY, tab: true })
        else if (char === "\r" || char === "\n") handleKey("", { ...PLAIN_KEY, return: true })
        else if (char === "\u007f" || char === "\b") handleKey("", { ...PLAIN_KEY, backspace: true })
        else handleKey(char, PLAIN_KEY)
      }
      return
    }
    handleKey(input, key)
  })

  function handleKey(input: string, key: Key): void {
    const s = ui.current
    if (!s.chronicle) {
      if (input === "q" || key.escape) exit()
      return
    }
    const top = s.overlays[s.overlays.length - 1]?.overlay

    // A note being written beside a block takes every key but Enter and Esc as text.
    if (top?.type === "marks" && top.note) {
      const note = top.note
      if (note.busy) return
      // Esc closes the box and keeps the words beside the block, unsent; an emptied note is dropped.
      if (key.escape) {
        const handle = topHandle()
        const at = top.vessel?.blocks[clamp(top.selected, top.vessel.blocks.length)]?.index
        keepNote(handle)
        announce(handle, note.value.trim() ? "kept" : "left")
        updateById(handle, (o) => (o.type === "marks" ? { ...o, note: undefined } : o))
        return set({ status: note.value.trim() && kept ? `Kept: your note on block ${at} waits beside it, not sent. ⏎ on the block opens it again; emptied, Esc drops it.` : "" })
      }
      const block = top.vessel?.blocks[clamp(top.selected, top.vessel.blocks.length)]
      if (key.return) {
        if (!note.value.trim()) return updateTop({ ...top, note: { ...note, error: "Nothing to send yet." } })
        if (!block || !top.vessel) return
        updateTop({ ...top, note: { ...note, busy: true, error: undefined } })
        return sendNote(topHandle(), top.vessel.doc, block.index, note.value)
      }
      if (key.backspace || key.delete) {
        updateTop({ ...top, note: { ...note, value: Array.from(note.value).slice(0, -1).join(""), error: undefined } })
        announce(topHandle(), "writing", true)
        return keepNoteSoon(topHandle())
      }
      if (key.upArrow || key.downArrow || key.leftArrow || key.rightArrow || key.pageUp || key.pageDown || key.tab || key.home || key.end) return
      const text = input.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
      if (text) {
        updateTop({ ...top, note: { ...note, value: note.value + text, error: undefined } })
        announce(topHandle(), "writing", true)
        keepNoteSoon(topHandle())
      }
      return
    }

    if (top?.type === "input") {
      if (top.busy) return
      // The words change: the list of candidates closes, and a drafting space keeps them.
      const write = (value: string) => {
        updateTop({ ...top, value, error: undefined, completion: undefined })
        top.keep?.(value)
      }
      const list = top.completion
      if (list) {
        if (key.escape) return updateTop({ ...top, completion: undefined })
        if (key.upArrow || key.downArrow) {
          const count = list.candidates.length
          return updateTop({ ...top, completion: { ...list, selected: (list.selected + (key.downArrow ? 1 : count - 1)) % count } })
        }
        if (key.tab || key.return) {
          const chosen = list.candidates[list.selected]
          return chosen ? write(applyCandidate(top.value, list.word, chosen.insert)) : updateTop({ ...top, completion: undefined })
        }
      }
      if (key.escape) {
        const kept = top.kept?.(top.value)
        closeTop()
        if (kept) set({ status: cleanLine(kept) })
        return
      }
      if (key.tab && top.complete) {
        const { word, candidates } = top.complete(top.value)
        if (!candidates.length) {
          return updateTop({ ...top, completion: undefined, error: word ? `Nothing completes ${word} here.` : "Write the start of a path, a miadi-… address or @ and a name, then Tab." })
        }
        if (candidates.length === 1) return write(applyCandidate(top.value, word, candidates[0]!.insert))
        // Several: what they all start with is written at once, and the list opens on the rest.
        const shared = sharedStart(candidates.map((candidate) => candidate.insert))
        const value = shared.length > word.length ? applyCandidate(top.value, word, shared) : top.value
        updateTop({ ...top, value, error: undefined, completion: { word: shared.length > word.length ? shared : word, candidates, selected: 0 } })
        if (value !== top.value) top.keep?.(value)
        return
      }
      const choices = top.choices ?? []
      const focus = clamp(top.focus ?? 0, choices.length)
      if (choices.length && (key.upArrow || key.downArrow)) {
        const choice = choices[focus]!
        const count = choice.values.length
        const index = (choice.index + (key.downArrow ? 1 : count - 1)) % count
        return updateTop({ ...top, choices: choices.map((c, i) => (i === focus ? { ...c, index } : c)) })
      }
      if (key.tab) {
        if (choices.length > 1) updateTop({ ...top, focus: (focus + (key.shift ? choices.length - 1 : 1)) % choices.length })
        return
      }
      if (key.return) {
        const value = top.value
        if (!value.trim() && !top.allowEmpty) return updateTop({ ...top, error: "Nothing to send yet." })
        updateTop({ ...top, busy: true, error: undefined })
        top.submit(value, choices.map((c) => c.values[c.index]!)).then(
          async (result) => {
            // A two-part form: the next input takes this one's place.
            if (typeof result !== "string") return updateTop(result.next)
            const message = result
            set({ status: cleanLine(message), overlays: ui.current.overlays.slice(0, -1) })
            try {
              await top.after?.()
            } catch (error) {
              set({ status: cleanLine(`Sent, but the refresh failed: ${(error as Error).message}`) })
            }
          },
          (error: Error) => updateTop({ ...top, busy: false, error: cleanLine(error.message) }),
        )
        return
      }
      if (key.backspace || key.delete) return write(Array.from(top.value).slice(0, -1).join(""))
      const text = input.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
      if (text) write(top.value + text)
      return
    }

    // `Q` quits from anywhere but a text being typed (the filter); `q` quits from the main view and closes a window.
    if (input === "Q" && !s.inputMode && !(top?.type === "confirm" && top.busy)) return quit()

    if (top) {
      if (top.type === "help") {
        const { rows, room } = helpLayout()
        const max = Math.max(0, rows.length - room)
        const at = top.scroll ?? 0
        const to = (next: number) => updateTop({ type: "help", scroll: Math.min(max, Math.max(0, next)) })
        if (key.downArrow || input === "j") return to(at + 1)
        if (key.upArrow || input === "k") return to(at - 1)
        if (key.pageDown) return to(at + room - 1)
        if (key.pageUp) return to(at - room + 1)
        if (input === "g" || key.home) return to(0)
        if (input === "G" || key.end) return to(max)
        return closeTop()
      }
      // An act under way is not left half-seen.
      if (top.type === "confirm" && top.busy) return
      if (key.escape || input === "q" || input === "h" || key.backspace || key.leftArrow) return closeTop()
      if (top.type === "doors") {
        const count = top.doors.doors.length
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, count) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, count) })
        const door = top.doors.doors[top.selected]
        if (door && key.return) {
          const result = openUrl(door.url, s.chronicle.root, withheld)
          return set({ status: "opened" in result ? `Opened ${cleanLine(door.label)} with ${result.opened}.` : `Not opened: ${result.refused}. The address: ${cleanLine(door.url)}` })
        }
        if (door && input === "r") return void openOverlay({ type: "qr", title: top.doors.title, door, invert: false })
        return
      }
      if (top.type === "qr" && input === "i") return updateTop({ ...top, invert: !top.invert })
      if (top.type === "confirm") {
        // The act's choice switches before it is done, and the window says what `y` will do now.
        if (top.choice && input === top.choice.key) {
          const on = !top.choice.on
          return updateTop({ ...top, ...top.choice.describe(on), choice: { ...top.choice, on }, error: undefined })
        }
        // Only an act the dry run allowed: a refusal offers nothing to confirm.
        if (input !== "y" || !top.run || !top.yes) return
        const handle = topHandle()
        const run = top.run
        updateTop({ ...top, busy: true, error: undefined })
        run().then(
          async (message) => {
            set({ status: cleanLine(message), overlays: ui.current.overlays.filter((entry) => entry.id !== handle) })
            try {
              await top.after?.()
            } catch (error) {
              set({ status: cleanLine(`Done, but the refresh failed: ${(error as Error).message}`) })
            }
          },
          (error: Error) => updateById(handle, (o) => (o.type === "confirm" ? { ...o, busy: false, error: cleanLine(error.message) } : o)),
        )
        return
      }
      if (top.type === "teams") {
        const teams = top.choices.teams
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, teams.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, teams.length) })
        const team = teams[clamp(top.selected, teams.length)]
        const context = contextFor()
        if (team && context && (key.return || input === "l" || key.rightArrow)) return updateTop(newSessionForm(context, team, top.choices, top.live))
        return
      }
      if (top.type === "sessions") {
        const rows = sessionRowsOf(top)
        if (input === "N") {
          const context = contextFor()
          if (context) void openNewSession(context)
          return
        }
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, rows.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, rows.length) })
        const row = rows[clamp(top.selected, rows.length)]
        // Enter: this session alone on the right. +: below the one there. The list stays, for the next one.
        if (row && (key.return || input === "l" || key.rightArrow)) return void openSession(row)
        if (row && input === "+") return void openSession(row, true)
        if (input === "X") return void closeBeside()
        if (input === "F") return focusBeside()
        if (row && input === "m") return openMarks(row)
        if (row && input === "D") return void deliverSession(row.session.name)
        if (row && input === "e") {
          if (!row.episode || !derive().rowByName(row.episode)) return set({ status: `${row.session.name} works in no episode you can see.` })
          set({ overlays: [] })
          return jumpTo(row.episode)
        }
        return
      }
      if (top.type === "marks") {
        const blocks = top.vessel?.blocks ?? []
        const { layout, room } = marksLayout(top)
        const at = clamp(top.selected, blocks.length)
        const scroll = shownScroll(layout, at, top.scroll ?? 0, room)
        // A block moved to is shown whole when it fits, scrolling as little as it can.
        const select = (selected: number) => updateTop({ ...top, selected, scroll: revealPart(layout, selected, scroll, room) })
        if (key.downArrow || input === "j") return select(clamp(at + 1, blocks.length))
        if (key.upArrow || input === "k") return select(clamp(at - 1, blocks.length))
        if (input === "g" || key.home) return select(0)
        if (input === "G" || key.end) return select(clamp(blocks.length - 1, blocks.length))
        if (key.pageDown || key.pageUp || input === " ") return updateTop({ ...top, ...pageReply(layout, at, scroll, room, key.pageUp ? -1 : 1) })
        const block = blocks[at]
        // The note box opens beside the block, so what is marked stays in view while it is written.
        if (block && top.vessel && (key.return || input === "l")) {
          const note = { value: ownNoteOn(top, block.index)?.text ?? "" }
          updateTop({ ...top, note, scroll: revealDraft(marksLayout({ ...top, note }).layout, at, scroll, room) })
          return announce(topHandle(), "writing")
        }
        // + and -: 👍 and 👎 on the block, signed, as the cockpit's buttons give them; once each per person.
        if ((input === "+" || input === "-") && block && top.vessel) {
          const reaction = input === "+" ? "up" : "down"
          const mine = (top.marks ?? []).some((mark) => reactionOf(mark) === reaction && mark.block === block.index && mark.author && mark.author === ui.current.reader?.name)
          if (mine) return set({ status: `You already gave ${REACTIONS[reaction]} to block ${block.index}.` })
          const handle = topHandle()
          const doc = top.vessel.doc
          void addMark(ui.current.api!, doc, block.index, REACTIONS[reaction]).then(
            async (result) => {
              await loadMarks(handle).catch(() => undefined)
              set({ status: `${REACTIONS[reaction]} on block ${block.index}${result.author ? `, signed as ${result.author}` : ""}.` })
            },
            (error: Error) => set({ status: cleanLine(error.message) }),
          )
          return
        }
        // o: the session's other reply where notes wait unsent (the agent answered after they were written).
        if (input === "o" && top.other && kept) {
          const saved = findReply(kept.dir, top.session, top.other.doc)
          if (!saved) return set({ status: "That reply is no longer kept here." })
          const handle = topHandle()
          vesselsRef.current.set(top.session, { pane: saved.pane, doc: saved.doc })
          updateTop({ ...top, vessel: saved, marks: undefined, pending: undefined, other: undefined, selected: 0, scroll: 0, error: undefined })
          refreshPending(handle)
          void loadMarks(handle).catch((error: Error) => updateById(handle, (o) => (o.type === "marks" ? { ...o, error: cleanLine(error.message) } : o)))
          return set({ status: `${top.session}'s reply fetched ${whenOf(saved.fetchedAt)}, where ${top.other.count} note${top.other.count === 1 ? "" : "s"} wait unsent.` })
        }
        if (input === "D") return void deliverSession(top.session)
        return
      }
      if (top.type === "drafts") {
        const entries = top.answer?.drafts ?? []
        if (top.busy) return
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, entries.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, entries.length) })
        const entry = entries[clamp(top.selected, entries.length)]
        if (input === "r") return void refreshShown({ api: ui.current.api, replace: replaceOverlay }, topHandle(), top.selected)
        if (entry && (key.return || input === "l" || key.rightArrow)) return void openOverlay({ type: "draft", entry, selected: 0 })
        if (entry && input === "i") return void askAbout(entry.draft.id, entry.may_ask)
        return
      }
      if (top.type === "draft") {
        const relations = relationsOf(top.entry.draft)
        if (top.busy) return
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, relations.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, relations.length) })
        const relation = relations[clamp(top.selected, relations.length)]
        if (input === "i") return void askAbout(top.entry.draft.id, top.entry.may_ask)
        if (relation && input === "e") {
          const name = ui.current.chronicle ? episodeOfReference(derive().visible, relation) : null
          if (!name) return set({ status: `${cleanLine(relation)} is not an episode of this chronicle.` })
          set({ overlays: [] })
          return jumpTo(name)
        }
        if (relation && (key.return || input === "o")) return void openRelationDoors(relation)
        return
      }
      if (top.type === "holdings") {
        const items = top.holdings?.items ?? []
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, items.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, items.length) })
        const item = items[clamp(top.selected, items.length)]
        if (item && (key.return || input === "l" || key.rightArrow || input === "o")) return void openHoldingDoors(top.episode, item)
        return
      }
      if (top.type === "inquiries") {
        const handle = topHandle()
        const items = top.view?.shelf?.items ?? []
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, items.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, items.length) })
        if (input === "/" && top.view?.weave) return void openOverlay(filterInput(handle, top.episode, top.query))
        const item = items[clamp(top.selected, items.length)]
        if (item && (key.return || input === "l" || key.rightArrow)) {
          if (item.wovenHere) return set({ status: `${cleanLine(item.artefact)} is already woven into this episode.` })
          return void openOverlay(weaveInput(handle, top.episode, top.label, item))
        }
        return
      }
      if (top.type === "companion") {
        const handle = topHandle()
        if (top.busy || top.ran) return
        if (input === "A") return askCompanion(handle, !top.archive)
        if (input === "y") return runPlan(handle)
        return
      }
      if (top.type === "circles" && top.index) {
        const entries = circleEntries(top.index)
        const step = (from: number, by: number) => {
          let at = from
          for (let i = from + by; i >= 0 && i < entries.length; i += by) {
            if (entries[i]!.kind !== "heading") {
              at = i
              break
            }
          }
          return at
        }
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: step(top.selected, 1) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: step(top.selected, -1) })
        const entry = entries[top.selected]
        if (entry && (key.return || input === "l" || key.rightArrow) && s.api) {
          if (entry.kind === "ceremony") return void enterCeremony(host, s.api, entry.held.ceremony.id)
          if (entry.kind === "circle") return void enterCircle(host, s.api, entry.circle.id, top.episode)
        }
        return
      }
      if (top.type === "circle" && top.view) {
        const handle = topHandle()
        const held = top.view.held
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, held.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, held.length) })
        const chosen = held[clamp(top.selected, held.length)]
        if (chosen && (key.return || input === "l" || key.rightArrow) && s.api) return void enterCeremony(host, s.api, chosen.ceremony.id)
        if (input === "n") {
          if (!top.view.seat || !top.view.can.open_ceremony) return set({ status: top.view.circle.active ? "Opening a ceremony here needs a seat that facilitates." : "The circle is inactive." })
          return void openOverlay(openInput(handle, top.view.circle, top.episode))
        }
        if (input === "o") {
          wheelDoors("circle", top.id).then((doors) => openOverlay({ type: "doors", doors, selected: 0 }), () => {})
          return
        }
        return
      }
      if (top.type === "ceremony" && top.view) {
        const handle = topHandle()
        const view = top.view
        const layout = ceremonyLayout(view, top.tab)
        const count = top.tab === "turns" ? view.turns.length : view.diary.length
        const selected = top.selected < 0 ? count - 1 : clamp(top.selected, count)
        const scroll = top.selected < 0 ? Math.max(0, layout.screen.lines.length - layout.room) : top.scroll
        const select = (index: number) => {
          const next = clamp(index, count)
          updateTop({ ...top, selected: next, scroll: scrollTo(layout.screen, next, scroll, layout.room) })
        }
        if (key.tab) {
          const tab = top.tab === "turns" ? "diary" : "turns"
          return updateTop({ ...top, tab, selected: tab === "turns" ? -1 : 0, scroll: 0 })
        }
        if (key.downArrow || input === "j") return select(selected + 1)
        if (key.upArrow || input === "k") return select(selected - 1)
        if (input === "g" || key.home) return select(0)
        if (input === "G" || key.end) return select(count - 1)
        if (key.pageDown || key.pageUp) {
          const max = Math.max(0, layout.screen.lines.length - layout.room)
          const next = clamp(scroll + (key.pageDown ? layout.room - 1 : 1 - layout.room), max + 1)
          const at = layout.screen.ends.findIndex((end) => end > next)
          return updateTop({ ...top, scroll: next, selected: at === -1 ? Math.max(0, count - 1) : at })
        }
        if (input === "s") {
          if (!view.can.speak) return set({ status: view.closed ? "The ceremony is closed." : "Only those seated in the circle may speak." })
          return void openOverlay(speakInput(handle, view))
        }
        if (input === "w") {
          if (top.tab !== "turns") return set({ status: "Witnessing is of a turn: Tab to the turns." })
          return witnessTurn(handle, view, selected)
        }
        if (input === "d") {
          if (!view.can.diary) return set({ status: "Writing in the diary needs a seat in the circle." })
          return void openOverlay(diaryInput(handle, view))
        }
        if (input === "x") {
          if (!view.can.close) return set({ status: view.closed ? "The ceremony is closed." : "Only the facilitator closes the circle." })
          return void openOverlay(closeInput(handle, view))
        }
        if (input === "e" && view.episode) {
          if (!derive().rowByName(view.episode.path)) return set({ status: `${episodeLabel(view.episode.path)} is not among the episodes you see.` })
          set({ overlays: [] })
          return jumpTo(view.episode.path)
        }
        if (input === "o") {
          wheelDoors("ceremony", view.id).then((doors) => openOverlay({ type: "doors", doors, selected: 0 }), () => {})
          return
        }
        return
      }
      if (top.type === "panel") {
        const { shown, view } = panelView(top.items, top.view, ROOM_LABELS, top.parseError)
        if (key.tab) return updateTop({ ...top, view: view === "history" ? "open" : "history", selected: 0 })
        if (key.downArrow || input === "j") return updateTop({ ...top, selected: clamp(top.selected + 1, shown.length) })
        if (key.upArrow || input === "k") return updateTop({ ...top, selected: clamp(top.selected - 1, shown.length) })
        const item = shown[clamp(top.selected, shown.length)]
        if (item && (key.return || input === "l")) return void openOverlay({ type: "item", item })
        return
      }
      if (top.type === "item") {
        if (key.return && top.item.state === "open") {
          if (!s.mayAnswer || !s.api) return set({ status: readOnlyLabel(TOKEN_ENV) })
          return void openOverlay(answerInput(top.item))
        }
        if (input === "e") {
          set({ overlays: [] })
          return jumpTo(top.item.episode)
        }
      }
      return
    }

    if (s.inputMode) {
      if (key.escape || key.return) return set({ inputMode: false })
      if (key.tab) {
        // The view follows the mode (UI review, F7).
        const searchMode = s.searchMode === "title" ? "full" : "title"
        const view = s.view === "attention" ? "attention" : searchMode === "title" ? "list" : s.hits ? "hits" : "list"
        set({ searchMode, view })
        return scheduleSearch()
      }
      if (key.upArrow || key.downArrow) return move(key.downArrow ? 1 : -1, key)
      if (key.backspace || key.delete) {
        set({ query: s.query.slice(0, -1), listSel: 0, boardSel: 0 })
        return scheduleSearch()
      }
      const text = input.replace(/[\u0000-\u001f\u007f]/g, "")
      if (text) {
        set({ query: s.query + text, listSel: 0, boardSel: 0 })
        scheduleSearch()
      }
      return
    }

    if (input === "/" && s.view !== "file") {
      return set({ inputMode: true, view: s.view === "files" ? "list" : s.view })
    }
    if (input === "!") return set({ view: s.view === "attention" ? "list" : "attention", boardSel: 0 })
    if (key.tab && s.view === "file" && s.open) {
      const count = s.open.view.refs.length
      if (count === 0) return
      const refSel = key.shift ? (s.open.refSel <= 0 ? count - 1 : s.open.refSel - 1) : (s.open.refSel + 1) % count
      const ref = s.open.view.refs[refSel]!
      const line = s.open.view.lines.findIndex((screen) => screen.segments.some((segment) => segment.ref === refSel))
      const scroll = line < s.open.scroll || line >= s.open.scroll + bodyHeight ? Math.max(0, line - 2) : s.open.scroll
      return set({ open: { ...s.open, refSel, scroll }, status: cleanLine(`${ref.kind} · ${ref.uri}`) })
    }
    if (key.tab && (s.view === "list" || s.view === "hits")) {
      const searchMode = s.searchMode === "title" ? "full" : "title"
      set({ searchMode, view: searchMode === "title" ? "list" : s.hits ? "hits" : "list" })
      return scheduleSearch()
    }

    const context = contextFor()
    const action = context ? actionFor(actions, input, key, context) : undefined
    if (action && context) {
      Promise.resolve(action.run(context)).catch((error: Error) => set({ status: cleanLine(error.message) }))
      return
    }

    if (key.downArrow || input === "j" || key.pageDown) return move(1, key)
    if (key.upArrow || input === "k" || key.pageUp) return move(-1, key)
    if (key.home || input === "g") return move(-1_000_000, PLAIN_KEY)
    if (key.end || input === "G") return move(1_000_000, PLAIN_KEY)
    if (key.return || key.rightArrow || input === "l") return forward()
    if (key.escape && s.relateFrom) return set({ relateFrom: undefined, status: "No longer relating." })
    if (s.beside && input === "F") return focusBeside()
    if (s.beside && input === "X") return void closeBeside()
    if (key.escape || key.leftArrow || input === "h" || key.backspace) return back()
    if (input === "?") return void openOverlay({ type: "help" })
    if (input === "q") return quit()
  }

  /** Leave the browser; a session beside it is detached first and goes on. */
  function quit(): void {
    if (ui.current.beside) void closeBeside()
    // Leaving is chosen: the note being typed is kept, the place written now, and the pane forgets how to come back.
    const top = ui.current.overlays[ui.current.overlays.length - 1]
    if (noteTimer.current && top) keepNote(top.id)
    if (top?.overlay.type === "marks" && top.overlay.note) announce(top.id, top.overlay.note.value.trim() ? "kept" : "left")
    if (placeTimer.current) savePlaceNow()
    const me = instanceRef.current
    if (kept && me?.pane) void clearResume(me.pane, tmuxEnv(process.env, withheld))
    exit()
  }

  // ── render ───────────────────────────────────────────────────────────────
  const d = derive()
  const s = d.s
  if (s.loadError) return <Text color="red">miadi-chronicle: {cleanLine(s.loadError)}</Text>
  if (!s.chronicle) return <Text>Reading the chronicle at {cleanLine(root)}…</Text>

  const context = contextFor()!
  const leftWidth = compact ? columns : Math.min(64, Math.max(36, Math.floor(columns * 0.4)))
  const rightWidth = compact ? columns : Math.max(20, columns - leftWidth - 1)
  const available = actions.filter((action) => action.available(context))
  const numberWidth = String(Math.max(0, ...s.chronicle.rows.map((row) => row.number ?? 0))).length
  const showAge = columns >= 44
  const ageWidth = Math.max(2, ...s.chronicle.rows.map((row) => ageOf(row.date).length))

  const rowLine = (row: EpisodeRow, selected: boolean, marked: boolean) => (
    <Text key={row.name} wrap="truncate-end" inverse={selected} bold={marked}>
      <Text color="yellow">{String(row.number ?? "·").padStart(numberWidth)}</Text>{" "}
      <Text color={DIRECTION_COLOR[row.readings.direction]}>{DIRECTION_MARK[row.readings.direction]}</Text>{" "}
      {showAge ? <Text color="gray">{ageOf(row.date).padStart(ageWidth)} </Text> : null}
      {row.structured ? row.title : <Text italic color="gray">{row.slug ?? row.name}</Text>}
      {row.audience === "community" ? <Text color="magenta"> ◇</Text> : null}
    </Text>
  )

  const selectedRow = clamp(s.listSel, d.filtered.length)
  const selected = d.filtered[selectedRow]
  // A compact list ends with the selected episode's whole title.
  const peekLines = compact && selected ? 3 : 0
  const listWindow = windowOf(d.filtered, selectedRow, Math.max(1, bodyHeight - peekLines))
  const listPane = (
    <Box flexDirection="column" width={leftWidth} height={bodyHeight} overflow="hidden" flexShrink={0}>
      {listWindow.items.map((row, index) => {
        const isSelected = listWindow.start + index === selectedRow
        return rowLine(row, isSelected && s.view === "list", isSelected && s.view === "files")
      })}
      {d.filtered.length === 0 ? <Text color="gray">No episode matches “{cleanLine(s.query)}”.</Text> : null}
      {peekLines && selected ? (
        <Box flexDirection="column" marginTop={Math.max(0, bodyHeight - peekLines - listWindow.items.length)}>
          <Box height={2} overflow="hidden">
            <Text bold wrap="wrap">{selected.title}</Text>
          </Box>
          <Text color="gray" wrap="truncate-end">
            <Text color="green">{selected.readings.direction} · {selected.readings.theme}</Text> · {formatDate(selected.date)}
            {selected.status ? ` · ${selected.status}` : ""}
          </Text>
        </Box>
      ) : null}
    </Box>
  )

  const hitRows = compact ? 2 : 1
  const hitsTop = (s.searching ? 1 : 0) + (s.hits ? 1 : 0)
  const hitWindow = s.hits ? windowOf(s.hits.hits, s.hitSel, Math.max(1, Math.floor((bodyHeight - hitsTop) / hitRows))) : null
  const hitsPane = (
    <Box flexDirection="column" width={leftWidth} height={bodyHeight} overflow="hidden" flexShrink={0}>
      {s.searching ? <Text color="gray">Searching…</Text> : null}
      {s.hits ? (
        <Text color="gray" wrap="truncate-end">
          “{cleanLine(s.hits.query)}” {s.hits.hits.length}
          {s.hits.truncated ? "+" : ""} hits · {new Set(s.hits.hits.map((h) => h.episodePath)).size} episodes · newest first · {s.hits.engine}
          {s.hits.partial ? " · some files unreadable" : ""}
        </Text>
      ) : null}
      {hitWindow?.items.map((item, index) => {
        const number = d.rowByName(item.episodePath)?.number
        const isSelected = hitWindow.start + index === s.hitSel
        const where = (
          <>
            <Text color="yellow">{String(number ?? "·").padStart(numberWidth)}</Text> <Text color="blue">{cleanLine(item.file)}:{item.line}</Text>
          </>
        )
        return compact ? (
          <Box key={`${item.episodePath}/${item.file}:${item.line}`} flexDirection="column">
            <Text wrap="truncate-middle" inverse={isSelected}>{where}</Text>
            <Text wrap="truncate-end" color={isSelected ? undefined : "gray"}>  {cleanLine(item.text).trim()}</Text>
          </Box>
        ) : (
          <Text key={`${item.episodePath}/${item.file}:${item.line}`} wrap="truncate-end" inverse={isSelected}>
            {where} {cleanLine(item.text).trim()}
          </Text>
        )
      })}
    </Box>
  )

  const boardRows = compact ? 2 : 1
  const boardWindow = windowOf(d.board, clamp(s.boardSel, d.board.length), Math.max(1, Math.floor((bodyHeight - 1) / boardRows)))
  const boardHeading = panelView(d.board, "open", BOARD_LABELS)
  const boardPane = (
    <Box flexDirection="column" width={leftWidth} height={bodyHeight} overflow="hidden" flexShrink={0}>
      <Text wrap="truncate-end">
        <Text bold color="yellow">{boardHeading.heading}</Text> <Text color="gray">{boardHeading.meta}</Text>
      </Text>
      {s.board === null ? <Text color="gray">Reading attention…</Text> : null}
      {s.board !== null && d.board.length === 0 && d.openCount > 0 ? (
        <Text color="gray">No open item matches this search — {d.openCount} still wait across the chronicle.</Text>
      ) : null}
      {boardWindow.items.map((item, index) => {
        const isSelected = boardWindow.start + index === clamp(s.boardSel, d.board.length)
        const number = d.rowByName(item.episode)?.number
        const head = (
          <>
            <Text color="yellow">?</Text> <Text color="yellow">{String(number ?? "·").padStart(numberWidth)}</Text> {cleanLine(item.id)}
            <Text color="gray"> · {item.asked ?? ""}</Text>
          </>
        )
        return compact ? (
          <Box key={`${item.episode}:${item.id}`} flexDirection="column">
            <Text wrap="truncate-end" inverse={isSelected}>{head}</Text>
            <Text wrap="truncate-end" color={isSelected ? undefined : "gray"}>  {cleanLine(item.question)}</Text>
          </Box>
        ) : (
          <Text key={`${item.episode}:${item.id}`} wrap="truncate-end" inverse={isSelected}>
            {head} <Text>{cleanLine(item.question)}</Text>
          </Text>
        )
      })}
    </Box>
  )

  const itemBody = (item: BoardItem, width: number) => (
    <>
      <Text bold wrap="wrap">{clean(item.question)}</Text>
      {item.unlocks ? <Text wrap="wrap" color="green">unlocks: {clean(item.unlocks)}</Text> : null}
      <Text color="gray" wrap="truncate-end">
        {cleanLine(item.id)} · {d.rowByName(item.episode)?.number ?? ""} {cleanLine(d.rowByName(item.episode)?.title ?? item.episode)}
        {item.asked ? ` · asked ${item.asked}` : ""}
      </Text>
      {item.state === "answered" ? (
        <Text wrap="wrap" color="cyan">
          answered{item.answered_at ? ` ${item.answered_at.slice(0, 10)}` : ""}: {clean(item.answer ?? "")}
        </Text>
      ) : null}
      {(item.context ?? []).length ? <Text color="gray">{ROOM_LABELS.context}</Text> : null}
      {(item.context ?? []).map((cited) => (
        <Box key={cited.ref} flexDirection="column">
          <Text color="blue" wrap="truncate-middle">› {cleanLine(cited.ref)}{cited.exists ? "" : " (missing)"}</Text>
          {cited.excerpt ? (
            <Box height={Math.min(6, clean(cited.excerpt).split("\n").length)} overflow="hidden" width={width}>
              <Text wrap="wrap" color="gray">{clean(cited.excerpt)}</Text>
            </Box>
          ) : null}
        </Box>
      ))}
    </>
  )

  const goal = d.detail?.summary?.goal ? cleanLine(d.detail.summary.goal.replace(/^\s*(["'])([\s\S]*)\1\s*$/, "$2")).replace(/\s+/g, " ").trim() : ""
  const openHere = d.currentRow ? (s.board ?? []).filter((item) => item.episode === d.currentRow!.name).length : 0
  const textWidth = Math.max(10, rightWidth - (compact ? 0 : 1))
  const linesOf = (text: string, cap: number) => Math.min(cap, Math.max(1, wrapSegments([{ text, style: "text" }], textWidth).length))
  const titleLines = d.currentRow ? linesOf(`${d.currentRow.number ?? "·"} ${d.currentRow.title}`, 3) : 0
  const goalLines = goal ? linesOf(goal, compact ? 6 : 8) : 0
  // The episodes this one continues from or relates to, by number where it has one.
  const lineage = d.currentRow?.lineage.length
    ? (["continues from", "relates to", "branch of"] as const)
        .map((kind) => {
          const targets = d.currentRow!.lineage.filter((link) => link.kind === kind).map((link) => (link.number !== undefined ? String(link.number) : link.target))
          return targets.length ? `${kind} ${targets.join(", ")}` : ""
        })
        .filter(Boolean)
        .join(" · ")
    : ""
  const fixedLines = titleLines + 2 + (openHere ? 1 : 0) + (lineage ? 1 : 0) + goalLines + (d.detail?.error ? 1 : 0) + 1
  const fileWindow = windowOf(d.files, clamp(s.fileSel, d.files.length), Math.max(1, bodyHeight - fixedLines))
  const detailPane = (
    <Box flexDirection="column" width={rightWidth} height={bodyHeight} overflow="hidden" paddingLeft={compact ? 0 : 1}>
      <Box flexDirection="column" flexShrink={0}>
      {s.view === "attention" ? (
        d.boardItem ? itemBody(d.boardItem, rightWidth - 1) : <Text color="gray">Nothing selected.</Text>
      ) : d.currentRow ? (
        <>
          <Box height={titleLines} overflow="hidden" flexShrink={0}>
            <Text bold wrap="wrap">
              <Text color="yellow">{d.currentRow.number ?? "·"}</Text> {d.currentRow.title}
            </Text>
          </Box>
          <Text color="gray" wrap="truncate-end">
            {[formatDate(d.currentRow.date), d.currentRow.status, d.currentRow.type].filter(Boolean).join(" · ")}
            {d.currentRow.structured ? "" : " · no episode.yaml"}
            {d.currentRow.audience === "community" ? " · community" : ""}
          </Text>
          <Text color="green" wrap="truncate-end">
            reading: {d.currentRow.readings.direction} · {d.currentRow.readings.theme} · {d.currentRow.readings.arc}
          </Text>
          {openHere ? <Text color="yellow">? {openHere} open question{openHere === 1 ? "" : "s"} · a</Text> : null}
          {lineage ? <Text color="cyan" wrap="truncate-end">↗ {lineage}</Text> : null}
          {goal ? (
            <Box height={goalLines} overflow="hidden" flexShrink={0}>
              <Text wrap="wrap">{goal}</Text>
            </Box>
          ) : null}
          {d.detail?.error ? <Text color="red">{cleanLine(d.detail.error)}</Text> : null}
          <Text color="gray" wrap="truncate-end">
            {"── "}
            {d.files.length}
            {d.files.length >= MAX_FILES ? "+" : ""} file{d.files.length === 1 ? "" : "s"}
            {s.view === "files" ? "" : " · Enter"}
            {" ──"}
          </Text>
          {fileWindow.items.map((file, index) => {
            const isSelected = s.view === "files" && fileWindow.start + index === clamp(s.fileSel, d.files.length)
            return (
              <Text key={file.relativePath} wrap="truncate-start" inverse={isSelected} color={file.kind === "text" ? "blue" : "gray"}>
                {/* Changed in the last 15 minutes: what an agent beside you is touching. */}
                {Date.now() - Date.parse(file.modifiedAt) < 15 * 60_000 ? <Text color="green">● </Text> : null}
                {cleanLine(file.relativePath)}
                {file.kind === "text" ? "" : ` · ${file.kind}`}
              </Text>
            )
          })}
        </>
      ) : (
        <Text color="gray">Nothing selected.</Text>
      )}
      </Box>
    </Box>
  )

  const fileBody = s.open ? (
    <Box flexDirection="column" height={bodyHeight} overflow="hidden">
      {s.open.empty ? <Text color="gray">(empty file)</Text> : null}
      {s.open.view.lines.slice(s.open.scroll, s.open.scroll + bodyHeight).map((line, index) => (
        <Segments key={s.open!.scroll + index} segments={line.segments} selectedRef={s.open!.refSel} />
      ))}
    </Box>
  ) : null

  /** How many screen rows these lines take inside an overlay. */
  const rowsOf = (texts: string[]) =>
    Math.max(1, texts.reduce((sum, text) => sum + wrapSegments([{ text, style: "text" }], Math.max(10, columns - 4)).length, 0))

  // Children never shrink: a fixed-height box clips what does not fit instead
  // of squeezing rows to zero height, where Ink draws them over each other.
  const box = (color: string, children: React.ReactNode) => (
    <Box flexDirection="column" borderStyle="round" borderColor={color} paddingLeft={1} paddingRight={1} flexGrow={1} height={bodyHeight} overflow="hidden">
      <Box flexDirection="column" flexShrink={0}>
        {children}
      </Box>
    </Box>
  )

  /** The marks window's reply as screen rows, and how many of them fit between its head and its keys. */
  function marksLayout(top: Extract<Overlay, { type: "marks" }>): { layout: ReplyLayout; room: number } {
    const blocks = top.vessel?.blocks ?? []
    const draft = top.note ? { part: clamp(top.selected, blocks.length), text: clean(top.note.value), author: ui.current.reader?.name, busy: top.note.busy, error: top.note.error } : undefined
    // Notes not sent yet, beside their blocks: this instance's own (the open box shows its own on the selected block),
    // and those other miadi-chronicles on this host are writing, with where.
    const writingOn = draft ? blocks[draft.part]?.index : undefined
    const pending: PendingNote[] = (top.pending ?? []).flatMap((note) => {
      const part = blocks.findIndex((block) => block.index === note.block)
      if (part === -1) return []
      const own = isOwn(note)
      if (own && note.block === writingOn) return []
      const label = own ? "not sent" : alive(note.instance.pid) ? `writing in ${note.instance.where}` : `not sent, in ${note.instance.where}`
      return [{ part, author: note.author, label, text: clean(note.text) }]
    })
    // The app's presence on this very reply: the cockpit, and terminals whose words this host does not hold.
    const here = instanceRef.current?.where
    const local = new Set((top.pending ?? []).map((note) => note.instance.where))
    for (const entry of top.presence ?? []) {
      if (entry.doc !== top.vessel?.doc) continue
      if (entry.client === "terminal" && (entry.where === here || local.has(entry.where))) continue
      const part = blocks.findIndex((block) => block.index === entry.block)
      if (part !== -1) pending.push({ part, author: entry.person_name, label: presenceLabel(entry) })
    }
    const layout = replyLayout(blocks, top.marks ?? [], Math.max(20, columns - 4), (iso) => whenOf(iso), draft, pending)
    const unplacedRows = layout.unplaced.length ? 1 + Math.min(4, layout.unplaced.length) : 0
    const above = 1 + (!top.vessel && !top.error ? 1 : 0) + (top.error ? rowsOf([cleanLine(top.error)]) : 0)
    return { layout, room: Math.max(1, bodyHeight - 2 - above - unplacedRows - 1) }
  }

  /** The `?` list as screen rows: each entry wrapped to the width, its key on its first row. */
  function helpLayout(): { rows: Array<{ key?: string; write?: boolean; text: string }>; room: number } {
    const entries: Array<{ key: string; write?: boolean; text: string }> = [
      { key: "/", text: "filter · Tab title or full text (in a file: next reference)" },
      { key: "!", text: "the chronicle's attention board" },
      { key: "↑↓ j k", text: "move · PgUp PgDn g G jump" },
      { key: "Enter l →", text: "open · Esc h ← back · q quit · Q quit from any window" },
      ...actions.map((action) => ({ key: action.key, write: action.effect === "write", text: `${action.description ?? action.label}${action.effect === "write" ? " (writes)" : ""}` })),
      { key: "In a circle", text: "⏎ enters a ceremony · n opens one. In a ceremony: Tab turns or diary · s speak · w witness · d diary · x close · e its episode · o its pages. Turns are read again every 10 s." },
      { key: "In the sessions list (T)", text: "⏎ on the right · + below it · e its episode · F focus the right · X detach · m mark its agent's last reply · D deliver the marks. Alt+s in a split comes back." },
      { key: "In the marks window (m)", text: `every block whole, its marks beside it · ↑↓ block · PgUp PgDn Space page · g G first, last · ⏎ write a note beside the block, signed as you (⏎ sends, Esc keeps it unsent beside the block, emptied it drops) · + 👍 and - 👎 on the block · o another reply where notes wait · D deliver: the review is shown first and pasted on y. Enter is pressed after it when you hold tide_submit, unless ${SUBMIT_ON_DELIVER_ENV}=off; s switches it for that delivery.` },
      { key: "y", write: true, text: "wherever an act is shown before it is done (D, t, B, inquiries): y does it, Esc does not." },
    ]
    const width = Math.max(20, columns - 4)
    const rows: Array<{ key?: string; write?: boolean; text: string }> = []
    for (const entry of entries) {
      // Two columns narrower: continuation rows are indented by two, and would lose their last two characters.
      const lines = wrapSegments([{ text: `${entry.key} ${entry.text}`, style: "text" }], width - 2).map((line) => line.map((part) => part.text).join(""))
      lines.forEach((line, index) => {
        if (index === 0) rows.push({ key: entry.key, write: entry.write, text: line.slice(entry.key.length) })
        else rows.push({ text: `  ${line}` })
      })
    }
    return { rows, room: Math.max(1, bodyHeight - 4) }
  }

  const overlayBody = (() => {
    const top = s.overlays[s.overlays.length - 1]?.overlay
    if (!top) return null
    if (top.type === "doors") {
      return box(
        "yellow",
        <>
          <Text bold wrap="truncate-end">Doors · {cleanLine(top.doors.title)}</Text>
          {top.doors.note ? <Text color="gray" wrap="wrap">{cleanLine(top.doors.note)}</Text> : null}
          {top.doors.doors.map((door, index) =>
            compact ? (
              <Box key={`${door.label}-${index}`} flexDirection="column">
                <Text inverse={index === top.selected} color="yellow">{cleanLine(door.label)}</Text>
                <Text wrap="truncate-end">  {link(door.url)}</Text>
              </Box>
            ) : (
              <Text key={`${door.label}-${index}`} wrap="truncate-end" inverse={index === top.selected}>
                <Text color="yellow">{cleanLine(door.label).padEnd(16)}</Text> {link(door.url)}
              </Text>
            ),
          )}
          <Text color="gray">↑↓ · Enter opens · r QR · Esc</Text>
        </>,
      )
    }
    if (top.type === "qr") {
      const lines = qrLines(top.door.url, top.invert)
      const local = /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(top.door.url) || top.door.url.startsWith("file:")
      // A QR cut by the screen does not scan: say so instead (UI review, F9).
      const room = bodyHeight - 2
      if (lines.length > room) {
        return box(
          "yellow",
          <>
            <Text bold>QR · {cleanLine(top.door.label)}</Text>
            <Text wrap="wrap" color="yellow">This code needs {lines.length + 2} rows and the screen has {bodyHeight}. Enlarge the terminal, or open the address:</Text>
            <Text wrap="wrap">{link(top.door.url)}</Text>
            <Text color="gray">Esc</Text>
          </>,
        )
      }
      const spare = room - lines.length
      return box(
        "yellow",
        <>
          {spare >= 1 ? <Text bold wrap="truncate-end">QR · {cleanLine(top.door.label)}</Text> : null}
          {lines.map((line, index) => (
            <Text key={index}>{line}</Text>
          ))}
          {spare >= 2 ? <Text wrap="truncate-end">{link(top.door.url)}</Text> : null}
          {local && spare >= 4 ? (
            <Text color="yellow" wrap="wrap">This address opens only on this machine. Set MIADI_URL_BASE_INTERNAL for a room a phone can open.</Text>
          ) : null}
          {spare >= 3 ? <Text color="gray">i inverts · Esc</Text> : null}
        </>,
      )
    }
    if (top.type === "proof") {
      return box(
        "yellow",
        <>
          <Text bold wrap="truncate-end">Proof · {d.rowByName(top.episode)?.number ?? cleanLine(top.episode)}</Text>
          {!top.status && !top.error ? <Text color="gray">Asking git and the wheel…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {top.status?.closing.map((stage) => (
            <Box key={stage.stage} flexDirection="column">
              <Text wrap="truncate-end">
                <Text color={stage.state === "proven" ? "green" : stage.state === "owed" ? "yellow" : "red"}>
                  {stage.state === "proven" ? "✓" : stage.state === "owed" ? "…" : "✗"} {stage.stage}
                </Text>
                {compact ? null : <Text color="gray">  {cleanLine(stage.observed)}</Text>}
              </Text>
              {compact ? <Text color="gray" wrap="truncate-end">  {cleanLine(stage.observed)}</Text> : null}
            </Box>
          ))}
          {top.status?.drift.map((line) => (
            <Text key={line} color="yellow" wrap="wrap">
              drift: {cleanLine(line)}
            </Text>
          ))}
          <Text color="gray">Esc</Text>
        </>,
      )
    }
    if (top.type === "input") {
      const inner = Math.max(10, columns - 4)
      const choices = top.choices ?? []
      const focus = clamp(top.focus ?? 0, choices.length)
      const hintLines = top.hint ? Math.min(3, wrapSegments([{ text: cleanLine(top.hint), style: "text" }], inner).length) : 0
      const choiceText = (choice: (typeof choices)[number]) => cleanLine(choice.shown?.[choice.index] ?? choice.values[choice.index] ?? "")
      // Choices share a line when they fit, else take one each (a phone).
      const stacked = stringWidth(choices.map((choice) => `${choice.label} ${choiceText(choice)}`).join("  ")) > inner
      const choiceLines = choices.length ? (stacked ? choices.length : 1) : 0
      // The candidates of a completion sit under the words: a window of them around the one chosen.
      const list = top.completion
      const listRoom = list ? Math.max(1, Math.min(list.candidates.length, 8, Math.floor((bodyHeight - 2) / 2))) : 0
      const listFrom = list ? clamp(list.selected - Math.floor(listRoom / 2), Math.max(1, list.candidates.length - listRoom + 1)) : 0
      const listLines = list ? listRoom + (list.candidates.length > listRoom ? 1 : 0) : 0
      // The end of what is typed stays in view, however long a turn grows.
      const room = Math.max(1, bodyHeight - 2 - (1 + hintLines + choiceLines + listLines + (top.busy || top.error ? 1 : 0) + 1))
      const typed = clean(top.value)
        .split("\n")
        .flatMap((paragraph) => wrapSegments([{ text: paragraph, style: "text" }], inner - 2).map((line) => line.map((part) => part.text).join("")))
      const shown = typed.slice(-room)
      return box(
        "cyan",
        <>
          <Text bold wrap="truncate-end">{cleanLine(top.title)}</Text>
          {top.hint ? (
            <Box height={hintLines} overflow="hidden" flexShrink={0}>
              <Text color="gray" wrap="wrap">{cleanLine(top.hint)}</Text>
            </Box>
          ) : null}
          {shown.map((line, index) => (
            <Text key={index} wrap="truncate-end">
              <Text color="cyan">{index === 0 && typed.length <= room ? "› " : "  "}</Text>
              {line}
              {index === shown.length - 1 && !top.busy ? <Text inverse> </Text> : null}
            </Text>
          ))}
          {list ? (
            <Box flexDirection="column" flexShrink={0}>
              {list.candidates.slice(listFrom, listFrom + listRoom).map((candidate, offset) => {
                const at = listFrom + offset
                return (
                  <Text key={`${at}-${candidate.label}`} wrap="truncate-end">
                    <Text color={at === list.selected ? "yellow" : "gray"}>{at === list.selected ? "▸ " : "  "}</Text>
                    <Text inverse={at === list.selected}>{cleanLine(candidate.label)}</Text>
                    {candidate.detail ? <Text color="gray"> {cleanLine(candidate.detail)}</Text> : null}
                  </Text>
                )
              })}
              {list.candidates.length > listRoom ? (
                <Text color="gray" wrap="truncate-end">
                  {"  "}
                  {list.selected + 1} of {list.candidates.length}
                </Text>
              ) : null}
            </Box>
          ) : null}
          {choices.length ? (
            <Box flexDirection={stacked ? "column" : "row"} flexShrink={0}>
              {choices.map((choice, index) => (
                <Text key={choice.label} wrap="truncate-end">
                  <Text color={index === focus ? "yellow" : "gray"}>{choice.label} </Text>
                  <Text inverse={index === focus}>{choiceText(choice)}</Text>
                  {stacked ? "" : "  "}
                </Text>
              ))}
            </Box>
          ) : null}
          {top.busy ? <Text color="gray">Sending…</Text> : top.error ? <Text color="red" wrap="truncate-end">{cleanLine(top.error)}</Text> : null}
          <Text color="gray" wrap="truncate-end">
            {list
              ? "↑↓ choose · Tab or Enter takes it · Esc closes the list"
              : `${top.complete ? "Tab completes · " : ""}${top.enter ?? "Enter sends"}${choices.length ? ` · ↑↓ ${choices.length > 1 ? "change · Tab next" : "change"}` : ""} · Esc ${top.kept ? "keeps it" : "cancels"}`}
          </Text>
        </>,
      )
    }
    if (top.type === "panel") {
      const view = panelView(top.items, top.view, ROOM_LABELS, top.parseError)
      const panelWindow = windowOf(view.shown, clamp(top.selected, view.shown.length), Math.max(1, Math.floor((bodyHeight - 5) / 2)))
      return box(
        "yellow",
        <>
          <Text wrap="truncate-end">
            <Text bold>{view.heading}</Text> <Text color="gray">· {d.rowByName(top.episode)?.number ?? cleanLine(top.episode)} · {view.meta}</Text>
          </Text>
          <Text>
            <Text color={view.view === "open" ? "yellow" : "gray"}>{ROOM_LABELS.openTab}</Text>
            <Text color="gray"> | </Text>
            <Text color={view.view === "history" ? "yellow" : "gray"}>{ROOM_LABELS.historyTab}</Text>
          </Text>
          {panelWindow.items.map((item, index) => {
            const isSelected = panelWindow.start + index === clamp(top.selected, view.shown.length)
            return (
              <Box key={item.id} flexDirection="column">
                <Text wrap="truncate-end" inverse={isSelected}>
                  <Text color={item.state === "open" ? "yellow" : "green"}>{item.state === "open" ? "?" : "✓"}</Text> {cleanLine(item.id)}
                </Text>
                <Text wrap="truncate-end" color={isSelected ? undefined : "gray"}>
                  {"  "}
                  {cleanLine(item.state === "open" ? item.question : item.answer ?? item.question)}
                </Text>
              </Box>
            )
          })}
          <Text color="gray" wrap="truncate-end">Tab open | history · Enter reads · Esc</Text>
        </>,
      )
    }
    if (top.type === "item") {
      return box(
        "yellow",
        <>
          {itemBody(top.item, columns - 4)}
          <Text color="gray" wrap="wrap">
            {top.item.state === "open" ? (s.mayAnswer ? "Enter answers · " : `${readOnlyLabel(TOKEN_ENV)} · `) : ""}e opens its episode · Esc
          </Text>
        </>,
      )
    }
    if (top.type === "confirm") {
      const room = Math.max(1, bodyHeight - 2 - (2 + (top.busy ? 1 : 0) + (top.error ? 1 : 0)))
      return box(
        "red",
        <>
          <Text bold wrap="truncate-end">{cleanLine(top.title)}</Text>
          <Box flexDirection="column" height={Math.min(room, rowsOf(top.lines.map((line) => cleanLine(line.text))))} overflow="hidden" flexShrink={0}>
            <Box flexDirection="column" flexShrink={0}>
              {top.lines.map((line, index) => (
                <Text key={index} wrap="wrap" color={line.tone === "warn" ? "yellow" : line.tone === "meta" ? "gray" : undefined}>
                  {cleanLine(line.text)}
                </Text>
              ))}
            </Box>
          </Box>
          {top.busy ? <Text color="gray">Working…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          <Text wrap="truncate-end">
            {top.yes && !top.busy ? (
              <>
                <Text color="red" bold>y</Text> {top.yes} ·{" "}
              </>
            ) : null}
            {top.choice && !top.busy ? (
              <>
                <Text color="yellow">{top.choice.key}</Text> {top.choice.label}: {top.choice.on ? "on" : "off"} ·{" "}
              </>
            ) : null}
            <Text color="gray">{top.busy ? "" : "Esc cancels"}</Text>
          </Text>
        </>,
      )
    }
    if (top.type === "teams") {
      const teams = top.choices.teams
      const at = clamp(top.selected, teams.length)
      const chosen = teams[at]
      const listWindow = windowOf(teams, at, Math.max(1, bodyHeight - 7))
      const liveOn = (id: string) => top.live.filter((l) => l.team.id === id).length
      return box(
        "green",
        <>
          <Text bold wrap="truncate-end">
            New session <Text color="gray">· which team will it work on?</Text>
          </Text>
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {listWindow.items.map((team, index) => (
            <Text key={team.id} wrap="truncate-end" inverse={listWindow.start + index === at}>
              <Text bold>{cleanLine(team.id).padEnd(4)}</Text>
              {cleanLine(team.name ?? "unnamed")}
              <Text color="gray">
                {team.level ? ` · ${cleanLine(team.level)}` : ""}
                {liveOn(team.id) ? ` · ${liveOn(team.id)} live` : ""}
              </Text>
            </Text>
          ))}
          {chosen?.summary ? (
            <Box height={3} overflow="hidden" flexShrink={0}>
              <Text color="gray" wrap="wrap">{cleanLine(chosen.summary)}</Text>
            </Box>
          ) : null}
          <Text color="gray" wrap="truncate-end">↑↓ · ⏎ choose · Esc cancels</Text>
        </>,
      )
    }
    if (top.type === "sessions") {
      const rows = sessionRowsOf(top)
      // Marks and delivery, offered where the app is on this machine and the reader holds them.
      const markKeys = `${marksRefusal(MARK_PERMISSIONS.annotate) ? "" : " · m marks"}${marksRefusal(MARK_PERMISSIONS.deliver) ? "" : " · D deliver"}`
      // Under the list, what the selected session's agent did.
      const panelRows = bodyHeight >= 20 ? 7 : 0
      const listWindow = windowOf(rows, clamp(top.selected, rows.length), Math.max(1, bodyHeight - 5 - panelRows))
      const chosen = rows[clamp(top.selected, rows.length)]
      const agent = chosen ? agentOf(agentsRef.current.list, chosen.session.name, chosen.session.paneId) : undefined
      const digest = agent ? digestsRef.current.get(agent.sessionId) : undefined
      const d = digest?.digest
      // When the session was last heard from: the digest's own times, the live registry's and the binding line's (MF13).
      const lastHeard = latestTime(d?.lastAt, agent?.updatedAt, agent?.lastSeen)
      const panel: Array<{ text: string; color?: string }> = !chosen
        ? []
        : !hooksCommand()
          ? [{ text: "What a session did needs @miadi/hooks-interpreter beside the browser.", color: "gray" }]
          : agentsRef.current.error
            ? [{ text: `The session reader: ${agentsRef.current.error}`, color: "yellow" }]
            : !agent
              ? [{ text: agentsRef.current.at ? "No agent session is joined to this pane." : "Reading which agent runs here…", color: "gray" }]
              : [
                  {
                    text: `◉ ${[agent.agent ?? "agent", agent.name, agent.team ? `team ${agent.team}` : "", agent.status, lastHeard ? `last ${whenOf(lastHeard)}` : ""].filter(Boolean).join(" · ")}`,
                    color: "cyan",
                  },
                  ...(digest?.error ? [{ text: digest.error, color: "yellow" }] : []),
                  ...(!d && !digest?.error ? [{ text: "Reading what it did…", color: "gray" }] : []),
                  ...(d
                    ? [
                        { text: `asked (${d.prompts}): ${d.asked.at(-1) ?? "nothing yet"}` },
                        // What was typed last, when it is not the last request again (a seat steering with send-keys lands here too).
                        ...(d.typedLast?.text && d.typedLast.text.slice(0, 40) !== (d.asked.at(-1) ?? "").slice(0, 40) ? [{ text: `typed last: ${d.typedLast.text}`, color: "gray" }] : []),
                        { text: `wrote ${d.files} file${d.files === 1 ? "" : "s"}${d.wrote.length ? ` · ${d.wrote.map((file) => file.split("/").slice(-2).join("/")).join(", ")}` : ""}` },
                        { text: `commits ${d.commits} · pushes ${d.pushed}${d.published.length ? ` · published ${d.published.slice(-2).join(", ")}` : ""}`, color: "gray" },
                        ...(d.lastReply ? [{ text: `said: ${d.lastReply}`, color: "gray" }] : []),
                      ]
                    : []),
                ]
      const focusLabel = top.episode ? episodeLabel(top.episode) : ""
      const now = Date.now() / 1000
      return box(
        "green",
        <>
          <Text bold wrap="truncate-end">
            Sessions{" "}
            <Text color="gray">
              · {insideTmux() ? "Enter opens one beside the chronicle" : "Enter hands this terminal to it; prefix d comes back"}
            </Text>
          </Text>
          {!top.sessions && !top.error ? <Text color="gray">Asking tmux…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {rows.length && focusLabel ? (
            <Text color="gray" wrap="truncate-end">
              {rows.some((row) => row.here) ? `${focusLabel} first` : `none works in ${focusLabel}`} · ● has a client · ○ has none
            </Text>
          ) : null}
          {listWindow.items.map((row, index) => {
            const isSelected = listWindow.start + index === clamp(top.selected, rows.length)
            const where = row.episode ? episodeLabel(row.episode) : ""
            const slot = s.beside?.slots.findIndex((candidate) => candidate.session === row.session.name) ?? -1
            return (
              <Text key={row.session.name} wrap="truncate-end" inverse={isSelected}>
                {slot >= 0 ? <Text color="cyan">{slot === 0 ? "⇆ " : "⇣ "}</Text> : null}
                <Text color={row.session.attached ? "green" : "gray"}>{row.session.attached ? "●" : "○"}</Text>{" "}
                <Text bold={row.here}>{cleanLine(row.session.name)}</Text>
                <Text color="gray">
                  {[where, cleanLine(row.session.command), idleFor(row.session.activity, now), row.own ? "this browser" : ""].filter(Boolean).map((part) => ` · ${part}`).join("")}
                </Text>
              </Text>
            )
          })}
          {panelRows ? (
            <Box flexDirection="column" height={panelRows} overflow="hidden" flexShrink={0} borderStyle="single" borderTop borderBottom={false} borderLeft={false} borderRight={false} borderColor="gray">
              <Box flexDirection="column" flexShrink={0}>
                {panel.map((line, index) => (
                  <Text key={index} wrap="truncate-end" color={line.color}>
                    {cleanLine(line.text)}
                  </Text>
                ))}
              </Box>
            </Box>
          ) : null}
          <Text color="gray" wrap="truncate-end">
            {insideTmux()
              ? compact
                ? `⏎ right · + below · e · N new · ${s.beside ? "F X · " : ""}${markKeys ? `${markKeys.replace(/ · /g, " ").trim()} · ` : ""}Esc`
                : `↑↓ · ⏎ on the right · + below it (up to ${MAX_BESIDE}) · e its episode · N new on a team${s.beside ? " · F focus · X detach" : ""}${markKeys} · Esc`
              : `↑↓ · ⏎ open · e its episode · N new on a team${markKeys} · Esc`}
          </Text>
        </>,
      )
    }
    if (top.type === "marks") {
      const blocks = top.vessel?.blocks ?? []
      const marks = top.marks ?? []
      const selected = clamp(top.selected, blocks.length)
      const { layout, room } = marksLayout(top)
      const writing = top.note !== undefined
      // While a note is written, the block and a few rows before and after it stay in view as it grows.
      const scroll = writing ? revealDraft(layout, selected, top.scroll ?? 0, room) : shownScroll(layout, selected, top.scroll ?? 0, room)
      const shown = layout.rows.slice(scroll, scroll + room)
      const digits = layout.gutter - 2
      const mayDeliver = !marksRefusal(MARK_PERMISSIONS.deliver)
      const sideTone = (tone: string) =>
        tone === "author" || tone === "count" ? "magenta" : tone === "writer" || tone === "prompt" || tone === "pending" ? "cyan" : tone === "error" ? "red" : tone === "note" || tone === "draft" ? undefined : "gray"
      const unplacedShown = layout.unplaced.slice(-4)
      return box(
        "magenta",
        <>
          <Text bold wrap="truncate-end">
            Marks · {top.session} <Text color="gray">· {top.pane}{top.vessel?.agent ? ` · ${top.vessel.agent}` : ""}{top.vessel?.fetchedAt ? ` · fetched ${whenOf(top.vessel.fetchedAt)}` : ""} · {marks.length} mark{marks.length === 1 ? "" : "s"}</Text>
            {top.pending?.length ? <Text color="cyan">{` · ${top.pending.length} not sent`}</Text> : null}
            {top.other ? <Text color="yellow">{` · ${top.other.count} not sent on another reply (o)`}</Text> : null}
          </Text>
          {!top.vessel && !top.error ? <Text color="gray">Fetching the agent's last reply from {top.pane}…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {/* Every block whole, wrapped, with its marks beside it (or under it when the screen is narrow). */}
          <Box flexDirection="column" height={room} overflow="hidden" flexShrink={0}>
            {shown.map((row, index) => {
              const isSelected = row.part === selected
              const block = blocks[row.part]
              const atCursor = writing && !top.note?.busy && scroll + index === layout.cursorRow
              return (
                <Text key={scroll + index} wrap="truncate-end">
                  <Text color={writing && isSelected ? "cyan" : "magenta"}>{isSelected ? "▌" : " "}</Text>
                  <Text color="yellow" inverse={isSelected && row.first}>{row.first && block ? String(block.index).padStart(digits) : " ".repeat(digits)}</Text>
                  {" "}
                  {/* The blocks around the one being marked stay readable, a step back. */}
                  <Text color={writing && !isSelected ? "gray" : undefined}>{layout.beside ? padTo(row.text, layout.textWidth) : row.side.length ? "  " : row.text}</Text>
                  {layout.beside ? <Text color="gray">{" │ "}</Text> : null}
                  {row.side.map((part, at) => (
                    <Text key={at} color={sideTone(part.tone)}>{part.text}</Text>
                  ))}
                  {atCursor ? <Text inverse> </Text> : null}
                </Text>
              )
            })}
          </Box>
          {unplacedShown.length ? <Text color="gray" wrap="truncate-end">── marks no block holds ──</Text> : null}
          {unplacedShown.map((mark) => (
            <Text key={mark.id} wrap="truncate-end">
              <Text color="magenta">✎ {mark.author ?? "(unsigned)"}</Text>
              <Text color="gray">
                {mark.basis ? ` · ${mark.basis}` : ""}
                {mark.at ? ` · ${whenOf(mark.at)}` : ""}
                {" · block ?"}
              </Text>{" "}
              {cleanLine(mark.text)}
            </Text>
          ))}
          <Text color="gray" wrap="truncate-end">
            {/* Where the window is comes first, so a narrow screen keeps it. */}
            {layout.rows.length > room ? <Text color="magenta">{`rows ${scroll + 1}–${Math.min(layout.rows.length, scroll + room)} of ${layout.rows.length} · `}</Text> : null}
            {writing
              ? <Text color="cyan">{`Your note on block ${blocks[selected]?.index ?? "?"}, signed as ${s.reader?.name ?? "you"} · ⏎ sends it · ${kept ? "Esc keeps it unsent" : "Esc cancels"} · nothing is delivered until D`}</Text>
              : `↑↓ block · PgUp PgDn page · ⏎ mark it · + 👍 - 👎${top.other ? " · o other reply" : ""}${mayDeliver ? ` · ${deliverWord()}` : ""} · Esc`}
          </Text>
        </>,
      )
    }
    if (top.type === "drafts") {
      const entries = top.answer?.drafts ?? []
      const room = Math.max(1, Math.floor((bodyHeight - 2 - 3) / 2))
      const window = windowOf(entries, clamp(top.selected, entries.length), room)
      return box(
        "magenta",
        <>
          <Text bold wrap="truncate-end">
            {top.answer?.preview ? "Drafts you showed" : "Drafts shown to you"}
            <Text color="gray"> · by their relations, never their words</Text>
          </Text>
          {!top.answer && !top.error ? <Text color="gray">Asking the app…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {top.answer && entries.length === 0 ? <Text color="gray" italic>No draft is shown to you yet. An author shows one to you by name.</Text> : null}
          {window.items.map((entry, index) => {
            const isSelected = window.start + index === clamp(top.selected, entries.length)
            const relations = relationsOf(entry.draft)
            return (
              <Box key={entry.draft.id} flexDirection="column">
                <Text wrap="truncate-end" inverse={isSelected}>
                  <Text color={entry.draft.preparing ? "magenta" : "gray"}>{entry.draft.preparing ? "✎" : "·"}</Text> {cleanLine(shownLine(entry))}
                </Text>
                <Text wrap="truncate-end" color="gray">
                  {"  "}
                  {relations.length ? relations.map(cleanLine).join("  ") : entry.draft.preparing ? "no relation it may show you" : "no longer being prepared"}
                </Text>
              </Box>
            )
          })}
          {top.busy ? <Text color="gray">Asking…</Text> : null}
          <Text color="gray" wrap="truncate-end">↑↓ · ⏎ its relations · i ask what it implies · r again · Esc</Text>
        </>,
      )
    }
    if (top.type === "draft") {
      const { entry } = top
      const relations = relationsOf(entry.draft)
      const request = entry.request
      const said = request?.wording ? wrapSegments([{ text: clean(request.wording), style: "text" }], Math.max(10, columns - 6)).map((line) => line.map((part) => part.text).join("")) : []
      const saidShown = said.slice(0, Math.max(0, Math.floor((bodyHeight - 2) / 3)))
      const room = Math.max(1, bodyHeight - 2 - (3 + (request ? 1 + saidShown.length : 0) + (top.error || top.busy ? 1 : 0)))
      const window = windowOf(relations, clamp(top.selected, relations.length), room)
      return box(
        "magenta",
        <>
          <Text bold wrap="truncate-end">{cleanLine(shownLine(entry))}</Text>
          {request ? (
            <Text wrap="truncate-end" color={request.state === "answered" ? "green" : "yellow"}>
              Your question: {REQUEST_WORDS[request.state]}
              {request.about_version ? <Text color="gray"> · about v{request.about_version}</Text> : null}
            </Text>
          ) : null}
          {saidShown.map((line, index) => (
            <Text key={index} wrap="truncate-end">
              {"  "}
              {line}
            </Text>
          ))}
          {relations.length === 0 ? <Text color="gray" italic>{entry.draft.preparing ? "It names nothing this reader may open." : "It is no longer being prepared: its relations are not shown."}</Text> : null}
          {window.items.map((relation, index) => {
            const isSelected = window.start + index === clamp(top.selected, relations.length)
            return (
              <Text key={relation} wrap="truncate-end" inverse={isSelected}>
                <Text color="magenta">↗</Text> {cleanLine(relation)}
              </Text>
            )
          })}
          {top.busy ? <Text color="gray">Asking…</Text> : top.error ? <Text color="red" wrap="truncate-end">{cleanLine(top.error)}</Text> : null}
          <Text color="gray" wrap="truncate-end">↑↓ · ⏎ its doors · e the episode · {entry.may_ask ? "i ask what it implies · " : ""}Esc</Text>
        </>,
      )
    }
    if (top.type === "holdings") {
      const items = top.holdings?.items ?? []
      const errors = top.holdings?.errors ?? []
      const room = Math.max(1, Math.floor((bodyHeight - 2 - (3 + Math.min(errors.length, 2))) / 2))
      const window = windowOf(items, clamp(top.selected, items.length), room)
      return box(
        "blue",
        <>
          <Text bold wrap="truncate-end">
            Holds · {top.label}
            {items.length ? <Text color="gray"> · {holdingsSummary(items)}</Text> : null}
          </Text>
          {!top.holdings && !top.error ? <Text color="gray">Asking the episode's routes…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {top.holdings && items.length === 0 ? <Text color="gray" italic>Nothing is held beside the text of this episode yet.</Text> : null}
          {window.items.map((item, index) => {
            const isSelected = window.start + index === clamp(top.selected, items.length)
            return (
              <Box key={`${item.kind}:${item.ref}`} flexDirection="column">
                <Text wrap="truncate-end" inverse={isSelected}>
                  <Text color="blue">{HOLDING_MARK[item.kind]}</Text> {item.title}
                  <Text color="gray"> · {item.kind}</Text>
                </Text>
                <Text wrap="truncate-end" color="gray">
                  {"  "}
                  {[cleanLine(item.ref), item.detail].filter(Boolean).join(" · ")}
                </Text>
              </Box>
            )
          })}
          {errors.slice(0, 2).map((error) => (
            <Text key={error} color="yellow" wrap="truncate-end">
              {error}
            </Text>
          ))}
          <Text color="gray" wrap="truncate-end">↑↓ · ⏎ its doors · Esc</Text>
        </>,
      )
    }
    if (top.type === "inquiries") {
      const view = top.view
      const items = view?.shelf?.items ?? []
      const wovenRows = view ? Math.max(1, view.woven.length) : 0
      const room = Math.max(1, bodyHeight - 2 - (1 + Math.min(wovenRows, 6) + (view?.weave ? 1 : 0) + 1))
      const shelfWindow = windowOf(items, clamp(top.selected, items.length), room)
      return box(
        "blue",
        <>
          <Text bold wrap="truncate-end">
            Inquiries · {top.label}
          </Text>
          {!view && !top.error ? <Text color="gray">Asking the episode's inquiry door…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {view && view.woven.length === 0 ? <Text color="gray" italic>No inquiry is woven into this episode.</Text> : null}
          {view?.woven.slice(0, 6).map((w) => (
            <Text key={w.artefact} wrap="truncate-end">
              <Text color="blue">◇</Text> {w.artefact}
              <Text color="gray">
                {w.issue ? ` · ${w.issue}` : ""}
                {w.freshness ? ` · ${w.freshness}` : ""}
                {w.exists ? "" : " · missing from the shelf"}
              </Text>
            </Text>
          ))}
          {view?.weave ? (
            <Text color="gray" wrap="truncate-end">
              ── the shelf · {items.length} of {view.shelf?.total ?? 0}, newest first{top.query ? ` · “${cleanLine(top.query)}”` : ""}
              {view.shelf?.unavailable ? " · unavailable on the app's host" : ""} ──
            </Text>
          ) : null}
          {shelfWindow.items.map((item, index) => {
            const isSelected = shelfWindow.start + index === clamp(top.selected, items.length)
            return (
              <Text key={item.artefact} wrap="truncate-end" inverse={isSelected} color={item.wovenHere ? "gray" : undefined}>
                {cleanLine(item.artefact)}
                <Text color="gray">
                  {" · "}
                  {item.modified.slice(0, 10)}
                  {item.issue ? ` · ${item.issue}` : ""}
                  {item.episodes.length ? ` · in episode ${item.episodes.join(", ")}` : ""}
                  {item.wovenHere ? " · already here" : ""}
                </Text>
              </Text>
            )
          })}
          <Text color="gray" wrap="truncate-end">
            {view?.weave ? "↑↓ · ⏎ weave · / filter · Esc" : view ? "Weaving needs a writer the app accepts · Esc" : "Esc"}
          </Text>
        </>,
      )
    }
    if (top.type === "companion") {
      const shown = top.ran ?? top.answer
      const lines = shown ? companionLines(shown) : []
      const acts = !top.ran && planActs(top.answer)
      const toneColor = { state: "yellow", meta: "gray", warn: "yellow", error: "red", step: "green" } as const
      const nothing = !acts && !top.busy && !top.ran && Boolean(shown?.plan?.state)
      // The plan is clipped above the keys, so `y` and Esc stay on screen however long the starter prompt is.
      const room = Math.max(1, bodyHeight - 2 - (2 + (top.busy ? 1 : 0) + (top.error ? 1 : 0) + (nothing ? 1 : 0)))
      const planRows = Math.min(room, rowsOf(lines.map((line) => line.text)))
      return box(
        "red",
        <>
          <Text bold wrap="truncate-end">
            Companion · {top.label} · mia <Text color="gray">· archive the running session: {top.archive ? "yes" : "no"}</Text>
          </Text>
          {top.busy === "plan" ? <Text color="gray">Asking tide for the plan…</Text> : null}
          {top.busy === "run" ? <Text color="yellow">Opening the seat… (up to a few minutes)</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          <Box flexDirection="column" height={planRows} overflow="hidden" flexShrink={0}>
            <Box flexDirection="column" flexShrink={0}>
              {lines.map((line, index) => (
                <Text key={index} wrap="wrap" color={line.tone ? toneColor[line.tone] : undefined}>
                  {line.text}
                </Text>
              ))}
            </Box>
          </Box>
          <Text wrap="truncate-end">
            {acts && !top.busy ? (
              <>
                <Text color="red" bold>y</Text> runs this plan ·{" "}
              </>
            ) : null}
            {!top.ran && !top.busy ? <Text color="gray">A {top.archive ? "keeps" : "archives"} the running session and asks again · </Text> : null}
            <Text color="gray">Esc</Text>
          </Text>
          {nothing ? <Text color="gray">Nothing to run for this plan.</Text> : null}
        </>,
      )
    }
    if (top.type === "circles") {
      const entries = top.index ? circleEntries(top.index) : []
      const listWindow = windowOf(entries, clamp(top.selected, entries.length), Math.max(1, bodyHeight - 4))
      return box(
        "magenta",
        <>
          <Text bold wrap="truncate-end">
            Circles{top.index?.episode ? <Text color="gray"> · from {episodeLabel(top.index.episode.path)}</Text> : null}
          </Text>
          {!top.index && !top.error ? <Text color="gray">Asking the wheel…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {listWindow.items.map((entry, index) => {
            const at = listWindow.start + index
            const isSelected = at === top.selected
            if (entry.kind === "heading") return <Text key={`h${at}`} color="gray" bold wrap="truncate-end">{cleanLine(entry.text)}</Text>
            if (entry.kind === "ceremony") {
              const c = entry.held.ceremony
              return (
                <Text key={c.id} wrap="truncate-end" inverse={isSelected}>
                  <Text color={entry.held.open ? "green" : "gray"}>◆ {entry.held.open ? "open  " : "closed"}</Text> {ceremonyHeadline(c)}
                  <Text color="gray"> · {typeLabel(c.type)} · {cleanLine(c.direction ?? "")} · {whenOf(c.timestamp)}</Text>
                </Text>
              )
            }
            const circle = entry.circle
            return (
              <Text key={circle.id} wrap="truncate-end" inverse={isSelected}>
                <Text color="magenta">○</Text> {circle.name}
                <Text color="gray">
                  {" · "}
                  {circle.member ? "you sit here" : circle.facilitator ? `facilitated by ${circle.facilitator}` : "a circle"}
                  {circle.active ? "" : " · inactive"}
                  {!compact && circle.intention ? ` · ${circle.intention}` : ""}
                </Text>
              </Text>
            )
          })}
          <Text color="gray" wrap="truncate-end">↑↓ · ⏎ enter · Esc</Text>
        </>,
      )
    }
    if (top.type === "circle") {
      const view = top.view
      const inner = Math.max(10, columns - 4)
      const intentLines = view?.circle.intention ? Math.min(compact ? 2 : 3, wrapSegments([{ text: view.circle.intention, style: "text" }], inner).length) : 0
      const rows = Math.max(1, bodyHeight - 2 - (4 + intentLines))
      const held = view?.held ?? []
      const heldWindow = windowOf(held, clamp(top.selected, held.length), rows)
      const people = view ? view.members.map((m) => (m.role === "member" ? m.name : `${m.name} (${m.role})`)).join(", ") : ""
      const canOpen = Boolean(view?.seat && view.can.open_ceremony)
      return box(
        "magenta",
        <>
          {!view && !top.error ? <Text color="gray">Entering the circle…</Text> : null}
          {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : null}
          {view ? (
            <>
              <Text bold wrap="truncate-end">
                ○ {view.circle.name} <Text color="gray">· {cleanLine(view.circle.direction ?? "no direction")} · {view.circle.active ? "active" : "inactive"}</Text>
              </Text>
              {intentLines ? (
                <Box height={intentLines} overflow="hidden" flexShrink={0}>
                  <Text wrap="wrap">{view.circle.intention}</Text>
                </Box>
              ) : null}
              <Text color="gray" wrap="truncate-end">
                {[view.seat ? `you: ${view.seat}` : "you are not in this circle", people ? `with ${people}` : "", view.circle.episode ? `for ${episodeLabel(view.circle.episode)}` : ""].filter(Boolean).join(" · ")}
              </Text>
              <Text color="gray" wrap="truncate-end">── ceremonies ──</Text>
              {held.length === 0 ? <Text color="gray">None yet.</Text> : null}
              {heldWindow.items.map((h, index) => {
                const isSelected = heldWindow.start + index === clamp(top.selected, held.length)
                const c = h.ceremony
                const where = c.episode_path ? episodeLabel(c.episode_path) : ""
                return (
                  <Text key={c.id} wrap="truncate-end" inverse={isSelected}>
                    <Text color={h.open ? "green" : "gray"}>◆ {h.open ? "open  " : "closed"}</Text> {ceremonyHeadline(c)}
                    <Text color="gray"> · {[typeLabel(c.type), c.direction, where, whenOf(c.timestamp)].filter(Boolean).map((part) => cleanLine(String(part))).join(" · ")}</Text>
                  </Text>
                )
              })}
              <Text color="gray" wrap="truncate-end">
                ↑↓ · ⏎ enter{canOpen ? " · n open a ceremony" : ""} · o pages · Esc
              </Text>
            </>
          ) : (
            <Text color="gray">Esc</Text>
          )}
        </>,
      )
    }
    if (top.type === "ceremony") {
      const view = top.view
      if (!view) {
        return box(
          "magenta",
          <>
            {top.error ? <Text color="red" wrap="wrap">{cleanLine(top.error)}</Text> : <Text color="gray">Entering the ceremony…</Text>}
            <Text color="gray">Esc</Text>
          </>,
        )
      }
      const layout = ceremonyLayout(view, top.tab)
      const count = top.tab === "turns" ? view.turns.length : view.diary.length
      const selected = top.selected < 0 ? count - 1 : clamp(top.selected, count)
      const scroll = top.selected < 0 ? Math.max(0, layout.screen.lines.length - layout.room) : Math.min(top.scroll, Math.max(0, layout.screen.lines.length - layout.room))
      const where = [
        view.episode ? `↗ ${episodeLabel(view.episode.path)}` : "",
        view.circle ? `○ ${view.circle.name}` : "held in no circle",
        view.subject ? `about ${view.subject.name}` : "",
        `opened ${whenOf(view.timestamp)}`,
      ].filter(Boolean)
      const keys: Array<[string, string]> = [
        ["Tab", top.tab === "turns" ? "diary" : "turns"],
        ...(view.can.speak ? ([["s", "speak"]] as Array<[string, string]>) : []),
        ...(top.tab === "turns" && view.turns[selected] && mayWitness(view, view.turns[selected]!) ? ([["w", "witness"]] as Array<[string, string]>) : []),
        ...(view.can.diary ? ([["d", "diary"]] as Array<[string, string]>) : []),
        ...(view.can.close ? ([["x", "close"]] as Array<[string, string]>) : []),
        ...(view.episode ? ([["e", "episode"]] as Array<[string, string]>) : []),
        ["o", "pages"],
        ["Esc", ""],
      ]
      const toneColor: Record<Tone, string | undefined> = { mark: "yellow", name: undefined, meta: "gray", text: undefined, title: "cyan", witness: "green" }
      return box(
        "magenta",
        <>
          <Text bold wrap="truncate-end">
            ◆ {typeLabel(view.type)} <Text color="gray">· {cleanLine(view.direction ?? "no direction")} · </Text>
            <Text color={view.closed ? "gray" : "green"}>{view.closed ? "closed" : "open"}</Text>
          </Text>
          {layout.intentLines ? (
            <Box height={layout.intentLines} overflow="hidden" flexShrink={0}>
              <Text wrap="wrap">{layout.intention}</Text>
            </Box>
          ) : null}
          <Text color="gray" wrap="truncate-end">{where.map(cleanLine).join(" · ")}</Text>
          <Text wrap="truncate-end">
            <Text color={top.tab === "turns" ? "yellow" : "gray"}>Turns</Text>
            <Text color="gray"> | </Text>
            <Text color={top.tab === "diary" ? "yellow" : "gray"}>Diary</Text>
            <Text color="gray">
              {view.me ? ` · you: ${view.me.facilitator ? "facilitator" : view.me.member ? "member" : "reader"}` : ""}
              {top.error ? ` · ${cleanLine(top.error)}` : ""}
            </Text>
          </Text>
          <Box flexDirection="column" height={layout.room} overflow="hidden" flexShrink={0}>
            {layout.screen.lines.slice(scroll, scroll + layout.room).map((line, index) => (
              <Text key={scroll + index} wrap="truncate-end">
                <Text color="cyan">{line.item !== undefined && line.item === selected ? "▌" : " "}</Text>
                {line.parts.map((part, at) => (
                  <Text key={at} color={toneColor[part.tone]} bold={part.tone === "name"}>
                    {part.text}
                  </Text>
                ))}
              </Text>
            ))}
          </Box>
          <Text wrap="truncate-end">
            {keys.map(([k, label]) => (
              <Text key={k}>
                <Text color={["s", "w", "d", "x"].includes(k) ? "red" : "yellow"}>{k}</Text>
                {/* A phone keeps the labels of the acts and drops the rest (the help says them). */}
                {label && (!compact || ["Tab", "s", "w", "d", "x"].includes(k)) ? ` ${label}` : ""}
                {compact ? " " : "  "}
              </Text>
            ))}
          </Text>
        </>,
      )
    }
    // `?`: every key, one entry a line or more, scrolled when the screen is shorter than the list (MF11).
    const help = top.type === "help" ? helpLayout() : null
    if (!help) return null
    const helpTop = clamp((top as { scroll?: number }).scroll ?? 0, Math.max(1, help.rows.length - help.room + 1))
    const shownRows = help.rows.slice(helpTop, helpTop + help.room)
    return box(
      "yellow",
      <>
        <Text bold wrap="truncate-end">
          Keys
          {help.rows.length > help.room ? (
            <Text color="gray">{` · ${helpTop + 1}–${helpTop + shownRows.length} of ${help.rows.length}`}</Text>
          ) : null}
        </Text>
        <Box flexDirection="column" height={help.room} overflow="hidden" flexShrink={0}>
          {shownRows.map((row, index) => (
            <Text key={helpTop + index} wrap="truncate-end">
              {row.key ? <Text color={row.write ? "red" : "yellow"}>{row.key}</Text> : null}
              {row.text}
            </Text>
          ))}
        </Box>
        <Text color="gray" wrap="truncate-end">
          {help.rows.length > help.room ? "↑↓ PgUp PgDn g G scroll · any other key closes" : "Any key closes."}
        </Text>
      </>,
    )
  })()

  const where = (() => {
    if (s.view === "file" && s.open) {
      const number = d.rowByName(s.open.name)?.number ?? ""
      const line = `l.${s.open.view.lines[s.open.scroll]?.source ?? 1}`
      // The line number before the path, so a narrow screen keeps it (UI review, F24).
      return `${number} · ${line} · ${middle(cleanLine(s.open.path), Math.max(12, columns - 30))}`
    }
    const count = `${d.visible.length} episode${d.visible.length === 1 ? "" : "s"}`
    const fresh = s.shown?.fresh.size ?? 0
    const waiting = `${d.openCount ? ` · ! ${d.openCount}` : ""}${fresh ? ` · ✎ ${fresh}` : ""}`
    return compact ? `${count}${waiting}` : `${cleanLine(s.chronicle.root)} · ${count}${waiting}`
  })()

  const hints = (() => {
    const view = s.view
    if (s.overlays.length) return compact ? "Esc · Q" : "Esc back  Q quit"
    if (s.beside && !compact) return "T sessions  F focus right  X detach all  ? keys  q quit"
    if (s.beside) return "F X ? q"
    if (view === "file") return compact ? "Tab ref · Esc · q" : "Tab next reference  ⇧Tab previous  Esc back  ? keys  q quit"
    if (view === "attention") return compact ? "/ ⏎ ! Esc q" : "/ filter  ⏎ read  ! episodes  Esc back  ? keys  q quit"
    if (view === "files") return compact ? "⏎ ! ? q" : "⏎ open  ! attention  Esc back  ? keys  q quit"
    return compact ? "/ Tab ! ? q" : "/ filter  Tab mode  ⏎ open  ! attention  ? keys  q quit"
  })()

  const body = (() => {
    if (overlayBody) return overlayBody
    if (s.view === "file") return fileBody
    if (compact) {
      if (s.view === "hits") return hitsPane
      if (s.view === "attention") return boardPane
      if (s.view === "files") return detailPane
      return listPane
    }
    return (
      <>
        {s.view === "hits" ? hitsPane : s.view === "attention" ? boardPane : listPane}
        {detailPane}
      </>
    )
  })()

  const readerLabel = s.api
    ? s.reader
      ? `as ${cleanLine(s.reader.name)}`
      : s.api.accepted === false
        ? "token refused"
        : s.api.signed
          ? "…"
          : "read-only"
    : ""

  // The key bar keeps every key; labels go to the first keys while they fit, the rest show the key alone (`?` names them).
  const barActions = s.overlays.length ? [] : available
  let labelRoom = columns - hints.length - barActions.reduce((width, action) => width + (action.key === "Enter" ? 1 : action.key.length) + 1, 0)
  const labelled = new Set<string>()
  for (const action of barActions) {
    if (action.label.length + 2 > labelRoom) break
    labelled.add(action.id)
    labelRoom -= action.label.length + 2
  }

  return (
    <Box flexDirection="column" height={rows} width={columns}>
      <Text wrap="truncate-end">
        <Text bold color="yellow">miadi-chronicle</Text> <Text color="gray">{where}</Text>
        {/* The session beside the chronicle comes before the reader, so a narrow pane keeps it. */}
        {s.beside ? (
          <Text color="cyan">
            {` · ⇆ `}
            {s.beside.slots
              .map((slot) => `${cleanLine(slot.session)}${slot.info ? ` · ${cleanLine(slot.info.command)} · ${idleFor(slot.info.activity)}` : ""}`)
              .join(" | ")}
          </Text>
        ) : null}
        {readerLabel ? <Text color={s.reader ? "green" : "gray"}>{` · ${readerLabel}`}</Text> : null}
        {s.forge ? <Text color={s.forge.lit ? "yellow" : "gray"}>{s.forge.lit ? " · fire lit" : " · fire banked"}</Text> : null}

      </Text>
      <Text wrap="truncate-end">
        <Text color={s.inputMode ? "yellow" : "gray"}>/ </Text>
        {cleanLine(s.query)}
        {s.inputMode ? <Text inverse> </Text> : null}{" "}
        {s.view === "attention" ? (
          <Text color="gray">attention</Text>
        ) : (
          <>
            <Text color={s.searchMode === "title" ? "yellow" : "gray"}>title</Text>
            <Text color="gray">{compact ? "|" : " | "}</Text>
            <Text color={s.searchMode === "full" ? "yellow" : "gray"}>{compact ? "full" : "full text"}</Text>
          </>
        )}
        {s.view === "list" ? <Text color="gray"> · {d.filtered.length}</Text> : null}
        {s.relateFrom ? <Text color="red"> · relating {episodeLabel(s.relateFrom)} → L</Text> : null}
        {s.view === "attention" ? <Text color="gray"> · {d.board.length}</Text> : null}
      </Text>
      <Box flexDirection="row" height={bodyHeight} overflow="hidden">
        {body}
      </Box>
      <Text color="gray" wrap="truncate-end">{s.status}</Text>
      <Text wrap="truncate-end">
        {barActions.map((action) => (
          <Text key={action.id}>
            <Text color={action.effect === "write" ? "red" : "yellow"}>{action.key === "Enter" ? "⏎" : action.key}</Text>
            {labelled.has(action.id) ? ` ${action.label}  ` : " "}
          </Text>
        ))}
        <Text color="gray">{hints}</Text>
      </Text>
    </Box>
  )
}

