"use client"

/**
 * /research — My Research: the shelf first, the signed-in person's reports as
 * cards computed from their own files, then the requests awaiting a decision and
 * the connector's records as threads, each a row that opens in place. A person
 * who may approve decides here, signed in as they
 * are: approve, approve with changes, send back for revision with instructions,
 * or decline (POST /api/research/decisions/{id}, through the connector's
 * approval door, as them). A saved report is read here (GET
 * /api/research/reports/{folder}); a report is saved by hand (POST
 * /api/research/reports) when an agent did not deliver it; a shelf folder is
 * woven into an episode or starts one through the episode doors.
 * The look is skills/miadi-ui-signature. jgwill/Miadi#879, for jgwill/Miadi#875, jgwill/Miadi#876 and jgwill/Miadi#877.
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import type React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  ArrowLeft, ArrowUpRight, Ban, BookOpen, Check, ChevronDown, ChevronUp, Circle, CircleCheck, CircleDashed, CircleSlash, CircleX, Copy, EyeOff, FilePlus2, FileText, Files, FolderOpen, ArrowDownAZ, ArrowDownWideNarrow, CalendarClock, GitCommitHorizontal, Globe, Layers, LayoutGrid, LibraryBig, Link2, List, ListFilter, ListTree, Rows3, Ruler, Shapes, Lock, Megaphone, Play, Plus, RotateCcw, Save, Scale, ScrollText, Search, SearchX, ShieldCheck, KeyRound, ListPlus, Mail, Share2, TriangleAlert, UserMinus, UserPlus, UserRound, Users, Waypoints, X, type LucideIcon,
} from "lucide-react"
import type { RequestProjection, ResearchItem, ResearchReading, ResearchThread, ShareRoute, SharedRecord, ShelfListing } from "@/lib/research"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { PALETTE, FONT_MONO, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { readableMarkdown } from "@/lib/research-digest"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { FAILED, glyph, Glyph, kindOf, when, anchor, dayOnly, dateOnly, numberWord, short, shortIds, plural, smooth, spinner, KindWord, IconAction, WordAction, ConfirmUnfold, RefRow, RequestOutcome, UnfoldRow, confirmStyle, FIELD } from "@/components/research/pieces"
import { DecisionRow, STARTS_WORK } from "@/components/research/decision-row"
import { ResearchIssueLink } from "@/components/research/issue-link"
import { episodesOfShared, filterShared, sharedFacets, underFilter, type SharedFacets, type SharedFilter } from "@/lib/research-shared-filter"

// ── vocabulary (skills/miadi-ui-signature: every action an icon, every state a glyph) ─────────

const STANDING: Record<ResearchItem["standing"], { label: string; color: string; icon: LucideIcon }> = {
  waiting: { label: "waiting", color: PALETTE.faint, icon: CircleDashed },
  // Open is not running: a shelf folder stays open for good, and nothing here reads whether an agent is live, so the live glyph is not used.
  open: { label: "open", color: PALETTE.textDim, icon: Circle },
  done: { label: "done", color: PALETTE.textDim, icon: CircleCheck },
  stopped: { label: "stopped", color: FAILED, icon: CircleX },
}

const VISIBILITY: Record<string, LucideIcon> = { private: Lock, circle: Users, proposed: Megaphone, published: Globe }
const visibilityGlyph = (v: string) => glyph(VISIBILITY[v] ?? Lock, PALETTE.faint, 14)

/**
 * A record someone else shared with this reader, as an outbound row: its kind, its words in gold (the row is the
 * link to the record's page), how it reached them, and the page's arrow. The record opened by a link is marked.
 */
/** The episodes an item is under, in words and in the order given: "Episode 590", "Episodes 590, 592" (jgwill/Miadi#1237). */
function episodeWords(numbers: number[]): string {
  return numbers.length ? `${numbers.length === 1 ? "Episode" : "Episodes"} ${numbers.join(", ")}` : ""
}

/** The same as one fact that does not wrap, cut at its end only when the row cannot hold it, the whole list in its title. */
function episodeFact(numbers: number[]): React.ReactNode {
  const words = episodeWords(numbers)
  return words ? <span key="episodes" title={words} style={{ minWidth: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{words}</span> : null
}

function SharedRecordRow({ item, href, focused, episodes = [] }: { item: SharedRecord; href: string; focused: boolean; episodes?: number[] }) {
  const reached = item.routes.map((r) => (r.via === "circle" ? `Through ${r.circle_name ?? short((r.circle ?? "").replace(/^circle:/, ""), 13)}` : "Shared with you"))
  return (
    // The mark is a shadow, so the keyboard's :focus-visible outline still shows on the row a link opened.
    <a id={anchor(item.ref)} href={href} target="_blank" rel="noreferrer" className={`${ROW_CLASS} miadi-press`} title={`${item.ref}: opens on the connector, which asks for your Miadi person token`} aria-label={`${kindOf(item.kind).label} by ${item.by}, ${shortIds(item.title)}, ${reached.join(", ")}${episodes.length ? `, ${episodeWords(episodes)}` : ""}: open it on the connector, which asks for your person token, in a new tab`} style={{ ...ROW, color: PALETTE.text, textDecoration: "none", scrollMarginTop: 72, boxShadow: focused ? `0 0 0 1px ${PALETTE.accent}` : undefined }}>
      {glyph(kindOf(item.kind).icon, PALETTE.textDim)}
      <span style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minWidth: 0, padding: "3px 0" }}>
        <span style={{ fontSize: 13.5, color: PALETTE.accent, overflowWrap: "anywhere" }}>{shortIds(item.title)}</span>
        <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>
          <span>{kindOf(item.kind).label.toLowerCase()}</span>
          <span style={{ color: PALETTE.textDim }}>{item.by}</span>
          {reached.map((w) => <span key={w} title={w} style={{ minWidth: 0, maxWidth: "min(26ch, 100%)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w}</span>)}
          <span>{dayOnly(item.at)}</span>
          {episodeFact(episodes)}
        </span>
      </span>
      <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>{glyph(ArrowUpRight, PALETTE.accent)}</span>
    </a>
  )
}

// ── a saved report, read in place ─────────────────────────────────────────

interface FolderRead {
  access?: ShelfListing["access"]
  issue?: string
  issue_url?: string
  markdown?: string
  file?: string
  sha256?: string
  integrity?: "matches_saved_sha256" | "differs_from_saved_sha256" | "no_saved_sha256"
  file_git?: { state: string; commit?: string; committed_at?: string; uncommitted_changes?: boolean }
  files?: Array<{ path: string; bytes: number; readable: boolean; sha256?: string }>
  error?: string
  message?: string
}

const kb = (bytes?: number) => (bytes === undefined ? "" : bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`)

/** A folder read in place: where its bytes stand, its files, the text of the one open. Same reader as read_research_artifact. */
function FolderReader({ artefact, opensOn, linked = false }: { artefact: string; opensOn?: string; linked?: boolean }) {
  const [file, setFile] = useState<string | undefined>(opensOn)
  const [state, setState] = useState<FolderRead | null>(null)
  const [filesOpen, setFilesOpen] = useState(false)
  const top = useRef<HTMLDivElement | null>(null)
  // Pressing Read lands on the reading.
  useEffect(() => {
    if (!linked && state?.markdown !== undefined) top.current?.scrollIntoView({ behavior: smooth(), block: "start" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.file])
  useEffect(() => {
    const controller = new AbortController()
    setState(null)
    const q = file ? `?file=${encodeURIComponent(file)}` : ""
    fetch(`/api/research/reports/${encodeURIComponent(artefact)}${q}`, { credentials: "include", cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        const b = (await r.json().catch(() => ({}))) as FolderRead
        if (controller.signal.aborted) return
        const error = linked && r.status === 404 ? "This report is unavailable. Check the link or ask the person who shared it." : b.message ?? b.error ?? `HTTP ${r.status}`
        setState(r.ok ? b : { error, files: state?.files })
      })
      .catch((e) => { if (!controller.signal.aborted) setState({ error: String(e) }) })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artefact, file])
  if (!state) return <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 13.5, color: PALETTE.faint }}>{spinner()}{linked ? "Opening report…" : "Opening…"}</div>
  // Documents first, a folder's agent notes and frozen copies after them.
  const rank = (p: string) => (/^(AGENTS|CLAUDE)\.md$/i.test(p) ? 2 : p.includes("/") ? 1 : 0)
  const files = [...(state.files ?? [])].sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path))
  const open = state.file
  const listOpen = filesOpen || !open
  const shown = state.markdown !== undefined ? readableMarkdown(state.markdown) : null
  return (
    <div ref={top} style={{ marginTop: 10, scrollMarginTop: 72 }}>
      {state.error && <div role="alert" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: FAILED }}>{glyph(TriangleAlert, FAILED, 15)}{linked ? state.error : `Could not open it: ${state.error}`}</div>}
      {linked && state.access?.as === "owner" && <p className="mb-3 flex items-center gap-2 text-sm" style={{ color: PALETTE.textDim }}>{glyph(LibraryBig, PALETTE.faint, 15)}From your shelf</p>}
      {linked && state.access?.routes.map((route) => (
        <p key={`${route.via}-${route.circle ?? ""}-${route.at}`} className="mb-3 flex items-center gap-2 text-sm [overflow-wrap:anywhere]" style={{ color: PALETTE.textDim }}>
          {glyph(route.via === "circle" ? Users : Share2, PALETTE.faint, 15)}<span>{routeWords(route)}</span>
        </p>
      ))}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {open && (
          <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint, flex: "1 1 auto", minWidth: 0 }}>
            <span style={{ color: PALETTE.textDim }} title={open}>{open}</span>
            {/* A shield only where something was compared: a saved report against the hash taken when it was saved. */}
            {state.integrity === "matches_saved_sha256" && <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }} title={`sha256 ${state.sha256}`}>{glyph(ShieldCheck, PALETTE.faint, 14)}same as when saved</span>}
            {state.integrity === "differs_from_saved_sha256" && <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: FAILED }} title={`sha256 ${state.sha256}`}>{glyph(TriangleAlert, FAILED, 14)}changed since it was saved</span>}
            {state.integrity === "no_saved_sha256" && state.sha256 && <span title={`sha256 ${state.sha256}`}>{short(state.sha256)}</span>}
            {state.file_git?.commit && <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }} title={`Last committed in ${state.file_git.commit}`}>{glyph(GitCommitHorizontal, PALETTE.faint, 14)}{short(state.file_git.commit)}</span>}
            {state.file_git?.uncommitted_changes && <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: FAILED }}>{glyph(TriangleAlert, FAILED, 14)}this file has uncommitted changes</span>}
            {shown?.repaired && <span title="The file has a code fence with no close in reach. It is left out of this view, and the file is unchanged.">a stray code fence is left out of this view</span>}
          </div>
        )}
        <ResearchIssueLink issue={state.issue} issueUrl={state.issue_url} dark />
        {open && files.length > 1 && <WordAction icon={filesOpen ? ChevronUp : Files} onClick={() => setFilesOpen(!filesOpen)} label={filesOpen ? "Close the file list" : `Show all ${files.length} files`}>{plural(files.length, "file")}</WordAction>}
      </div>
      {listOpen && files.length > 0 && (
        <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {files.map((f) => {
            const current = f.path === open
            return (
              <li key={f.path} className="miadi-row" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", border: `1px solid ${current ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, boxSizing: "border-box", minWidth: 0 }}>
                {glyph(FileText, PALETTE.faint, 15)}
                {/* Cut at its start, so a file's identifying end shows. */}
                <span style={{ flex: "1 1 auto", minWidth: 0, fontFamily: FONT_MONO, fontSize: 12.5, color: current ? PALETTE.text : PALETTE.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }} title={f.path}>{`\u200e${shortIds(f.path)}\u200e`}</span>
                <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint, flex: "0 0 auto" }}>{kb(f.bytes)}</span>
                {f.readable ? (current ? <span style={{ width: 34, flex: "0 0 auto" }} /> : <IconAction icon={BookOpen} label={`Read ${f.path}`} onClick={() => { setFile(f.path); setFilesOpen(false) }} />) : <span title="Only text files open here" style={{ width: 34, flex: "0 0 auto", display: "inline-flex", justifyContent: "center" }}>{glyph(CircleSlash, PALETTE.faint, 15)}</span>}
              </li>
            )
          })}
        </ul>
      )}
      {state.markdown !== undefined ? (
        <div style={{ marginTop: 10, background: PALETTE.panelAlt, border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 10, padding: "4px 16px", overflowX: "auto" }}>
          {open && !/\.(md|markdown)$/i.test(open) ? (
            <pre style={{ fontFamily: FONT_MONO, fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: PALETTE.textDim }}>{state.markdown}</pre>
          ) : (
            <MarkdownDocument header={false} idPrefix={`report-${artefact.slice(0, 12)}-`} style={PROSE_VARS}>
              {shown?.markdown ?? ""}
            </MarkdownDocument>
          )}
        </div>
      ) : !state.error && !files.length ? (
        <div style={{ marginTop: 8, fontSize: 13.5, color: PALETTE.faint }}>This folder holds no file to read.</div>
      ) : null}
    </div>
  )
}

