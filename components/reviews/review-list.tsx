"use client"

/**
 * /reviews — every review the review service holds, newest first. Words are searched through the service's own search;
 * the filters (kind, transcript, Deep Diver, a decision waits) narrow what was read. Each row names the title, the
 * video, the latest version, the transcript's state, the episodes that hold it, and marks a connector request that
 * waits for a decision. jgwill/Miadi#961.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type React from "react"
import Link from "next/link"
import { ArrowRight, BookOpen, Captions, ChevronDown, CircleDashed, CircleMinus, MonitorPlay, Search, Tag, TriangleAlert, Video, Waves, X } from "lucide-react"
import { filterReviews, filtersFrom, NO_FILTERS, NO_KIND, type ReviewFilters, type ReviewListing, type ReviewRow } from "@/lib/factory-reviews-view"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { Glyph, FAILED, glyph, IconAction, kindOf, plural, spinner, WordAction } from "@/components/research/pieces"
import { day, Denied, FACTS, LINK, MUTED, TRANSCRIPT, TranscriptMark } from "./shared"

const PAGE = 40

const SELECT: React.CSSProperties = { background: PALETTE.panel, color: PALETTE.text, border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, minHeight: 38, padding: "0 8px", fontSize: 13.5, maxWidth: "100%", minWidth: 0 }

function Choice({ label, icon, value, onChange, options }: { label: string; icon: typeof Tag; value: string; onChange: (v: string) => void; options: Array<{ id: string; label: string }> }) {
  // A filter that is on is shown by name, also when no row of this reading carries it.
  const all = options.some((o) => o.id === value) ? options : [...options, { id: value, label: value.replace(/_/g, " ") }]
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
      <span title={label}>{glyph(icon, value === "all" ? PALETTE.textDim : PALETTE.accent, 15)}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} style={{ ...SELECT, flex: "1 1 auto", width: "100%", borderColor: value === "all" ? PALETTE.borderMid : PALETTE.accent }}>
        {all.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  )
}

const FACT: React.CSSProperties = { flex: "0 0 auto" }
const CUT: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }
const MARK: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 5, minWidth: 0 }

function Row({ row }: { row: ReviewRow }) {
  const href = `/reviews/${row.id}`
  const waits = row.waiting.length
  return (
    <li style={{ listStyle: "none", minWidth: 0, background: PALETTE.card, border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, padding: "8px 8px 4px 12px" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 6, minWidth: 0 }}>
        <Link href={href} className="miadi-press" style={{ flex: "1 1 auto", minWidth: 0, minHeight: 34, color: PALETTE.text, textDecoration: "none", borderRadius: 8, padding: "2px 0" }}>
          <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 14.5, lineHeight: 1.35, overflowWrap: "anywhere" }}>{row.title}</span>
        </Link>
        {row.video_url && <IconAction icon={Video} label={`Watch the video of ${row.title}`} href={row.video_url} />}
        <Link href={href} className="miadi-press" title="Open the review" aria-label={`Open the review: ${row.title}`} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, flex: "0 0 auto", borderRadius: 8, border: `1px solid ${PALETTE.borderMid}` }}>
          {glyph(ArrowRight, PALETTE.textDim)}
        </Link>
      </div>
      {/* One line: the channel is cut, so no line starts with a dot. */}
      <div className="miadi-facts" style={{ ...FACTS, flexWrap: "nowrap", overflow: "hidden", whiteSpace: "nowrap", marginTop: 3 }}>
        <span style={{ ...FACT, color: PALETTE.textDim }}>{row.latest_version ? `v${row.latest_version}` : <span style={MARK}>{glyph(CircleMinus, PALETTE.faint, 12)}no version yet</span>}</span>
        <span style={FACT}>{day(row.created_at)}</span>
        {row.video_id && <span style={FACT}>{row.video_id}</span>}
        {row.channel && <span style={CUT} title={row.channel}>{row.channel}</span>}
      </div>
      <div style={{ ...FACTS, columnGap: 14, minHeight: 34 }}>
        <TranscriptMark state={row.transcript} />
        {row.kind && <span style={MARK} title="Kind">{glyph(Tag, PALETTE.faint, 14)}<span style={CUT}>{row.kind}</span></span>}
        {row.diver_version !== null && <span style={{ ...MARK, color: PALETTE.textDim }}>{glyph(Waves, PALETTE.textDim, 14)}Deep Diver v{row.diver_version}</span>}
        {row.holders.length ? (
          <span style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", columnGap: 8 }}>
            {glyph(BookOpen, PALETTE.textDim, 14)}
            {row.holders.map((h) =>
              h.number !== undefined ? (
                <Link key={h.episode} href={`/chronicle/${h.number}`} className="miadi-press" title={h.episode} style={LINK}>{`miadi-chronicle://${h.number}`}</Link>
              ) : (
                <span key={h.episode} title={h.episode}>{h.episode}</span>
              ),
            )}
          </span>
        ) : (
          <span style={MARK}>{glyph(CircleMinus, PALETTE.faint, 14)}no episode holds it</span>
        )}
        {waits > 0 && (
          <Link href={`${href}#decisions`} className="miadi-press" style={LINK} title={row.waiting.map((w) => `${kindOf(w.kind).label} from ${w.by}`).join("\n")}>
            {glyph(CircleDashed, PALETTE.accent, 14)}
            {waits === 1 ? `${kindOf(row.waiting[0].kind).label} from ${row.waiting[0].by} awaits a decision` : `${waits} requests await a decision`}
          </Link>
        )}
      </div>
    </li>
  )
}

