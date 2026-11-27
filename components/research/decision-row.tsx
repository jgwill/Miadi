"use client"

/**
 * One request awaiting a decision, as /research shows it, and the person's decision on it: approve, approve with
 * changes, send back or decline (POST /api/research/decisions/<record>, through the connector's approval door, as
 * them). `/reviews/<id>` draws the same row for the requests on a review, so both decide the same way. A mission's
 * capabilities and what a completion's commits changed are shown before the click (jgwill/Miadi#993).
 * Moved from app/research/page.tsx. jgwill/Miadi#879, jgwill/Miadi#961.
 */

import { useEffect, useRef, useState } from "react"
import { ArrowUpRight, Ban, BookOpen, Check, CircleCheck, CircleDashed, Compass, FilePlus2, GitCommitHorizontal, PencilLine, Send, Package, Terminal, TriangleAlert, Undo2, CircleMinus, UserRound, type LucideIcon } from "lucide-react"
import type { Decision, RequestProjection, CapabilityChip, ChangedView } from "@/lib/research"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { FAILED, glyph, Glyph, kindOf, when, dayOnly, dateOnly, short, shortIds, plural, smooth, spinner, RefRow, RichText, RequestOutcome, stageGlyph, UnfoldRow, confirmStyle, FIELD } from "./pieces"

type Choice = "approve" | "approve_with_changes" | "request_revision" | "decline"
const CHOICES: Array<{ id: Choice; label: string; icon: LucideIcon; hint: string; field?: string; required?: boolean; button: string }> = [
  { id: "approve", label: "Approve", icon: Check, hint: "", button: "Approve" },
  { id: "approve_with_changes", label: "With changes", icon: PencilLine, hint: "Your instructions are kept with the decision. The receipt shows what ran and what is still outstanding.", field: "Your changes", required: true, button: "Approve with my changes" },
  { id: "request_revision", label: "Send back", icon: Undo2, hint: "Nothing runs. Whoever asked gets your instructions and submits a revised request.", field: "What to revise", required: true, button: "Send back" },
  { id: "decline", label: "Decline", icon: Ban, hint: "Nothing runs. Your reason is kept with the decision.", field: "Reason (optional)", button: "Decline" },
]


/** A request's field as a person reads it: an agent's result as its parts, a long text whole on demand, an id short, a raw value as words. */
function DetailValue({ label, text }: { label: string; text: string }) {
  if (label === "result" && text.startsWith("{")) {
    try {
      const r = JSON.parse(text) as { summary?: string; outputs?: Array<{ ref?: string; label?: string; git_sha?: string }>; tests?: { command?: string; passed?: number; failed?: number; skipped?: number }; blockers?: string[] }
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {r.summary && <RichText text={r.summary} clamp={400} />}
          {r.tests && (
            <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>
              <span>{r.tests.passed ?? 0} passed</span>
              <span style={r.tests.failed ? { color: FAILED } : undefined}>{r.tests.failed ?? 0} failed</span>
              {r.tests.command ? <span>{r.tests.command}</span> : null}
            </div>
          )}
          {r.outputs?.map((o, i) => (
            <div key={`${o.ref}-${i}`} style={{ fontSize: 13 }}>{o.ref && /^https?:/.test(o.ref) ? <a href={o.ref} target="_blank" rel="noreferrer" title={o.ref} style={{ color: PALETTE.accent, display: "inline-flex", gap: 5, alignItems: "center" }}>{o.label ?? shortIds(o.ref)}{glyph(ArrowUpRight, PALETTE.accent, 13)}</a> : <span title={o.ref}>{o.label ?? shortIds(o.ref ?? "")}</span>}{o.git_sha ? <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}> {short(o.git_sha)}</span> : null}</div>
          ))}
          {r.blockers?.map((b, i) => <div key={i} style={{ display: "flex", gap: 6, alignItems: "flex-start", fontSize: 13 }}>{glyph(TriangleAlert, FAILED, 14)}{b}</div>)}
        </div>
      )
    } catch {
      /* cut at the ledger's limit: shown as the text it is */
    }
  }
  if (label === "steering" && text.startsWith("{")) {
    try {
      const g = JSON.parse(text) as { max_attempts?: number; expires_at?: string }
      const ended = g.expires_at && Date.parse(g.expires_at) <= Date.now()
      return (
        <span style={{ display: "inline-flex", alignItems: "flex-start", gap: 6, color: ended ? FAILED : PALETTE.textDim }}>
          {ended ? glyph(TriangleAlert, FAILED, 14) : glyph(Compass, PALETTE.textDim, 14)}
          {ended ? `This grant expired on ${dateOnly(g.expires_at)}. Approving starts the run, and no correction can be sent to it under this grant.` : `Up to ${plural(g.max_attempts ?? 0, "correction")} while it runs${g.expires_at ? `, until ${dateOnly(g.expires_at)}` : ""}.`}
        </span>
      )
    } catch {
      /* shown as the text it is */
    }
  }
  if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(text)) return <span style={{ fontFamily: FONT_MONO, fontSize: 12.5 }} title={text}>{short(text)}</span>
  if (/^[a-z]+(_[a-z]+)+$/.test(text)) return <span>{text.replace(/_/g, " ")}</span>
  return <RichText text={shortIds(text)} clamp={500} />
}

