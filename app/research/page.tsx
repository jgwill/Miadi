"use client"

/**
 * /research — My Research: the signed-in person's shelf folders and connector
 * records as threads, each record with its own state words, and the requests
 * awaiting a decision. A person who may approve decides here, signed in as they
 * are: approve, approve with changes, send back for revision with instructions,
 * or decline (POST /api/research/decisions/{id}, through the connector's
 * approval door, as them). A saved report is read here (GET
 * /api/research/reports/{folder}); a report is saved by hand (POST
 * /api/research/reports) when an agent did not deliver it; a shelf folder is
 * woven into an episode or starts one through the episode doors.
 * jgwill/Miadi#879 (for #875, #876, #877).
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import type React from "react"
import Link from "next/link"
import type { Decision, RequestProjection, ResearchItem, ResearchReading, ResearchThread } from "@/lib/research"
import { PALETTE, FONT_MONO, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"

// ── vocabulary ────────────────────────────────────────────────────────────

const KIND: Record<string, { label: string; hue: string }> = {
  inquiry: { label: "Inquiry", hue: "#64b5f6" },
  "inquiry-artefact": { label: "Saved report", hue: "#64b5f6" },
  research_artifact: { label: "Report delivered", hue: "#64b5f6" },
  inquiry_episode_request: { label: "Inquiry to episode", hue: "#64b5f6" },
  handoff: { label: "Handoff", hue: "#ffb74d" },
  observation: { label: "Observation", hue: "#bdbdbd" },
  link: { label: "Link", hue: "#bdbdbd" },
  source_intent: { label: "Source", hue: "#81c784" },
  work_proposal: { label: "Proposal", hue: "#ce93d8" },
  run_request: { label: "Run request", hue: PALETTE.accent },
  review_operation_request: { label: "Review request", hue: "#4db6ac" },
  deep_diver_request: { label: "Deep Diver", hue: "#4db6ac" },
  review_episode_link_request: { label: "Review to episode", hue: "#4db6ac" },
  session_completion_proposal: { label: "Session ending", hue: "#bdbdbd" },
  calendar_event_draft: { label: "Calendar draft", hue: "#bdbdbd" },
}
const kindOf = (k: string) => KIND[k] ?? { label: k.replace(/_/g, " "), hue: "#bdbdbd" }

const STANDING: Record<ResearchItem["standing"], { label: string; color: string }> = {
  waiting: { label: "waiting", color: PALETTE.accent },
  open: { label: "open", color: "#90caf9" },
  done: { label: "done", color: PALETTE.faint },
  stopped: { label: "stopped", color: "#ff8a80" },
}

type Choice = "approve" | "approve_with_changes" | "request_revision" | "decline"
const CHOICES: Array<{ id: Choice; label: string; hint: string; field?: string; required?: boolean; button: string }> = [
  { id: "approve", label: "Approve", hint: "It runs as asked.", button: "Approve" },
  { id: "approve_with_changes", label: "Approve with changes", hint: "Your instructions are kept with the decision. The receipt shows what ran and what is still outstanding.", field: "Your changes", required: true, button: "Approve with my changes" },
  { id: "request_revision", label: "Send back", hint: "Nothing runs. Whoever asked gets your instructions and submits a revised request.", field: "What to revise", required: true, button: "Send back for revision" },
  { id: "decline", label: "Decline", hint: "Nothing runs. Your reason is kept with the decision.", field: "Reason (optional)", button: "Decline" },
]

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const when = (at?: string) => {
  if (!at) return ""
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? at : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} · ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`
}
const anchor = (ref: string) => `r-${ref.replace(/[^\w-]/g, "-")}`

// ── small pieces ─────────────────────────────────────────────────────────

function Badge({ kind }: { kind: string }) {
  const k = kindOf(kind)
  return (
    <span style={{ display: "inline-block", fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", padding: "2px 8px", borderRadius: 6, color: k.hue, border: `1px solid ${k.hue}55`, background: `${k.hue}14`, whiteSpace: "nowrap" }}>
      {k.label}
    </span>
  )
}

function Pill({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span style={{ display: "inline-block", fontSize: 12, padding: "2px 9px", borderRadius: 999, color, border: `1px solid ${color}66`, whiteSpace: "normal", overflowWrap: "anywhere", maxWidth: "100%", boxSizing: "border-box" }}>{children}</span>
  )
}

/** A reference as something to click: an issue, a video, a DOI, an episode, or another record on this page. */
function RefChip({ value, known }: { value: string; known: Set<string> }) {
  const style: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, padding: "3px 9px", borderRadius: 999, background: PALETTE.cardAlt, border: `1px solid ${PALETTE.border}`, color: PALETTE.textDim, textDecoration: "none", whiteSpace: "nowrap", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis" }
  const gh = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(value)
  if (gh) return <a href={`https://github.com/${gh[1]}/${gh[2]}/issues/${gh[3]}`} target="_blank" rel="noreferrer" style={style}>{gh[1] === "jgwill" ? `${gh[2]}#${gh[3]}` : value}</a>
  const yt = /(?:youtu\.be\/|youtube\.com\/watch\?v=)([\w-]{6,})/.exec(value)
  if (yt) return <a href={value} target="_blank" rel="noreferrer" style={style}>▶ video {yt[1]}</a>
  if (/^https?:\/\/(dx\.)?doi\.org\//.test(value)) return <a href={value} target="_blank" rel="noreferrer" style={style}>DOI {value.replace(/^https?:\/\/(dx\.)?doi\.org\//, "")}</a>
  const ep = /^miadi-chronicle:(?:\/\/)?(\d+)$/.exec(value)
  if (ep) return <Link href={`/chronicle/${ep[1]}`} style={style}>{`miadi-chronicle://${ep[1]}`}</Link>
  if (/^https?:\/\//.test(value)) return <a href={value} target="_blank" rel="noreferrer" style={style}>{value.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}</a>
  const rec = /^([a-z_]+|inquiry-artefact):(.+)$/.exec(value)
  if (rec) {
    const text = `${kindOf(rec[1]).label} · ${rec[2].slice(0, rec[1] === "inquiry-artefact" ? 28 : 8)}`
    return known.has(value) ? <a href={`#${anchor(value)}`} style={style}>{text}</a> : <span style={style} title={value}>{text}</span>
  }
  return <span style={style}>{value}</span>
}

function RefRow({ refs, known, limit = 12 }: { refs: string[]; known: Set<string>; limit?: number }) {
  const [all, setAll] = useState(false)
  if (!refs.length) return null
  const shown = all ? refs : refs.slice(0, limit)
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
      {shown.map((r) => <RefChip key={r} value={r} known={known} />)}
      {refs.length > limit && !all && (
        <button type="button" onClick={() => setAll(true)} style={{ fontSize: 12, background: "none", border: "none", color: PALETTE.accent, cursor: "pointer" }}>
          +{refs.length - limit} more
        </button>
      )}
    </div>
  )
}

/** Text as written, in paragraphs, links live, clamped with "Show all" when long. */
function RichText({ text, clamp = 520 }: { text: string; clamp?: number }) {
  const [open, setOpen] = useState(false)
  const long = text.length > clamp
  const shown = open || !long ? text : `${text.slice(0, clamp).replace(/\s+\S*$/, "")}…`
  const parts = shown.split(/(https?:\/\/[^\s)]+)/g)
  return (
    <div>
      <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 15, lineHeight: 1.6, color: PALETTE.textStrong }}>
        {parts.map((p, i) =>
          /^https?:\/\//.test(p) ? (
            <a key={i} href={p} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>{p.replace(/^https?:\/\/(www\.)?/, "")}</a>
          ) : (
            <span key={i}>{p}</span>
          ),
        )}
      </p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} style={{ marginTop: 6, fontSize: 13, background: "none", border: "none", padding: 0, color: PALETTE.accent, cursor: "pointer", minHeight: 32 }}>
          {open ? "Show less" : "Show all"}
        </button>
      )}
    </div>
  )
}