export function ReviewList() {
  const [state, setState] = useState<{ listing?: ReviewListing; denied?: string; error?: string; busy: boolean }>({ busy: true })
  const [draft, setDraft] = useState("")
  const [query, setQuery] = useState("")
  const [filters, setFilters] = useState<ReviewFilters>(NO_FILTERS)
  const [shown, setShown] = useState(PAGE)
  const asked = useRef(0)

  // The address holds the search and the filters, so a narrowed list can be sent to someone.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const q = params.get("q") ?? ""
    setDraft(q)
    setQuery(q)
    setFilters(filtersFrom(params))
  }, [])

  const read = useCallback(async (q: string) => {
    const turn = ++asked.current
    setState((s) => ({ ...s, busy: true, error: undefined }))
    const answer = await readApi<ReviewListing>(`/api/reviews${q ? `?q=${encodeURIComponent(q)}` : ""}`)
    if (turn !== asked.current) return
    if (answer.denied) setState({ busy: false, denied: answer.status === 403 ? "Reading reviews here needs the read tier." : "Sign in at /me with your Miadi person token to read reviews here." })
    else if (answer.error || !answer.body?.rows) setState((s) => ({ ...s, busy: false, error: answer.error ?? `HTTP ${answer.status}` }))
    else setState({ busy: false, listing: answer.body })
  }, [])
  useEffect(() => {
    void read(query)
  }, [query, read])

  const remember = (q: string, f: ReviewFilters) => {
    const params = new URLSearchParams()
    if (q) params.set("q", q)
    if (f.kind !== "all") params.set("kind", f.kind)
    if (f.transcript !== "all") params.set("transcript", f.transcript)
    if (f.diver !== "all") params.set("diver", f.diver)
    if (f.waits) params.set("waits", "1")
    const s = params.toString()
    window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname)
  }
  const choose = (next: ReviewFilters) => {
    setFilters(next)
    setShown(PAGE)
    remember(query, next)
  }
  const search = (q: string) => {
    const words = q.trim()
    setDraft(words)
    setShown(PAGE)
    remember(words, filters)
    if (words === query) void read(words)
    else setQuery(words)
  }

  const listing = state.listing
  const all = listing?.rows ?? []
  const rows = useMemo(() => filterReviews(all, filters), [all, filters])
  const kinds = useMemo(() => [...new Set(all.map((r) => r.kind).filter((k): k is string => Boolean(k)))].sort(), [all])
  const states = useMemo(() => [...new Set(all.map((r) => r.transcript))].sort(), [all])
  const waiting = listing?.waiting_total ?? 0
  /** Every review a decision waits on, whatever was searched or filtered before. */
  const showWaiting = () => {
    const only = { ...NO_FILTERS, waits: true }
    setFilters(only)
    setShown(PAGE)
    setDraft("")
    remember("", only)
    if (query) setQuery("")
  }
  const narrowed = filters.kind !== "all" || filters.transcript !== "all" || filters.diver !== "all" || filters.waits

  return (
    <main style={PAGE_STYLE}>
      <div style={{ ...COLUMN_STYLE, gap: 12 }}>
        <header>
          <h1 style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 24, margin: "0 0 4px", fontWeight: 700 }}>
            {glyph(MonitorPlay, PALETTE.textDim, 22)}
            Reviews
          </h1>
          {listing && (
            <div style={{ ...FACTS, columnGap: 14, minHeight: 34 }}>
              <span>{plural(listing.total, "review")}</span>
              {(listing.query || narrowed) && <span style={{ color: PALETTE.textDim }}>{rows.length} shown</span>}
              {waiting ? (
                <button type="button" className="miadi-press" onClick={showWaiting} aria-label={`Show the ${waiting} reviews a decision waits on`} style={{ ...LINK, border: "none", font: "inherit" }}>
                  <Glyph icon={CircleDashed} color={PALETTE.accent} size={14} />
                  {waiting} of all with a decision waiting
                </button>
              ) : (
                <span style={MARK}>{glyph(CircleMinus, PALETTE.faint, 14)}no decision waits on any review</span>
              )}
            </div>
          )}
        </header>

        <form role="search" onSubmit={(e) => { e.preventDefault(); search(draft) }} style={{ display: "flex", gap: 6, minWidth: 0 }}>
          <input aria-label="Search reviews" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} placeholder="Title words, a video id or a review id" style={{ ...SELECT, flex: "1 1 auto", minHeight: 42, fontSize: 15, padding: "0 12px" }} />
          <button type="submit" className="miadi-press" title="Search the review service" aria-label="Search the review service" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 42, height: 42, flex: "0 0 auto", borderRadius: 10, border: `1px solid ${PALETTE.accent}` }}>
            {state.busy ? spinner(17) : <Glyph icon={Search} color={PALETTE.accent} size={17} />}
          </button>
          {(draft || query) && <button type="button" className="miadi-press" title="Clear the search" aria-label="Clear the search" onClick={() => search("")} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 42, height: 42, flex: "0 0 auto", borderRadius: 10, border: `1px solid ${PALETTE.borderMid}` }}><Glyph icon={X} color={PALETTE.textDim} size={17} /></button>}
        </form>

        {listing && (
          <div role="group" aria-label="Filters" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8, minWidth: 0 }}>
            <div style={{ display: "flex", gap: 6, minWidth: 0 }}>
              <span aria-hidden style={{ width: 15, flex: "0 0 auto" }} />
              <span style={{ display: "grid", flex: "1 1 auto" }}>
                <WordAction icon={CircleDashed} pressed={filters.waits} onClick={() => choose({ ...filters, waits: !filters.waits })}>A decision waits</WordAction>
              </span>
            </div>
            <Choice label="Kind" icon={Tag} value={filters.kind} onChange={(kind) => choose({ ...filters, kind })} options={[{ id: "all", label: "Every kind" }, ...kinds.map((k) => ({ id: k, label: k })), { id: NO_KIND, label: "No kind" }]} />
            <Choice label="Transcript" icon={Captions} value={filters.transcript} onChange={(t) => choose({ ...filters, transcript: t as ReviewFilters["transcript"] })} options={[{ id: "all", label: "Any transcript" }, ...states.map((s) => ({ id: s, label: TRANSCRIPT[s].label }))]} />
            <Choice label="Deep Diver" icon={Waves} value={filters.diver} onChange={(d) => choose({ ...filters, diver: d as ReviewFilters["diver"] })} options={[{ id: "all", label: "Deep Diver: any" }, { id: "ready", label: "Ready for Deep Diver" }, { id: "not_ready", label: "Not marked ready" }]} />
          </div>
        )}

        {state.denied && (
          <Denied why={state.denied} />
        )}
        {state.error && <section role="alert" style={{ display: "flex", alignItems: "flex-start", gap: 8, color: FAILED, overflowWrap: "anywhere" }}>{glyph(TriangleAlert, FAILED)}Could not read /api/reviews: {state.error}</section>}
        {state.busy && !listing && !state.denied && <section role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: PALETTE.faint }}>{spinner(16)}Reading every review and where each one stands…</section>}
        {listing?.notes.map((n) => <p key={n} style={{ ...MUTED, display: "flex", gap: 8, alignItems: "flex-start" }}>{glyph(TriangleAlert, PALETTE.faint, 14)}{n}</p>)}

        {listing && (
          <>
            <ul aria-label="Reviews, newest first" aria-busy={state.busy} style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {rows.slice(0, shown).map((row) => <Row key={row.id} row={row} />)}
            </ul>
            {!rows.length && !state.busy && <p style={{ ...MUTED, display: "flex", gap: 8, alignItems: "center" }}>{glyph(CircleMinus, PALETTE.faint, 14)}No review {listing.query ? `answers "${listing.query}"` : "matches"}{narrowed ? " with these filters" : ""}.</p>}
            {rows.length > shown && (
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <WordAction icon={ChevronDown} onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</WordAction>
                <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{shown} of {rows.length}</span>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  )
}