function ShelfActions({ item, onDone }: { item: { artefact?: string; issue?: string; visibility?: string }; onDone: () => void }) {
  const [episode, setEpisode] = useState("")
  const [title, setTitle] = useState("")
  const [goal, setGoal] = useState("")
  const [busy, setBusy] = useState<"weave" | "mint" | null>(null)
  const [planned, setPlanned] = useState<"weave" | "mint" | null>(null)
  const [result, setResult] = useState<{ ok: boolean; text: string; href?: string } | null>(null)
  const artefact = item.artefact!
  const visibility = item.visibility ?? "private"
  const number = episode.replace(/^miadi-chronicle:(\/\/)?/, "").trim()
  // The plan names the episode, so a mistyped number shows before a private folder is copied.
  const [named, setNamed] = useState<{ number: string; name: string | null } | null>(null)
  useEffect(() => {
    if (planned !== "weave" || !number) return
    let live = true
    fetch(`/api/chronicle/episodes/${encodeURIComponent(number)}`, { credentials: "include", cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()) as { identity?: { slug?: string } }) : null))
      .catch(() => null)
      .then((b) => {
        if (live) setNamed({ number, name: b?.identity?.slug ? b.identity.slug.replace(/[-_]+/g, " ") : null })
      })
    return () => {
      live = false
    }
  }, [planned, number])
  const episodeKnown = named?.number === number ? named.name : undefined

  const call = async (kind: "weave" | "mint") => {
    setBusy(kind)
    setPlanned(null)
    setResult(null)
    const n = episode.replace(/^miadi-chronicle:(\/\/)?/, "").trim()
    const inquiry = { artefact, ...(item.issue ? { issue: item.issue } : {}) }
    try {
      const r =
        kind === "weave"
          ? await fetch(`/api/chronicle/episodes/${encodeURIComponent(n)}/inquiry`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(inquiry) })
          : await fetch("/api/chronicle/episodes", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: title.trim(), ...(goal.trim() ? { goal: goal.trim() } : {}), inquiry }) })
      const body = (await r.json().catch(() => ({}))) as { identity?: { number?: number }; message?: string; error?: string }
      if (r.ok) {
        const num = kind === "weave" ? n : body.identity?.number
        setResult({ ok: true, text: kind === "weave" ? `Woven into miadi-chronicle://${num}.` : `Episode miadi-chronicle://${num ?? "?"} started with this inquiry.`, href: num ? `/chronicle/${num}` : undefined })
        onDone()
      } else setResult({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div style={{ marginTop: 10, padding: 12, borderRadius: 10, border: `1px solid ${PALETTE.borderSubtle}` }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <input aria-label="Episode number" value={episode} onChange={(e) => setEpisode(e.target.value)} placeholder="Episode number, e.g. 560" inputMode="numeric" style={{ ...FIELD, width: 220, minHeight: 44 }} />
        <WordAction icon={Link2} busy={busy === "weave"} disabled={busy !== null || !episode.trim()} onClick={() => setPlanned("weave")}>
          {busy === "weave" ? "Linking…" : "Link to this episode"}
        </WordAction>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
        <input aria-label="New episode title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New episode title" style={{ ...FIELD, minHeight: 44 }} />
        <input aria-label="New episode goal" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Its goal (optional)" style={{ ...FIELD, minHeight: 44 }} />
        <div>
          <WordAction icon={Plus} busy={busy === "mint"} disabled={busy !== null || !title.trim()} onClick={() => setPlanned("mint")}>
            {busy === "mint" ? "Starting…" : "Start a new episode from it"}
          </WordAction>
        </div>
      </div>
      {planned === "weave" && (episodeKnown === null ? (
        <div role="alert" style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 13.5, color: FAILED }}>{glyph(TriangleAlert, FAILED, 15)}No episode {number} can be read. Nothing was copied.<IconAction icon={X} label="Cancel" onClick={() => setPlanned(null)} /></div>
      ) : (
        <ConfirmUnfold plan={<>This copies the {visibility} folder into <Link href={`/chronicle/${encodeURIComponent(number)}`} target="_blank" style={{ color: PALETTE.accent }}>{`miadi-chronicle://${number}`}</Link>{episodeKnown ? `, ${episodeKnown}` : ""}, where that episode&apos;s people can read it.</>} verb="Link" icon={Link2} busy={busy !== null} onConfirm={() => call("weave")} onCancel={() => setPlanned(null)} />
      ))}
      {planned === "mint" && <ConfirmUnfold plan={<>This starts a new episode, &ldquo;{title.trim()}&rdquo;, and copies the {visibility} folder into it.</>} verb="Start" icon={Play} busy={busy !== null} onConfirm={() => call("mint")} onCancel={() => setPlanned(null)} />}
      {result && (
        <div role="status" style={{ fontSize: 14, marginTop: 8, color: result.ok ? PALETTE.accent : FAILED }}>
          {result.text}{" "}
          {result.href && <Link href={result.href} style={{ color: PALETTE.accent }}>Open it</Link>}
        </div>
      )}
    </div>
  )
}

// ── sharing (jgwill/Miadi#1005) ──────────────────────────────────────────

type Share = NonNullable<ShelfListing["shares"]>[number]
type ShareTarget = { kind: "circle"; id: string; name: string; members?: number } | { kind: "person"; id: string; name: string }
type PlanLine = { icon: LucideIcon; text: React.ReactNode }
const shareName = (s: Share) => s.name ?? (s.circle ? short(s.circle.replace(/^circle:/, ""), 13) : s.person_id ?? "")
const shareKey = (s: { circle?: string; person_id?: string }) => (s.circle ? `circle:${s.circle}` : `person:${s.person_id}`)
const PUSHED: PlanLine = { icon: GitCommitHorizontal, text: "Written to the folder's record and pushed to the shelf's repository." }

/** What sharing with a circle or a person does, one fact per line, the readers nobody has named yet on a line of their own. */
function sharePlan(t: ShareTarget): PlanLine[] {
  if (t.kind === "circle")
    return [
      { icon: Users, text: <>Every member of <strong>{t.name}</strong> reads it from their own account{typeof t.members === "number" ? `: ${plural(t.members, "member")} now` : ""}.</> },
      { icon: UserPlus, text: <>Anyone seated in {t.name} later reads it too, from the moment they join.</> },
      { icon: UserMinus, text: "A member who leaves the circle, or everyone once you withdraw the share, stops reading it on their next read." },
      { icon: ListPlus, text: <>The page of {t.name} lists it for its members, with your name and the day. No one is sent a message.</> },
      PUSHED,
    ]
  return [
    { icon: UserRound, text: <><strong>{t.name}</strong> reads it from their own account.</> },
    { icon: Mail, text: "If their profile holds an email address, they are told there, with the report's title and a link to it. The result below says whether they were." },
    { icon: EyeOff, text: "Until you withdraw the share: then they stop reading it on their next read." },
    PUSHED,
  ]
}

function withdrawPlan(s: Share): PlanLine[] {
  return [
    { icon: EyeOff, text: s.circle ? <>The members of <strong>{shareName(s)}</strong> stop reading it on their next read.</> : <><strong>{shareName(s)}</strong> stops reading it on their next read.</> },
    { icon: ScrollText, text: "The share stays in the folder's record, marked withdrawn." },
    PUSHED,
  ]
}