/**
 * A capability as the signature's outbound row: its kind's icon, the name in the accent because it is the
 * link, its relation and what a revision reaches beneath it, the arrow at the right edge (jgwill/Miadi#993).
 * It opens in a new tab, as the arrow says, so the words typed in this decision stay where they are. A
 * capability the registry holds no row for opens nothing: its row has no link and no arrow.
 */
export function CapabilityRow({ chip, how, note }: { chip: CapabilityChip; how?: Array<string | { strong: string }>; note?: string }) {
  const Kind = chip.kind === "cli" ? Terminal : chip.kind === "skill" ? BookOpen : Package
  const facts = how ?? [chip.relation.replace(/-/g, " ")]
  const said = [chip.kind, ...facts.map((f) => (typeof f === "string" ? f : f.strong)), ...(chip.in_registry ? [] : ["no row yet"]), ...(chip.dependents !== undefined ? [`${chip.dependents} ${chip.dependents === 1 ? "dependent" : "dependents"}`] : []), ...(note ? [note] : [])]
  const inner = (
    <>
      {glyph(Kind, PALETTE.textDim)}
      <span style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minWidth: 0, padding: "3px 0" }}>
        <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: chip.in_registry ? PALETTE.accent : PALETTE.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{chip.name}</span>
        <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>
          <span>{chip.kind}</span>
          {facts.map((f) => (typeof f === "string" ? <span key={f} style={{ color: PALETTE.textDim }}>{f}</span> : <span key={f.strong} style={{ color: PALETTE.text, fontWeight: 700 }}>{f.strong}</span>))}
          {!chip.in_registry && <span>no row yet</span>}
          {chip.dependents !== undefined && <span>{chip.dependents} {chip.dependents === 1 ? "dependent" : "dependents"}</span>}
        </span>
        {note ? <span title={note} style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{note}</span> : null}
      </span>
    </>
  )
  if (!chip.in_registry) return <div className={ROW_CLASS} title={chip.address} style={{ ...ROW, color: PALETTE.text }}>{inner}</div>
  return (
    <a href={chip.route} target="_blank" rel="noreferrer" className={`${ROW_CLASS} miadi-press`} title={chip.address} aria-label={`${chip.name}, ${said.join(", ")}: open its page in a new tab`} style={{ ...ROW, color: PALETTE.text, textDecoration: "none" }}>
      {inner}
      <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>{glyph(ArrowUpRight, PALETTE.accent)}</span>
    </a>
  )
}

