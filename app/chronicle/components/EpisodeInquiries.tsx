"use client"

/**
 * The inquiries an episode holds (its inquiry/weave.yaml), and for a person who
 * may write, the shelf of artefacts they can weave one in from. An artefact is
 * a folder on the shelf; the inquiry is what it pursues, followed in one GitHub
 * issue. Weaving goes through the episode's inquiry door: a dry run first, shown
 * in plain words, then the weave itself. jgwill/Miadi#722, built on the door of
 * jgwill/Miadi#621.
 *
 * Once woven, an artefact opens in the room's reading column, shows its issue,
 * and for a writer can have that issue recorded and be synced again from the
 * shelf, through the same door.
 */

import { useCallback, useEffect, useState } from "react"
import { BookOpen } from "lucide-react"
import { PALETTE, FONT_MONO } from "../lib/theme"
import type { InquiryToRead } from "./InquiryReader"
import type { CircleShare } from "@/lib/research"
import { ResearchIssueLink } from "@/components/research/issue-link"
import { OutsideLink } from "@/components/writing-host"

/** An issue the shelf records, or a CLI's side file names, offered for a person to confirm. */
interface SuggestedIssue {
  issue: string
  issue_url: string
  file: string
  /** `weave`: the shelf folder's .weave.yaml records it. `hch`: a CLI's side file names it. */
  source: "weave" | "hch"
}

function suggestionNote(s: SuggestedIssue, act: string): string {
  return s.source === "weave"
    ? `Recorded in the shelf folder's .weave.yaml. ${act} to hold it here too.`
    : `Suggested by ${s.file}, a file a CLI left in the artefact. Check it before ${act === "Weave" ? "weaving" : "recording"}.`
}

interface WovenView {
  artefact: string
  artefact_exists: boolean
  issue?: string
  issue_url?: string
  suggested_issue?: SuggestedIssue
  freshness?: string
}

interface ShelfItem {
  artefact: string
  modified: string
  issue?: string
  issue_url?: string
  suggested_issue?: SuggestedIssue
  episodes: number[]
  woven_here: boolean
}

/** What the freshness words say to a reader. */
const FRESHNESS: Record<string, string> = {
  "in-sync": "in sync with the shelf",
  stale: "the shelf has changed since the last sync",
  "never-synced": "not copied yet",
  "episode-copy-diverged": "the episode's copy was edited here",
}

interface InquiryView {
  woven?: WovenView[]
  shared?: CircleShare[]
  /** `attach` is what the app answered before 2026-10-06. */
  capabilities?: { weave?: boolean; attach?: boolean }
  shelf?: { total: number; items: ShelfItem[]; unavailable?: boolean }
  message?: string
  error?: string
}

interface DoorResult {
  ok?: boolean
  dryRun?: boolean
  owedActions?: string[]
  drift?: string[]
  message?: string
  error?: string
}

const api = (episode: string, q = "") =>
  `/api/chronicle/episodes/${encodeURIComponent(episode)}/inquiry${q ? `?q=${encodeURIComponent(q)}` : ""}`

const input: React.CSSProperties = {
  width: "100%",
  padding: "7px 10px",
  borderRadius: 7,
  background: PALETTE.cardAlt,
  border: `1px solid ${PALETTE.border}`,
  color: PALETTE.text,
  fontSize: 12.5,
  fontFamily: "inherit",
}

const quiet: React.CSSProperties = { fontSize: 12.5, color: PALETTE.muted }

const small: React.CSSProperties = {
  padding: "4px 9px",
  borderRadius: 6,
  fontSize: 11.5,
  fontWeight: 700,
  background: "transparent",
  color: PALETTE.textDim,
  border: `1px solid ${PALETTE.border}`,
  fontFamily: "inherit",
  cursor: "pointer",
}