/** Whom the owner shares a report with now; sharing it with a circle they sit in or with one person, and withdrawing a share, each unfold their plan first. */
function SharePanel({ entry, onChanged, onShares }: { entry: ShelfListing; onChanged: () => void; onShares?: (shares: Share[]) => void }) {
  const [shares, setShares] = useState<Share[]>(entry.shares ?? [])
  useEffect(() => setShares(entry.shares ?? []), [entry.shares])
  // The card above says how many read it: it follows this list the moment it changes, not at the next reload.
  useEffect(() => onShares?.(shares), [shares, onShares])
  const [circles, setCircles] = useState<Array<{ id: string; name: string; members?: number }> | null>(null)
  const [people, setPeople] = useState<Array<{ id: string; name: string }> | null>(null)
  const [choice, setChoice] = useState("")
  const [planned, setPlanned] = useState<{ act: "share"; target: ShareTarget } | { act: "withdraw"; share: Share } | null>(null)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<{ ok: boolean; text: string; told?: { ok: boolean; text: string; href?: string } } | null>(null)
  const ownerId = entry.owner?.person_id
  useEffect(() => {
    const get = (url: string) => fetch(url, { credentials: "include", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    get("/api/circles").then((b: { circles?: Array<{ id: string; name: string; members?: number; member?: boolean }> } | null) => setCircles((b?.circles ?? []).filter((c) => c.member).map((c) => ({ id: c.id, name: c.name, members: c.members }))))
    get("/api/identity/people?status=active&limit=1000").then((b: { people?: Array<{ id: string; name: string }> } | null) => setPeople((b?.people ?? []).filter((p) => p.id !== ownerId).map((p) => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name))))
  }, [ownerId])
  const held = new Set(shares.map(shareKey))
  const chosen = ((): ShareTarget | null => {
    const at = choice.indexOf(":")
    const kind = choice.slice(0, at)
    const id = choice.slice(at + 1)
    if (kind === "circle") {
      const c = circles?.find((x) => x.id === id)
      return c ? { kind, id, name: c.name, members: c.members } : null
    }
    const p = people?.find((x) => x.id === id)
    return kind === "person" && p ? { kind, id, name: p.name } : null
  })()
  const ready = circles !== null && people !== null

  const send = async (plan: NonNullable<typeof planned>) => {
    setBusy(true)
    setSaid(null)
    const base = `/api/research/reports/${encodeURIComponent(entry.artefact)}/shares`
    try {
      const r =
        plan.act === "share"
          ? await fetch(base, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(plan.target.kind === "circle" ? { circle_id: plan.target.id } : { person_id: plan.target.id }) })
          : await fetch(`${base}?${plan.share.circle ? `circle_id=${encodeURIComponent(plan.share.circle)}` : `person_id=${encodeURIComponent(plan.share.person_id ?? "")}`}`, { method: "DELETE", credentials: "include" })
      const b = (await r.json().catch(() => ({}))) as { status?: string; shares?: Share[]; shelf?: { state?: string; observed?: string }; notice?: { by: string; sent?: boolean; reason?: string; href?: string }; message?: string; error?: string }
      if (r.ok) {
        setShares((b.shares ?? []).filter((x) => !x.withdrawn))
        const name = plan.act === "share" ? plan.target.name : shareName(plan.share)
        const pushed = b.shelf?.state === "landed" ? "recorded in the folder and pushed" : b.shelf?.state === "skipped" ? "nothing changed" : `recorded, not pushed yet (${b.shelf?.observed ?? b.shelf?.state})`
        // Who was told: the person by email, a circle's members on its page (jgwill/Miadi#1005).
        const n = b.notice
        const told = !n ? undefined : n.by === "circle_page" ? { ok: true, text: "Its members see it on the circle's page.", ...(n.href ? { href: n.href } : {}) } : n.sent ? { ok: true, text: `${name} was told by email.` } : { ok: false, text: `${name} was not told by email: ${n.reason ?? "mail failed"}.` }
        setSaid({ ok: true, text: `${b.status === "withdrawn" ? `Withdrawn from ${name}` : b.status === "already_shared" ? `Already shared with ${name}` : `Shared with ${name}`}: ${pushed}.`, ...(told ? { told } : {}) })
        setChoice("")
        onChanged()
      } else setSaid({ ok: false, text: b.message ?? b.error ?? `HTTP ${r.status}` })
    } catch (e) {
      setSaid({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
      setPlanned(null)
    }
  }

  return (
    <section aria-label="Sharing" style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
      {shares.length ? (
        <ul aria-label="Shared with" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {shares.map((sh) => {
            const withdrawing = planned?.act === "withdraw" && shareKey(planned.share) === shareKey(sh)
            return (
              <li key={`${shareKey(sh)}-${sh.at}`} style={{ minWidth: 0 }}>
                <div className="miadi-row" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", border: `1px solid ${withdrawing ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, boxSizing: "border-box", minWidth: 0 }}>
                  {glyph(sh.circle ? Users : UserRound, PALETTE.textDim, 15)}
                  <span style={{ flex: "1 1 auto", minWidth: 0 }}>
                    <span title={sh.circle ?? sh.person_id} style={{ display: "block", fontSize: 13.5, color: PALETTE.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{shareName(sh)}</span>
                    <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
                      <span>{sh.circle ? "circle" : "person"}</span>
                      <span>shared {dayOnly(sh.at)}</span>
                    </span>
                  </span>
                  {sh.circle && <IconAction icon={ArrowUpRight} label={`Open the circle ${shareName(sh)}`} href={`/circles/${encodeURIComponent(sh.circle)}`} />}
                  <IconAction icon={withdrawing ? X : EyeOff} label={withdrawing ? "Keep the share" : `Withdraw the share with ${shareName(sh)}`} expanded={withdrawing} disabled={busy} onClick={() => setPlanned(withdrawing ? null : { act: "withdraw", share: sh })} />
                </div>
                {withdrawing && <ConfirmUnfold autoFocus lines={withdrawPlan(sh)} verb="Withdraw" icon={EyeOff} busy={busy} onConfirm={() => send(planned!)} onCancel={() => setPlanned(null)} />}
              </li>
            )
          })}
        </ul>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: PALETTE.faint }}>{glyph(Lock, PALETTE.faint, 14)}Not shared with anyone.</div>
      )}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13.5, lineHeight: "19px", color: PALETTE.faint }}><span style={{ display: "inline-flex", flex: "0 0 auto", marginTop: 2 }}>{glyph(KeyRound, PALETTE.faint, 14)}</span>Also read by people whose Miadi role carries the write tier (its admins), and by whoever reads the shelf&apos;s repository.</div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
        <label className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 38, padding: "0 8px 0 10px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, flex: "1 1 0", minWidth: 0 }}>
          <Glyph icon={Share2} color={PALETTE.textDim} size={15} />
          <select aria-label="Share it with" value={choice} onChange={(e) => { setChoice(e.target.value); setPlanned(null) }} disabled={!ready} style={{ flex: "1 1 auto", minWidth: 0, minHeight: 36, background: "transparent", border: "none", color: PALETTE.textDim, fontSize: 13.5, cursor: ready ? "pointer" : "wait" }}>
            <option value="" style={{ background: PALETTE.panel, color: PALETTE.text }}>{ready ? "Share it with a circle or a person…" : "Reading your circles and people…"}</option>
            {circles && circles.length > 0 && (
              <optgroup label="Circles you sit in" style={{ background: PALETTE.panel, color: PALETTE.textDim }}>
                {circles.map((c) => <option key={c.id} value={`circle:${c.id}`} disabled={held.has(`circle:${c.id}`)} style={{ background: PALETTE.panel, color: PALETTE.text }}>{c.name}{typeof c.members === "number" ? ` (${plural(c.members, "member")})` : ""}{held.has(`circle:${c.id}`) ? ", shared" : ""}</option>)}
              </optgroup>
            )}
            {people && people.length > 0 && (
              <optgroup label="One person" style={{ background: PALETTE.panel, color: PALETTE.textDim }}>
                {people.map((p) => <option key={p.id} value={`person:${p.id}`} disabled={held.has(`person:${p.id}`)} style={{ background: PALETTE.panel, color: PALETTE.text }}>{p.name}{held.has(`person:${p.id}`) ? ", shared" : ""}</option>)}
              </optgroup>
            )}
          </select>
        </label>
        {planned?.act !== "share" && <span style={{ flex: "0 0 auto" }}><WordAction icon={Share2} disabled={busy || !chosen} label={chosen ? `Share with ${chosen.name}: see what it does first` : "Choose a circle or a person first"} onClick={() => chosen && setPlanned({ act: "share", target: chosen })}>Share</WordAction></span>}
      </div>
      {planned?.act === "share" && <ConfirmUnfold autoFocus lines={sharePlan(planned.target)} verb="Share" icon={Share2} busy={busy} onConfirm={() => send(planned)} onCancel={() => setPlanned(null)} />}
      {said && <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: said.ok ? PALETTE.textDim : FAILED }}>{glyph(said.ok ? CircleCheck : TriangleAlert, said.ok ? PALETTE.textDim : FAILED, 15)}{said.text}</div>}
      {said?.told && (
        <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: said.told.ok ? PALETTE.textDim : FAILED }}>
          {glyph(said.told.ok ? (said.told.href ? ListPlus : Mail) : TriangleAlert, said.told.ok ? PALETTE.textDim : FAILED, 15)}
          <span style={{ flex: "1 1 auto", minWidth: 0 }}>{said.told.text}</span>
          {said.told.href && <IconAction icon={ArrowUpRight} label="Open the circle's page" href={said.told.href} />}
        </div>
      )}
    </section>
  )
}

/** How a shared report reaches its reader, in words: through a circle they sit in, or from one person directly. */
function routeWords(r: ShareRoute): string {
  return r.via === "circle" ? `Through ${r.circle_name ?? short((r.circle ?? "").replace(/^circle:/, ""), 13)}, shared by ${r.by.name ?? "its owner"}` : `Shared with you by ${r.by.name ?? "its owner"}`
}

