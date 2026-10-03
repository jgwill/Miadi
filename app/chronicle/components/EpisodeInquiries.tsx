"use client"

/**
 * The inquiries an episode holds (its inquiry/weave.yaml), and for a person who
 * may write, the shelf they can attach one from. Attaching goes through the
 * episode's inquiry door: a dry run first, shown in plain words, then the
 * attach itself. jgwill/Miadi#722, built on the door of jgwill/Miadi#621.
 */

import { useCallback, useEffect, useState } from "react"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface WovenView {
  artefact: string
  artefact_exists: boolean
  issue?: string
  issue_url?: string
  freshness?: string
}

interface ShelfItem {
  artefact: string
  modified: string
  issue?: string
  issue_url?: string
  episodes: number[]
  woven_here: boolean
}

interface InquiryView {
  woven?: WovenView[]
  capabilities?: { attach?: boolean }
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

export function EpisodeInquiries({ episode }: { episode: string }) {
  const [view, setView] = useState<InquiryView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [chosen, setChosen] = useState<ShelfItem | null>(null)
  const [issue, setIssue] = useState("")
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<DoorResult | null>(null)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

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

  async function door(dryRun: boolean): Promise<DoorResult> {
    const r = await fetch(api(episode), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artefact: chosen?.artefact, ...(issue.trim() ? { issue: issue.trim() } : {}), dryRun }),
    })
    const body = (await r.json().catch(() => ({}))) as DoorResult
    if (!r.ok) throw new Error(body.message ?? body.error ?? `HTTP ${r.status}`)
    return body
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

  async function attach() {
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
  const canAttach = view?.capabilities?.attach === true
  const shelf = view?.shelf

  return (
    <div>
      {error && <div style={quiet}>inquiries: {error}</div>}
      {view === null && !error && <div style={quiet}>Reading the inquiries…</div>}
      {view && woven.length === 0 && <div style={{ ...quiet, fontStyle: "italic" }}>No inquiry is woven into this episode.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {woven.map((w) => (
          <div key={w.artefact} style={{ display: "flex", flexDirection: "column", gap: 3 }} data-inquiry={w.artefact}>
            <span style={{ fontSize: 13, fontWeight: 700, color: PALETTE.text, lineHeight: 1.3, overflowWrap: "anywhere" }}>{w.artefact}</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
              {w.issue_url ? (
                <a href={w.issue_url} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>
                  {w.issue ?? "thread"}
                </a>
              ) : (
                w.issue && <span>{w.issue}</span>
              )}
              {w.freshness && <span>{w.freshness}</span>}
              {!w.artefact_exists && <span style={{ color: PALETTE.accentSoft }}>not on the shelf here</span>}
            </div>
          </div>
        ))}
      </div>

      {canAttach && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ marginTop: 12, padding: "5px 11px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
        >
          + Attach an inquiry
        </button>
      )}

      {canAttach && open && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void load(query.trim())
            }}
            style={{ display: "flex", gap: 6 }}
          >
            <input id="inquiry-filter" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter the shelf by name" style={input} />
            <button type="submit" style={{ padding: "6px 10px", borderRadius: 7, fontSize: 12, background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer" }}>
              Filter
            </button>
          </form>
          {shelf?.unavailable && <div style={quiet}>The shelf is not readable on this server.</div>}
          {shelf && !shelf.unavailable && (
            <div style={{ ...quiet, fontSize: 11.5 }}>
              {shelf.items.length} of {shelf.total} on the shelf, newest first
            </div>
          )}
          <div role="listbox" aria-label="Inquiries on the shelf" style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 260, overflowY: "auto", border: `1px solid ${PALETTE.border}`, borderRadius: 7, padding: 6 }}>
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
                    setIssue(item.issue ?? "")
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
                Its thread (optional, owner/repo#number)
                <input id="inquiry-issue" value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="miadisabelle/Etuaptmumk-RSM#…" style={input} />
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runPreview()}
                  style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: busy ? "wait" : "pointer", background: "transparent", color: PALETTE.text, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
                >
                  {busy && !preview ? "Checking…" : "See what attaching does"}
                </button>
                {preview?.ok !== false && preview && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void attach()}
                    style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
                  >
                    {busy ? "Attaching…" : "Attach to this episode"}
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
                      ? "The door would refuse this attach."
                      : `Attaching relates ${chosen.artefact} to this episode, copies it into the episode's inquiry folder, records it on the wheel and commits it.`}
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