const COMMIT_STATE = {
  read: { icon: CircleCheck, color: PALETTE.textDim, label: "Read" },
  "no capability row": { icon: CircleMinus, color: PALETTE.faint, label: "No capability row" },
  unread: { icon: TriangleAlert, color: FAILED, label: "Unread" },
} as const

function CapabilityList({ title, chips, how }: { title: string; chips: CapabilityChip[]; how: (c: CapabilityChip) => Array<string | { strong: string }> }) {
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: PALETTE.textDim, marginBottom: 6 }}>{title} ({chips.length})</div>
      {chips.length ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>{chips.map((c) => <CapabilityRow key={c.address} chip={c} how={how(c)} />)}</div>
      ) : (
        <div style={{ fontSize: 13, color: PALETTE.faint }}>None.</div>
      )}
    </div>
  )
}

/**
 * What approving does. An ending that files capability holdings in an episode says so on a line of its own, under the
 * plain sentence, with its icon: it is the one consequence here that cannot be taken back (jgwill/Miadi#993).
 */
function FilingEffect({ text }: { text: string }) {
  const at = text.indexOf("Approving also files")
  if (at < 0) return <p style={{ fontSize: 13, color: PALETTE.textDim, margin: "8px 0 0" }}>{text}</p>
  return (
    <>
      <p style={{ fontSize: 13, color: PALETTE.textDim, margin: "8px 0 0" }}>{text.slice(0, at).trim()}</p>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8, margin: "8px 0 0" }}>
        {glyph(FilePlus2, PALETTE.textDim)}
        <p style={{ fontSize: 14, lineHeight: 1.5, color: PALETTE.text, margin: 0, overflowWrap: "anywhere" }}>{text.slice(at)}</p>
      </div>
    </>
  )
}

/** What a mission reaches, or what a completion's commits changed against what the mission declared; shown before the person decides. */
function CapabilityBlocks({ d }: { d: Decision }) {
  if (d.capabilities?.length) {
    return (
      <section aria-label="Capabilities it reaches" style={{ marginTop: 14 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600, color: PALETTE.textDim, marginBottom: 6 }}>Capabilities it reaches ({d.capabilities.length})</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>{d.capabilities.map((c) => <CapabilityRow key={c.address} chip={c} />)}</div>
      </section>
    )
  }
  const c: ChangedView | undefined = d.changed
  if (!c) return null
  const unread = c.commits.filter((x) => x.state === "unread").length
  const notFiled = new Set(c.not_filed.map((x) => x.address))
  const summary = `${c.commits.length} ${c.commits.length === 1 ? "commit" : "commits"} named${unread ? `, ${unread} unread` : ", all read"}.`
  const partial = unread > 0 || Boolean(c.partial_reason)
  return (
    <section aria-label="What its commits changed" style={{ marginTop: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, color: PALETTE.textDim }}>{glyph(GitCommitHorizontal, PALETTE.textDim, 14)}What its commits changed</div>
      {partial ? (
        <div role="status" style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 13, color: FAILED, margin: "6px 0 8px" }}>
          {glyph(TriangleAlert, FAILED, 14)}
          <span>{summary} {c.partial_reason ?? "The lists leave out what an unread commit changed."}</span>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 13, color: PALETTE.textDim, margin: "6px 0 8px" }}>{glyph(CircleCheck, PALETTE.textDim, 14)}<span>{summary}</span></div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {c.commits.map((x) => {
          const st = COMMIT_STATE[x.state]
          return (
            <div key={x.commit} className={ROW_CLASS} style={{ ...ROW, fontFamily: FONT_MONO, fontSize: 12 }} title={x.ref}>
              <Glyph icon={st.icon} color={st.color} />
              <span style={{ flex: "1 1 auto", minWidth: 0 }}>
                <span style={{ display: "block", color: PALETTE.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.commit.replace(/@([0-9a-f]{7})[0-9a-f]*$/i, "@$1")}</span>
                <span style={{ display: "block", fontSize: 11.5, color: x.state === "unread" ? FAILED : PALETTE.faint, overflowWrap: "anywhere" }}>
                  {x.state === "read" ? `${x.capabilities.length} ${x.capabilities.length === 1 ? "capability" : "capabilities"} changed` : x.state === "unread" ? `unread: ${x.reason ?? "it could not be read"}` : `no capability row${x.reason ? `: ${x.reason}` : ""}`}
                </span>
              </span>
            </div>
          )
        })}
      </div>
      <CapabilityList title="Declared and changed" chips={c.declared_and_changed} how={(x) => [`declared ${x.relation.replace(/-/g, " ")}`, x.relation === "uses" ? "changed, filed as revises" : "changed"]} />
      <CapabilityList title="Declared and not changed" chips={c.declared_not_changed} how={(x) => [`declared ${x.relation.replace(/-/g, " ")}`, "unchanged", ...(notFiled.has(x.address) ? [{ strong: "not filed" }] : [])]} />
      <CapabilityList title="Changed and not declared" chips={c.changed_not_declared} how={() => ["changed by a commit"]} />
      {!c.episode && c.episode_note && <p style={{ fontSize: 13, color: PALETTE.faint, margin: "10px 0 0" }}>Nothing is filed in an episode: {c.episode_note}.</p>}
    </section>
  )
}