/** What other people shared with this person or with a circle they sit in, each led by how it reached them. */
function SharedView({ items, episodesOf }: { items: ShelfListing[]; episodesOf?: (item: ShelfListing) => number[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  if (!items.length) return <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: PALETTE.faint }}>{glyph(Share2, PALETTE.faint, 15)}Nothing is shared with you yet. A report someone shares with you, or with a circle you sit in, appears here with how it reached you.</div>
  return (
    <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
      {items.map((item) => {
        const on = open === item.ref
        const routes = item.access?.routes ?? []
        const first = routes[0]
        const circle = routes.find((r) => r.via === "circle")
        const close = () => { setOpen(null); document.getElementById(anchor(item.ref))?.scrollIntoView({ behavior: smooth(), block: "start" }) }
        return (
          <li key={item.ref} id={anchor(item.ref)} style={{ listStyle: "none", minWidth: 0, scrollMarginTop: 72, border: `1px solid ${on ? PALETTE.accent : "transparent"}`, borderRadius: 10, padding: on ? "0 8px 8px" : 0 }}>
            <div className="miadi-row" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44, padding: "6px 3px 6px 10px", border: `1px solid ${on ? PALETTE.borderSubtle : PALETTE.borderMid}`, borderRadius: 10, boxSizing: "border-box", minWidth: 0, marginTop: on ? 8 : 0 }}>
              <span title={first ? (first.via === "circle" ? "Reaches you through a circle" : "Shared with you directly") : undefined} style={{ display: "inline-flex", flex: "0 0 auto" }}>{glyph(first?.via === "circle" ? Users : UserRound, PALETTE.textDim, 16)}</span>
              <span style={{ flex: "1 1 auto", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                <span title={item.artefact} style={{ fontSize: 14, color: PALETTE.text, overflowWrap: "anywhere" }}>{shortIds(item.title)}</span>
                {routes.map((r) => (
                  <span key={`${r.via}-${r.circle ?? ""}-${r.at}`} style={{ fontSize: 12.5, lineHeight: 1.4, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
                    {routeWords(r)} <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint, whiteSpace: "nowrap" }}>· {dayOnly(r.at)}</span>
                  </span>
                ))}
                <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
                  {item.words > 0 ? <span>{plural(item.words, "word")}</span> : null}
                  {item.minutes > 0 ? <span>{item.minutes} min</span> : null}
                  {item.at ? <span>saved {dayOnly(item.at)}</span> : null}
                  {/* Why it is under an episode in the filter: woven into it, citing it, or through its circle (jgwill/Miadi#1237). */}
                  {episodeFact(episodesOf?.(item) ?? [])}
                </span>
              </span>
              {circle?.circle && <IconAction icon={ArrowUpRight} label={`Open the circle ${circle.circle_name ?? circle.circle}`} href={`/circles/${encodeURIComponent(circle.circle)}`} />}
              <IconAction icon={copied === item.ref ? Check : Copy} label={copied === item.ref ? "Copied" : "Copy its reference, for read_research_artifact in a conversation"} onClick={async () => { await navigator.clipboard?.writeText(item.ref).catch(() => {}); setCopied(item.ref); setTimeout(() => setCopied(null), 1500) }} />
              <IconAction primary icon={on ? X : BookOpen} label={on ? `Close ${item.title}` : `Read ${item.title}`} expanded={on} onClick={() => (on ? close() : setOpen(item.ref))} />
            </div>
            {on && (
              <>
                <FolderReader artefact={item.artefact} {...(item.main ? { opensOn: item.main } : {})} />
                <div style={{ marginTop: 10 }}><WordAction icon={X} onClick={close} label="Close the report and go back to its row">Close the report</WordAction></div>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The Shared tab's filter (jgwill/Miadi#1237): by the talking circle a report reaches the reader through, and by
 * the episode it is about. A view: it hides what does not match and grants nothing.
 */
function SharedFilterBar({ facets, filter, onChange, shown, total }: { facets: SharedFacets; filter: SharedFilter; onChange: (f: SharedFilter) => void; shown: number; total: number }) {
  const on = Boolean(filter.circle) || filter.episode !== undefined
  const both = Boolean(filter.circle) && filter.episode !== undefined
  const group = useRef<HTMLDivElement>(null)
  // The clear button leaves with the filter: focus goes back to the first choice, not to the page's body.
  const clear = () => {
    onChange({})
    group.current?.querySelector("select")?.focus()
  }
  const count = (n: number | string) => <span style={{ fontFamily: FONT_MONO, fontSize: 12.5 }}>{n}</span>
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div ref={group} role="group" aria-label="Filter what is shared with you" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {facets.circles.length > 0 && (
          <ChoiceField
            label="Show what reaches you through one talking circle"
            icon={Users}
            active={Boolean(filter.circle)}
            basis="240px"
            value={filter.circle ?? ""}
            options={[{ id: "", label: "Every circle" }, ...facets.circles.map((c) => ({ id: c.id, label: c.name }))]}
            onChange={(v) => onChange({ ...filter, circle: v || undefined })}
          />
        )}
        {facets.episodes.length > 0 && (
          <ChoiceField
            label="Show what is about one episode"
            icon={Waypoints}
            active={filter.episode !== undefined}
            basis="240px"
            value={filter.episode === undefined ? "" : String(filter.episode)}
            options={[{ id: "", label: "Every episode" }, ...facets.episodes.map((n) => ({ id: String(n), label: `Episode ${n}` }))]}
            onChange={(v) => onChange({ ...filter, episode: v ? Number(v) : undefined })}
          />
        )}
      </div>
      {/* Always present, so the list below never moves. Only the count is announced: the clear button sits outside the live region. */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 34, paddingLeft: 11, minWidth: 0 }}>
        <span role="status" aria-live="polite" aria-atomic="true" style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <Glyph icon={!on ? List : shown ? ListFilter : SearchX} color={on ? PALETTE.textDim : PALETTE.faint} size={15} />
          <span style={{ fontSize: 13.5, lineHeight: 1.4, color: on ? PALETTE.textDim : PALETTE.faint, minWidth: 0 }}>
            {!on ? <>All {count(total)} shown</> : shown ? <>{count(shown)} of {count(total)} shown</> : <>None of the {count(total)} is under {both ? "both choices" : "this choice"}</>}
          </span>
        </span>
        {on && <IconAction icon={X} label="Clear the filter and show everything shared with you" onClick={clear} />}
      </div>
    </div>
  )
}

/** Run again a request that was approved and whose run failed, through the connector's door, as you (jgwill/Miadi#884). */
function RerunButton({ refId, onChanged }: { refId: string; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [planned, setPlanned] = useState(false)
  const [said, setSaid] = useState<{ ok: boolean; text?: string; projection?: RequestProjection } | null>(null)
  async function run() {
    setBusy(true)
    setSaid(null)
    try {
      const r = await fetch(`/api/research/decisions/${encodeURIComponent(refId)}`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision: "rerun" }) })
      const body = (await r.json().catch(() => ({}))) as { projection?: RequestProjection; message?: string; error?: string }
      if (body.projection) setSaid({ ok: body.projection.stage !== "failed", projection: body.projection })
      else setSaid({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      onChanged()
    } catch (error) {
      setSaid({ ok: false, text: error instanceof Error ? error.message : String(error) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginTop: 8 }}>
      <WordAction icon={RotateCcw} busy={busy} onClick={() => setPlanned(true)}>
        {busy ? "Running it again…" : "Run it again"}
      </WordAction>
      {planned && <div style={{ flexBasis: "100%" }}><ConfirmUnfold plan="This runs the request again, with the same approval and instructions. The ledger records that you ran it." verb="Run" icon={Play} busy={busy} onConfirm={() => { setPlanned(false); void run() }} onCancel={() => setPlanned(false)} /></div>}
      {said ? <div role="status" style={{ fontSize: 13.5, color: said.ok ? PALETTE.accent : FAILED }}>{said.projection ? <RequestOutcome projection={said.projection} /> : said.text}</div> : null}
    </div>
  )
}

// ── a thread ─────────────────────────────────────────────────────────────

function TimelineItem({ item, threadTitle, last, mayWrite, known, onGo, onChanged, focused }: { item: ResearchItem; threadTitle: string; last: boolean; mayWrite: boolean; known: Set<string>; onGo: (ref: string) => void; onChanged: () => void; focused?: boolean }) {
  const [panel, setPanel] = useState<"report" | "episode" | null>(null)
  const s = STANDING[item.standing]
  const choiceWord: Record<string, string> = { approve_with_changes: "approved it with changes", request_revision: "sent it back", decline: "declined it", approve: "approved it" }
  return (
    // The record a link opened is marked gold among its siblings, as the shelf marks its focus.
    <li id={anchor(item.ref)} style={{ listStyle: "none", display: "grid", gridTemplateColumns: "18px 1fr", gap: 10, scrollMarginTop: 80, borderRadius: 8, outline: focused ? `1px solid ${PALETTE.accent}` : undefined, outlineOffset: 4 }}>
      <div style={{ position: "relative" }} aria-hidden>
        <span style={{ position: "absolute", top: 2, left: 1 }}>{item.projection?.stage === "declined" || item.decision?.choice === "decline" ? glyph(Ban, PALETTE.faint) : glyph(s.icon, s.color)}</span>
        {!last && <span style={{ position: "absolute", top: 22, bottom: -8, left: 8, width: 1, background: PALETTE.borderMid }} />}
      </div>
      <div style={{ paddingBottom: 14, minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <KindWord kind={item.kind} />
          <span style={{ fontSize: 12.5, color: item.standing === "stopped" && item.projection?.stage !== "declined" && item.decision?.choice !== "decline" ? FAILED : PALETTE.textDim, overflowWrap: "anywhere" }}>{item.status}</span>
          {item.visibility && <span title={`Visibility: ${item.visibility}`} style={{ display: "inline-flex", alignItems: "center" }}>{visibilityGlyph(item.visibility.split(" ")[0])}</span>}
        </div>
        {item.title !== threadTitle && <div style={{ fontSize: 14.5, color: PALETTE.text, marginTop: 5, overflowWrap: "anywhere" }}>{shortIds(item.title)}</div>}
        <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint, marginTop: 3 }}>
          {when(item.at) ? <span>{when(item.at)}</span> : null}
          {item.circle ? <span>{item.circle}</span> : null}
          {item.by ? <span>{item.by}</span> : null}
        </div>
        {item.projection ? <RequestOutcome projection={item.projection} labelShown={item.projection.label === item.status} /> : null}
        {!item.projection && item.decision?.choice && (
          <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 10, background: PALETTE.cardAlt, border: `1px solid ${PALETTE.borderSubtle}`, fontSize: 13.5 }}>
            <span style={{ color: PALETTE.faint }}>{item.decision.by ?? "Someone"} {choiceWord[item.decision.choice] ?? item.decision.choice}{item.decision.at ? `, ${when(item.decision.at)}` : ""}</span>
            {item.decision.instructions && <div style={{ color: PALETTE.textDim, whiteSpace: "pre-wrap", marginTop: 4 }}>“{item.decision.instructions}”</div>}
          </div>
        )}
        {!item.projection && item.decision?.failure && (
          <div style={{ marginTop: 8, fontSize: 13.5, color: FAILED, overflowWrap: "anywhere" }}>Running it failed: {item.decision.failure}</div>
        )}
        {!item.projection && item.decision?.rerun_by && <div style={{ marginTop: 4, fontSize: 12.5, color: PALETTE.faint }}>Run again by {item.decision.rerun_by}</div>}
        {item.rerun && mayWrite && <RerunButton refId={item.ref} onChanged={onChanged} />}
        <RefRow refs={item.refs} known={known} onGo={onGo} limit={6} />
        {item.links.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 13, marginTop: 6 }}>
            {item.links.filter((l) => !item.refs.some((r) => l.label === r || l.href === r)).map((l) => (
              <a key={l.href} href={l.href} target={l.href.startsWith("/") ? undefined : "_blank"} rel="noreferrer" style={{ color: PALETTE.accent, display: "inline-flex", alignItems: "center", gap: 4 }}>{l.label}{glyph(ArrowUpRight, PALETTE.accent, 13)}</a>
            ))}
          </div>
        )}
        {item.kind === "inquiry-artefact" && item.artefact && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {item.report && <IconAction primary icon={panel === "report" ? X : BookOpen} label={panel === "report" ? "Close the report" : `Read the report${item.report.bytes ? `, ${kb(item.report.bytes)}` : ""}`} expanded={panel === "report"} onClick={() => setPanel(panel === "report" ? null : "report")} />}
            {mayWrite && <IconAction icon={panel === "episode" ? X : Link2} label={panel === "episode" ? "Close" : "Link to an episode, or start one"} expanded={panel === "episode"} onClick={() => setPanel(panel === "episode" ? null : "episode")} />}
          </div>
        )}
        {panel === "report" && item.artefact && <FolderReader artefact={item.artefact} />}
        {panel === "episode" && <ShelfActions item={item} onDone={onChanged} />}
      </div>
    </li>
  )
}

type Filter = "all" | "waiting" | "open" | "done" | "stopped"

function threadStanding(thread: ResearchThread): ResearchItem["standing"] {
  for (const s of ["stopped", "waiting", "open"] as const) if (thread.items.some((i) => i.standing === s)) return s
  return "done"
}

function ThreadRow({ thread, filter, open, onToggle, mayWrite, known, onGo, onChanged, focus }: { thread: ResearchThread; filter: Filter; open: boolean; onToggle: () => void; mayWrite: boolean; known: Set<string>; onGo: (ref: string) => void; onChanged: () => void; focus?: string | null }) {
  const items = filter === "all" ? thread.items : thread.items.filter((i) => i.standing === filter)
  if (!items.length) return null
  const count = (s: ResearchItem["standing"]) => thread.items.filter((i) => i.standing === s).length
  const reports = thread.items.filter((i) => i.kind === "inquiry-artefact").length
  const standingId = threadStanding(thread)
  const standing = STANDING[standingId]
  const latest = thread.items.map((i) => i.at).filter(Boolean).sort().at(-1)
  const title = shortIds(thread.title)
  return (
    <UnfoldRow
      open={open}
      onToggle={onToggle}
      label={`${title}. ${standing.label}, ${plural(thread.items.length, "record")}${latest ? `, ${dayOnly(latest)}` : ""}`}
      lead={glyph(standing.icon, standing.color)}
      title={title}
      facts={<>
        <span>{plural(thread.items.length, "record")}</span>
        {count("stopped") > 0 && <span style={{ color: FAILED }}>{count("stopped")} stopped</span>}
        {count("waiting") > 0 && <span>{count("waiting")} waiting</span>}
        {reports > 0 && <span>{plural(reports, "report")}</span>}
        {latest ? <span>{dayOnly(latest)}</span> : null}
      </>}
    >
      <ul style={{ margin: "12px 0 0", padding: 0 }}>
        {items.map((i, n) => (
          <TimelineItem key={i.ref} item={i} threadTitle={thread.title} last={n === items.length - 1} mayWrite={mayWrite} known={known} onGo={onGo} onChanged={onChanged} focused={focus === i.ref} />
        ))}
      </ul>
    </UnfoldRow>
  )
}

// ── the shelf ────────────────────────────────────────────────────────────

type Panel = "read" | "episode" | "share" | null

const via = (v?: string) => (!v ? undefined : /connector/.test(v) ? "an agent, through the connector" : /research-page/.test(v) ? "saved by hand" : /factory|agent/.test(v) ? "a factory agent" : undefined)

const episodeNumbers = (item: ShelfListing) => item.episodes.map((e) => e.number).filter((n): n is number => typeof n === "number")

function EpisodeLinks({ episodes }: { episodes: number[] }) {
  if (!episodes.length) return <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: PALETTE.faint }}>{glyph(CircleDashed, PALETTE.faint, 14)}not in an episode yet</span>
  return (
    <>
      {episodes.slice(0, 2).map((n) => (
        <Link key={n} className="miadi-press" href={`/chronicle/${n}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, minHeight: 34, padding: "0 8px", borderRadius: 8, fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.accent, textDecoration: "none", border: `1px solid ${PALETTE.borderMid}`, whiteSpace: "nowrap" }}>{glyph(Waypoints, PALETTE.textDim, 14)}{`miadi-chronicle://${n}`}</Link>
      ))}
      {episodes.length > 2 && <span style={{ fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>+{episodes.length - 2}</span>}
    </>
  )
}

/** The headings of a document as one quiet line: what is inside, not a menu. */
function InsideLine({ headings, total }: { headings: string[]; total: number }) {
  if (!headings.length) return null
  const shown = headings.slice(0, 5)
  return (
    <p style={{ margin: "8px 0 0", fontSize: 12.5, lineHeight: 1.45, color: PALETTE.faint, overflowWrap: "anywhere" }}>
      <span style={{ color: PALETTE.textDim }}>Inside </span>
      {shown.join(" · ")}
      {total > shown.length ? ` · ${total - shown.length} more` : ""}
    </p>
  )
}

/** One report as a person meets it on a shelf: what it is, how it opens, what is inside, who brought it, what hangs on it. */
function ReportCard({ entry: listed, thread, waiting, mayWrite, openPanel, setOpenPanel, onChanged, onGo, onDecisions }: { entry: ShelfListing; thread?: ResearchThread; waiting: string[]; mayWrite: boolean; openPanel: Panel; setOpenPanel: (p: Panel) => void; onChanged: () => void; onGo: (ref: string) => void; onDecisions: (ref: string) => void }) {
  const [copied, setCopied] = useState(false)
  const [shared, setShared] = useState<Share[] | null>(null)
  useEffect(() => setShared(null), [listed.shares])
  const entry = shared ? { ...listed, shares: shared } : listed
  const opened = openPanel !== null
  const copy = async () => {
    await navigator.clipboard?.writeText(entry.ref).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <article id={anchor(entry.ref)} aria-label={entry.title} style={{ gridColumn: opened ? "1 / -1" : undefined, display: "flex", flexDirection: "column", minWidth: 0, background: PALETTE.card, border: `1px solid ${opened ? PALETTE.accent : PALETTE.border}`, borderRadius: 10, padding: "12px 14px", scrollMarginTop: 72 }}>
      <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
        {/* A shared report does not wear the lock: who reads it is the point of the glyph. */}
        {entry.shares?.length ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }} title={`Shared with ${entry.shares.map(shareName).join(", ")}`} aria-label={`Shared with ${entry.shares.map(shareName).join(", ")}`}>{glyph(Share2, PALETTE.faint, 14)}shared with {entry.shares.length}</span>
        ) : (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }} title={`Visibility: ${entry.visibility}${entry.circle ? `, ${entry.circle}` : ""}`} aria-label={`Visibility: ${entry.visibility}`}>{visibilityGlyph(entry.visibility)}{dateOnly(entry.at)}</span>
        )}
        {entry.shares?.length ? <span>{dateOnly(entry.at)}</span> : null}
        {via(entry.saved?.via) ? <span>{via(entry.saved?.via)}</span> : null}
      </div>
      <h3 style={{ fontSize: 17, lineHeight: 1.3, margin: "8px 0 0", color: PALETTE.text, fontWeight: 650, overflowWrap: "anywhere" }}>{entry.title}</h3>
      {entry.excerpt && <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.5, color: PALETTE.textDim, overflowWrap: "anywhere", ...(opened ? {} : { display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }) }}>{entry.excerpt}</p>}
      <InsideLine headings={entry.headings} total={entry.sections} />
      <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", marginTop: 8, fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
        <span>{plural(entry.words, "word")}</span>
        <span>{entry.minutes} min</span>
        {entry.sections > 0 && <span>{plural(entry.sections, "section")}</span>}
        {entry.sources > 0 && <span>{plural(entry.sources, "source")}</span>}
      </div>
      {(thread || waiting.length > 0) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {thread && thread.items.length > 1 && <WordAction icon={ListTree} onClick={() => onGo(thread.items.find((i) => i.ref !== entry.ref)?.ref ?? entry.ref)} label={`Open its thread, ${plural(thread.items.length, "record")}`}>{plural(thread.items.length, "record")} around it{thread.items.some((i) => i.standing === "stopped") ? `, ${thread.items.filter((i) => i.standing === "stopped").length} stopped` : ""}</WordAction>}
          {waiting.length > 0 && <WordAction icon={Scale} onClick={() => onDecisions(waiting[0]!)} label={`Go to its ${plural(waiting.length, "decision")}`}>{plural(waiting.length, "decision")} waiting</WordAction>}
        </div>
      )}
      <div style={{ marginTop: "auto", paddingTop: 10, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <EpisodeLinks episodes={episodeNumbers(entry)} />
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 6 }}>
          {entry.access?.as === "owner" && <IconAction icon={openPanel === "share" ? X : Share2} label={openPanel === "share" ? "Close sharing" : "Share it with a circle or a person"} expanded={openPanel === "share"} onClick={() => setOpenPanel(openPanel === "share" ? null : "share")} />}
          {mayWrite && <IconAction icon={openPanel === "episode" ? X : Link2} label={openPanel === "episode" ? "Close" : "Link to an episode, or start one"} expanded={openPanel === "episode"} onClick={() => setOpenPanel(openPanel === "episode" ? null : "episode")} />}
          <IconAction icon={copied ? Check : Copy} label={copied ? "Copied" : "Copy its reference, for read_research_artifact in a conversation"} onClick={copy} />
          {entry.issue_url && <IconAction icon={ArrowUpRight} label={`Open its issue, ${entry.issue ?? ""}`} href={entry.issue_url} />}
          <IconAction primary icon={openPanel === "read" ? X : BookOpen} label={openPanel === "read" ? "Close the report" : `Read the report, ${entry.minutes} min`} expanded={openPanel === "read"} onClick={() => setOpenPanel(openPanel === "read" ? null : "read")} />
        </span>
      </div>
      {openPanel === "read" && (
        <>
          <FolderReader artefact={entry.artefact} />
          {/* A long report ends far from the card's own close. */}
          <div style={{ marginTop: 10 }}><WordAction icon={X} onClick={() => { setOpenPanel(null); document.getElementById(anchor(entry.ref))?.scrollIntoView({ behavior: smooth(), block: "start" }) }} label="Close the report and go back to its card">Close the report</WordAction></div>
        </>
      )}
      {openPanel === "episode" && <ShelfActions item={entry} onDone={onChanged} />}
      {openPanel === "share" && <SharePanel entry={listed} onChanged={onChanged} onShares={setShared} />}
    </article>
  )
}

