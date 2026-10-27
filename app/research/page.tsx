"use client"

/**
 * /research — My Research: the signed-in person's shelf folders and connector
 * records as threads, each record with its own state words, and a Decisions
 * column listing only what awaits approval. A person who may approve decides
 * here, signed in as they are: the decision goes through the connector's
 * approval door as them (POST /api/research/decisions/{id}). jgwill/Miadi#879 (for #875, #876, #877).
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import type React from "react"
import Link from "next/link"
import type { Decision, ResearchItem, ResearchReading, ResearchThread } from "@/lib/research"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { Chip, COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"

const KIND_LABEL: Record<string, string> = {
  inquiry: "Inquiry",
  "inquiry-artefact": "Shelf folder",
  research_artifact: "Report saved",
  handoff: "Handoff",
  observation: "Observation",
  link: "Link",
  source_intent: "Source",
  work_proposal: "Proposal",
  run_request: "Run request",
  review_operation_request: "Review request",
  deep_diver_request: "Deep Diver request",
  review_episode_link_request: "Review to episode",
  inquiry_episode_request: "Inquiry to episode",
  session_completion_proposal: "Session ending",
  calendar_event_draft: "Calendar draft",
}

const STANDING_COLOR: Record<ResearchItem["standing"], string> = {
  waiting: PALETTE.accent,
  open: PALETTE.textDim,
  done: PALETTE.faint,
  stopped: "#ff8a80",
}

type Filter = "all" | "waiting" | "open" | "done"
const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "waiting", label: "Waiting on someone" },
  { id: "open", label: "Open" },
  { id: "done", label: "Done" },
]

const when = (at: string) => (at ? at.slice(0, 16).replace("T", " ") : "")

function ItemRow({ item }: { item: ResearchItem }) {
  return (
    <li style={{ listStyle: "none", borderLeft: `3px solid ${STANDING_COLOR[item.standing]}`, paddingLeft: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "baseline" }}>
        <Chip strong>{KIND_LABEL[item.kind] ?? item.kind}</Chip>
        <span style={{ fontSize: 14, color: PALETTE.text }}>{item.title}</span>
      </div>
      <div style={{ fontSize: 13, color: STANDING_COLOR[item.standing], marginTop: 2 }}>{item.status}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 12, color: PALETTE.faint, marginTop: 2 }}>
        {item.circle && <span>circle: {item.circle}</span>}
        {item.visibility && <span>visibility: {item.visibility}</span>}
        {item.at && <span>{when(item.at)} UTC</span>}
        {item.by && <span>by {item.by}</span>}
        <span style={{ fontFamily: FONT_MONO, fontSize: 11 }}>{item.ref}</span>
      </div>
      {item.links.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 12.5, marginTop: 3 }}>
          {item.links.map((l) => (
            <a key={l.href} href={l.href} target={l.href.startsWith("/") ? undefined : "_blank"} rel="noreferrer" style={{ color: PALETTE.accent }}>
              {l.label}
            </a>
          ))}
        </div>
      )}
    </li>
  )
}

function ThreadCard({ thread, filter }: { thread: ResearchThread; filter: Filter }) {
  const items = filter === "all" ? thread.items : thread.items.filter((i) => i.standing === filter)
  if (!items.length) return null
  const waiting = thread.items.filter((i) => i.standing === "waiting").length
  return (
    <Card title={`${thread.visibility} · ${thread.items.length} record${thread.items.length === 1 ? "" : "s"}${waiting ? ` · ${waiting} waiting` : ""}`}>
      <h2 style={{ fontSize: 16, margin: "0 0 10px", color: PALETTE.text }}>{thread.title}</h2>
      <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((i) => (
          <ItemRow key={i.ref} item={i} />
        ))}
      </ul>
    </Card>
  )
}

function DecisionRow({ d, mayApprove, onDecided }: { d: Decision; mayApprove: boolean; onDecided: () => void }) {
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState<"approve" | "decline" | null>(null)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  const decide = async (decision: "approve" | "decline") => {
    setBusy(decision)
    setResult(null)
    try {
      const r = await fetch(`/api/research/decisions/${encodeURIComponent(d.ref)}`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, note }),
      })
      const body = (await r.json().catch(() => ({}))) as { approval_state?: string; receipt?: { outcome?: string; message?: string; note?: string } | null; error?: string; message?: string }
      if (r.ok) {
        const outcome = body.receipt?.outcome ? `: ${body.receipt.outcome.replace(/_/g, " ")}` : ""
        setResult({ ok: body.receipt?.outcome !== "failed", text: `${body.approval_state === "approved" ? "Approved" : "Declined"}${outcome}${body.receipt?.message ? ` (${body.receipt.message})` : ""}` })
        onDecided()
      } else {
        setResult({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      }
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(null)
    }
  }

  const button = (primary: boolean): React.CSSProperties => ({
    fontSize: 14,
    padding: "8px 16px",
    minHeight: 44,
    borderRadius: 8,
    cursor: busy ? "wait" : "pointer",
    background: primary ? PALETTE.accent : "none",
    color: primary ? "#151515" : PALETTE.text,
    border: `1px solid ${primary ? PALETTE.accent : PALETTE.border}`,
    fontWeight: primary ? 700 : 400,
  })

  return (
    <li style={{ listStyle: "none", borderLeft: `3px solid ${PALETTE.accent}`, paddingLeft: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "baseline" }}>
        <Chip strong>{KIND_LABEL[d.kind] ?? d.kind}</Chip>
        <span style={{ fontSize: 14 }}>{d.title}</span>
      </div>
      <div style={{ fontSize: 12, color: PALETTE.faint, marginTop: 2 }}>
        asked by {d.by}
        {d.circle ? ` · circle: ${d.circle}` : ""} · {when(d.at)} UTC
      </div>
      <div style={{ fontSize: 13, color: PALETTE.textDim, marginTop: 4 }}>{d.effect}</div>
      {result ? (
        <div role="status" style={{ fontSize: 13.5, marginTop: 6, color: result.ok ? PALETTE.accent : "#ff8a80" }}>
          {result.text}
        </div>
      ) : (
        <details style={{ marginTop: 6 }}>
          <summary style={{ cursor: "pointer", fontSize: 13.5, color: PALETTE.accent, minHeight: 32 }}>{mayApprove ? "Read and decide" : "Read the request"}</summary>
          <dl style={{ margin: "8px 0 0", fontSize: 13, display: "grid", gap: 6 }}>
            {d.detail.map((f) => (
              <div key={f.label}>
                <dt style={{ color: PALETTE.faint, fontSize: 12 }}>{f.label}</dt>
                <dd style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: PALETTE.textDim }}>{f.text}</dd>
              </div>
            ))}
          </dl>
          {mayApprove && (
            <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
              <label style={{ fontSize: 12.5, color: PALETTE.faint }}>
                Note (optional)
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  style={{ display: "block", width: "100%", marginTop: 4, background: PALETTE.panel, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, borderRadius: 8, padding: 8, fontSize: 14, boxSizing: "border-box" }}
                />
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button type="button" disabled={busy !== null} onClick={() => decide("approve")} style={button(true)}>
                  {busy === "approve" ? "Approving…" : "Approve"}
                </button>
                <button type="button" disabled={busy !== null} onClick={() => decide("decline")} style={button(false)}>
                  {busy === "decline" ? "Declining…" : "Decline"}
                </button>
              </div>
            </div>
          )}
        </details>
      )}
    </li>
  )
}

export default function ResearchPage() {
  const [reading, setReading] = useState<ResearchReading | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string }>({})
  const [filter, setFilter] = useState<Filter>("all")

  const load = useCallback(() => {
    readApi<ResearchReading>("/api/research").then((r) => {
      if (r.body && !r.denied) setReading(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [])
  useEffect(load, [load])

  const count = (f: Filter) => (reading?.threads ?? []).reduce((n, t) => n + (f === "all" ? t.items.length : t.items.filter((i) => i.standing === f).length), 0)
  const shown = useMemo(() => reading?.threads ?? [], [reading])

  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header>
          <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>My Research{reading ? ` · ${reading.person.name}` : ""}</h1>
          <p style={{ fontSize: 13, color: PALETTE.faint, margin: 0 }}>
            What you saved on the inquiry shelf and recorded through the connector, grouped by what cites what. Only you see it. A folder says who else may: private, a circle, proposed to the community, or published.
          </p>
        </header>

        {state.denied && (
          <Card title="Sign in">
            My Research belongs to a person. <Link href="/me" style={{ color: PALETTE.accent }}>Sign in at /me</Link> with your Miadi person token.
          </Card>
        )}
        {state.error && <Card title="My Research">Could not read /api/research: {state.error}</Card>}

        {reading && (
          <>
            <Card title={reading.may_approve ? `Needs a decision · ${reading.decisions.length}` : `Yours, waiting on an approver · ${reading.decisions.length}`}>
              {reading.decisions.length ? (
                <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                  {reading.decisions.map((d) => (
                    <DecisionRow key={d.ref} d={d} mayApprove={reading.may_approve} onDecided={() => setTimeout(load, 1500)} />
                  ))}
                </ul>
              ) : (
                <div style={{ fontSize: 13, color: PALETTE.faint }}>Nothing awaits approval.</div>
              )}
              <p style={{ fontSize: 12, color: PALETTE.faint, margin: "10px 0 0" }}>
                Approving runs the request once, as you, and records your name on it. A pending inquiry or a handoff waiting for a circle is not listed here: neither needs an approval.
              </p>
            </Card>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }} role="group" aria-label="Filter records">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  style={{ fontSize: 13, padding: "6px 12px", minHeight: 40, borderRadius: 8, cursor: "pointer", background: "none", color: PALETTE.text, border: `1px solid ${filter === f.id ? PALETTE.accent : PALETTE.border}` }}
                >
                  {f.label} · {count(f.id)}
                </button>
              ))}
            </div>

            {shown.map((t) => (
              <ThreadCard key={t.items[0].ref} thread={t} filter={filter} />
            ))}
            {!shown.length && <Card title="My Research">Nothing yet. Reports saved from ChatGPT with save_research, and inquiries opened through the connector, appear here.</Card>}

            {reading.unowned.length > 0 && (
              <details style={{ fontSize: 13, color: PALETTE.faint }}>
                <summary style={{ cursor: "pointer", minHeight: 32 }}>On the shelf with no owner recorded · {reading.unowned.length}</summary>
                <ul style={{ margin: "8px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
                  {reading.unowned.map((u) => (
                    <li key={u.ref}>
                      <span style={{ fontFamily: FONT_MONO, fontSize: 11.5 }}>{u.title}</span>
                      {u.issue_url && (
                        <>
                          {" · "}
                          <a href={u.issue_url} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>
                            issue
                          </a>
                        </>
                      )}
                      {u.episodes.map((n) => (
                        <span key={n}>
                          {" · "}
                          <Link href={`/chronicle/${n}`} style={{ color: PALETTE.accent }}>{`miadi-chronicle://${n}`}</Link>
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              <Chip>read {when(reading.read_at)} UTC</Chip>
              {reading.notes.map((n) => (
                <Chip key={n}>{n}</Chip>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
