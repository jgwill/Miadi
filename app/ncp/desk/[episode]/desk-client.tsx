"use client"

// The Author's Desk. Every move the author makes is one of @miadi/authors-desk's
// pure functions, applied here and saved over the revision this page was shown;
// the server refuses any save that would overwrite what the desk keeps. The
// robot repeats the author: nothing on this page writes a word in their place.
// Ref: jgwill/Miadi#780.

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  ACTS,
  SURFACES,
  UNSORTED,
  addCard,
  addToDoorway,
  cite,
  createDesk,
  currentFrame,
  currentRevision,
  decideSuggestion,
  manuscript,
  moveCard,
  moveStagedCard,
  parseCitationAddress,
  removeFromDoorway,
  reviseCard,
  reviseFrame,
  setCardState,
  setTurn,
  setStoryTitle,
  stageCard,
  uncite,
  unstageCard,
  type ActNumber,
  type AuthorsDesk,
  type Card,
  type CardState,
  type CardSurface,
  type SurfaceKind,
} from "@miadi/authors-desk"
import { readThreadRecord } from "@miadi/squares-ui"
import { Squares } from "@miadi/squares-ui/react"
import "@miadi/squares-ui/styles.css"
import type { BackstageItem } from "../lib/backstage"
import type { DeskCrossing } from "../lib/crossing"
import type { DeskEpisode } from "../lib/desk-store"
import type { ProposalFile, ProposedGroup } from "../lib/proposals"
import type { LatestRow } from "../lib/latest"
import { Translated } from "./translated"
import { MemoryPanel } from "./memory-panel"
import { References, SourcesPanel, isWorkAddress, workHref } from "./works"
import { DeskRecord } from "./desk-voice"
import { appendSaid } from "@/components/voice/voice"
import { PinnedPanel } from "./pinned-panel"
import { OutsideMark, useOnWritingHost } from "@/components/writing-host"
import { ArrowDownToLine, CircleDashed, Eraser, PanelsTopLeft, TriangleAlert, UserRound, X } from "lucide-react"
import { FRAME_SLOT, NEW_SLOT, cardIdOf, cardSlot, clearDraft, deskStorage, draftKey, draftsOfDesk } from "@/lib/desk-draft.mjs"
import { useKeptDraft, type DraftOnPage } from "./kept-draft"
import { StoryThreads } from "./story-threads"
import type { BeltData } from "@miadi/wampum-ui"
import { BeltViews } from "@miadi/wampum-ui/react"
import "@miadi/wampum-ui/styles.css"
import "./paper.css"
import { Chip, Eyebrow, StudioButton, StudioInput, StudioSelect, StudioTextarea } from "../../components/ui"

interface Props {
  episode: DeskEpisode
  authorKey: string
  authorName: string | null
  own: boolean
  canWrite: boolean
  initialDesk: AuthorsDesk | null
  initialRevision: string | null
  backstage: BackstageItem[]
  proposals: ProposalFile[]
  initialCrossing: DeskCrossing | null
}

type Panel = "backstage" | "desk" | "onstage"
type Status = { tone: "ok" | "error" | "info"; text: string; issues?: string[] } | null

const now = () => new Date().toISOString()
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
// A scholarly work opens at its registry (doi.org, Open Library); everything else through the chronicle's door.
const doorOf = (address: string) => (isWorkAddress(address) ? workHref(address) : `/api/chronicle/open?uri=${encodeURIComponent(address)}`)
const labelOf = (kind: CardSurface) => (kind === UNSORTED ? "Not placed yet" : (SURFACES.find((s) => s.kind === kind)?.label ?? kind))
const firstLine = (text: string) => text.split(/\r?\n/).find((l) => l.trim())?.trim() ?? ""

/** Where a save went: landed in the chronicle's git (every host has it), or kept on disk to land with the next save. */
function landingNote(landing: { state?: string; sha?: string; observed?: string } | undefined): { text: string; owed: boolean } {
  if (!landing) return { text: "", owed: false }
  if (landing.state === "landed") return { text: landing.sha ? `Kept in the chronicle (${landing.sha.slice(0, 8)}).` : "Kept in the chronicle.", owed: false }
  return { text: "Saved here; it reaches the chronicle with the next save.", owed: true }
}

const isThreadAddress = (address: string) => /^miadi-chronicle:[^#]+\/threads\.ya?ml#/.test(address)
const POSITIONS_LABEL = "the engine's four seeded positions; no episode has registered its own yet (Episode 560, O2)"

function AddressChip({ address, onRemove, onBelt }: { address: string; onRemove?: () => void; onBelt?: () => void }) {
  const kind = parseCitationAddress(address)?.kind ?? "address"
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-300">
      <span className="font-mono text-[10px] uppercase text-indigo-300">{kind}</span>
      <a href={doorOf(address)} target="_blank" rel="noreferrer" className="truncate font-mono hover:text-white hover:underline" title={address}>
        {address}
      </a>
      <OutsideMark />
      {onBelt && (
        <button type="button" onClick={onBelt} className="ml-1 rounded border border-slate-700 px-1 text-[10px] text-amber-200 hover:text-white" title="Open the belts made from this thread, with it lit">
          belt
        </button>
      )}
      {onRemove && (
        <button type="button" onClick={onRemove} className="ml-1 text-slate-400 hover:text-rose-300" aria-label={`Remove ${address}`}>
          ×
        </button>
      )}
    </span>
  )
}

/** The line that says words are kept and not saved (jgwill/Miadi#955). */
function UnsavedLine({ children }: { children?: React.ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-1.5 text-sm text-slate-300">
      <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto", marginTop: 3, color: "var(--paper-muted)" }} />
      <span>These words are not saved yet. This device kept them, and nothing has left it.{children}</span>
    </p>
  )
}

/** Unsaved words cannot come back, so forgetting them asks first and names what goes with them. */
function ClearConfirm({ alsoDrops, onClear, onKeep }: { alsoDrops?: string; onClear: () => void; onKeep: () => void }) {
  return (
    <div className="space-y-2 rounded border p-2 text-sm text-slate-300" style={{ borderColor: "var(--paper-ochre)" }}>
      <p className="flex items-start gap-1.5">
        <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto", marginTop: 3, color: "var(--paper-ochre)" }} />
        <span>Clear them from this device? They were never saved, so they cannot come back.{alsoDrops ? ` ${alsoDrops}` : ""}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <StudioButton className="miadi-press flex items-center gap-1.5" onClick={onClear}>
          <Eraser aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
          Clear them
        </StudioButton>
        <StudioButton className="miadi-press flex items-center gap-1.5" onClick={onKeep} autoFocus>
          <X aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
          Keep them
        </StudioButton>
      </div>
    </div>
  )
}

/** A line about keeping words that needs a person's attention or tells them about another tab. */
function KeepNote({ alert = false, children }: { alert?: boolean; children: React.ReactNode }) {
  const Icon = alert ? TriangleAlert : PanelsTopLeft
  return (
    <p role={alert ? "alert" : "status"} className="flex items-start gap-1.5 text-sm text-slate-300">
      <Icon aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto", marginTop: 3, color: alert ? "var(--paper-ochre)" : "var(--paper-muted)" }} />
      <span>{children}</span>
    </p>
  )
}

/** Focus a control that appears with the next render, so a person's place stays where they were working. */
const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus())

const CANNOT_KEEP = "This browser cannot keep unsaved words, so save before you leave."
const OTHER_TAB = "Another tab is writing here too. Each tab shows its own words, and this device keeps whichever was typed last."