const FOLDERS_SHOWN = 8

/** A folder on the shelf: what its own files say it is, so a slug is the last resort. */
function FolderCard({ folder, open, onToggle }: { folder: ShelfListing; open: boolean; onToggle: () => void }) {
  const thin = folder.kind === "notes"
  return (
    <article aria-label={folder.title} style={{ gridColumn: open ? "1 / -1" : undefined, display: "flex", flexDirection: "column", minWidth: 0, background: PALETTE.panel, border: `1px solid ${open ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, padding: "10px 12px" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8, minWidth: 0 }}>
        {glyph(FolderOpen, PALETTE.faint, 15)}
        <h3 title={folder.artefact} style={{ flex: "1 1 auto", minWidth: 0, margin: 0, fontSize: 14, lineHeight: 1.3, fontWeight: 600, color: thin ? PALETTE.textDim : PALETTE.text, overflowWrap: "anywhere", ...(open ? {} : { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }) }}>{shortIds(folder.title)}</h3>
      </div>
      {folder.excerpt && <p style={{ margin: "5px 0 0", fontSize: 13, lineHeight: 1.45, color: PALETTE.textDim, overflowWrap: "anywhere", ...(open ? {} : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }) }}>{folder.excerpt}</p>}
      <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", marginTop: 6, fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
        <span>{plural(folder.files, "file")}</span>
        {folder.words > 0 && <span>{plural(folder.words, "word")}</span>}
        {thin && <span>agent notes only</span>}
        {folder.at && <span>{dayOnly(folder.at)}</span>}
      </div>
      <div style={{ marginTop: "auto", paddingTop: 8, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <EpisodeLinks episodes={episodeNumbers(folder)} />
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 6 }}>
          {folder.issue_url && <IconAction icon={ArrowUpRight} label="Open its issue" href={folder.issue_url} />}
          <IconAction primary icon={open ? X : BookOpen} label={open ? "Close the folder" : `Read the folder ${folder.title}`} expanded={open} onClick={onToggle} />
        </span>
      </div>
      {open && <FolderReader artefact={folder.artefact} {...(folder.main ? { opensOn: folder.main } : {})} />}
    </article>
  )
}

/** One thing on the shelf as a row, for looking through many at once. */
function ShelfRow({ item, open, onToggle, sharing, onShare, onChanged, waiting, stopped, episodeInHeading, onDecisions }: { item: ShelfListing; open: boolean; onToggle: () => void; sharing: boolean; onShare: () => void; onChanged: () => void; waiting: string[]; stopped: number; episodeInHeading: boolean; onDecisions: (ref: string) => void }) {
  const Icon = item.kind === "report" ? FileText : FolderOpen
  const [copied, setCopied] = useState(false)
  const episode = episodeNumbers(item)[0]
  const copy = async () => {
    await navigator.clipboard?.writeText(item.ref).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <li id={anchor(item.ref)} style={{ listStyle: "none", minWidth: 0, scrollMarginTop: 72 }}>
      <div className="miadi-row" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44, padding: "4px 3px 4px 10px", border: `1px solid ${open ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, boxSizing: "border-box", minWidth: 0 }}>
        {glyph(Icon, item.kind === "report" ? PALETTE.textDim : PALETTE.faint, 15)}
        <span style={{ flex: "1 1 auto", minWidth: 0 }}>
          <span title={item.artefact} style={{ display: "block", fontSize: 13.5, color: item.kind === "notes" ? PALETTE.textDim : PALETTE.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{shortIds(item.title)}</span>
          <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
            {item.words > 0 ? <span>{plural(item.words, "word")}</span> : <span>agent notes only</span>}
            {item.at ? <span>{dayOnly(item.at)}</span> : null}
            {stopped > 0 ? <span style={{ color: FAILED }}>{stopped} stopped</span> : null}
            {item.shares?.length ? <span>shared with {item.shares.length}</span> : null}
          </span>
        </span>
        {episode !== undefined && !episodeInHeading && <Link className="miadi-press" href={`/chronicle/${episode}`} title={item.episodes[0]?.title} style={{ flex: "0 1 auto", minWidth: 0, display: "inline-flex", alignItems: "center", minHeight: 34, padding: "0 6px", borderRadius: 8, fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.accent, textDecoration: "none", whiteSpace: "nowrap", overflow: "hidden" }}>{`miadi-chronicle://${episode}`}</Link>}
        {waiting.length > 0 && <IconAction icon={Scale} label={`Go to its ${plural(waiting.length, "decision")}`} onClick={() => onDecisions(waiting[0]!)} />}
        {item.access?.as === "owner" && <IconAction icon={sharing ? X : Share2} label={sharing ? "Close sharing" : `Share ${item.title} with a circle or a person`} expanded={sharing} onClick={onShare} />}
        <IconAction icon={copied ? Check : Copy} label={copied ? "Copied" : "Copy its reference, for read_research_artifact in a conversation"} onClick={copy} />
        <IconAction primary icon={open ? X : BookOpen} label={open ? `Close ${item.title}` : `Read ${item.title}`} expanded={open} onClick={onToggle} />
      </div>
      {open && <div style={{ padding: "0 2px 8px" }}><FolderReader artefact={item.artefact} {...(item.main ? { opensOn: item.main } : {})} /></div>}
      {sharing && <SharePanel entry={item} onChanged={onChanged} />}
    </li>
  )
}

type ShelfSort = "newest" | "longest" | "title"
type ShelfGroup = "kind" | "episode" | "month" | "none"
type ShelfLayout = "cards" | "rows"
type ShelfKind = "all" | "report" | "folder"
const SHELF_SORTS: Array<{ id: ShelfSort; label: string; icon: LucideIcon }> = [
  { id: "newest", label: "Newest first", icon: ArrowDownWideNarrow },
  { id: "longest", label: "Longest first", icon: Ruler },
  { id: "title", label: "A to Z", icon: ArrowDownAZ },
]
const SHELF_GROUPS: Array<{ id: ShelfGroup; label: string; icon: LucideIcon }> = [
  { id: "kind", label: "By kind", icon: Shapes },
  { id: "episode", label: "By episode", icon: Waypoints },
  { id: "month", label: "By month", icon: CalendarClock },
  { id: "none", label: "No groups", icon: Layers },
]

/** A native choice with its icon: compact at any width, and the keyboard and the screen reader already know it. */
/** `active`: a choice that narrows what is shown, in gold while it does. `basis`: fields that share a line keep one width whatever they hold. */
function ChoiceField<T extends string>({ label, icon, value, options, onChange, active, basis }: { label: string; icon: LucideIcon; value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void; active?: boolean; basis?: string }) {
  // The select takes focus, not the label: the whole field wears the keyboard's ring, light so it never reads as the gold of a choice.
  const [ring, setRing] = useState(false)
  return (
    <label className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 38, padding: "0 8px 0 10px", border: `1px solid ${active ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, flex: basis ? `1 1 ${basis}` : "1 1 auto", minWidth: 0, outline: ring ? `2px solid ${PALETTE.text}` : "none", outlineOffset: 2 }}>
      <Glyph icon={icon} color={active ? PALETTE.accent : PALETTE.textDim} size={15} />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)} onFocus={(e) => setRing(e.currentTarget.matches(":focus-visible"))} onBlur={() => setRing(false)} style={{ flex: "1 1 auto", minWidth: 0, minHeight: 36, background: "transparent", border: "none", outline: "none", color: active ? PALETTE.text : PALETTE.textDim, fontSize: 13.5, cursor: "pointer" }}>
        {options.map((o) => <option key={o.id} value={o.id} style={{ background: PALETTE.panel, color: PALETTE.text }}>{o.label}</option>)}
      </select>
    </label>
  )
}
const KIND_WORDS: Record<ShelfListing["kind"], string> = { report: "Reports", folder: "Inquiry folders", notes: "Agent notes only" }
const SHELF_PREFS = "miadi-research-shelf"
const SECTION_SHOWN = 8
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

interface ShelfSection {
  key: string
  title: string
  episode?: number
  items: ShelfListing[]
}

function sectionsOf(items: ShelfListing[], group: ShelfGroup): ShelfSection[] {
  if (group === "none") return [{ key: "all", title: "", items }]
  const out = new Map<string, ShelfSection>()
  const put = (key: string, make: () => Omit<ShelfSection, "key" | "items">, item: ShelfListing) => {
    if (!out.has(key)) out.set(key, { key, ...make(), items: [] })
    out.get(key)!.items.push(item)
  }
  for (const item of items) {
    if (group === "kind") put(item.kind, () => ({ title: KIND_WORDS[item.kind] }), item)
    else if (group === "month") {
      const d = item.at ? new Date(item.at) : null
      const known = d && !Number.isNaN(d.getTime())
      put(known ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}` : "undated", () => ({ title: known ? `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}` : "No date" }), item)
    } else {
      const first = item.episodes.find((e) => typeof e.number === "number")
      if (first) put(`e${String(first.number).padStart(6, "0")}`, () => ({ title: first.title, episode: first.number }), item)
      else put("z", () => ({ title: "Not in an episode yet" }), item)
    }
  }
  const sections = [...out.values()]
  if (group === "kind") {
    const order = ["report", "folder", "notes"]
    return sections.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  }
  if (group === "month") return sections.sort((a, b) => (a.key === "undated" ? 1 : b.key === "undated" ? -1 : b.key.localeCompare(a.key)))
  // Episodes keep the order the sort put their first item in, so the sort still reads true. No episode comes last.
  return sections.sort((a, b) => Number(a.key === "z") - Number(b.key === "z"))
}

function ShelfView({ reading, mayWrite, onChanged, focus, onGo, onDecisions }: { reading: ResearchReading; mayWrite: boolean; onChanged: () => void; focus: string | null; onGo: (ref: string) => void; onDecisions: (ref: string) => void }) {
  const [query, setQuery] = useState("")
  const [panels, setPanels] = useState<Record<string, Panel>>({})
  const [wholeSections, setWholeSections] = useState<Set<string>>(new Set())
  const [kind, setKind] = useState<ShelfKind>("all")
  const [sort, setSort] = useState<ShelfSort>("newest")
  const [group, setGroup] = useState<ShelfGroup>("kind")
  const [layout, setLayout] = useState<ShelfLayout>("cards")
  // How a person likes to look at the shelf stays with them.
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(SHELF_PREFS) ?? "{}") as { sort?: ShelfSort; group?: ShelfGroup; layout?: ShelfLayout }
      if (saved.sort && SHELF_SORTS.some((x) => x.id === saved.sort)) setSort(saved.sort)
      if (saved.group && SHELF_GROUPS.some((x) => x.id === saved.group)) setGroup(saved.group)
      if (saved.layout === "cards" || saved.layout === "rows") setLayout(saved.layout)
    } catch {
      /* the defaults stand */
    }
  }, [])
  useEffect(() => {
    try {
      window.localStorage.setItem(SHELF_PREFS, JSON.stringify({ sort, group, layout }))
    } catch {
      /* not kept */
    }
  }, [sort, group, layout])
  useEffect(() => {
    if (!focus) return
    document.getElementById(anchor(focus))?.scrollIntoView({ behavior: smooth(), block: "start" })
  }, [focus])

  const everything = useMemo(() => [...reading.shelf, ...reading.unowned], [reading])
  const q = query.trim().toLowerCase()
  const matching = everything.filter((e) => !q || [e.title, e.excerpt, e.artefact, ...e.headings].some((t) => t?.toLowerCase().includes(q)))
  const isKind = (e: ShelfListing, k: ShelfKind) => k === "all" || (k === "report" ? e.kind === "report" : e.kind !== "report")
  const shown = matching.filter((e) => isKind(e, kind))
  const ordered = [...shown].sort((a, b) => (sort === "newest" ? (b.at ?? "").localeCompare(a.at ?? "") : sort === "longest" ? b.words - a.words : a.title.localeCompare(b.title)))
  const sections = sectionsOf(ordered, group)
  const countOf = (k: ShelfKind) => matching.filter((e) => isKind(e, k)).length

  const threadOf = (ref: string) => reading.threads.find((t) => t.items.some((i) => i.ref === ref))
  const waitingOn = (thread?: ResearchThread) => {
    if (!thread) return []
    const refs = new Set(thread.items.map((i) => i.ref))
    return reading.decisions.filter((d) => refs.has(d.ref) || d.refs.some((r) => refs.has(r))).map((d) => d.ref)
  }
  const setPanel = (ref: string, p: Panel) => setPanels((all) => ({ ...all, [ref]: p }))
  const stoppedIn = (thread?: ResearchThread) => thread?.items.filter((i) => i.standing === "stopped").length ?? 0
  // By episode, each episode's things sit in a column of their own, so one report does not take a whole row.
  const inColumns = group === "episode" && layout === "cards"

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 40, padding: "0 12px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, background: PALETTE.panel }}>
        {glyph(Search, PALETTE.faint)}
        <input aria-label="Search the shelf" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles, openings and headings" style={{ flex: "1 1 auto", minWidth: 0, background: "none", border: "none", color: PALETTE.text, fontSize: 14.5, minHeight: 38 }} />
        {query && <IconAction icon={X} label="Clear the search" onClick={() => setQuery("")} />}
      </label>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <div role="group" aria-label="Show" style={{ display: "flex", gap: 6, flex: "1 1 280px", minWidth: 0 }}>
          <WordAction icon={LibraryBig} pressed={kind === "all"} onClick={() => setKind("all")}>All <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}>{countOf("all")}</span></WordAction>
          <WordAction icon={FileText} pressed={kind === "report"} onClick={() => setKind("report")}>Reports <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}>{countOf("report")}</span></WordAction>
          <WordAction icon={FolderOpen} pressed={kind === "folder"} onClick={() => setKind("folder")}>Folders <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}>{countOf("folder")}</span></WordAction>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flex: "1 1 340px", minWidth: 0 }}>
          <ChoiceField label="Sort the shelf" icon={(SHELF_SORTS.find((x) => x.id === sort) ?? SHELF_SORTS[0]!).icon} value={sort} options={SHELF_SORTS} onChange={setSort} />
          <ChoiceField label="Group the shelf" icon={(SHELF_GROUPS.find((x) => x.id === group) ?? SHELF_GROUPS[0]!).icon} value={group} options={SHELF_GROUPS} onChange={setGroup} />
          <IconAction icon={LayoutGrid} label="Show as cards" pressed={layout === "cards"} onClick={() => setLayout("cards")} />
          <IconAction icon={Rows3} label="Show as rows" pressed={layout === "rows"} onClick={() => setLayout("rows")} />
        </div>
      </div>

      {!ordered.length && <div style={{ fontSize: 14, color: PALETTE.faint }}>{q || kind !== "all" ? "Nothing on the shelf matches." : "Nothing on the shelf yet. Reports your agents deliver with save_research appear here, whole, the moment they land."}</div>}

      <div style={inColumns ? { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", gap: 14, alignItems: "start" } : { display: "flex", flexDirection: "column", gap: 12 }}>
      {sections.map((section) => {
        const whole = wholeSections.has(section.key) || Boolean(q) || section.key === "report"
        const items = whole ? section.items : section.items.slice(0, SECTION_SHOWN)
        const holdsOpen = section.items.some((i) => panels[i.ref])
        return (
          <section key={section.key} aria-label={section.title || "The shelf"} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0, gridColumn: inColumns && holdsOpen ? "1 / -1" : undefined }}>
            {section.title && (
              <h2 title={section.title} style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 13.5, fontWeight: 600, color: PALETTE.textDim, margin: "6px 0 0", minWidth: 0 }}>
                {section.episode !== undefined ? <Link href={`/chronicle/${section.episode}`} style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.accent, textDecoration: "none" }}>{`miadi-chronicle://${section.episode}`}</Link> : null}
                <span style={{ flex: "0 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{section.title}</span>
                {section.items.length > 1 || section.episode === undefined ? <span style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{section.items.length}</span> : null}
              </h2>
            )}
            {layout === "rows" ? (
              <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                {items.map((item) => {
                  const thread = item.kind === "report" ? threadOf(item.ref) : undefined
                  return <ShelfRow key={item.ref} item={item} waiting={waitingOn(thread)} stopped={stoppedIn(thread)} episodeInHeading={group === "episode"} onDecisions={onDecisions} open={panels[item.ref] === "read"} onToggle={() => setPanel(item.ref, panels[item.ref] === "read" ? null : "read")} sharing={panels[item.ref] === "share"} onShare={() => setPanel(item.ref, panels[item.ref] === "share" ? null : "share")} onChanged={onChanged} />
                })}
              </ul>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: inColumns && !holdsOpen ? "minmax(0, 1fr)" : `repeat(auto-fill, minmax(min(100%, ${section.key === "report" ? 340 : 300}px), 1fr))`, gap: section.key === "report" ? 12 : 8 }}>
                {items.map((item) => {
                  if (item.kind === "report") {
                    const thread = threadOf(item.ref)
                    return <ReportCard key={item.ref} entry={item} thread={thread} waiting={waitingOn(thread)} mayWrite={mayWrite} openPanel={panels[item.ref] ?? null} setOpenPanel={(p) => setPanel(item.ref, p)} onChanged={onChanged} onGo={onGo} onDecisions={onDecisions} />
                  }
                  return <FolderCard key={item.ref} folder={item} open={panels[item.ref] === "read"} onToggle={() => setPanel(item.ref, panels[item.ref] === "read" ? null : "read")} />
                })}
              </div>
            )}
            {!whole && section.items.length > SECTION_SHOWN && (
              <div><WordAction icon={ChevronDown} onClick={() => setWholeSections((all) => new Set(all).add(section.key))}>Show all {section.items.length}</WordAction></div>
            )}
          </section>
        )
      })}
      </div>
    </div>
  )
}