/** Render the connector's full read model, including outstanding work and the real receipt link. */
function RequestOutcome({ projection }: { projection: RequestProjection }) {
  return (
    <section aria-label="Request outcome" style={{ marginTop: 8, fontSize: 14, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
      <div style={{ fontWeight: 700, color: projection.stage === "failed" ? "#ff8a80" : PALETTE.textStrong }}>{projection.label}</div>
      <ul style={{ margin: "6px 0", paddingLeft: 18 }}>
        {projection.lines.map((line, index) => <li key={index} style={{ whiteSpace: "pre-wrap" }}>{line}</li>)}
      </ul>
      {projection.receipt_url ? <a href={projection.receipt_url} target="_blank" rel="noopener noreferrer" style={{ color: PALETTE.accent }}>Open review receipt</a> : null}
    </section>
  )
}

function Stat({ value, label, tone }: { value: number; label: string; tone?: string }) {
  return (
    <div style={{ flex: "1 1 140px", background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 12, padding: "12px 14px" }}>
      <div style={{ fontSize: 26, fontWeight: 700, color: tone ?? PALETTE.text, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 12.5, color: PALETTE.faint, marginTop: 2 }}>{label}</div>
    </div>
  )
}

const FIELD: React.CSSProperties = { display: "block", width: "100%", background: PALETTE.panel, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 10, fontSize: 15, boxSizing: "border-box" }
const primaryButton = (busy: boolean, disabled = false): React.CSSProperties => ({ fontSize: 15, padding: "10px 18px", minHeight: 46, borderRadius: 10, cursor: busy ? "wait" : disabled ? "not-allowed" : "pointer", background: PALETTE.accent, color: "#151515", border: `1px solid ${PALETTE.accent}`, fontWeight: 700, opacity: disabled ? 0.55 : 1 })
const quietButton: React.CSSProperties = { fontSize: 14, padding: "9px 14px", minHeight: 44, borderRadius: 10, cursor: "pointer", background: "none", color: PALETTE.text, border: `1px solid ${PALETTE.border}` }

// ── a decision ───────────────────────────────────────────────────────────

function DecisionCard({ d, mayApprove, known, onDecided }: { d: Decision; mayApprove: boolean; known: Set<string>; onDecided: () => void }) {
  const [choice, setChoice] = useState<Choice>("approve")
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; title: string; text?: string; projection?: RequestProjection } | null>(null)
  const c = CHOICES.find((x) => x.id === choice)!
  const k = kindOf(d.kind)

  const decide = async () => {
    setBusy(true)
    setResult(null)
    try {
      const r = await fetch(`/api/research/decisions/${encodeURIComponent(d.ref)}`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: choice, instructions: text, version: d.version }),
      })
      const body = (await r.json().catch(() => ({}))) as {
        approval_state?: string
        receipt?: { outcome?: string; message?: string; to?: string } | null
        error?: string
        message?: string
        projection?: RequestProjection | null
      }
      // Where the request stands comes from the connector's projection: the card and the approval page say the same.
      const shown = body.projection
      if (!r.ok) {
        // A request decided, or being decided, elsewhere shows where it stands rather than a refusal.
        if (shown) {
          setResult({ ok: shown.stage !== "failed", title: shown.label, projection: shown })
          onDecided()
          return
        }
        setResult({ ok: false, title: "Not recorded", text: body.message ?? body.error ?? `HTTP ${r.status}` })
        return
      }
      if (shown) {
        setResult({ ok: shown.stage !== "failed", title: shown.label, projection: shown })
        onDecided()
        return
      }
      const o = body.receipt?.outcome
      const title =
        body.approval_state === "revision_requested" ? "Sent back for revision" : body.approval_state === "declined" ? "Declined" : choice === "approve_with_changes" ? "Approved with your changes" : "Approved"
      const what =
        o === "queued" ? `Queued for a terminal session${body.receipt?.to ? ` (${body.receipt.to.replace(/^new:/, "new session ")})` : ""}; the factory intake delivers it within 5 minutes.` : o === "failed" ? `It failed to run: ${body.receipt?.message ?? "see the record"}` : o ? o.replace(/_/g, " ") : body.approval_state === "revision_requested" ? "Whoever asked receives your instructions." : undefined
      setResult({ ok: o !== "failed", title, text: what })
      onDecided()
    } catch (e) {
      setResult({ ok: false, title: "Not recorded", text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <article style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderTop: `3px solid ${k.hue}`, borderRadius: 12, padding: "16px 16px 14px" }} aria-label={`${k.label}: ${d.title}`}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <Badge kind={d.kind} />
        <span style={{ fontSize: 12.5, color: PALETTE.faint }}>{when(d.at)}</span>
      </div>
      <h3 style={{ fontSize: 18, lineHeight: 1.35, margin: "10px 0 4px", color: PALETTE.text, fontWeight: 650 }}>{d.title}</h3>
      <div style={{ fontSize: 13, color: PALETTE.faint }}>
        asked by {d.by}
        {d.circle ? ` · ${d.circle} circle` : ""}
      </div>

      <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, background: `${k.hue}12`, border: `1px solid ${k.hue}40`, fontSize: 14, color: PALETTE.textStrong }}>
        <span style={{ fontWeight: 700, color: k.hue }}>If you approve · </span>
        {d.effect.replace(/^Approving /, "it ").replace(/^it (\w)/, (_, ch: string) => ch.toUpperCase())}
      </div>

      {d.summary && (
        <section style={{ marginTop: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: PALETTE.faint, marginBottom: 6 }}>What it asks</div>
          <RichText text={d.summary} />
        </section>
      )}
      {d.intention && (
        <blockquote style={{ margin: "12px 0 0", padding: "6px 12px", borderLeft: `3px solid ${PALETTE.border}`, color: PALETTE.textDim, fontSize: 14, fontStyle: "italic" }}>{d.intention}</blockquote>
      )}
      {d.detail.length > 0 && (
        <details style={{ marginTop: 10 }}>
          <summary style={{ cursor: "pointer", fontSize: 13.5, color: PALETTE.accent, minHeight: 32 }}>More details · {d.detail.length}</summary>
          <dl style={{ margin: "6px 0 0", display: "grid", gridTemplateColumns: "minmax(90px, max-content) 1fr", gap: "6px 14px", fontSize: 13.5 }}>
            {d.detail.map((f) => (
              <div key={f.label} style={{ display: "contents" }}>
                <dt style={{ color: PALETTE.faint }}>{f.label}</dt>
                <dd style={{ margin: 0, color: PALETTE.textDim, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{f.text}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <RefRow refs={d.refs} known={known} />

      {result ? (
        <div role="status" style={{ marginTop: 14, padding: "12px 14px", borderRadius: 10, border: `1px solid ${result.ok ? PALETTE.accent : "#ff8a80"}`, background: result.ok ? `${PALETTE.accent}14` : "#ff8a8014" }}>
          {result.projection ? <RequestOutcome projection={result.projection} /> : (
            <>
              <div style={{ fontWeight: 700, color: result.ok ? PALETTE.accent : "#ff8a80" }}>{result.title}</div>
              {result.text ? <div style={{ fontSize: 14, color: PALETTE.textDim, marginTop: 2 }}>{result.text}</div> : null}
            </>
          )}
        </div>
      ) : mayApprove ? (
        <section style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${PALETTE.borderSubtle}` }} aria-label="Your decision">
          <div role="radiogroup" aria-label="Your decision" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {CHOICES.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={choice === x.id}
                onClick={() => setChoice(x.id)}
                style={{ fontSize: 14, padding: "8px 12px", minHeight: 42, borderRadius: 10, cursor: "pointer", background: choice === x.id ? `${PALETTE.accent}22` : "none", color: choice === x.id ? PALETTE.accent : PALETTE.text, border: `1px solid ${choice === x.id ? PALETTE.accent : PALETTE.border}`, fontWeight: choice === x.id ? 700 : 400 }}
              >
                {x.label}
              </button>
            ))}
          </div>
          <p style={{ fontSize: 13.5, color: PALETTE.faint, margin: "8px 0 0" }}>{c.hint}</p>
          {c.field && (
            <label style={{ display: "block", fontSize: 13, color: PALETTE.faint, marginTop: 10 }}>
              {c.field}
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} style={{ ...FIELD, marginTop: 4 }} placeholder={choice === "decline" ? "" : "Write it as you would to the person doing the work."} />
            </label>
          )}
          <div style={{ marginTop: 10 }}>
            <button type="button" disabled={busy || (c.required === true && !text.trim())} onClick={decide} style={primaryButton(busy, c.required === true && !text.trim())}>
              {busy ? "Recording…" : c.button}
            </button>
          </div>
        </section>
      ) : (
        <p style={{ fontSize: 13, color: PALETTE.faint, margin: "12px 0 0" }}>Waiting on a person who may approve.</p>
      )}
    </article>
  )
}

// ── a saved report, read in place ─────────────────────────────────────────

function ReportReader({ artefact }: { artefact: string }) {
  const [state, setState] = useState<{ markdown?: string; error?: string; bytes?: number }>({})
  useEffect(() => {
    fetch(`/api/research/reports/${encodeURIComponent(artefact)}`, { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        const b = (await r.json().catch(() => ({}))) as { markdown?: string; source?: { bytes?: number }; error?: string }
        setState(r.ok ? { markdown: b.markdown, bytes: b.source?.bytes } : { error: b.error ?? `HTTP ${r.status}` })
      })
      .catch((e) => setState({ error: String(e) }))
  }, [artefact])
  if (state.error) return <div style={{ fontSize: 13.5, color: "#ff8a80" }}>Could not open the report: {state.error}</div>
  if (state.markdown === undefined) return <div style={{ fontSize: 13.5, color: PALETTE.faint }}>Opening the report…</div>
  return (
    <div style={{ marginTop: 8, maxHeight: "70vh", overflow: "auto", background: PALETTE.panelAlt, border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 10, padding: "4px 16px" }}>
      <MarkdownDocument header={false} idPrefix={`report-${artefact.slice(0, 12)}-`} style={PROSE_VARS}>
        {state.markdown}
      </MarkdownDocument>
    </div>
  )
}

function ShelfActions({ item, onDone }: { item: ResearchItem; onDone: () => void }) {
  const [episode, setEpisode] = useState("")
  const [title, setTitle] = useState("")
  const [goal, setGoal] = useState("")
  const [busy, setBusy] = useState<"weave" | "mint" | null>(null)
  const [result, setResult] = useState<{ ok: boolean; text: string; href?: string } | null>(null)
  const artefact = item.artefact!

  const call = async (kind: "weave" | "mint") => {
    setBusy(kind)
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
      <div style={{ fontSize: 13, color: PALETTE.faint, marginBottom: 8 }}>Either copies the {item.visibility ?? "private"} folder into the episode.</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <input aria-label="Episode number" value={episode} onChange={(e) => setEpisode(e.target.value)} placeholder="Episode number, e.g. 560" inputMode="numeric" style={{ ...FIELD, width: 220, minHeight: 44 }} />
        <button type="button" disabled={busy !== null || !episode.trim()} onClick={() => call("weave")} style={quietButton}>
          {busy === "weave" ? "Linking…" : "Link to this episode"}
        </button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
        <input aria-label="New episode title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New episode title" style={{ ...FIELD, minHeight: 44 }} />
        <input aria-label="New episode goal" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Its goal (optional)" style={{ ...FIELD, minHeight: 44 }} />
        <div>
          <button type="button" disabled={busy !== null || !title.trim()} onClick={() => call("mint")} style={quietButton}>
            {busy === "mint" ? "Starting…" : "Start a new episode from it"}
          </button>
        </div>
      </div>
      {result && (
        <div role="status" style={{ fontSize: 14, marginTop: 8, color: result.ok ? PALETTE.accent : "#ff8a80" }}>
          {result.text}{" "}
          {result.href && <Link href={result.href} style={{ color: PALETTE.accent }}>Open it</Link>}
        </div>
      )}
    </div>
  )
}

/** Run again a request that was approved and whose run failed, through the connector's door, as you (jgwill/Miadi#884). */
function RerunButton({ refId, onChanged }: { refId: string; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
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
      <button type="button" onClick={run} disabled={busy} style={{ fontSize: 14, padding: "8px 14px", minHeight: 44, borderRadius: 10, cursor: "pointer", background: `${PALETTE.accent}22`, color: PALETTE.accent, border: `1px solid ${PALETTE.accent}` }}>
        {busy ? "Running it again…" : "Run it again"}
      </button>
      <span style={{ fontSize: 12.5, color: PALETTE.faint }}>Same approval and instructions; the ledger records that you ran it again.</span>
      {said ? <div role="status" style={{ fontSize: 13.5, color: said.ok ? PALETTE.accent : "#ff8a80" }}>{said.projection ? <RequestOutcome projection={said.projection} /> : said.text}</div> : null}
    </div>
  )
}

// ── a thread ─────────────────────────────────────────────────────────────

function TimelineItem({ item, last, mayWrite, known, onChanged }: { item: ResearchItem; last: boolean; mayWrite: boolean; known: Set<string>; onChanged: () => void }) {
  const [panel, setPanel] = useState<"report" | "episode" | null>(null)
  const s = STANDING[item.standing]
  const choiceWord: Record<string, string> = { approve_with_changes: "approved it with changes", request_revision: "sent it back", decline: "declined it", approve: "approved it" }
  return (
    <li id={anchor(item.ref)} style={{ listStyle: "none", display: "grid", gridTemplateColumns: "18px 1fr", gap: 10, scrollMarginTop: 80 }}>
      <div style={{ position: "relative" }} aria-hidden>
        <span style={{ position: "absolute", top: 6, left: 3, width: 12, height: 12, borderRadius: 999, background: s.color }} />
        {!last && <span style={{ position: "absolute", top: 22, bottom: -14, left: 8, width: 2, background: PALETTE.borderSubtle }} />}
      </div>
      <div style={{ paddingBottom: 16, minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <Badge kind={item.kind} />
          <Pill color={s.color}>{item.status}</Pill>
          {item.visibility && <Pill color={PALETTE.faint}>{item.visibility}</Pill>}
        </div>
        <div style={{ fontSize: 15, color: PALETTE.text, marginTop: 6, overflowWrap: "anywhere" }}>{item.title}</div>
        <div style={{ fontSize: 12.5, color: PALETTE.faint, marginTop: 3 }}>
          {[when(item.at), item.circle ? `${item.circle} circle` : "", item.by ? `by ${item.by}` : ""].filter(Boolean).join(" · ")}
        </div>
        {item.projection ? <RequestOutcome projection={item.projection} /> : null}
        {!item.projection && item.decision?.choice && (
          <div style={{ marginTop: 8, padding: "8px 12px", borderRadius: 10, background: PALETTE.cardAlt, border: `1px solid ${PALETTE.borderSubtle}`, fontSize: 14 }}>
            <span style={{ color: PALETTE.faint }}>{item.decision.by ?? "Someone"} {choiceWord[item.decision.choice] ?? item.decision.choice}{item.decision.at ? `, ${when(item.decision.at)}` : ""}</span>
            {item.decision.instructions && <div style={{ color: PALETTE.textStrong, whiteSpace: "pre-wrap", marginTop: 4 }}>“{item.decision.instructions}”</div>}
          </div>
        )}
        {!item.projection && item.decision?.failure && (
          <div style={{ marginTop: 8, fontSize: 13.5, color: "#ff8a80", overflowWrap: "anywhere" }}>Running it failed: {item.decision.failure}</div>
        )}
        {!item.projection && item.decision?.rerun_by && <div style={{ marginTop: 4, fontSize: 12.5, color: PALETTE.faint }}>Run again by {item.decision.rerun_by}</div>}
        {item.rerun && mayWrite && <RerunButton refId={item.ref} onChanged={onChanged} />}
        <RefRow refs={item.refs} known={known} limit={6} />
        {item.links.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 13, marginTop: 6 }}>
            {item.links.filter((l) => !item.refs.some((r) => l.label === r || l.href === r)).map((l) => (
              <a key={l.href} href={l.href} target={l.href.startsWith("/") ? undefined : "_blank"} rel="noreferrer" style={{ color: PALETTE.accent }}>{l.label}</a>
            ))}
          </div>
        )}
        {item.kind === "inquiry-artefact" && item.artefact && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {item.report && (
              <button type="button" aria-expanded={panel === "report"} onClick={() => setPanel(panel === "report" ? null : "report")} style={quietButton}>
                {panel === "report" ? "Close the report" : `Read the report${item.report.bytes ? ` · ${Math.round(item.report.bytes / 1024)} KB` : ""}`}
              </button>
            )}
            {mayWrite && (
              <button type="button" aria-expanded={panel === "episode"} onClick={() => setPanel(panel === "episode" ? null : "episode")} style={quietButton}>
                Link to an episode, or start one
              </button>
            )}
          </div>
        )}
        {panel === "report" && item.artefact && <ReportReader artefact={item.artefact} />}
        {panel === "episode" && <ShelfActions item={item} onDone={onChanged} />}
      </div>
    </li>
  )
}

type Filter = "all" | "waiting" | "open" | "done"

function ThreadCard({ thread, filter, mayWrite, known, onChanged }: { thread: ResearchThread; filter: Filter; mayWrite: boolean; known: Set<string>; onChanged: () => void }) {
  const items = filter === "all" ? thread.items : thread.items.filter((i) => i.standing === filter)
  if (!items.length) return null
  const count = (s: ResearchItem["standing"]) => thread.items.filter((i) => i.standing === s).length
  const reports = thread.items.filter((i) => i.kind === "inquiry-artefact").length
  return (
    <section style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 14, padding: "16px 16px 4px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
        <Pill color={PALETTE.faint}>{thread.visibility}</Pill>
        {count("waiting") > 0 && <Pill color={STANDING.waiting.color}>{count("waiting")} waiting</Pill>}
        {count("open") > 0 && <Pill color={STANDING.open.color}>{count("open")} open</Pill>}
        {reports > 0 && <Pill color="#64b5f6">{reports} saved report{reports === 1 ? "" : "s"}</Pill>}
        <Pill color={PALETTE.faint}>{thread.items.length} records</Pill>
      </div>
      <h2 style={{ fontSize: 18, lineHeight: 1.35, margin: "0 0 14px", color: PALETTE.text, fontWeight: 650 }}>{thread.title}</h2>
      <ul style={{ margin: 0, padding: 0 }}>
        {items.map((i, n) => (
          <TimelineItem key={i.ref} item={i} last={n === items.length - 1} mayWrite={mayWrite} known={known} onChanged={onChanged} />
        ))}
      </ul>
    </section>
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
    <details style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 14, padding: "12px 16px" }}>
      <summary style={{ cursor: "pointer", fontSize: 15, fontWeight: 700, color: PALETTE.text, minHeight: 32 }}>Save a report by hand</summary>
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
          <button type="button" disabled={busy || !title.trim() || !markdown.trim()} onClick={save} style={primaryButton(busy, !title.trim() || !markdown.trim())}>
            {busy ? "Saving…" : "Save on the shelf"}
          </button>
        </div>
        {result && (
          <div role="status" style={{ fontSize: 14, color: result.ok ? PALETTE.accent : "#ff8a80" }}>
            {result.text} {result.href && <a href={result.href} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>Open the issue</a>}
          </div>
        )}
      </div>
    </details>
  )
}

// ── the page ─────────────────────────────────────────────────────────────

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "waiting", label: "Waiting on someone" },
  { id: "open", label: "Open" },
  { id: "done", label: "Done" },
]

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

  const threads = reading?.threads ?? []
  const known = useMemo(() => new Set(threads.flatMap((t) => t.items.map((i) => i.ref))), [threads])
  const all = threads.flatMap((t) => t.items)
  const count = (f: Filter) => (f === "all" ? all.length : all.filter((i) => i.standing === f).length)
  const reports = all.filter((i) => i.kind === "inquiry-artefact").length

  return (
    <main style={PAGE_STYLE}>
      <div style={{ ...COLUMN_STYLE, maxWidth: 860, gap: 18 }}>
        <header>
          <h1 style={{ fontSize: 26, margin: "0 0 6px", fontWeight: 700 }}>My Research{reading ? ` · ${reading.person.name}` : ""}</h1>
          <p style={{ fontSize: 14, color: PALETTE.faint, margin: 0, lineHeight: 1.5 }}>
            What your agents delivered and asked for, and what you saved. Only you see it; a saved report says who else may: private, a circle, proposed to the community, or published.
          </p>
        </header>

        {state.denied && (
          <section style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 14, padding: 16 }}>
            My Research belongs to a person. <Link href="/me" style={{ color: PALETTE.accent }}>Sign in at /me</Link> with your Miadi person token.
          </section>
        )}
        {state.error && <section style={{ color: "#ff8a80" }}>Could not read /api/research: {state.error}</section>}
        {!reading && !state.denied && !state.error && (
          <section role="status" style={{ fontSize: 14, color: PALETTE.faint }}>Reading your research: the shelf, the connector&apos;s records and what awaits a decision…</section>
        )}

        {reading && (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <Stat value={reading.decisions.length} label={reading.may_approve ? "need your decision" : "waiting on an approver"} tone={reading.decisions.length ? PALETTE.accent : undefined} />
              <Stat value={count("waiting")} label="waiting on someone" />
              <Stat value={reports} label="saved reports" tone={reports ? "#64b5f6" : undefined} />
              <Stat value={threads.length} label="threads" />
            </div>

            <section aria-labelledby="decisions-title" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <h2 id="decisions-title" style={{ fontSize: 14, fontWeight: 800, letterSpacing: "0.07em", textTransform: "uppercase", color: PALETTE.faint, margin: "6px 0 0" }}>
                {reading.may_approve ? "Needs your decision" : "Yours, waiting on an approver"} · {reading.decisions.length}
              </h2>
              {reading.decisions.length ? (
                reading.decisions.map((d) => <DecisionCard key={d.ref} d={d} mayApprove={reading.may_approve} known={known} onDecided={() => setTimeout(load, 1500)} />)
              ) : (
                <div style={{ fontSize: 14, color: PALETTE.faint }}>Nothing awaits a decision.</div>
              )}
              <p style={{ fontSize: 12.5, color: PALETTE.faint, margin: 0 }}>
                Your decision is recorded with your name and runs the request once, as you. A pending inquiry or a handoff waiting for a circle is not listed here: neither needs an approval.
              </p>
            </section>

            <section aria-labelledby="threads-title" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 6 }}>
                <h2 id="threads-title" style={{ fontSize: 14, fontWeight: 800, letterSpacing: "0.07em", textTransform: "uppercase", color: PALETTE.faint, margin: 0 }}>Threads</h2>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }} role="group" aria-label="Filter records">
                  {FILTERS.map((f) => (
                    <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} style={{ fontSize: 13, padding: "6px 12px", minHeight: 40, borderRadius: 999, cursor: "pointer", background: filter === f.id ? `${PALETTE.accent}22` : "none", color: filter === f.id ? PALETTE.accent : PALETTE.text, border: `1px solid ${filter === f.id ? PALETTE.accent : PALETTE.border}` }}>
                      {f.label} · {count(f.id)}
                    </button>
                  ))}
                </div>
              </div>
              {threads.map((t) => <ThreadCard key={t.items[0].ref} thread={t} filter={filter} mayWrite={reading.may_approve} known={known} onChanged={() => setTimeout(load, 1500)} />)}
              {!threads.length && <div style={{ fontSize: 14, color: PALETTE.faint }}>Nothing yet. Reports your agents deliver, and inquiries they open, appear here.</div>}
            </section>

            <SaveReportCard inquiries={all.filter((i) => i.kind === "inquiry").map((i) => ({ ref: i.ref, title: i.title }))} onSaved={load} />

            {reading.unowned.length > 0 && (
              <details style={{ fontSize: 13.5, color: PALETTE.faint }}>
                <summary style={{ cursor: "pointer", minHeight: 32 }}>On the shelf with no owner recorded · {reading.unowned.length}</summary>
                <ul style={{ margin: "8px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
                  {reading.unowned.map((u) => (
                    <li key={u.ref}>
                      <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}>{u.title}</span>
                      {u.issue_url && <> · <a href={u.issue_url} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>issue</a></>}
                      {u.episodes.map((n) => <span key={n}> · <Link href={`/chronicle/${n}`} style={{ color: PALETTE.accent }}>{`miadi-chronicle://${n}`}</Link></span>)}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <div style={{ fontSize: 12, color: PALETTE.faint }}>
              read {when(reading.read_at)}
              {reading.notes.map((n) => ` · ${n}`)}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