export function DeskClient(props: Props) {
  const onWritingHost = useOnWritingHost()
  const { episode, authorKey, own, canWrite, backstage, proposals } = props
  const [desk, setDesk] = useState<AuthorsDesk | null>(props.initialDesk)
  const [revision, setRevision] = useState<string | null>(props.initialRevision)
  const [crossing, setCrossing] = useState<DeskCrossing | null>(props.initialCrossing)
  const [status, setStatus] = useState<Status>(null)
  const [busy, setBusy] = useState(false)
  const [panel, setPanel] = useState<Panel>("desk")
  // A new card is written first and placed later (Episode 560, B1): the editor opens unsorted.
  const [surface, setSurface] = useState<CardSurface>(UNSORTED)
  const [openId, setOpenId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState("")
  const [draftText, setDraftText] = useState("")
  const [echo, setEcho] = useState<{ n: number; text: string } | null>(null)
  const [act, setAct] = useState<ActNumber | 0>(0)
  const [manualAddress, setManualAddress] = useState("")
  const [doorAddress, setDoorAddress] = useState("")
  const [reading, setReading] = useState(false)
  /** The act a new card's first save goes onstage in, when the author started it from an open act. */
  const [stageAct, setStageAct] = useState<ActNumber | null>(null)
  /** The proposal the author is asking to revise, and how. */
  const [reviseFor, setReviseFor] = useState<{ source: string; group: string; mode: "ask" | "minor" } | null>(null)
  /** The group whose accept is waiting for a second click, because some of its beats are not in their thread record. */
  const [confirmAccept, setConfirmAccept] = useState<string | null>(null)
  const [instruction, setInstruction] = useState("")
  /** The language the reviser writes in: the instruction's, or the one the author names. */
  const [reviseLanguage, setReviseLanguage] = useState<"instruction" | "fr" | "en">("instruction")
  // A take being recorded or transcribed anywhere on the desk holds the buttons that would leave it.
  const [recording, setRecording] = useState(false)
  const [belts, setBelts] = useState<{ title: string; list: BeltData[]; lit: string | null; index: number; selected: string | null } | null>(null)
  const [backView, setBackView] = useState<"latest" | "episode" | "memory" | "sources">("latest")
  const [latest, setLatest] = useState<{ now: string; lastOpened: string | null; rows: LatestRow[] } | null>(null)
  const [latestMode, setLatestMode] = useState<"since" | "today" | "all">("since")
  const [filterThread, setFilterThread] = useState("")
  const [filterSource, setFilterSource] = useState("")
  const [filterDay, setFilterDay] = useState("")
  /** The frame of the work being revised, or null while it is only shown (Episode 560, B3). */
  const [frameDraft, setFrameDraft] = useState<string | null>(null)
  /** Whether the agents' turn would run now, and why not (Episode 560, B4). */
  /** A photographed page waiting to be saved with the words in the editor (Episode 560, B5). */
  const [page, setPage] = useState<{ id: string; address: string } | null>(null)
  const [pageBusy, setPageBusy] = useState(false)
  /** The episode's main circle and ceremony, as this reader sees them (Episode 560, B6). */
  const [circleInfo, setCircleInfo] = useState<{ circle: { id: string; name: string } | null; ceremony: { id: string; address: string } | null; canSpeak?: boolean; reason?: string } | null>(null)
  const [turnInfo, setTurnInfo] = useState<{ on: boolean; ready: boolean; reason?: string; prompt?: string; promptName?: string } | null>(null)
  const [backstageView, setBackstageView] = useState<"list" | "squares">("list")

  const authorName = desk?.author ?? props.authorName ?? authorKey
  const query = own ? "" : `?author=${encodeURIComponent(authorKey)}`
  const api = `/api/ncp/desk/${encodeURIComponent(episode.name)}`
  const card: Card | undefined = desk?.cards.find((c) => c.id === openId)
  const cards = useMemo(() => (desk?.cards ?? []).filter((c) => c.surface === surface), [desk, surface])
  // A proposal's record and its revisions are decided in the proposal's card, never as loose suggestions (review F6).
  const loose = (desk?.suggestions ?? []).filter((s) => !s.id.startsWith("proposal-"))
  const pending = loose.filter((s) => !s.decisions?.length)
  const decided = loose.filter((s) => s.decisions?.length)
  const staged = new Set((desk?.onstage?.acts ?? []).flatMap((a) => a.scenes.map((s) => s.cardId)))
  const draftChanged = card
    ? draftText !== (currentRevision(card)?.text ?? "") || draftTitle !== (currentRevision(card)?.title ?? "")
    : draftText.trim() !== ""

  // Words not saved yet stay in this browser until they are saved or cleared (jgwill/Miadi#955).
  const writingSlot = card ? cardSlot(card.id) : NEW_SLOT
  const writingDraft: DraftOnPage | null = !canWrite
    ? null
    : card
      ? draftChanged
        ? { text: draftText, title: draftTitle, base: card.revisions.length, ...(page ? { page } : {}) }
        : null
      : draftText.trim() || draftTitle.trim()
        ? { text: draftText, title: draftTitle, surface, ...(stageAct ? { act: stageAct } : {}), ...(page ? { page } : {}) }
        : null
  const keptWords = useKeptDraft({
    episode: episode.name,
    author: authorKey,
    slot: writingSlot,
    enabled: canWrite,
    draft: writingDraft,
    onRestore: (kept) => {
      setDraftText(kept.text)
      setDraftTitle(kept.title ?? "")
      setPage(kept.page ?? null)
      if (cardIdOf(writingSlot)) return
      setStageAct(kept.act ?? null)
      if (kept.surface === UNSORTED || SURFACES.some((s) => s.kind === kept.surface)) setSurface(kept.surface as CardSurface)
    },
  })
  const frameNow = desk ? currentFrame(desk) : undefined
  const keptFrame = useKeptDraft({
    episode: episode.name,
    author: authorKey,
    slot: FRAME_SLOT,
    enabled: canWrite,
    draft: canWrite && frameDraft !== null && frameDraft.trim() && frameDraft !== (frameNow?.text ?? "") ? { text: frameDraft, base: frameNow?.n ?? 0 } : null,
    onRestore: (kept) => setFrameDraft(kept.text),
  })
  /** The clear of restored words, waiting for its confirm. */
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmFrameClear, setConfirmFrameClear] = useState(false)
  /** Other slots of this desk holding unsaved words. */
  const [keptElsewhere, setKeptElsewhere] = useState<{ slot: string; label: string; card: Card | null }[]>([])

  // A closed tab may have left its words on a card, so that card is the one that opens.
  useEffect(() => {
    if (!canWrite) return
    const storage = deskStorage()
    const newest = storage ? draftsOfDesk(storage, episode.name, authorKey).find((d: { slot: string }) => d.slot !== FRAME_SLOT) : undefined
    const id = newest ? cardIdOf(newest.slot) : null
    const left = id ? props.initialDesk?.cards.find((c) => c.id === id) : undefined
    if (left) open(left)
    // Read once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // On a short screen the frame and the tabs push the words below the fold, so a person coming back is brought to them.
  const broughtBack = useRef(false)
  const restoredHere = keptWords.restored !== null
  const frameRestored = keptFrame.restored !== null
  useEffect(() => {
    if (!restoredHere || broughtBack.current) return
    broughtBack.current = true
    // Unsaved words on the frame are at the top of the column, and scrolling past them would hide them.
    if (frameRestored) return
    const text = document.getElementById("desk-text")
    if (text && text.getBoundingClientRect().top > window.innerHeight - 120) document.getElementById("desk-writing")?.scrollIntoView({ block: "start" })
  }, [restoredHere, frameRestored])

  const hasDraftHere = writingDraft !== null
  useEffect(() => {
    if (!canWrite) return
    const storage = deskStorage()
    if (!storage) return
    setKeptElsewhere(
      draftsOfDesk(storage, episode.name, authorKey).flatMap(({ slot, draft }: { slot: string; draft: { title?: string; text: string } }) => {
        if (slot === FRAME_SLOT || slot === writingSlot) return []
        const id = cardIdOf(slot)
        const held = id ? desk?.cards.find((c) => c.id === id) : undefined
        if (id && !held) return []
        const name = draft.title?.trim() || (held ? currentRevision(held)?.title : undefined) || firstLine(draft.text) || "A card"
        return [{ slot, label: held ? name : `New: ${name}`, card: held ?? null }]
      }),
    )
  }, [canWrite, desk, episode.name, authorKey, writingSlot, hasDraftHere])

  /** Put back what is saved, or nothing for a new card. The keeper then forgets the draft. */
  function clearWords() {
    const rev = card ? currentRevision(card) : undefined
    setDraftText(rev?.text ?? "")
    setDraftTitle(rev?.title ?? "")
    setPage(null)
    if (!card) setStageAct(null)
    setConfirmClear(false)
    document.getElementById("desk-text")?.focus()
  }

  function open(c: Card | null) {
    // A confirm belongs to the words it was asked about, never to the next card's.
    setConfirmClear(false)
    setOpenId(c?.id ?? null)
    const rev = c ? currentRevision(c) : undefined
    setDraftTitle(rev?.title ?? "")
    setDraftText(rev?.text ?? "")
    setEcho(null)
    if (c) setSurface(c.surface)
  }

  /** Apply one move and save it over the revision this page holds. */
  async function commit(move: (d: AuthorsDesk) => AuthorsDesk, done?: string): Promise<AuthorsDesk | null> {
    if (!canWrite) return null
    let next: AuthorsDesk
    try {
      next = move(desk ?? createDesk({ author: authorName, episode: episode.address }))
    } catch (error) {
      setStatus({ tone: "error", text: (error as Error).message })
      return null
    }
    setBusy(true)
    try {
      const response = await fetch(`${api}${query}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ desk: next, expectedRevision: revision }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setStatus({
          tone: "error",
          text: body.message ?? body.error ?? `The save was refused (${response.status}).`,
          issues: Array.isArray(body.issues) ? body.issues.map((i: { path: string; message: string }) => `${i.path}: ${i.message}`) : undefined,
        })
        return null
      }
      setDesk(body.desk)
      setRevision(body.revision)
      const landed = landingNote(body.landing)
      const turnNote =
        body.turn?.state === "queued"
          ? "The agents' turn is reading this card; what it proposes arrives under Suggestions."
          : body.turn?.state === "waiting"
            ? `The agents' turn did not run: ${body.turn.reason}`
            : ""
      setStatus(done || landed.owed || turnNote ? { tone: landed.owed || body.turn?.state === "waiting" ? "info" : "ok", text: [done, landed.text, turnNote].filter(Boolean).join(" ") } : null)
      if (body.turn?.state === "queued") {
        // The turn answers after the save; read the desk again quietly when it may have.
        for (const wait of [30_000, 90_000]) setTimeout(() => void quietReload(), wait)
      }
      return body.desk as AuthorsDesk
    } finally {
      setBusy(false)
    }
  }

  /** Read the saved desk again without touching the editor or the status line. */
  async function quietReload() {
    const response = await fetch(`${api}${query}`, { cache: "no-store" })
    if (!response.ok) return
    const body = await response.json()
    setDesk(body.desk)
    setRevision(body.revision)
  }

  async function loadTurn() {
    try {
      const response = await fetch(`${api}/turn${query}`, { cache: "no-store" })
      if (response.ok) setTurnInfo(await response.json())
    } catch {}
  }

  async function reload() {
    const response = await fetch(`${api}${query}`, { cache: "no-store" })
    const body = await response.json()
    if (response.ok) {
      setDesk(body.desk)
      setRevision(body.revision)
      setCrossing(body.crossing)
      setStatus({ tone: "info", text: "Reloaded the desk as it is saved. Your unsaved words are still in the editor." })
    }
  }

  /** Bring a photographed page in: kept in the episode, transcribed into the editor for the author to correct. */
  async function bringPage(file: File) {
    setPageBusy(true)
    try {
      const form = new FormData()
      form.set("page", file)
      const response = await fetch(`${api}/pages${query}`, { method: "POST", body: form })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setStatus({ tone: "error", text: body.message ?? `The page was not taken (${response.status}).` })
        return
      }
      setPage({ id: body.id, address: body.address })
      if (body.transcription) setDraftText((prior) => (prior.trim() ? `${prior.replace(/\s+$/, "")}\n\n${body.transcription}` : body.transcription))
      setStatus({
        tone: body.transcription ? "ok" : "info",
        text: body.transcription
          ? "The page is in the editor as it was read. Correct it, then save: the photo stays as its source."
          : (body.reason ?? "The photo is kept; write from it, then save."),
      })
    } finally {
      setPageBusy(false)
    }
  }

  /** Say the open card's current revision in the episode's main ceremony, as a diary entry in the author's name. */
  async function sayInCircle(cardId: string) {
    setBusy(true)
    try {
      const response = await fetch(`${api}/circle${query}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cardId }) })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setStatus({ tone: "error", text: body.message ?? `Not said (${response.status}).` })
        return
      }
      setDesk(body.desk)
      setRevision(body.revision)
      setStatus({ tone: "ok", text: `Said in ${circleInfo?.circle?.name ?? "the circle"}, as a diary entry in your name. ${landingNote(body.landing).text}` })
    } finally {
      setBusy(false)
    }
  }

  async function saveWords() {
    if (card) {
      const n = card.revisions.length + 1
      const saved = await commit(
        (d) => {
          const revised = reviseCard(d, card.id, { text: draftText, at: now(), ...(draftTitle.trim() ? { title: draftTitle } : {}) })
          return page ? cite(revised, card.id, { address: page.address, claimStatus: "verified", storyLevel: "verbatim" }) : revised
        },
        n === 1 ? "Saved as revision 1." : `Saved as revision ${n}. Revision ${n - 1} is kept as it was.`,
      )
      if (saved) {
        setEcho(null)
        setPage(null)
      }
    } else {
      const id = newId("card")
      const into = stageAct
      const saved = await commit(
        (d) => {
          const added = addCard(d, {
            id,
            surface,
            at: now(),
            text: draftText,
            ...(draftTitle.trim() ? { title: draftTitle } : {}),
            ...(page ? { cites: [{ address: page.address, claimStatus: "verified" as const, storyLevel: "verbatim" as const }] } : {}),
          })
          return into ? stageCard(setCardState(added, id, "selected"), { cardId: id, act: into, at: now() }) : added
        },
        into ? `Saved as revision 1, onstage in act ${into}.` : "Saved as revision 1.",
      )
      if (saved) {
        const storage = deskStorage()
        if (storage) clearDraft(storage, draftKey(episode.name, authorKey, NEW_SLOT))
        setOpenId(id)
        setStageAct(null)
        setPage(null)
      }
    }
  }

  /** Ask for a revision of a proposal, or accept it with a minor one; or decide a revision that arrived. */
  async function reviseAct(payload: Record<string, unknown>) {
    setBusy(true)
    try {
      const response = await fetch(`${api}/proposals/revise${query}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setStatus({ tone: "error", text: body.message ?? body.error ?? `Refused (${response.status}).` })
        return false
      }
      setDesk(body.desk)
      setRevision(body.revision)
      const landed = landingNote(body.landing)
      setStatus({ tone: landed.owed ? "info" : "ok", text: [body.message, landed.text].filter(Boolean).join(" ") })
      return true
    } finally {
      setBusy(false)
    }
  }

  /** The instruction belongs to the proposal it was written for: opening another, or cancelling, starts empty (review F13). */
  function openRevise(next: { source: string; group: string; mode: "ask" | "minor" } | null) {
    if (!next || next.source !== reviseFor?.source || next.group !== reviseFor?.group) setInstruction("")
    setReviseFor(next)
  }

  /** Send the instruction; "Record and send" passes what was just said, so Stop sends it in the same motion. */
  async function sendRevision(said: string = instruction) {
    if (!reviseFor || !said.trim()) return
    setInstruction(said)
    setStatus({ tone: "info", text: reviseFor.mode === "minor" ? "Revising, then accepting…" : "Asking for a revision…" })
    const ok = await reviseAct({ action: reviseFor.mode, source: reviseFor.source, group: reviseFor.group, instruction: said, language: reviseLanguage })
    if (ok) {
      setReviseFor(null)
      setInstruction("")
    }
  }

  async function citeHere(address: string) {
    if (!card) {
      setStatus({ tone: "info", text: "Save a card first, then cite on it." })
      return
    }
    await commit((d) => cite(d, card.id, { address }), `Cited on “${currentRevision(card)?.title ?? (firstLine(currentRevision(card)?.text ?? "") || labelOf(card.surface))}”.`)
  }

  /** Accept or take back a proposed group: the desk keeps it, and the provider makes or labels its Creative version. */
  async function proposalAct(action: "accept" | "withdraw", file: ProposalFile, group: ProposedGroup) {
    setBusy(true)
    try {
      const response = await fetch(`${api}/proposals${query}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, source: file.address, group: group.id }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setStatus({ tone: "error", text: body.message ?? body.error ?? `Refused (${response.status}).` })
        return
      }
      setDesk(body.desk)
      setRevision(body.revision)
      const landed = landingNote(body.landing)
      setStatus({ tone: landed.owed ? "info" : "ok", text: [body.message, landed.text].filter(Boolean).join(" ") })
    } finally {
      setBusy(false)
    }
  }

  /** Open belts on demand, for reading beside the writing; the desk stays as it is underneath. */
  async function openBelts(what: string, title: string, selected: string | null = null) {
    setBusy(true)
    try {
      const response = await fetch(`${api}/belts?for=${encodeURIComponent(what)}${own ? "" : `&author=${encodeURIComponent(authorKey)}`}`, { cache: "no-store" })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || !Array.isArray(body.belts)) {
        setStatus({ tone: "error", text: body.message ?? body.error ?? "No belt could be opened." })
        return
      }
      if (body.belts.length === 0) {
        setStatus({ tone: "info", text: "No belt has been made from this yet." })
        return
      }
      setBelts({ title, list: body.belts, lit: body.lit ?? null, index: body.belts.length - 1, selected })
    } finally {
      setBusy(false)
    }
  }

  async function runCrossing() {
    setBusy(true)
    try {
      const response = await fetch(`${api}/crossing${query}`, { method: "POST" })
      const body = await response.json()
      if (!response.ok) setStatus({ tone: "error", text: body.message ?? body.error ?? "The crossing did not run." })
      else {
        setCrossing(body)
        setStatus({ tone: "ok", text: "Carried through NCP onto a belt. Nothing was woven for you." })
      }
    } finally {
      setBusy(false)
    }
  }

  async function takeUp(subject: string) {
    const id = newId("card")
    const address = `${episode.address}/desk/${authorKey}.crossing.json#${subject}`
    const saved = await commit(
      (d) => addCard(d, { id, surface: "question", at: now(), cites: [{ address, claimStatus: "proposed" }] }),
      "An empty A Question card is open. It cites the crossing; the words are yours to write.",
    )
    if (saved) {
      const c = saved.cards.find((x) => x.id === id) ?? null
      open(c)
      setPanel("desk")
    }
  }

  const statusBox = status && (
    <div
      role="status"
      className={`rounded border px-3 py-2 text-sm ${
        status.tone === "error"
          ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
          : status.tone === "ok"
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
            : "border-slate-700 bg-slate-900 text-slate-200"
      }`}
    >
      <p>{status.text}</p>
      {status.issues && (
        <ul className="mt-1 list-disc pl-5 font-mono text-xs">
          {status.issues.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}
      {status.tone === "error" && /changed/.test(status.text) && (
        <StudioButton className="mt-2" onClick={reload}>
          Reload the saved desk
        </StudioButton>
      )}
    </div>
  )

  // ── Latest ────────────────────────────────────────────────────────────
  // Opening the desk loads what arrived lately; the call records this opening for the desk's author.
  useEffect(() => {
    fetch(`${api}/circle${query}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => body && setCircleInfo(body))
      .catch(() => {})
  }, [api, query])

  useEffect(() => {
    void loadTurn()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, query])

  useEffect(() => {
    let live = true
    fetch(`${api}/latest${query}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (!live || !body || !Array.isArray(body.rows)) return
        setLatest(body)
        if (!body.lastOpened) setLatestMode("today")
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [api, query])

  const today = (latest?.now ?? new Date().toISOString()).slice(0, 10)
  const since = latest?.lastOpened ?? null
  const shownRows = (latest?.rows ?? []).filter((row) => {
    if (latestMode === "today" && row.day !== today) return false
    if (latestMode === "since" && since) {
      // A beat is dated by day; a suggestion or a proposal to the minute.
      if (row.at.length > 10 ? row.at <= since : row.day < since.slice(0, 10)) return false
    }
    if (filterSource && row.kind !== filterSource) return false
    if (filterThread && (row.kind !== "beat" || row.thread.address !== filterThread)) return false
    if (filterDay && row.day !== filterDay) return false
    return true
  })
  const latestThreads = [...new Map((latest?.rows ?? []).flatMap((r) => (r.kind === "beat" ? [[r.thread.address, r] as const] : []))).values()]
  const latestDays = [...new Set((latest?.rows ?? []).map((r) => r.day))]
  const byDay = shownRows.reduce<Record<string, LatestRow[]>>((acc, row) => {
    ;(acc[row.day] ??= []).push(row)
    return acc
  }, {})
  const showElement = (id: string) => {
    setPanel("desk")
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50)
  }

  const latestPanel = (
    <div className="space-y-3">
      <p className="text-xs text-slate-300">
        What arrived lately: the beats of the thread records, and what reached this desk. None of it is your writing until you cite it on a card.
      </p>
      <div role="group" aria-label="Which rows" className="flex flex-wrap gap-1">
        {since && (
          <StudioButton onClick={() => setLatestMode("since")} className={latestMode === "since" ? "!border-indigo-500" : ""} aria-pressed={latestMode === "since"}>
            Since you last opened ({new Date(since).toLocaleString()})
          </StudioButton>
        )}
        <StudioButton onClick={() => setLatestMode("today")} className={latestMode === "today" ? "!border-indigo-500" : ""} aria-pressed={latestMode === "today"}>
          Today
        </StudioButton>
        <StudioButton onClick={() => setLatestMode("all")} className={latestMode === "all" ? "!border-indigo-500" : ""} aria-pressed={latestMode === "all"}>
          All
        </StudioButton>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <StudioSelect aria-label="Filter by thread" value={filterThread} onChange={(e) => setFilterThread(e.target.value)}>
          <option value="">Every thread</option>
          {latestThreads.map((r) =>
            r.kind === "beat" ? (
              <option key={r.thread.address} value={r.thread.address}>
                {r.thread.code} · {r.thread.name}
              </option>
            ) : null,
          )}
        </StudioSelect>
        <StudioSelect aria-label="Filter by source" value={filterSource} onChange={(e) => setFilterSource(e.target.value)}>
          <option value="">Every source</option>
          <option value="beat">A thread&apos;s beat</option>
          <option value="suggestion">A suggestion</option>
          <option value="proposal">A proposal</option>
        </StudioSelect>
        <StudioSelect aria-label="Filter by day" value={filterDay} onChange={(e) => setFilterDay(e.target.value)}>
          <option value="">Every day</option>
          {latestDays.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </StudioSelect>
      </div>
      {!latest && <p className="text-sm text-slate-400">Reading what arrived…</p>}
      {latest && shownRows.length === 0 && (
        <p className="text-sm text-slate-400">{latestMode === "since" ? "Nothing new since you last opened the desk." : latestMode === "today" ? "Nothing yet today." : "Nothing here."}</p>
      )}
      {Object.entries(byDay).map(([day, rows]) => (
        <div key={day} className="space-y-2">
          <Eyebrow>{day === today ? `Today · ${day}` : day}</Eyebrow>
          <ul className="space-y-2">
            {rows.map((row, i) => (
              <li key={`${row.kind}-${i}-${row.at}`} className="rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm">
                {row.kind === "beat" && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone="emerald">beat</Chip>
                      <a href={doorOf(row.thread.address)} target="_blank" rel="noreferrer" className="font-mono text-xs text-indigo-300 hover:underline">
                        {row.thread.code} · {row.thread.name}
                        <OutsideMark />
                      </a>
                      <span className="text-xs text-slate-400">Episode {row.episode.number}</span>
                    </div>
                    <p className="mt-1 text-slate-100">{row.what}</p>
                    <Translated text={row.what} api={api} query={query} enabled={canWrite} />
                    <p className="mt-1 text-xs text-slate-400">
                      {row.recordedBy ? `recorded by ${row.recordedBy}` : `not recorded per beat; the thread is carried by ${row.thread.carriedBy ?? "nobody named"}, the file kept by ${row.thread.keeper ?? "nobody named"}`}
                      {" · "}
                      <span className="font-mono">{row.ref}</span>
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <StudioButton onClick={() => openBelts(row.thread.address, `${row.thread.code} on the belt`, row.anchorId)} disabled={busy}>
                        On the belt
                      </StudioButton>
                      {canWrite && (
                        <StudioButton onClick={() => citeHere(row.thread.address)} disabled={!card || busy} title={card ? "Cite the thread on the open card" : "Open a card first"}>
                          Cite the thread on the open card
                        </StudioButton>
                      )}
                    </div>
                  </>
                )}
                {row.kind === "suggestion" && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone="amber">{row.surface}</Chip>
                      <span className="text-xs text-slate-300">from {row.by}</span>
                      <span className="text-xs text-slate-400">{row.state}</span>
                    </div>
                    <p className="mt-1 text-slate-100">{row.text}</p>
                    <Translated text={row.text} api={api} query={query} enabled={canWrite} />
                    <StudioButton className="mt-2" onClick={() => showElement(`suggestion-${row.id}`)}>
                      Show it at the desk
                    </StudioButton>
                  </>
                )}
                {row.kind === "proposal" && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone="indigo">proposal</Chip>
                      <span className="text-xs text-slate-300">by {row.proposer}</span>
                      <span className="text-xs text-slate-400">{row.state}</span>
                    </div>
                    <p className="mt-1 text-slate-100">
                      {row.name} <span className="text-xs text-slate-400">({row.beats} beats)</span>
                    </p>
                    <StudioButton className="mt-2" onClick={() => showElement(`proposal-${row.group}`)}>
                      Show it at the desk
                    </StudioButton>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )

  // ── Backstage ─────────────────────────────────────────────────────────
  // The episode's threads as squares: open one onto its beats, light the latest
  // day or one thread across sessions (@miadi/squares-ui). Read only; citing is
  // the same act as in the list.
  const threadRecord = useMemo(
    () =>
      readThreadRecord(
        {
          threads: backstage
            .filter((item) => item.kind === "thread")
            .map((item) => ({
              code: item.address.split("#")[1] ?? item.label,
              thread: item.label.split(" · ").slice(1).join(" · ") || item.label,
              state: item.note,
              beats: item.beats ?? [],
            })),
        },
        { episodeAddress: episode.address },
      ),
    [backstage, episode.address],
  )
  const citedHere = useMemo(() => (desk?.cards ?? []).flatMap((c) => (c.cites ?? []).map((x) => x.address)), [desk])

  const backstagePanel = (
    <section aria-label="Backstage" className="space-y-3">
      <div role="tablist" aria-label="Backstage views" className="flex flex-wrap gap-1">
        <button role="tab" aria-selected={backView === "latest"} onClick={() => setBackView("latest")} className={`min-h-10 rounded px-3 py-1.5 text-sm ${backView === "latest" ? "bg-indigo-600 text-white" : "border border-slate-700 text-slate-300 hover:text-white"}`}>
          Latest
        </button>
        <button role="tab" aria-selected={backView === "episode"} onClick={() => setBackView("episode")} className={`min-h-10 rounded px-3 py-1.5 text-sm ${backView === "episode" ? "bg-indigo-600 text-white" : "border border-slate-700 text-slate-300 hover:text-white"}`}>
          This episode
        </button>
        {canWrite && (
          <button role="tab" aria-selected={backView === "memory"} onClick={() => setBackView("memory")} className={`min-h-10 rounded px-3 py-1.5 text-sm ${backView === "memory" ? "bg-indigo-600 text-white" : "border border-slate-700 text-slate-300 hover:text-white"}`}>
            Circle memory
          </button>
        )}
        <button role="tab" aria-selected={backView === "sources"} onClick={() => setBackView("sources")} className={`min-h-10 rounded px-3 py-1.5 text-sm ${backView === "sources" ? "bg-indigo-600 text-white" : "border border-slate-700 text-slate-300 hover:text-white"}`}>
          Sources
        </button>
      </div>
      {backView === "sources" ? (
        <SourcesPanel api={api} query={query} canCite={canWrite && !!card} onCite={citeHere} />
      ) : backView === "memory" ? (
        <MemoryPanel api={api} query={query} canCite={canWrite && !!card} onCite={citeHere} canRecord={canWrite} />
      ) : backView === "latest" ? latestPanel : (
      <>
      <header>
        <Eyebrow>Backstage · {episode.address}</Eyebrow>
        <p className="mt-1 text-sm text-slate-300">
          What this episode holds. Read it here; cite it on a card by its address. Its words stay where they are.
        </p>
        {threadRecord.threads.length > 0 && (
          <div className="mt-2 flex gap-2" role="group" aria-label="Show Backstage as">
            {(["list", "squares"] as const).map((v) => (
              <StudioButton key={v} variant={backstageView === v ? "primary" : "ghost"} aria-pressed={backstageView === v} onClick={() => setBackstageView(v)}>
                {v === "list" ? "List" : "Threads as squares"}
              </StudioButton>
            ))}
          </div>
        )}
      </header>
      {backstageView === "squares" && (
        <Squares
          record={threadRecord}
          by={threadRecord.sessions.length ? "choose" : "thread"}
          cited={citedHere}
          theme="msq-theme-chronicle"
          actions={(square) => {
            const address = square.address
            if (!address) return null
            return (
              <>
                {canWrite && (
                  <StudioButton onClick={() => citeHere(address)} disabled={!card || busy} title={card ? "Cite on the open card" : "Open a card first"}>
                    Cite on the open card
                  </StudioButton>
                )}
                {isThreadAddress(address) && (
                  <StudioButton onClick={() => openBelts(address, `Belts made from ${square.label}'s record`)} disabled={busy} title="Open the belts made from this thread, with it lit">
                    Open its belts
                  </StudioButton>
                )}
              </>
            )
          }}
        />
      )}
      {canWrite && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (manualAddress.trim()) void citeHere(manualAddress.trim()).then(() => setManualAddress(""))
          }}
        >
          <StudioInput
            value={manualAddress}
            onChange={(e) => setManualAddress(e.target.value)}
            placeholder="Cite any address: miadi-review:…, miadi-chronicle:…"
            aria-label="Cite an address on the open card"
          />
          <StudioButton type="submit" disabled={!card || busy || !parseCitationAddress(manualAddress.trim())}>
            Cite
          </StudioButton>
        </form>
      )}
      <ul className={backstageView === "squares" ? "hidden" : "space-y-2"}>
        {backstage.map((item) => (
          <li key={item.address} className="rounded-lg border border-slate-800 bg-slate-900 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={item.kind === "take" ? "amber" : item.kind === "thread" ? "emerald" : "indigo"}>{item.kind}</Chip>
              <span className="text-sm font-semibold text-white">{item.label}</span>
              {item.note && <span className="text-xs text-slate-400">{item.note}</span>}
            </div>
            {item.excerpt && <p className="mt-2 text-xs leading-relaxed text-slate-300">{item.excerpt}</p>}
            {item.beats && item.beats.length > 0 && (
              <details className="mt-2 text-xs text-slate-300">
                <summary className="cursor-pointer text-slate-400">{item.beats.length} beats</summary>
                <ol className="mt-1 list-decimal space-y-1 pl-5">
                  {item.beats.map((b, i) => (
                    <li key={`${b.ref}-${i}`}>
                      {b.what} <span className="font-mono text-slate-500">{b.ref}</span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <a href={doorOf(item.address)} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-slate-400 hover:text-white hover:underline">
                {item.address}
                <OutsideMark />
              </a>
              {canWrite && (
                <StudioButton onClick={() => citeHere(item.address)} disabled={!card || busy} title={card ? "Cite on the open card" : "Open a card first"}>
                  Cite on the open card
                </StudioButton>
              )}
              {item.kind === "crossing" && (
                <StudioButton onClick={() => openBelts(item.address, item.label)} disabled={busy}>
                  Open the belt
                </StudioButton>
              )}
            </div>
          </li>
        ))}
      </ul>
      </>
      )}
    </section>
  )

  // The story's threads beside the card (Episode 560, B2): in the right column on a wide screen, under the editor on a phone.
  const storyThreads = (
    <StoryThreads
      api={api}
      query={query}
      canWrite={canWrite}
      card={card}
      cards={desk?.cards ?? []}
      cardPrefix={`${episode.address}/desk/${authorKey}.desk.json#`}
      onOpenCard={(id) => {
        open(desk?.cards.find((c) => c.id === id) ?? null)
        setPanel("desk")
      }}
    />
  )

  // The frame of the work, in the author's words: the genre, the world, the transformation (Episode 560, B3).
  const frame = frameNow
  const framePanel = (
    <div className="desk-paper rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>{frame ? `The frame of the work · revision ${frame.n}` : "The frame of the work"}</Eyebrow>
        {canWrite && frameDraft === null && (
          <StudioButton id="desk-frame-open" onClick={() => setFrameDraft(frame?.text ?? "")} disabled={busy}>
            {frame ? "Revise the frame" : "Write the frame"}
          </StudioButton>
        )}
      </div>
      {frameDraft === null ? (
        frame ? (
          <p className="desk-paper-text mt-2 whitespace-pre-wrap">{frame.text}</p>
        ) : (
          <p className="mt-2 text-xs text-slate-400">
            Not written yet. In your words: the genre, the world, the transformation. Every agent that proposes something at this desk cites it.
          </p>
        )
      ) : (
        <div className="mt-2 space-y-2">
          <StudioTextarea
            aria-label="The frame of the work"
            rows={6}
            value={frameDraft}
            onChange={(e) => {
              setFrameDraft(e.target.value)
              setConfirmFrameClear(false)
            }}
            placeholder="The genre, the world, the transformation."
          />
          {keptFrame.restored && <UnsavedLine />}
          {keptFrame.otherTab && <KeepNote>{OTHER_TAB}</KeepNote>}
          {keptFrame.failed && <KeepNote alert>{CANNOT_KEEP}</KeepNote>}
          {confirmFrameClear && (
            <ClearConfirm
              onClear={() => {
                setFrameDraft(null)
                setConfirmFrameClear(false)
                focusSoon("desk-frame-open")
              }}
              onKeep={() => {
                setConfirmFrameClear(false)
                focusSoon("desk-frame-cancel")
              }}
            />
          )}
          <div className="flex flex-wrap gap-2">
            <StudioButton
              variant="primary"
              disabled={busy || !frameDraft.trim() || frameDraft === (frame?.text ?? "")}
              onClick={async () => {
                const n = (frame?.n ?? 0) + 1
                const saved = await commit((d) => reviseFrame(d, { text: frameDraft, at: now() }), n === 1 ? "The frame is saved as revision 1." : `The frame is saved as revision ${n}. Revision ${n - 1} is kept as it was.`)
                if (saved) {
                  setFrameDraft(null)
                  setConfirmFrameClear(false)
                }
              }}
            >
              Save the frame
            </StudioButton>
            {!confirmFrameClear && (
              <StudioButton
                id="desk-frame-cancel"
                onClick={() => {
                  // Words that differ from what is saved exist nowhere else, so leaving them asks first.
                  if (frameDraft.trim() && frameDraft !== (frame?.text ?? "")) setConfirmFrameClear(true)
                  else setFrameDraft(null)
                }}
                disabled={busy}
                aria-expanded={false}
              >
                Cancel
              </StudioButton>
            )}
          </div>
        </div>
      )}
      {frame && (desk?.frame?.revisions.length ?? 0) > 1 && frameDraft === null && (
        <details className="mt-2 text-xs text-slate-300">
          <summary className="cursor-pointer text-slate-400">{desk!.frame!.revisions.length} revisions, every one kept</summary>
          <ol className="mt-1 space-y-1">
            {desk!.frame!.revisions.map((r) => (
              <li key={r.n}>
                {r.n}. {new Date(r.at).toLocaleString()} · {firstLine(r.text).slice(0, 70)}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )

  // ── The desk ──────────────────────────────────────────────────────────
  const deskPanel = (
    <section aria-label="The Author's Desk" className="space-y-4">
      {framePanel}
      <div role="tablist" aria-label="Writing surfaces" className="flex flex-wrap gap-1">
        {[{ kind: UNSORTED as CardSurface, label: "Write first" }, ...SURFACES].map((s) => (
          <button
            key={s.kind}
            role="tab"
            aria-selected={surface === s.kind}
            onClick={() => {
              setSurface(s.kind)
              if (card && card.surface !== s.kind) open(null)
            }}
            className={`min-h-10 rounded px-3 py-1.5 text-sm ${surface === s.kind ? "bg-indigo-600 text-white" : "border border-slate-700 text-slate-300 hover:text-white"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div id="desk-writing" className="desk-paper rounded-xl p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Eyebrow>{card ? `${labelOf(card.surface)} · revision ${card.revisions.length}` : surface === UNSORTED ? "New · placed later" : `New · ${labelOf(surface)}`}</Eyebrow>
          {card && (
            <StudioButton onClick={() => open(null)} disabled={busy}>
              New card
            </StudioButton>
          )}
        </div>
        {keptWords.restored && hasDraftHere && (
          <div className="mb-3 space-y-2">
            <UnsavedLine>
              {card && keptWords.restored.base !== undefined && keptWords.restored.base !== card.revisions.length
                ? ` You wrote them on revision ${keptWords.restored.base}, and this card is now at revision ${card.revisions.length}. Saving makes a new revision and keeps every earlier one.`
                : ""}
            </UnsavedLine>
            {!confirmClear && (
              <StudioButton id="desk-clear-words" className="miadi-press flex items-center gap-1.5" aria-expanded={false} onClick={() => setConfirmClear(true)} disabled={busy || recording}>
                <Eraser aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
                Clear these words
              </StudioButton>
            )}
            {confirmClear && (
              <ClearConfirm
                alsoDrops={[page ? "The page you brought in stays in the episode, uncited." : "", !card && stageAct ? `Its place in act ${stageAct} goes too.` : ""].filter(Boolean).join(" ")}
                onClear={clearWords}
                onKeep={() => {
                  setConfirmClear(false)
                  focusSoon("desk-clear-words")
                }}
              />
            )}
          </div>
        )}
        <label className="mb-1 block text-xs text-slate-400" htmlFor="desk-title">
          Title (yours, optional)
        </label>
        <StudioInput id="desk-title" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} disabled={!canWrite} />
        {page && (
          <figure className="mt-3 flex items-start gap-3 rounded border border-slate-700 bg-slate-950 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${api}/pages?id=${page.id}${query ? `&${query.slice(1)}` : ""}`} alt="The photographed page" className="max-h-48 w-auto rounded" />
            <figcaption className="text-xs text-slate-400">
              The page you brought in. It is kept in the episode and cited on the card when you save.{" "}
              <button type="button" className="underline hover:text-white" onClick={() => setPage(null)}>
                Leave it out
              </button>
            </figcaption>
          </figure>
        )}
        <label className="mb-1 mt-3 block text-xs text-slate-400" htmlFor="desk-text">
          Your words
        </label>
        <StudioTextarea
          id="desk-text"
          rows={9}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          disabled={!canWrite}
          placeholder="Start with what only you can say."
        />
        {keptWords.otherTab && (
          <div className="mt-2">
            <KeepNote>{OTHER_TAB}</KeepNote>
          </div>
        )}
        {keptWords.failed && (
          <div className="mt-2">
            <KeepNote alert>{CANNOT_KEEP}</KeepNote>
          </div>
        )}
        {keptElsewhere.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-300">
            <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto", color: "var(--paper-muted)" }} />
            <span>Unsaved words also wait on:</span>
            {keptElsewhere.map((held) => (
              <StudioButton key={held.slot} title={held.label} className="miadi-press flex max-w-full items-center gap-1.5" onClick={() => open(held.card)} disabled={busy || recording}>
                <ArrowDownToLine aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
                <span className="max-w-[16rem] truncate">{held.label}</span>
              </StudioButton>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {canWrite && (
            <DeskRecord endpoint={`${api}/transcribe${query}`} onBusy={setRecording} disabled={busy} labels={{ record: "Record my words" }} onText={(t) => setDraftText((prior) => appendSaid(prior, t.text))} />
          )}
          {canWrite && (
            <label className={`inline-flex min-h-10 cursor-pointer items-center rounded border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:text-white ${busy || pageBusy || recording ? "pointer-events-none opacity-50" : ""}`}>
              {pageBusy ? "Reading the page…" : "Bring a page"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ""
                  if (file) void bringPage(file)
                }}
              />
            </label>
          )}
          {canWrite && (
            <StudioButton variant="primary" onClick={saveWords} disabled={busy || recording || !draftChanged}>
              {card && card.revisions.length > 0 ? "Save as a new revision" : stageAct && !card ? `Save my words into act ${stageAct}` : "Save my words"}
            </StudioButton>
          )}
          {stageAct && !card && (
            <StudioButton onClick={() => setStageAct(null)}>Keep it off the stage</StudioButton>
          )}
          {card && card.revisions.length > 0 && (
            <StudioButton onClick={() => setEcho({ n: card.revisions.length, text: currentRevision(card)!.text })}>Echo my words</StudioButton>
          )}
          {card && canWrite && (
            <StudioSelect
              aria-label="Card state"
              className="!w-auto"
              value={card.state}
              disabled={busy}
              onChange={(e) => commit((d) => setCardState(d, card.id, e.target.value as CardState), `The card is ${e.target.value}.`)}
            >
              <option value="scratch">scratch</option>
              <option value="draft">draft</option>
              <option value="selected">selected</option>
            </StudioSelect>
          )}
          {card && canWrite && (
            <StudioSelect
              aria-label="Move this card to another surface"
              className="!w-auto"
              value=""
              disabled={busy}
              onChange={(e) => {
                const to = e.target.value as SurfaceKind
                if (!to) return
                void commit((d) => moveCard(d, card.id, { to, at: now() }), `Moved to ${labelOf(to)}. Its revisions are as they were.`).then((saved) => saved && setSurface(to))
              }}
            >
              <option value="">{card.surface === UNSORTED ? "Place it under…" : "Move it to…"}</option>
              {SURFACES.filter((s) => s.kind !== card.surface).map((s) => (
                <option key={s.kind} value={s.kind}>
                  {s.label}
                </option>
              ))}
            </StudioSelect>
          )}
        </div>
        {echo && (
          <figure className="mt-3 rounded border border-slate-700 bg-slate-950 p-3">
            <figcaption className="mb-1 text-xs text-slate-400">Echo of revision {echo.n}, exactly as you wrote it</figcaption>
            <pre className="whitespace-pre-wrap font-serif text-sm text-slate-100">{echo.text}</pre>
          </figure>
        )}
        {card && (
          <div className="mt-3 space-y-2">
            <Eyebrow>Cited on this card</Eyebrow>
            <div className="flex flex-wrap gap-1">
              {(card.cites ?? []).length === 0 && <span className="text-xs text-slate-400">Nothing yet. Cite from Backstage.</span>}
              {(card.cites ?? []).map((c) => (
                <AddressChip
                  key={c.address}
                  address={c.address}
                  onRemove={canWrite ? () => commit((d) => uncite(d, card.id, c.address)) : undefined}
                  onBelt={isThreadAddress(c.address) ? () => openBelts(c.address, `Belts made from ${c.address.split("#")[1]}'s record`) : undefined}
                />
              ))}
            </div>
            {canWrite && card.revisions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2 text-xs text-slate-400">
                <StudioButton onClick={() => sayInCircle(card.id)} disabled={busy || draftChanged || !circleInfo?.canSpeak}>
                  Say it in the circle
                </StudioButton>
                <span>
                  {circleInfo?.canSpeak
                    ? `Revision ${card.revisions.length} becomes a diary entry in your name in ${circleInfo.circle?.name ?? "the episode's circle"}.`
                    : (circleInfo?.reason ?? "Reading the episode's circle…")}
                </span>
              </div>
            )}
            {(card.said ?? []).length > 0 && (
              <ul className="space-y-1 text-xs text-slate-300">
                {card.said!.map((x) => (
                  <li key={x.entry} className="flex flex-wrap items-center gap-1">
                    Revision {x.revision} said on {new Date(x.at).toLocaleString()} in <AddressChip address={x.ceremony} />
                  </li>
                ))}
              </ul>
            )}
            {card.promptedBy && card.promptedBy.length > 0 && (
              <p className="text-xs text-slate-400">Prompted by {card.promptedBy.length} suggestion(s) you accepted. Their words stay in the suggestion.</p>
            )}
            {card.revisions.length > 1 && (
              <details className="text-xs text-slate-300">
                <summary className="cursor-pointer text-slate-400">{card.revisions.length} revisions, every one kept</summary>
                <ol className="mt-1 space-y-1">
                  {card.revisions.map((r) => (
                    <li key={r.n}>
                      <button className="text-left hover:text-white" onClick={() => setEcho({ n: r.n, text: r.text })}>
                        {r.n}. {new Date(r.at).toLocaleString()} · {r.title ?? firstLine(r.text).slice(0, 60)}
                      </button>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {canWrite && card.state === "selected" && !staged.has(card.id) && card.revisions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2">
                <StudioSelect aria-label="Act" className="!w-auto" value={act} onChange={(e) => setAct(Number(e.target.value) as ActNumber | 0)}>
                  <option value={0}>Choose an act…</option>
                  {ACTS.map((a) => (
                    <option key={a.act} value={a.act}>
                      Act {a.act} · {a.label}
                    </option>
                  ))}
                </StudioSelect>
                <StudioButton
                  disabled={!act || busy}
                  onClick={() => act && commit((d) => stageCard(d, { cardId: card.id, act, at: now() }), `Revision ${card.revisions.length} is onstage in act ${act}.`)}
                >
                  Approve this revision for the stage
                </StudioButton>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="lg:hidden">{storyThreads}</div>

      <div>
        <Eyebrow>{surface === UNSORTED ? "Not placed yet" : `${labelOf(surface)} cards`}</Eyebrow>
        <ul className="mt-2 space-y-1">
          {cards.length === 0 && <li className="text-sm text-slate-400">None yet.</li>}
          {cards.map((c) => {
            const rev = currentRevision(c)
            return (
              <li key={c.id}>
                <button
                  onClick={() => open(c)}
                  className={`w-full rounded border px-3 py-2 text-left text-sm ${c.id === openId ? "border-indigo-500 bg-slate-900" : "border-slate-800 hover:border-slate-700"}`}
                >
                  <span className="mr-2 font-mono text-[10px] uppercase text-slate-400">{c.state}</span>
                  <span className="text-slate-100">{rev?.title ?? (rev ? firstLine(rev.text).slice(0, 80) : "Empty: waiting for your words")}</span>
                  {staged.has(c.id) && <span className="ml-2 text-[10px] uppercase text-emerald-300">onstage</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="space-y-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <span className="font-semibold text-slate-100">The agents&apos; turn after you save: {desk?.turn?.on ? "on" : "off"}.</span>{" "}
              {desk?.turn?.on
                ? turnInfo?.ready
                  ? "Each save of a card lets an agent read it with your frame and threads, and propose up to three things here."
                  : turnInfo?.reason ?? ""
                : "When it is on, each save of a card lets an agent read it with your frame and threads, and propose up to three things here."}
            </span>
            {canWrite && (
              <StudioButton
                onClick={async () => {
                  const on = !desk?.turn?.on
                  const saved = await commit((d) => setTurn(d, { on, at: now() }), on ? "The agents' turn is on." : "The agents' turn is off.")
                  if (saved) void loadTurn()
                }}
                disabled={busy}
              >
                {desk?.turn?.on ? "Switch it off" : "Switch it on"}
              </StudioButton>
            )}
          </div>
          {turnInfo?.promptName && <p className="mt-1 break-all font-mono text-[11px] text-slate-500">its prompt: {turnInfo.prompt ?? turnInfo.promptName}</p>}
        </div>
        <Eyebrow>Suggestions for you · {pending.length} waiting</Eyebrow>
        {pending.length === 0 && <p className="text-sm text-slate-400">No agent has proposed anything.</p>}
        {pending.map((s) => (
          <article key={s.id} id={`suggestion-${s.id}`} className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <Chip tone="amber">{labelOf(s.surface)}</Chip> from {s.by}
            </div>
            <p className="mt-2 text-sm text-slate-100">{s.text}</p>
            <Translated text={s.text} api={api} query={query} enabled={canWrite} />
            {s.rationale && <p className="mt-1 text-xs text-slate-300">Why: {s.rationale}</p>}
            {s.uncertainty && <p className="mt-1 text-xs text-slate-300">Uncertain: {s.uncertainty}</p>}
            <div className="mt-2 flex flex-wrap gap-1">
              {s.sources.map((c) => (
                <AddressChip key={c.address} address={c.address} />
              ))}
            </div>
            {s.move && (
              <p className="mt-1 text-xs text-slate-300">
                Proposes moving{" "}
                <button type="button" className="underline hover:text-white" onClick={() => open(desk?.cards.find((c) => c.id === s.move!.cardId) ?? null)}>
                  {(() => {
                    const target = desk?.cards.find((c) => c.id === s.move!.cardId)
                    const rev = target ? currentRevision(target) : undefined
                    return rev?.title ?? (rev ? firstLine(rev.text).slice(0, 60) : s.move.cardId)
                  })()}
                </button>{" "}
                to {labelOf(s.move.to)}. Its words stay as they are.
              </p>
            )}
            {canWrite && s.move && (
              <div className="mt-2 flex flex-wrap gap-2">
                <StudioButton onClick={() => commit((d) => decideSuggestion(d, s.id, { kind: "accepted", at: now() }), `Moved to ${labelOf(s.move!.to)}.`)} disabled={busy}>
                  Move it to {labelOf(s.move.to)}
                </StudioButton>
                <StudioButton onClick={() => commit((d) => decideSuggestion(d, s.id, { kind: "declined", at: now() }), "Declined. The card stays where it is.")} disabled={busy}>
                  Keep it where it is
                </StudioButton>
              </div>
            )}
            {canWrite && !s.move && (
              <div className="mt-2 flex flex-wrap gap-2">
                <StudioButton
                  onClick={async () => {
                    const cardId = newId("card")
                    const saved = await commit(
                      (d) => decideSuggestion(d, s.id, { kind: "accepted", at: now(), newCardId: cardId }),
                      "Accepted. An empty card is open beside it; write your own words there.",
                    )
                    if (saved) open(saved.cards.find((c) => c.id === cardId) ?? null)
                  }}
                  disabled={busy}
                >
                  Accept into a new card
                </StudioButton>
                {card && (
                  <StudioButton onClick={() => commit((d) => decideSuggestion(d, s.id, { kind: "accepted", at: now(), cardId: card.id }), "Accepted beside the open card.")} disabled={busy}>
                    Accept beside the open card
                  </StudioButton>
                )}
                <StudioButton onClick={() => commit((d) => decideSuggestion(d, s.id, { kind: "declined", at: now() }), "Declined. The suggestion and its sources are kept.")} disabled={busy}>
                  Decline
                </StudioButton>
                <StudioButton onClick={() => commit((d) => decideSuggestion(d, s.id, { kind: "unresolved", at: now() }), "Left unresolved.")} disabled={busy}>
                  Leave unresolved
                </StudioButton>
              </div>
            )}
          </article>
        ))}
        {decided.length > 0 && (
          <details className="text-xs text-slate-300">
            <summary className="cursor-pointer text-slate-400">{decided.length} decided</summary>
            <ul className="mt-1 space-y-1">
              {decided.map((s) => (
                <li key={s.id} id={`suggestion-${s.id}`}>
                  {s.decisions!.at(-1)!.kind} · {s.text.slice(0, 90)} <span className="text-slate-500">({s.by})</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {/* What suspended seats hold waits outside the writing host (Episode 567, S6). */}
      {!onWritingHost && <PinnedPanel api={api} query={query} canWrite={canWrite} />}

      {proposals.length > 0 && (
        <div className="space-y-2">
          <Eyebrow>Proposals · groups of beats an agent proposed</Eyebrow>
          {proposals.map((file) => (
            <div key={file.address} className="space-y-2">
              <p className="text-xs text-slate-400">
                From <AddressChip address={file.address} /> · proposed by {file.proposedBy}
                {file.proposedAt ? `, ${file.proposedAt}` : ""}
              </p>
              {file.groups.map((group) => {
                const record = desk?.suggestions.find((s) => s.id === group.suggestionId)
                const standing = record?.decisions?.at(-1)
                const accepted = standing?.kind === "accepted"
                return (
                  <article key={group.id} id={`proposal-${group.id}`} className={`rounded-lg border p-3 ${accepted ? "border-emerald-500/40 bg-emerald-500/5" : "border-slate-800 bg-slate-900"}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={accepted ? "emerald" : standing?.kind === "withdrawn" ? "rose" : "amber"}>
                        {accepted ? `accepted by ${authorName}` : standing?.kind === "withdrawn" ? "taken back" : `proposed by ${file.proposer}`}
                      </Chip>
                      <span className="text-sm font-semibold text-white">{group.name}</span>
                    </div>
                    {group.why && <p className="mt-1 text-xs text-slate-300">{group.why}</p>}
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-slate-200">
                      {group.beats.map((beat, i) => (
                        <li key={`${beat.ref}-${i}`}>
                          {beat.what ?? <span className="text-rose-300">not in the thread record</span>}{" "}
                          <a href={doorOf(beat.threadAddress)} target="_blank" rel="noreferrer" className="font-mono text-slate-400 hover:text-white">
                            {beat.thread}
                            <OutsideMark />
                          </a>{" "}
                          {beat.href ? (
                            <a href={beat.href} target="_blank" rel="noreferrer" className="font-mono text-slate-500 hover:text-white hover:underline">
                              {beat.ref}
                              <OutsideMark />
                            </a>
                          ) : (
                            <span className="font-mono text-slate-500">{beat.ref}</span>
                          )}
                        </li>
                      ))}
                    </ol>
                    <Translated
                      text={[group.name, group.why, ...group.beats.map((b, i) => `${i + 1}. ${b.what ?? "(not in the thread record)"}`)].filter(Boolean).join("\n")}
                      api={api}
                      query={query}
                      enabled={canWrite}
                    />
                    {standing?.prompt && (
                      <div className="mt-2 flex flex-wrap items-center gap-1 text-xs text-slate-300">
                        {accepted ? "Creative version:" : "Withdrawn version:"} <AddressChip address={standing.prompt} />
                      </div>
                    )}
                    {accepted && !standing?.prompt && (
                      <p className="mt-2 text-xs text-amber-200">
                        Kept at your desk. Its Creative version, {group.promptName}, waits for the tracing provider&apos;s write door.
                      </p>
                    )}
                    <details className="mt-2 text-xs text-slate-300">
                      <summary className="cursor-pointer text-slate-400">The Creative version accepting makes</summary>
                      <pre className="mt-1 whitespace-pre-wrap rounded border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-slate-200">{group.promptText}</pre>
                    </details>
                    {(desk?.suggestions ?? [])
                      .filter((r) => r.id.startsWith(`${group.suggestionId}-revision-`))
                      .map((r) => {
                        const decided = r.decisions?.at(-1)?.kind
                        return (
                          <div key={r.id} className={`mt-2 rounded border p-2 text-xs ${decided === "accepted" ? "border-emerald-500/40" : decided === "declined" ? "border-slate-800 opacity-80" : "border-indigo-500/50"}`}>
                            <p className="text-slate-400">
                              Revision {r.id.split("-revision-")[1]} · {decided ?? "waiting for you"} · {r.rationale}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-100">{r.text}</p>
                            <Translated text={r.text} api={api} query={query} enabled={canWrite} />
                            <p className="mt-1 text-slate-400">{r.by}. Its words stay the reviser&apos;s until you cite them on a card.</p>
                            {canWrite && !decided && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                <StudioButton variant="primary" onClick={() => reviseAct({ action: "accept", source: file.address, group: group.id, revision: r.id })} disabled={busy}>
                                  Accept this revision
                                </StudioButton>
                                <StudioButton onClick={() => reviseAct({ action: "decline", source: file.address, group: group.id, revision: r.id })} disabled={busy}>
                                  Set it aside
                                </StudioButton>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    {canWrite && reviseFor?.source === file.address && reviseFor.group === group.id && (
                      <div className="mt-2 space-y-2 rounded border border-indigo-500/50 bg-slate-950 p-2">
                        <p className="text-xs text-slate-300">
                          {reviseFor.mode === "minor"
                            ? "Say or write the minor revision. The desk's reviser applies it with what is on your desk, and it is accepted with the proposal. You can take it back after."
                            : "Say or write what the revision should do. It comes back as a separate suggestion for you to accept or set aside."}
                        </p>
                        <textarea
                          aria-label="Revision instruction"
                          value={instruction}
                          onChange={(e) => setInstruction(e.target.value)}
                          rows={3}
                          placeholder="Accept it, but leave out the technical details so it fits the story on my desk."
                          className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-sm text-slate-100"
                        />
                        <StudioSelect aria-label="Language of the revision" className="w-full min-w-0" value={reviseLanguage} onChange={(e) => setReviseLanguage(e.target.value as "instruction" | "fr" | "en")}>
                          <option value="instruction">Write it in the language of my instruction</option>
                          <option value="fr">Écrire la révision en français</option>
                          <option value="en">Write the revision in English</option>
                        </StudioSelect>
                        <div className="flex flex-wrap gap-2">
                          <DeskRecord endpoint={`${api}/transcribe${query}`} onBusy={setRecording} disabled={busy} labels={{ record: "Record and send", stop: "Stop and send" }} onText={(t) => sendRevision(appendSaid(instruction, t.text))} primary />
                          <DeskRecord endpoint={`${api}/transcribe${query}`} onBusy={setRecording} disabled={busy} labels={{ record: "Record into the box" }} onText={(t) => setInstruction((prior) => appendSaid(prior, t.text))} />
                          <StudioButton variant="primary" onClick={() => sendRevision()} disabled={busy || recording || !instruction.trim()}>
                            {reviseFor.mode === "minor" ? "Revise and accept" : "Ask for the revision"}
                          </StudioButton>
                          <StudioButton onClick={() => openRevise(null)} disabled={recording}>
                            Cancel
                          </StudioButton>
                        </div>
                      </div>
                    )}
                    {canWrite && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {!accepted && (() => {
                          // A beat not in its thread record would enter the Creative version as "(not in the record)": say so before accepting.
                          const unresolved = group.beats.filter((b) => b.what === null).length
                          const asking = confirmAccept === group.address
                          return (
                            <>
                              {unresolved > 0 && asking && (
                                <p className="w-full text-xs text-rose-200">
                                  {unresolved === 1 ? "One beat is" : `${unresolved} beats are`} not in the thread record. Accepting keeps {unresolved === 1 ? "it" : "them"} as &quot;(not in the record)&quot; in the Creative version.
                                </p>
                              )}
                              <StudioButton
                                variant="primary"
                                onClick={() => {
                                  if (unresolved > 0 && !asking) {
                                    setConfirmAccept(group.address)
                                    return
                                  }
                                  setConfirmAccept(null)
                                  void proposalAct("accept", file, group)
                                }}
                                disabled={busy}
                              >
                                {unresolved > 0 && asking ? "Accept anyway" : "Accept this group"}
                              </StudioButton>
                            </>
                          )
                        })()}
                        {!accepted && (
                          <StudioButton onClick={() => openRevise({ source: file.address, group: group.id, mode: "minor" })} disabled={busy || recording}>
                            Accept with a minor revision
                          </StudioButton>
                        )}
                        <StudioButton onClick={() => openRevise({ source: file.address, group: group.id, mode: "ask" })} disabled={busy || recording}>
                          Ask for a revision
                        </StudioButton>
                        {accepted && !standing?.prompt && (
                          <StudioButton onClick={() => proposalAct("accept", file, group)} disabled={busy}>
                            Make its Creative version
                          </StudioButton>
                        )}
                        {accepted && (
                          <StudioButton variant="danger" onClick={() => proposalAct("withdraw", file, group)} disabled={busy}>
                            Take back
                          </StudioButton>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  )

  // ── Onstage ───────────────────────────────────────────────────────────
  const acts = desk ? manuscript(desk) : ACTS.map((a) => ({ ...a, scenes: [] }))
  // The works the onstage scenes cite, once each: the reader's view ends with their references.
  const onstageWorks = [
    ...new Set(acts.flatMap((a) => a.scenes.flatMap((s) => (desk?.cards.find((c) => c.id === s.cardId)?.cites ?? []).map((c) => c.address).filter(isWorkAddress)))),
  ]
  const noteSaysActsLost = crossing?.report.notes.some((n) => n.kind === "no_counterpart" && n.subject === "storytelling")
  const onstagePanel = (
    <section aria-label="Onstage" className="space-y-4">
      <header className="space-y-2">
        <Eyebrow>Onstage · only revisions you approved</Eyebrow>
        {canWrite ? (
          <StudioInput
            defaultValue={desk?.onstage?.title ?? ""}
            placeholder="Your story's title"
            aria-label="Story title"
            onBlur={(e) => e.target.value !== (desk?.onstage?.title ?? "") && commit((d) => setStoryTitle(d, e.target.value), "Title saved.")}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        ) : (
          <h2 className="text-lg font-bold text-white">{desk?.onstage?.title ?? "Untitled story"}</h2>
        )}
        <StudioButton onClick={() => setReading((r) => !r)}>{reading ? "Back to arranging the acts" : "Read it as an audience would"}</StudioButton>
      </header>

      {reading ? (
        <article className="rounded-xl border border-slate-800 bg-slate-900 p-5 font-serif text-slate-100">
          <h2 className="mb-4 text-xl">{desk?.onstage?.title ?? "Untitled story"}</h2>
          {acts.map((a) => (
            <section key={a.act} className="mb-6">
              <h3 className="mb-2 font-sans text-xs uppercase tracking-widest text-slate-400">
                Act {a.act} · {a.label}
              </h3>
              {a.scenes.length === 0 && (
                <p className="font-sans text-sm italic text-slate-400">
                  This act is still open. A reader sees nothing here until you approve a scene for it.
                </p>
              )}
              {a.scenes.map((s) => (
                <div key={s.cardId} className="mb-4">
                  {s.title && <h4 className="mb-1 text-base font-semibold">{s.title}</h4>}
                  <p className="whitespace-pre-wrap leading-relaxed">{s.text}</p>
                </div>
              ))}
            </section>
          ))}
          <References api={api} query={query} addresses={onstageWorks} />
          {(desk?.onstage?.doorway ?? []).length > 0 && (
            <details className="mt-6 font-sans text-sm">
              <summary className="cursor-pointer text-slate-300">Behind the story</summary>
              <ul className="mt-2 space-y-1">
                {desk!.onstage!.doorway!.map((d) => (
                  <li key={d.address}>
                    <a href={doorOf(d.address)} className="text-indigo-300 hover:underline" target="_blank" rel="noreferrer">
                      {d.note ?? d.address}
                      <OutsideMark />
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </article>
      ) : (
        <div className="space-y-3">
          {acts.map((a) => (
            <div key={a.act} className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <Eyebrow>
                Act {a.act} · {a.label}
              </Eyebrow>
              {a.scenes.length === 0 && <p className="mt-2 text-sm text-slate-400">An open space for a scene.</p>}
              {canWrite && (
                <div className="mt-2 flex min-w-0 flex-col gap-2">
                  <StudioButton
                    className="self-start"
                    onClick={() => {
                      open(null)
                      setSurface("scene")
                      setStageAct(a.act)
                      setPanel("desk")
                      setStatus({ tone: "info", text: `Write the scene. Saving it puts revision 1 onstage in act ${a.act}.` })
                    }}
                    disabled={busy}
                  >
                    Write a scene for this act
                  </StudioButton>
                  {(desk?.cards ?? []).some((c) => !staged.has(c.id) && c.revisions.length > 0) && (
                    <StudioSelect
                      aria-label={`Put a card in act ${a.act}`}
                      className="w-full min-w-0 max-w-full truncate"
                      value=""
                      onChange={(e) => {
                        const id = e.target.value
                        const chosen = desk?.cards.find((c) => c.id === id)
                        if (!chosen) return
                        commit(
                          (d) => stageCard(chosen.state === "selected" ? d : setCardState(d, id, "selected"), { cardId: id, act: a.act, at: now() }),
                          `Revision ${chosen.revisions.length} is onstage in act ${a.act}.`,
                        )
                      }}
                      disabled={busy}
                    >
                      <option value="">Put one of your cards here…</option>
                      {(desk?.cards ?? [])
                        .filter((c) => !staged.has(c.id) && c.revisions.length > 0)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {labelOf(c.surface)} · {(currentRevision(c)?.title ?? firstLine(currentRevision(c)?.text ?? "")).slice(0, 48)}
                          </option>
                        ))}
                    </StudioSelect>
                  )}
                </div>
              )}
              <ol className="mt-2 space-y-2">
                {a.scenes.map((s, index) => {
                  const source = desk!.cards.find((c) => c.id === s.cardId)!
                  const newer = source.revisions.length > s.revision
                  return (
                    <li key={s.cardId} className="rounded border border-slate-800 bg-slate-950 p-2 text-sm">
                      <p className="text-slate-100">{s.title ?? firstLine(s.text)}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        revision {s.revision}
                        {newer && " · the card has a newer revision you have not approved for the stage"}
                      </p>
                      {canWrite && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {ACTS.filter((x) => x.act !== a.act).map((x) => (
                            <StudioButton key={x.act} onClick={() => commit((d) => moveStagedCard(d, { cardId: s.cardId, act: x.act }))} disabled={busy}>
                              To act {x.act}
                            </StudioButton>
                          ))}
                          {index > 0 && (
                            <StudioButton onClick={() => commit((d) => moveStagedCard(d, { cardId: s.cardId, act: a.act, index: index - 1 }))} disabled={busy}>
                              Earlier
                            </StudioButton>
                          )}
                          {newer && (
                            <StudioButton
                              onClick={() => commit((d) => stageCard(unstageCard(d, s.cardId), { cardId: s.cardId, act: a.act, at: now() }), `Revision ${source.revisions.length} replaces revision ${s.revision} onstage.`)}
                              disabled={busy || source.state !== "selected"}
                            >
                              Approve the newer revision
                            </StudioButton>
                          )}
                          <StudioButton variant="danger" onClick={() => commit((d) => unstageCard(d, s.cardId), "Taken off the stage. The card keeps every revision.")} disabled={busy}>
                            Off the stage
                          </StudioButton>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-3">
        <Eyebrow>Behind the story · optional doorway</Eyebrow>
        <p className="text-xs text-slate-300">A reader who is not signed in sees only what you put here, and only what they can open.</p>
        <div className="flex flex-wrap gap-1">
          {(desk?.onstage?.doorway ?? []).map((d) => (
            <AddressChip key={d.address} address={d.address} onRemove={canWrite ? () => commit((x) => removeFromDoorway(x, d.address)) : undefined} />
          ))}
        </div>
        {canWrite && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (doorAddress.trim()) void commit((d) => addToDoorway(d, { address: doorAddress.trim(), at: now() }), "Added to the doorway.").then((ok) => ok && setDoorAddress(""))
            }}
          >
            <StudioInput value={doorAddress} onChange={(e) => setDoorAddress(e.target.value)} placeholder="miadi-review:…" aria-label="Add an address to the doorway" />
            <StudioButton type="submit" disabled={busy || !parseCitationAddress(doorAddress.trim())}>
              Add
            </StudioButton>
          </form>
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-3">
        <Eyebrow>The belt · NCP and the Wampum bridge</Eyebrow>
        <p className="text-xs text-slate-300">
          Your staged scenes go through the NCP studio and onto a belt, with the report of what did not cross. Each scene is carried as an event-level beat
          under its own words. Nothing is woven for you.
        </p>
        {canWrite && (
          <StudioButton variant="primary" onClick={runCrossing} disabled={busy || !desk}>
            Carry the three acts onto a belt
          </StudioButton>
        )}
        {crossing && (
          <div className="space-y-3 text-sm">
            <StudioButton onClick={() => openBelts("own", "Your three acts on a belt")} disabled={busy}>
              Open it in the belt views
            </StudioButton>
            <p className="text-xs text-slate-400">
              Ran {new Date(crossing.ranAt).toLocaleString()}
              {crossing.deskRevision !== revision && " · the desk has changed since"}
            </p>
            {noteSaysActsLost && (
              <p className="rounded border border-slate-700 bg-slate-950 p-2 text-slate-100">
                Your three acts did not cross. A belt has no acts. Your scenes arrive as positions, and their order is kept as a note.
              </p>
            )}
            <div>
              <Eyebrow>
                NCP · {crossing.ncp.errors.length} errors, {crossing.ncp.warnings.length} warnings
              </Eyebrow>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-300">
                {[...crossing.ncp.errors, ...crossing.ncp.warnings].slice(0, 6).map((w, i) => (
                  <li key={`${w.path}-${i}`}>{w.message}</li>
                ))}
              </ul>
            </div>
            <div>
              <Eyebrow>
                Belt · {crossing.belt.notation.rows} × {crossing.belt.notation.columns}, {crossing.belt.anchors.length} anchors, unwoven
              </Eyebrow>
              <div className="mt-1 overflow-x-auto">
                <table className="border-collapse text-[11px]">
                  <tbody>
                    {Array.from({ length: crossing.belt.notation.rows }, (_, r) => (
                      <tr key={r}>
                        {Array.from({ length: crossing.belt.notation.columns }, (_, c) => {
                          const anchor = crossing.belt.anchors.find((x) => x.row === r && x.col === c)
                          return (
                            <td
                              key={c}
                              title={anchor?.title}
                              className={`h-12 w-24 max-w-24 border border-slate-800 p-1 align-top ${anchor ? "bg-indigo-500/10 text-slate-100" : "text-slate-600"}`}
                            >
                              {anchor ? <span className="line-clamp-3">{anchor.title}</span> : "·"}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <Eyebrow>What the bridge reports</Eyebrow>
              <ul className="mt-1 space-y-2">
                {crossing.report.notes.map((n, i) => (
                  <li key={`${n.kind}-${n.subject}-${i}`} className="rounded border border-slate-800 bg-slate-950 p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={n.kind === "authoring_required" ? "amber" : n.kind === "no_counterpart" ? "rose" : "neutral"}>{n.kind}</Chip>
                      <span className="font-mono text-xs text-slate-300">{n.subject}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-200">{n.message}</p>
                    {n.kind === "authoring_required" && canWrite && (
                      <StudioButton className="mt-2" onClick={() => takeUp(n.subject)} disabled={busy}>
                        Take this up as A Question
                      </StudioButton>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  )

  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-4 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            {!onWritingHost && (
              <Link href="/ncp" className="font-mono text-xs text-slate-400 hover:text-white">
                ← story studio
              </Link>
            )}
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">The Author&apos;s Desk</h1>
              {/* The nav held the only door to sign-out. Its own tab, so unsaved words stay on this one (Episode 567, S3). */}
              {onWritingHost && (
                <a
                  href="/me"
                  target="_blank"
                  rel="noreferrer"
                  title="Your profile, and signing out, in its own tab"
                  aria-label="Your profile, and signing out, in its own tab"
                  className="miadi-press inline-flex h-[34px] w-[34px] items-center justify-center rounded border border-slate-700 text-slate-300 hover:text-white"
                >
                  <UserRound aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
                </a>
              )}
            </div>
            <p className="text-sm text-slate-300">
              {authorName}&apos;s desk in{" "}
              {/* No way into the factory from the writing host's own title (Episode 567, S4). */}
              {onWritingHost ? (
                <span>
                  Episode {episode.number} · {episode.title}
                </span>
              ) : (
                <a href={doorOf(episode.address)} className="text-indigo-300 hover:underline">
                  Episode {episode.number} · {episode.title}
                </a>
              )}
            </p>
          </div>
          <p className="max-w-md text-xs text-slate-400">
            {canWrite
              ? "Your words are kept revision by revision; nothing here writes in your place."
              : own
                ? "Reading only: this desk takes the studio's writer reach to save."
                : "Reading another author's desk. Only its author writes and decides here."}
          </p>
        </header>
        {statusBox}
        <nav className="flex gap-1 lg:hidden" aria-label="Desk panels">
          {(["backstage", "desk", "onstage"] as const).map((p) => (
            <button key={p} onClick={() => setPanel(p)} className={`min-h-10 flex-1 rounded text-sm ${panel === p ? "bg-slate-800 text-white" : "text-slate-400"}`}>
              {p === "backstage" ? "Backstage" : p === "desk" ? "Desk" : "Onstage"}
            </button>
          ))}
        </nav>
        {/* One column on a phone, as wide as the screen: a long address wraps or truncates instead of widening it. */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1.15fr)]">
          <div className={panel === "backstage" ? "" : "hidden lg:block"}>{backstagePanel}</div>
          <div className={panel === "desk" ? "" : "hidden lg:block"}>{deskPanel}</div>
          <div className={panel === "onstage" ? "" : "hidden lg:block"}>
            <div className="mb-4 hidden lg:block">{storyThreads}</div>
            {onstagePanel}
          </div>
        </div>
      </div>
      {belts && (
        <div role="dialog" aria-modal="true" aria-label={belts.title} className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-2 sm:p-6">
          <div className="mx-auto max-w-6xl space-y-3 rounded-xl border border-slate-700 bg-slate-950 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">{belts.title}</h2>
              <div className="flex flex-wrap gap-1">
                {belts.list.length > 1 &&
                  belts.list.map((b, i) => (
                    <StudioButton key={b.key} onClick={() => setBelts({ ...belts, index: i })} className={i === belts.index ? "!border-indigo-500" : ""}>
                      {b.caption?.split(" · ")[1]?.split(",")[0] ?? `belt ${i + 1}`}
                    </StudioButton>
                  ))}
                <StudioButton onClick={() => setBelts(null)}>Back to the desk</StudioButton>
              </div>
            </div>
            <BeltViews
              key={belts.list[belts.index]!.key}
              data={belts.list[belts.index]!}
              tone="dark"
              initialView={belts.lit ? "moments" : "drawn"}
              initialLit={belts.lit}
              initialSelected={belts.selected}
              positionsLabel={POSITIONS_LABEL}
            />
          </div>
        </div>
      )}
    </main>
  )
}