// ── saving a report by hand ──────────────────────────────────────────────

function SaveReportCard({ inquiries, onSaved }: { inquiries: Array<{ ref: string; title: string }>; onSaved: () => void }) {
  const [title, setTitle] = useState("")
  const [markdown, setMarkdown] = useState("")
  const [answers, setAnswers] = useState("")
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string; href?: string } | null>(null)

  const pickFile = async (file: File | undefined) => {
    if (!file) return
    const text = await file.text()
    setMarkdown(text)
    if (!title) setTitle((/^#\s+(.+)$/m.exec(text)?.[1] ?? file.name.replace(/\.(md|markdown|txt)$/i, "")).trim().slice(0, 200))
  }

  const save = async () => {
    setBusy(true)
    setResult(null)
    try {
      const r = await fetch("/api/research/reports", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, markdown, refs: answers ? [answers] : [] }) })
      const body = (await r.json().catch(() => ({}))) as { status?: string; artefact?: string; issue?: string; issue_url?: string; shelf?: { state?: string; observed?: string }; message?: string; error?: string }
      if (r.ok) {
        const pushed = body.shelf?.state === "landed" ? "committed and pushed" : `not pushed yet (${body.shelf?.observed ?? body.shelf?.state})`
        setResult({ ok: true, text: `${body.status === "existing" ? "Already saved" : "Saved"}: ${body.issue ?? "no issue"}, ${pushed}.`, href: body.issue_url })
        setTitle("")
        setMarkdown("")
        setAnswers("")
        onSaved()
      } else setResult({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <details style={{ background: PALETTE.card, border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, padding: "8px 14px" }}>
      <summary className="miadi-press" style={{ cursor: "pointer", fontSize: 14, color: PALETTE.textDim, minHeight: 34, display: "flex", alignItems: "center", gap: 8, borderRadius: 8 }}>{glyph(FilePlus2, PALETTE.textDim)}Save a report by hand</summary>
      <p style={{ fontSize: 13.5, color: PALETTE.faint, margin: "8px 0" }}>
        Agents deliver their reports themselves with save_research, in full. This is for a file you already have. It is saved unchanged in a new private folder on the inquiry shelf, gets its issue, and is pushed.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <label style={{ fontSize: 13, color: PALETTE.faint }}>
          Markdown file
          <input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" onChange={(e) => pickFile(e.target.files?.[0])} style={{ ...FIELD, padding: 8, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 13, color: PALETTE.faint }}>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} style={{ ...FIELD, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 13, color: PALETTE.faint }}>
          Report
          <textarea value={markdown} onChange={(e) => setMarkdown(e.target.value)} rows={8} placeholder="# Report title…" style={{ ...FIELD, marginTop: 4, fontFamily: FONT_MONO, fontSize: 13 }} />
        </label>
        {inquiries.length > 0 && (
          <label style={{ fontSize: 13, color: PALETTE.faint }}>
            It answers (optional)
            <select value={answers} onChange={(e) => setAnswers(e.target.value)} style={{ ...FIELD, marginTop: 4 }}>
              <option value="">No inquiry</option>
              {inquiries.map((q) => <option key={q.ref} value={q.ref}>{q.title.slice(0, 110)}</option>)}
            </select>
          </label>
        )}
        <div>
          <button type="button" className="miadi-press" disabled={busy || !title.trim() || !markdown.trim()} onClick={save} aria-label="Save on the shelf" style={confirmStyle(busy, !title.trim() || !markdown.trim())}>
            {busy ? spinner(16) : <Save size={16} strokeWidth={2.2} aria-hidden />}
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
        {result && (
          <div role="status" style={{ fontSize: 14, color: result.ok ? PALETTE.accent : FAILED }}>
            {result.text} {result.href && <a href={result.href} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>Open the issue</a>}
          </div>
        )}
      </div>
    </details>
  )
}

// ── the page ─────────────────────────────────────────────────────────────

const FILTERS: Array<{ id: Filter; label: string; icon: LucideIcon }> = [
  { id: "all", label: "All", icon: Layers },
  { id: "waiting", label: "Waiting", icon: CircleDashed },
  { id: "open", label: "Open", icon: Circle },
  { id: "done", label: "Done", icon: CircleCheck },
  { id: "stopped", label: "Stopped", icon: CircleX },
]

type View = "shelf" | "shared" | "decisions" | "threads"

export default function ResearchPage() {
  return <Suspense><ResearchDestination /></Suspense>
}

function ResearchDestination() {
  const report = useSearchParams().get("report")
  // Circle and email links use the report endpoint's access check independently of the incoming list.
  if (report) {
    return (
      <main id="shared" className="scroll-mt-16" style={PAGE_STYLE}>
        <div style={{ ...COLUMN_STYLE, maxWidth: 860, gap: 4 }}>
          <Link href="/research#shared" className="miadi-press inline-flex min-h-9 w-fit items-center gap-2 rounded-md px-2 text-sm" style={{ color: PALETTE.accent }}>
            <Glyph icon={ArrowLeft} color={PALETTE.accent} />My Research
          </Link>
          <FolderReader key={report} artefact={report} linked />
        </div>
      </main>
    )
  }
  return <ResearchWorkspace />
}

function ResearchWorkspace() {
  const [reading, setReading] = useState<ResearchReading | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string }>({})
  const [filter, setFilter] = useState<Filter>("all")
  const [view, setView] = useState<View>("shelf")
  // `?ref=<record id>`: the open door's answer for a connector record, `inquiry:<uuid>` clicked in a terminal (jgwill/Miadi#879).
  const [opensRef, setOpensRef] = useState<string | null>(null)
  const [missingRef, setMissingRef] = useState<string | null>(null)
  const [focusRef, setFocusRef] = useState<string | null>(null)
  const [copiedRef, setCopiedRef] = useState(false)
  const [openThreads, setOpenThreads] = useState<Set<string>>(new Set())
  const [focus, setFocus] = useState<string | null>(null)
  const [focusDecision, setFocusDecision] = useState<string | null>(null)
  const [sharedFilter, setSharedFilter] = useState<SharedFilter>({})

  const load = useCallback(() => {
    readApi<ResearchReading>("/api/research").then((r) => {
      if (r.body && !r.denied) setReading(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [])
  useEffect(load, [load])
  // The view is in the address, so a link or a reload opens where the person was.
  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if (hash === "decisions" || hash === "threads" || hash === "shelf" || hash === "shared") setView(hash)
    setOpensRef(new URLSearchParams(window.location.search).get("ref"))
  }, [])
  const choose = (v: View) => {
    setView(v)
    window.history.replaceState(null, "", `#${v}`)
  }

  const threads = reading?.threads ?? []
  const shelf = reading?.shelf ?? []
  const known = useMemo(() => new Set([...threads.flatMap((t) => t.items.map((i) => i.ref)), ...shelf.map((e) => e.ref)]), [threads, shelf])
  const all = threads.flatMap((t) => t.items)
  const count = (f: Filter) => (f === "all" ? all.length : all.filter((i) => i.standing === f).length)
  const threadKey = (t: ResearchThread) => t.items[0].ref

  /** A reference to something on this page: open what holds it and go there. */
  const goTo = (ref: string) => {
    if (shelf.some((e) => e.ref === ref)) {
      choose("shelf")
      setFocus(ref)
      return
    }
    const holder = threads.find((t) => t.items.some((i) => i.ref === ref))
    if (!holder) return
    // The gold mark follows the record gone to, so it never stays on the one just left.
    setFocusRef(ref)
    choose("threads")
    setFilter("all")
    setOpenThreads((open) => new Set(open).add(threadKey(holder)))
    setTimeout(() => document.getElementById(anchor(ref))?.scrollIntoView({ behavior: smooth(), block: "start" }), 60)
  }
  // The record the address named opens once, when the reading arrives: a request awaiting this reader's
  // decision on its decision row, one of their own records in its thread, marked. One they hold neither
  // way is said, never silently dropped. The address is read once, so a reload does not pull them back.
  useEffect(() => {
    if (!opensRef || !reading) return
    setOpensRef(null)
    window.history.replaceState(null, "", window.location.pathname + window.location.hash)
    if (reading.decisions.some((d) => d.ref === opensRef)) {
      setFocusDecision(opensRef)
      choose("decisions")
    } else if ((reading.shared_records ?? []).some((r) => r.ref === opensRef)) {
      setFocusRef(opensRef)
      choose("shared")
      setTimeout(() => document.getElementById(anchor(opensRef))?.scrollIntoView({ behavior: smooth(), block: "start" }), 60)
    } else if (known.has(opensRef)) {
      goTo(opensRef)
    } else setMissingRef(opensRef)
  }, [opensRef, reading]) // eslint-disable-line react-hooks/exhaustive-deps
  const copyMissing = async () => {
    await navigator.clipboard?.writeText(missingRef ?? "").catch(() => {})
    setCopiedRef(true)
    setTimeout(() => setCopiedRef(false), 1500)
  }

  const folders = reading?.unowned ?? []
  const shelved = [...shelf, ...folders]
  const words = shelved.reduce((n, e) => n + e.words, 0)
  const reportCount = shelved.filter((e) => e.kind === "report").length
  // The Shared tab's filter: reports and records alike, by circle and by episode (jgwill/Miadi#1237).
  const circleEpisodes = reading?.circle_episodes ?? {}
  const sharedReports = reading?.shared ?? []
  const sharedRecords = reading?.shared_records ?? []
  const recordFacet = (r: SharedRecord) => ({ access: { routes: r.routes } })
  const facets = sharedFacets([...sharedReports, ...sharedRecords.map(recordFacet)], circleEpisodes)
  // A choice the reading no longer offers (a share withdrawn since) stops filtering rather than hiding everything.
  const shownFilter: SharedFilter = {
    ...(sharedFilter.circle && facets.circles.some((c) => c.id === sharedFilter.circle) ? { circle: sharedFilter.circle } : {}),
    ...(sharedFilter.episode !== undefined && facets.episodes.includes(sharedFilter.episode) ? { episode: sharedFilter.episode } : {}),
  }
  const reportsShown = filterShared(sharedReports, shownFilter, circleEpisodes)
  const recordsShown = sharedRecords.filter((r) => underFilter(recordFacet(r), shownFilter, circleEpisodes))
  const filtering = Boolean(shownFilter.circle) || shownFilter.episode !== undefined
  // A row's episodes, the chosen one first so a cut never hides why the row is listed, then newest first.
  const episodesFor = (item: Parameters<typeof episodesOfShared>[0]) => episodesOfShared(item, circleEpisodes).sort((a, b) => Number(b === shownFilter.episode) - Number(a === shownFilter.episode) || b - a)
  const views: Array<{ id: View; label: string; icon: LucideIcon; count: number; gold?: boolean }> = [
    { id: "shelf", label: "Shelf", icon: LibraryBig, count: shelved.length },
    { id: "shared", label: "Shared", icon: Share2, count: (reading?.shared?.length ?? 0) + (reading?.shared_records?.length ?? 0) },
    { id: "decisions", label: "Decisions", icon: Scale, count: reading?.decisions.length ?? 0, gold: Boolean(reading?.decisions.length) },
    { id: "threads", label: "Threads", icon: ListTree, count: threads.length },
  ]

  return (
    <main style={PAGE_STYLE}>
      <div style={{ ...COLUMN_STYLE, maxWidth: 1040, gap: 14 }}>
        <header>
          <h1 style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 24, margin: "0 0 4px", fontWeight: 700, overflowWrap: "anywhere" }}>
            {glyph(LibraryBig, PALETTE.textDim, 22)}
            My Research{reading ? ` · ${reading.person.name}` : ""}
          </h1>
          {reading && (
            <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
              <span>{plural(reportCount, "report")}</span>
              <span>{plural(shelved.length - reportCount, "folder")}</span>
              <span>{numberWord(words)} words</span>
            </div>
          )}
        </header>

        {state.denied && (
          <section style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 14 }}>
            My Research belongs to a person. <Link href="/me" style={{ color: PALETTE.accent }}>Sign in at /me</Link> with your Miadi person token.
          </section>
        )}
        {state.error && <section role="alert" style={{ display: "flex", alignItems: "center", gap: 8, color: FAILED }}>{glyph(TriangleAlert, FAILED)}Could not read /api/research: {state.error}</section>}
        {!reading && !state.denied && !state.error && (
          <section role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: PALETTE.faint }}>{spinner(16)}Reading your shelf, the connector&apos;s records and what awaits a decision…</section>
        )}

        {missingRef && (
          <section role="status" style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, fontSize: 14, color: PALETTE.textDim }}>
            <span style={{ flex: "1 1 auto", display: "flex", alignItems: "flex-start", gap: 8, minWidth: 0 }}>
              <span style={{ display: "inline-flex", paddingTop: 2, flex: "0 0 auto" }}>{glyph(CircleSlash, PALETTE.textDim)}</span>
              <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><span title={missingRef} style={{ fontFamily: FONT_MONO, color: PALETTE.text }}>{missingRef.slice(0, missingRef.indexOf(":") + 9)}</span> is not among your records or decisions on this host.</span>
            </span>
            {reading?.record_page_base && <IconAction icon={ArrowUpRight} label={`Open the record's page on the connector, which asks for your person token: read there by its author and whoever it is shared with`} href={`${reading.record_page_base}/${encodeURIComponent(missingRef)}`} />}
            <IconAction icon={copiedRef ? Check : Copy} label={copiedRef ? "Copied" : `Copy ${missingRef}`} onClick={copyMissing} />
            <IconAction icon={X} label="Close this line" onClick={() => { setMissingRef(null); document.getElementById(`tab-${view}`)?.focus() }} />
          </section>
        )}
        {reading && (
          <>
            <div
              role="tablist"
              aria-label="My Research"
              // Four tabs in one line from 640 px, two by two below it.
              className="grid grid-cols-2 sm:grid-cols-4"
              style={{ gap: 6 }}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
                const at = views.findIndex((v) => v.id === view)
                const next = views[(at + (e.key === "ArrowRight" ? 1 : views.length - 1)) % views.length]
                choose(next.id)
                document.getElementById(`tab-${next.id}`)?.focus()
              }}
            >
              {views.map((v) => {
                const on = view === v.id
                return (
                  <button key={v.id} id={`tab-${v.id}`} type="button" role="tab" aria-selected={on} aria-controls={`panel-${v.id}`} tabIndex={on ? 0 : -1} aria-label={`${v.label}, ${v.count}`} className="miadi-press" onClick={() => choose(v.id)} style={{ flex: "1 1 0", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, minHeight: 42, minWidth: 0, padding: "0 6px", borderRadius: 10, fontSize: 13.5, color: on ? PALETTE.accent : PALETTE.textDim, border: `1px solid ${on ? PALETTE.accent : PALETTE.borderMid}` }}>
                    <Glyph icon={v.icon} color={on || v.gold ? PALETTE.accent : PALETTE.textDim} />
                    <span>{v.label}</span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, color: v.gold ? PALETTE.accent : PALETTE.faint }}>{v.count}</span>
                  </button>
                )
              })}
            </div>

            {view === "shelf" && (
              <div id="panel-shelf" role="tabpanel" aria-labelledby="tab-shelf" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <ShelfView reading={reading} mayWrite={reading.may_approve} onChanged={() => setTimeout(load, 1500)} focus={focus} onGo={goTo} onDecisions={(ref) => { setFocusDecision(ref); choose("decisions") }} />
                <SaveReportCard inquiries={all.filter((i) => i.kind === "inquiry").map((i) => ({ ref: i.ref, title: i.title }))} onSaved={load} />
              </div>
            )}

            {view === "shared" && (
              <section id="panel-shared" role="tabpanel" aria-labelledby="tab-shared" aria-label="Shared with you" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {(facets.circles.length > 0 || facets.episodes.length > 0) && <SharedFilterBar facets={facets} filter={shownFilter} onChange={setSharedFilter} shown={reportsShown.length + recordsShown.length} total={sharedReports.length + sharedRecords.length} />}
                {recordsShown.length > 0 && (
                  <ul aria-label="Records shared with you" style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                    {recordsShown.map((r) => (
                      <li key={r.ref} style={{ listStyle: "none", minWidth: 0 }}>
                        <SharedRecordRow item={r} href={`${reading.record_page_base}/${encodeURIComponent(r.ref)}`} focused={focusRef === r.ref} episodes={episodesFor(recordFacet(r))} />
                      </li>
                    ))}
                  </ul>
                )}
                {/* A filter that hides everything says so in its own status line, beside the way back. */}
                {!(filtering && !reportsShown.length && !recordsShown.length) && (reportsShown.length > 0 || recordsShown.length === 0) && <SharedView items={reportsShown} episodesOf={episodesFor} />}
                <p style={{ fontSize: 12.5, color: PALETTE.faint, margin: "6px 0 0" }}>
                  What is shared with a circle is yours to read while you sit in that circle. What is shared with you directly stays until its owner withdraws it.
                </p>
              </section>
            )}

            {view === "decisions" && (
              <section id="panel-decisions" role="tabpanel" aria-labelledby="tab-decisions" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {reading.decisions.length ? (
                  [...reading.decisions].sort((a, b) => Number(STARTS_WORK.has(b.kind)) - Number(STARTS_WORK.has(a.kind))).map((d) => <DecisionRow key={d.ref} d={d} focused={focusDecision === d.ref} mayApprove={reading.may_approve} known={known} onGo={goTo} onDecided={() => setTimeout(load, 1500)} />)
                ) : (
                  <div style={{ fontSize: 14, color: PALETTE.faint }}>Nothing awaits a decision.</div>
                )}
                <p style={{ fontSize: 12.5, color: PALETTE.faint, margin: "6px 0 0" }}>
                  Your decision is recorded with your name. A pending inquiry or a handoff waiting for a circle is not listed here: neither needs an approval.
                </p>
              </section>
            )}

            {view === "threads" && (
              <section id="panel-threads" role="tabpanel" aria-labelledby="tab-threads" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 4 }} role="group" aria-label="Filter records">
                  {FILTERS.map((f) => (
                    <WordAction key={f.id} icon={f.icon} pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                      {f.label} <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}>{count(f.id)}</span>
                    </WordAction>
                  ))}
                </div>
                {threads.map((t) => {
                  const key = threadKey(t)
                  return (
                    <ThreadRow
                      key={key}
                      thread={t}
                      filter={filter}
                      open={openThreads.has(key)}
                      onToggle={() => setOpenThreads((open) => {
                        const next = new Set(open)
                        if (next.has(key)) next.delete(key)
                        else next.add(key)
                        return next
                      })}
                      mayWrite={reading.may_approve}
                      known={known}
                      onGo={goTo}
                      onChanged={() => setTimeout(load, 1500)}
                      focus={focusRef}
                    />
                  )
                })}
                {!threads.length && <div style={{ fontSize: 14, color: PALETTE.faint }}>Nothing yet. Reports your agents deliver, and inquiries they open, appear here.</div>}
              </section>
            )}

            {reading.notes.length > 0 && <div style={{ fontSize: 12, color: PALETTE.faint }}>{reading.notes.join(" · ")}</div>}
          </>
        )}
      </div>
    </main>
  )
}