export function EpisodeInquiries({
  episode,
  reading,
  onRead,
}: {
  episode: string
  /** The inquiry open in the reading column, if any. */
  reading?: string | null
  onRead?: (inquiry: InquiryToRead) => void
}) {
  const [view, setView] = useState<InquiryView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [chosen, setChosen] = useState<ShelfItem | null>(null)
  const [issue, setIssue] = useState("")
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<DoorResult | null>(null)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)
  // Recording a woven artefact's issue, or syncing it again: one at a time.
  const [issueFor, setIssueFor] = useState<string | null>(null)
  const [issueDraft, setIssueDraft] = useState("")
  const [working, setWorking] = useState<string | null>(null)
  const [wovenOutcome, setWovenOutcome] = useState<{ artefact: string; ok: boolean; text: string } | null>(null)

  const load = useCallback(
    async (q = "") => {
      try {
        const r = await fetch(api(episode, q), { credentials: "include", cache: "no-store" })
        const body = (await r.json().catch(() => ({}))) as InquiryView
        if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
        setError(null)
        setView(body)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [episode],
  )

  useEffect(() => {
    void load()
  }, [load])

  async function post(artefact: string | undefined, issueRef: string, dryRun: boolean): Promise<DoorResult> {
    const r = await fetch(api(episode), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artefact, ...(issueRef.trim() ? { issue: issueRef.trim() } : {}), dryRun }),
    })
    const body = (await r.json().catch(() => ({}))) as DoorResult
    if (!r.ok) throw new Error(body.message ?? body.error ?? `HTTP ${r.status}`)
    return body
  }

  const door = (dryRun: boolean) => post(chosen?.artefact, issue, dryRun)

  /** Weave a woven artefact again: records the issue when one is given, and syncs the copy. */
  async function reweave(w: WovenView, issueRef: string, done: string) {
    setWorking(w.artefact)
    setWovenOutcome(null)
    try {
      const result = await post(w.artefact, issueRef, false)
      const owed = result.owedActions?.length ? ` Still owed: ${result.owedActions.join("; ")}.` : ""
      setWovenOutcome({ artefact: w.artefact, ok: result.ok !== false, text: `${done}${owed}` })
      setIssueFor(null)
      await load(query)
    } catch (e) {
      setWovenOutcome({ artefact: w.artefact, ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setWorking(null)
    }
  }

  async function runPreview() {
    if (!chosen) return
    setBusy(true)
    setOutcome(null)
    setPreview(null)
    try {
      setPreview(await door(true))
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  async function weave() {
    if (!chosen) return
    setBusy(true)
    setOutcome(null)
    try {
      const result = await door(false)
      const owed = result.owedActions?.length ? ` Still owed: ${result.owedActions.join("; ")}.` : ""
      setOutcome({ ok: result.ok !== false, text: `${chosen.artefact} is woven into this episode.${owed}` })
      setChosen(null)
      setIssue("")
      setPreview(null)
      await load(query)
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  const woven = view?.woven ?? []
  const shared = view?.shared ?? []
  const canWeave = (view?.capabilities?.weave ?? view?.capabilities?.attach) === true
  const shelf = view?.shelf

  return (
    <div>
      {error && <div style={quiet}>inquiries: {error}</div>}
      {view === null && !error && <div style={quiet}>Reading the inquiries…</div>}
      {view && woven.length === 0 && shared.length === 0 && <div style={{ ...quiet, fontStyle: "italic" }}>No inquiry is woven into this episode.</div>}
      {shared.length > 0 && (
        <ul aria-label="Research shared through this episode’s circles" className="mb-3 space-y-1 text-sm">
          {shared.map((report) => (
            <li key={report.artefact} className="miadi-row flex items-center gap-2 rounded-lg border p-1">
              <OutsideLink href={`/research?report=${encodeURIComponent(report.artefact)}#shared`} className="miadi-press flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2 [overflow-wrap:anywhere]" style={{ color: PALETTE.accent }}>
                <BookOpen size={16} strokeWidth={1.9} className="shrink-0" aria-hidden />{report.title}
              </OutsideLink>
              <ResearchIssueLink issue={report.issue} issueUrl={report.issue_url} dark />
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {woven.map((w) => {
          const open = reading === w.artefact
          const busyHere = working === w.artefact
          return (
            <div key={w.artefact} style={{ display: "flex", flexDirection: "column", gap: 5 }} data-inquiry={w.artefact}>
              <button
                type="button"
                onClick={() => onRead?.({ artefact: w.artefact, issue: w.issue, issue_url: w.issue_url })}
                disabled={!onRead}
                aria-pressed={open}
                title="Read this artefact in the room"
                style={{
                  textAlign: "left",
                  padding: 0,
                  border: "none",
                  background: "transparent",
                  cursor: onRead ? "pointer" : "default",
                  fontFamily: "inherit",
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: 1.3,
                  overflowWrap: "anywhere",
                  color: open ? PALETTE.accent : PALETTE.text,
                  textDecoration: onRead ? "underline" : "none",
                  textDecorationColor: `${PALETTE.accent}66`,
                  textUnderlineOffset: 3,
                }}
              >
                {w.artefact}
              </button>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
                {w.issue_url ? (
                  <a href={w.issue_url} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>
                    issue {w.issue ?? ""}
                  </a>
                ) : w.issue ? (
                  <span>issue {w.issue}</span>
                ) : (
                  <span>no issue recorded</span>
                )}
                {w.freshness && <span>{FRESHNESS[w.freshness] ?? w.freshness}</span>}
                {!w.artefact_exists && <span style={{ color: PALETTE.accentSoft }}>not on the shelf here</span>}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {onRead && (
                  <button type="button" style={small} onClick={() => onRead({ artefact: w.artefact, issue: w.issue, issue_url: w.issue_url })}>
                    {open ? "Reading" : "Read"}
                  </button>
                )}
                {canWeave && !w.issue && issueFor !== w.artefact && (
                  <button
                    type="button"
                    style={small}
                    onClick={() => {
                      setIssueFor(w.artefact)
                      setIssueDraft(w.suggested_issue?.issue ?? "")
                      setWovenOutcome(null)
                    }}
                  >
                    Record its issue
                  </button>
                )}
                {canWeave && w.artefact_exists && (w.freshness === "stale" || w.freshness === "never-synced") && (
                  <button type="button" style={small} disabled={busyHere} onClick={() => void reweave(w, "", `${w.artefact} is synced from the shelf.`)}>
                    {busyHere ? "Syncing…" : "Sync from the shelf"}
                  </button>
                )}
              </div>
              {canWeave && issueFor === w.artefact && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (issueDraft.trim()) void reweave(w, issueDraft, `${issueDraft.trim()} is recorded as the issue of ${w.artefact}.`)
                  }}
                  style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 2 }}
                >
                  <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
                    The GitHub issue its inquiry is followed in (owner/repo#number)
                    <input
                      value={issueDraft}
                      onChange={(e) => setIssueDraft(e.target.value)}
                      placeholder="miadisabelle/Etuaptmumk-RSM#…"
                      style={input}
                      autoFocus
                    />
                  </label>
                  {w.suggested_issue && issueDraft.trim() === w.suggested_issue.issue && (
                    <span style={{ fontSize: 11, color: PALETTE.muted }}>{suggestionNote(w.suggested_issue, "Record")}</span>
                  )}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="submit"
                      disabled={busyHere || !issueDraft.trim()}
                      style={{ ...small, fontWeight: 800, background: PALETTE.accent, color: PALETTE.bg, border: "none" }}
                    >
                      {busyHere ? "Recording…" : "Record and sync"}
                    </button>
                    <button type="button" style={{ ...small, color: PALETTE.muted }} onClick={() => setIssueFor(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              {wovenOutcome?.artefact === w.artefact && (
                <div role="status" style={{ fontSize: 12, color: wovenOutcome.ok ? PALETTE.textDim : PALETTE.accentSoft }}>
                  {wovenOutcome.text}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {canWeave && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ marginTop: 12, padding: "5px 11px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
        >
          + Weave an artefact
        </button>
      )}

      {canWeave && open && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void load(query.trim())
            }}
            style={{ display: "flex", gap: 6 }}
          >
            <input id="inquiry-filter" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter the artefacts by name" style={input} />
            <button type="submit" style={{ padding: "6px 10px", borderRadius: 7, fontSize: 12, background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer" }}>
              Filter
            </button>
          </form>
          {shelf?.unavailable && <div style={quiet}>The shelf is not readable on this server.</div>}
          {shelf && !shelf.unavailable && (
            <div style={{ ...quiet, fontSize: 11.5 }}>
              {shelf.items.length} of {shelf.total} artefacts on the shelf, newest first
            </div>
          )}
          <div role="listbox" aria-label="Artefacts on the shelf" style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 260, overflowY: "auto", border: `1px solid ${PALETTE.border}`, borderRadius: 7, padding: 6 }}>
            {shelf?.items.map((item) => {
              const selected = chosen?.artefact === item.artefact
              return (
                <button
                  key={item.artefact}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  disabled={item.woven_here}
                  onClick={() => {
                    setChosen(item)
                    setIssue(item.issue ?? item.suggested_issue?.issue ?? "")
                    setPreview(null)
                    setOutcome(null)
                  }}
                  style={{
                    textAlign: "left",
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: `1px solid ${selected ? PALETTE.accent : "transparent"}`,
                    background: selected ? PALETTE.cardAlt : "transparent",
                    color: item.woven_here ? PALETTE.muted : PALETTE.text,
                    cursor: item.woven_here ? "default" : "pointer",
                    fontFamily: "inherit",
                    fontSize: 12.5,
                  }}
                >
                  <span style={{ display: "block", overflowWrap: "anywhere" }}>{item.artefact}</span>
                  <span style={{ display: "block", fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
                    {item.modified.slice(0, 10)}
                    {item.issue ? ` · ${item.issue}` : ""}
                    {item.episodes.length ? ` · in episode ${item.episodes.join(", ")}` : ""}
                    {item.woven_here ? " · already here" : ""}
                  </span>
                </button>
              )
            })}
          </div>

          {chosen && (
            <>
              <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
                The GitHub issue its inquiry is followed in (optional, owner/repo#number)
                <input id="inquiry-issue" value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="miadisabelle/Etuaptmumk-RSM#…" style={input} />
              </label>
              {!chosen.issue && chosen.suggested_issue && issue.trim() === chosen.suggested_issue.issue && (
                <span style={{ fontSize: 11, color: PALETTE.muted }}>{suggestionNote(chosen.suggested_issue, "Weave")}</span>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runPreview()}
                  style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: busy ? "wait" : "pointer", background: "transparent", color: PALETTE.text, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
                >
                  {busy && !preview ? "Checking…" : "See what weaving does"}
                </button>
                {preview?.ok !== false && preview && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void weave()}
                    style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
                  >
                    {busy ? "Weaving…" : "Weave into this episode"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    setChosen(null)
                    setPreview(null)
                  }}
                  style={{ padding: "6px 10px", borderRadius: 7, fontSize: 12, background: "transparent", color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer" }}
                >
                  Cancel
                </button>
              </div>
              {preview && (
                <div role="status" style={{ fontSize: 12, color: PALETTE.textDim, display: "flex", flexDirection: "column", gap: 3 }}>
                  <span>
                    {preview.ok === false
                      ? "The door would refuse this weave."
                      : `Weaving records ${chosen.artefact} in this episode, copies it into the episode's inquiry folder, registers it on the wheel and commits it.`}
                  </span>
                  {preview.owedActions?.length ? <span>Still owed afterwards: {preview.owedActions.join("; ")}</span> : null}
                  {preview.drift?.length ? <span>Drift noticed: {preview.drift.join("; ")}</span> : null}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {outcome && (
        <div role="status" style={{ marginTop: 10, fontSize: 12.5, color: outcome.ok ? PALETTE.textDim : PALETTE.accentSoft }}>
          {outcome.text}
        </div>
      )}
    </div>
  )
}