/** What starts an agent when approved, as against what records a note. These come first in the list. */
export const STARTS_WORK = new Set(["run_request", "work_proposal"])

export function DecisionRow({ d, focused, mayApprove, known, onGo, onDecided }: { d: Decision; focused: boolean; mayApprove: boolean; known: Set<string>; onGo: (ref: string) => void; onDecided: () => void }) {
  const [open, setOpen] = useState(focused)
  const row = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!focused) return
    setOpen(true)
    row.current?.scrollIntoView({ behavior: smooth(), block: "start" })
  }, [focused])
  const [choice, setChoice] = useState<Choice>("approve")
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; title: string; text?: string; projection?: RequestProjection } | null>(null)
  const c = CHOICES.find((x) => x.id === choice)!
  const k = kindOf(d.kind)
  const decided = result?.ok === true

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

  const title = shortIds(d.title)
  // What the row's title and chips already say is not repeated below them.
  const details = d.detail.filter((f) => f.text !== d.title && !d.title.startsWith(f.text.slice(0, 60)) && !d.refs.some((r) => r.endsWith(f.text)))
  return (
    <div ref={row} style={{ scrollMarginTop: 72, minWidth: 0 }}>
    <UnfoldRow
      open={open}
      onToggle={() => setOpen(!open)}
      label={`${k.label}, ${result?.projection ? result.projection.label : decided ? "decided" : "awaiting a decision"}, from ${d.by}, ${when(d.at)}: ${title}`}
      lead={result?.projection ? stageGlyph(result.projection.stage, 16) : decided ? glyph(CircleCheck, PALETTE.textDim) : glyph(CircleDashed, PALETTE.faint)}
      oneLine
      title={title}
      facts={<>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, flex: "0 1 auto", minWidth: 22, color: STARTS_WORK.has(d.kind) ? PALETTE.accent : PALETTE.textDim }}>{glyph(k.icon, STARTS_WORK.has(d.kind) ? PALETTE.accent : PALETTE.textDim, 13)}<span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{k.label}</span></span>
        <span style={{ flex: "0 0 auto", maxWidth: "65%", overflow: "hidden", textOverflow: "ellipsis" }}>{d.by}</span>
        <span style={{ flex: "0 0 auto" }}>{dayOnly(d.at)}</span>
      </>}
    >
      <p style={{ display: "flex", alignItems: "flex-start", gap: 7, fontSize: 13, color: PALETTE.textDim, margin: "10px 0 0", overflowWrap: "anywhere" }}>{glyph(UserRound, PALETTE.textDim, 14)}<span>Asked by {d.by}, {when(d.at)}</span></p>
      {d.summary && (
        <section style={{ marginTop: 12 }}>
          <RichText text={d.summary} />
        </section>
      )}
      {d.intention && (
        <blockquote style={{ margin: "12px 0 0", padding: "4px 12px", borderLeft: `2px solid ${PALETTE.border}`, color: PALETTE.textDim, fontSize: 14, fontStyle: "italic" }}>{d.intention}</blockquote>
      )}
      {details.length > 0 && (
        <dl style={{ margin: "12px 0 0", display: "flex", flexDirection: "column", gap: 8, fontSize: 13.5 }}>
          {details.map((f) => (
            <div key={f.label} style={{ minWidth: 0 }}>
              <dt style={{ color: PALETTE.faint, fontSize: 12 }}>{f.label}</dt>
              <dd style={{ margin: 0, color: PALETTE.textDim, overflowWrap: "anywhere" }}><DetailValue label={f.label} text={f.text} /></dd>
            </div>
          ))}
        </dl>
      )}
      <RefRow refs={d.refs} known={known} onGo={onGo} />
      <CapabilityBlocks d={d} />

      {result ? (
        <div role="status" style={{ marginTop: 14, padding: "10px 12px", borderRadius: 10, border: `1px solid ${result.ok ? PALETTE.accent : FAILED}` }}>
          {result.projection ? <RequestOutcome projection={result.projection} /> : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, color: result.ok ? PALETTE.accent : FAILED }}>{glyph(result.ok ? CircleCheck : TriangleAlert, result.ok ? PALETTE.accent : FAILED, 15)}{result.title}</div>
              {result.text ? <div style={{ fontSize: 14, color: PALETTE.textDim, marginTop: 2 }}>{result.text}</div> : null}
            </>
          )}
        </div>
      ) : mayApprove ? (
        <section style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${PALETTE.borderSubtle}` }} aria-label="Your decision">
          <div role="radiogroup" aria-label="Your decision" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {CHOICES.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                className="miadi-press"
                aria-checked={choice === x.id}
                aria-label={x.label}
                onClick={() => setChoice(x.id)}
                style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13.5, padding: "6px 11px", minHeight: 38, borderRadius: 10, color: choice === x.id ? PALETTE.accent : PALETTE.textDim, border: `1px solid ${choice === x.id ? PALETTE.accent : PALETTE.borderMid}` }}
              >
                <Glyph icon={x.icon} color={choice === x.id ? PALETTE.accent : PALETTE.textDim} size={15} />
                {x.label}
              </button>
            ))}
          </div>
          <FilingEffect text={c.hint || d.effect} />
          {c.field && (
            <label style={{ display: "block", fontSize: 13, color: PALETTE.faint, marginTop: 10 }}>
              {c.field}
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} style={{ ...FIELD, marginTop: 4 }} placeholder={choice === "decline" ? "" : "Write it as you would to the person doing the work."} />
            </label>
          )}
          <div style={{ marginTop: 10 }}>
            <button type="button" className="miadi-press miadi-filled" disabled={busy || (c.required === true && !text.trim())} onClick={decide} aria-label={c.button} style={confirmStyle(busy, c.required === true && !text.trim())}>
              {busy ? spinner(16) : <Glyph icon={c.icon} color={c.required === true && !text.trim() ? PALETTE.faint : "#151515"} />}
              {busy ? "Recording…" : c.button}
            </button>
          </div>
        </section>
      ) : (
        <p style={{ fontSize: 13, color: PALETTE.faint, margin: "12px 0 0" }}>Waiting on a person who may approve. {d.effect}</p>
      )}
      <a className="miadi-press" href={d.approval_url} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 10, minHeight: 34, padding: "0 8px", borderRadius: 8, fontSize: 12.5, color: PALETTE.accent, textDecoration: "none" }}>Its approval page {glyph(ArrowUpRight, PALETTE.accent, 14)}</a>
    </UnfoldRow>
    </div>
  )
}
