"use client"

/**
 * /reviews/<id> — one review as the factory holds it. Under its title, where it stands. The requests that wait for a
 * decision come first, decided with the same row and the same decide() as /research, and a row stays with its outcome
 * once decided. Then the versions with the text of the chosen one and what changed from the one before, asking, the
 * transcript, kind and speakers, the episodes and circles that hold it, every connector record that names it with who
 * asked and who decided, and the capabilities named on it.
 * This is the first part of jgwill/Miadi#961's chain shown to a signed-in person.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight, Ban, BookOpen, Captions, Check, Circle, CircleCheck, CircleDashed, CircleMinus, CircleX, Copy, FileDiff, FileText, History, Maximize2, MessagesSquare, Minimize2, Orbit, Package, RotateCcw, Scale, Send, Tag, TriangleAlert, Undo2, UserRound, Video, Waves, Workflow, type LucideIcon } from "lucide-react"
import type { Decision, ReviewDetail, ReviewRecord } from "@/lib/factory-reviews-view"
import { PALETTE, FONT_MONO, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { readableMarkdown } from "@/lib/research-digest"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { anchor, FAILED, glyph, Glyph, IconAction, kindOf, plural, shortIds, smooth, spinner, WordAction, when } from "@/components/research/pieces"
import { CapabilityRow, DecisionRow } from "@/components/research/decision-row"
import { ReviewAsks } from "./review-asks"
import { day, Denied, FACTS, LINK, MUTED, Section, TranscriptMark } from "./shared"

const LIVE = "#6cc28a"
/** A text longer than this opens clipped, with a button that shows all of it. */
const LONG = 2400
/** So do changes of more lines than this. */
const LONG_DIFF = 30

/** A record's state as one glyph: a wait, a person's refusal or return, a failure, an approval, or a thing recorded. */
function recordGlyph(r: ReviewRecord): { icon: LucideIcon; color: string } {
  // A person's refusal or return is read before the wait: a request sent back waits on whoever asked, not on a decision.
  if (r.decision === "decline" || r.decision === "superseded") return { icon: Ban, color: PALETTE.faint }
  if (r.decision === "request_revision") return { icon: Undo2, color: PALETTE.textDim }
  if (r.standing === "waiting") return { icon: CircleDashed, color: PALETTE.faint }
  if (r.standing === "stopped") return { icon: CircleX, color: FAILED }
  if (r.standing === "done") return { icon: CircleCheck, color: PALETTE.textDim }
  // Approved and still open is not running: nothing here reads whether an agent is live.
  return r.decision ? { icon: Check, color: PALETTE.textDim } : { icon: Circle, color: PALETTE.textDim }
}

const dot = (words: Array<string | null | undefined | false>) => words.filter(Boolean).join(" · ")
const CLIP: React.CSSProperties = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }
/** Facts that stay on one line: the long one is cut, so no line starts with a dot. */
const ONE_LINE: React.CSSProperties = { ...FACTS, flexWrap: "nowrap", overflow: "hidden", whiteSpace: "nowrap" }

function Head({ detail }: { detail: ReviewDetail }) {
  const { review, transcript, holders } = detail
  const [copied, setCopied] = useState<boolean | null>(null)
  const address = `miadi-review://${review.id}`
  const copy = async () => {
    // Said only when it happened.
    const done = await (navigator.clipboard?.writeText(address).then(() => true, () => false) ?? Promise.resolve(false))
    setCopied(done)
    setTimeout(() => setCopied(null), 1800)
  }
  return (
    <header style={{ minWidth: 0 }}>
      <h1 style={{ fontSize: 22, lineHeight: 1.3, margin: "0 0 6px", fontWeight: 700, overflowWrap: "anywhere" }}>{review.title}</h1>
      <div className="miadi-facts" style={ONE_LINE}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: PALETTE.textDim, flex: "0 0 auto" }}>{review.latest_version ? `latest v${review.latest_version}` : <>{glyph(CircleMinus, PALETTE.faint, 12)}no version yet</>}</span>
        <span style={{ flex: "0 0 auto" }}>{day(review.created_at)}</span>
        <span style={{ flex: "0 0 auto" }} title={address}>{review.id.slice(0, 8)}</span>
        {review.channel && <span style={CLIP} title={review.channel}>{review.channel}</span>}
      </div>
      <div style={{ ...FACTS, columnGap: 14, minHeight: 34, marginTop: 2 }}>
        <TranscriptMark state={transcript.state} />
        {review.diver && <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: PALETTE.textDim }}>{glyph(Waves, PALETTE.textDim, 14)}Deep Diver v{review.diver.version}</span>}
        {holders.length ? (
          <span style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", columnGap: 8 }}>
            {glyph(BookOpen, PALETTE.textDim, 14)}
            {holders.map((h) => <Link key={h.episode} href={`/chronicle/${h.number ?? encodeURIComponent(h.episode)}`} className="miadi-press" title={h.episode} style={LINK}>{h.number !== undefined ? `miadi-chronicle://${h.number}` : h.episode}</Link>)}
          </span>
        ) : (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>{glyph(CircleMinus, PALETTE.faint, 14)}no episode holds it</span>
        )}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 4 }}>
        {review.video_url && <IconAction icon={Video} label="Watch the video" href={review.video_url} />}
        <IconAction icon={ArrowUpRight} label="Open its public page on the review service" href={review.service_url} />
        <IconAction icon={copied === null ? Copy : copied ? Check : TriangleAlert} label={copied === null ? `Copy ${address}` : copied ? "Copied" : `Could not copy ${address}`} onClick={copy} />
      </div>
    </header>
  )
}

/** The text without its opening title, which the page already shows above. */
function withoutTitle(markdown: string, title: string): string {
  const plain = (s: string) => s.replace(/[*_`#]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
  const lines = markdown.split("\n")
  const first = lines.findIndex((l) => l.trim() !== "")
  if (first >= 0 && /^#\s/.test(lines[first]) && plain(lines[first]) === plain(title)) lines.splice(first, 1)
  return lines.join("\n")
}

function Versions({ detail, onVersion, busy }: { detail: ReviewDetail; onVersion: (v: number) => void; busy: boolean }) {
  const { versions, shown, changes, review } = detail
  const [view, setView] = useState<"text" | "changes">("text")
  const [all, setAll] = useState(false)
  useEffect(() => {
    setAll(false)
  }, [shown?.version, view])
  useEffect(() => {
    if (!changes) setView("text")
  }, [changes])
  const markdown = shown?.markdown ?? ""
  const lines = changes?.hunks.reduce((n, h) => n + h.length, 0) ?? 0
  const long = view === "changes" ? lines > LONG_DIFF : markdown.length > LONG
  const clip: React.CSSProperties = long && !all ? { maxHeight: 520, overflowY: "hidden" } : {}
  return (
    <Section id="text" icon={History} title="Versions" count={versions.length}>
      {!shown ? (
        <None>This review holds no version yet.</None>
      ) : (
        <>
          <ul aria-label="Versions, newest first" aria-busy={busy} style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
            {versions.map((v) => {
              const on = v.version === shown.version
              return (
                <li key={v.version} style={{ listStyle: "none" }}>
                  {/* Never disabled while reading: a disabled button drops the focus that pressed it. */}
                  <button type="button" className="miadi-press" aria-pressed={on} aria-label={`Version ${v.version}, ${v.model ?? "no model recorded"}, ${day(v.created_at)}${on ? ", shown" : ": show it"}`} onClick={() => !busy && onVersion(v.version)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 40, padding: "4px 10px", textAlign: "left", borderRadius: 10, border: `1px solid ${on ? PALETTE.accent : PALETTE.borderMid}`, boxSizing: "border-box" }}>
                    <Glyph icon={FileText} color={on ? PALETTE.accent : PALETTE.textDim} size={15} />
                    <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: on ? PALETTE.accent : PALETTE.text, flex: "0 0 auto" }}>v{v.version}</span>
                    <span className="miadi-facts" style={{ ...ONE_LINE, flex: "1 1 auto", color: PALETTE.textDim }}>
                      <span style={CLIP} title={v.model ?? undefined}>{v.model ?? "no model recorded"}</span>
                      <span style={{ flex: "0 0 auto" }}>{when(v.created_at)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div role="group" aria-label="What is shown" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 10 }}>
            <WordAction icon={FileText} pressed={view === "text"} onClick={() => setView("text")}>Text of v{shown.version}</WordAction>
            {changes && <WordAction icon={FileDiff} pressed={view === "changes"} onClick={() => setView("changes")}>Changes from v{changes.from}</WordAction>}
            {busy && <span role="status" style={{ display: "inline-flex", alignItems: "center", gap: 6, ...MUTED }}>{spinner(15)}Reading…</span>}
          </div>
          <div style={{ position: "relative", marginTop: 10, minWidth: 0, ...clip }}>
            {view === "changes" && changes ? (
              <div>
                <div className="miadi-facts" style={FACTS}>
                  <span style={{ color: changes.added ? LIVE : PALETTE.faint }}>{plural(changes.added, "line")} added</span>
                  <span style={{ color: changes.removed ? FAILED : PALETTE.faint }}>{plural(changes.removed, "line")} removed</span>
                </div>
                {changes.hunks.length === 0 && <p style={{ ...MUTED, marginTop: 6 }}>The text is the same as version {changes.from}.</p>}
                {changes.hunks.map((hunk, i) => (
                  <div key={i} style={{ marginTop: 8, background: PALETTE.panelAlt, border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 10, padding: "6px 0", fontFamily: FONT_MONO, fontSize: 12.5, lineHeight: 1.55, minWidth: 0 }}>
                    {hunk.map((l, j) => (
                      <div key={j} style={{ display: "flex", gap: 8, padding: "0 10px", color: l.op === "+" ? LIVE : l.op === "-" ? FAILED : PALETTE.faint, background: l.op === "+" ? "rgba(108,194,138,0.08)" : l.op === "-" ? "rgba(255,123,114,0.08)" : undefined }}>
                        <span aria-label={l.op === "+" ? "added" : l.op === "-" ? "removed" : undefined} style={{ flex: "0 0 1ch" }}>{l.op}</span>
                        <span style={{ flex: "1 1 auto", minWidth: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", textDecoration: l.op === "-" ? "line-through" : undefined }}>{l.text || " "}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ background: PALETTE.panelAlt, border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 10, padding: "12px 14px", overflowX: "auto" }}>
                <MarkdownDocument header={false} idPrefix={`review-v${shown.version}-`} style={PROSE_VARS}>
                  {withoutTitle(readableMarkdown(markdown).markdown, review.title)}
                </MarkdownDocument>
              </div>
            )}
            {long && !all && <div aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 70, background: `linear-gradient(transparent, ${PALETTE.panel})` }} />}
          </div>
          {long && (
            <div style={{ marginTop: 8 }}>
              <WordAction icon={all ? Minimize2 : Maximize2} onClick={() => setAll(!all)}>{all ? "Show less" : "Show all of it"}</WordAction>
            </div>
          )}
        </>
      )}
    </Section>
  )
}

function Transcript({ detail }: { detail: ReviewDetail }) {
  const t = detail.transcript
  const lines = [
    dot([t.method?.replace(/_/g, " "), t.language]),
    t.covers ? `covers ${t.covers}` : "",
    dot([t.chars !== undefined && `${t.chars.toLocaleString("en-US")} characters`, t.sha256 && `sha256 ${t.sha256.slice(0, 12)}`]),
  ].filter(Boolean)
  return (
    <Section id="transcript" icon={Captions} title="Transcript">
      <div style={FACTS}><TranscriptMark state={t.state} /></div>
      {lines.map((line) => <div key={line} style={{ ...FACTS, marginTop: 3 }}>{line}</div>)}
      {t.reason && <p style={{ ...MUTED, marginTop: 6, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{t.reason}</p>}
      {t.next_attempt_at && <p style={{ ...MUTED, marginTop: 4 }}>Next attempt {when(t.next_attempt_at)}.</p>}
      <div style={{ display: "flex", flexWrap: "wrap", columnGap: 16, marginTop: 6, fontSize: 13.5 }}>
        {t.text_url && <a href={t.text_url} target="_blank" rel="noreferrer" className="miadi-press" style={LINK}>Read the words {glyph(ArrowUpRight, PALETTE.accent, 14)}</a>}
        <a href={t.status_url} target="_blank" rel="noreferrer" className="miadi-press" style={LINK}>Where it stands on the connector {glyph(ArrowUpRight, PALETTE.accent, 14)}</a>
      </div>
    </Section>
  )
}

function Fact({ icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, color: PALETTE.textDim, minWidth: 0 }}>
      <span title={label} style={{ display: "inline-flex", paddingTop: 2 }}>{glyph(icon, PALETTE.textDim, 15)}</span>
      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{label}</span>
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{children}</span>
    </div>
  )
}

function KindAndSpeakers({ detail }: { detail: ReviewDetail }) {
  const r = detail.review
  return (
    <Section id="kind" icon={Tag} title="Kind and speakers">
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <Fact icon={Tag} label="Kind">
          {r.kind ?? "none set"}
          {!r.kind && r.kind_suggestion ? `, ${r.kind_suggestion.kind} suggested${r.kind_suggestion.by ? ` by ${r.kind_suggestion.by}` : ""}${r.kind_suggestion.confidence !== null ? ` at ${r.kind_suggestion.confidence}` : ""}` : ""}
        </Fact>
        {r.workflow && (r.workflow.kind || r.workflow.status) && (
          <Fact icon={Workflow} label="Workflow">{[r.workflow.kind, r.workflow.version ? `v${r.workflow.version}` : null, r.workflow.by, r.workflow.status].filter(Boolean).join(", ")}</Fact>
        )}
        <Fact icon={Waves} label="Deep Diver">{r.diver ? `version ${r.diver.version} ready${r.diver.by ? `, marked by ${r.diver.by}` : ""}${r.diver.at ? ` on ${day(r.diver.at)}` : ""}` : "not marked ready"}</Fact>
        <Fact icon={UserRound} label="Speakers">
          {r.speakers.length ? r.speakers.map((s) => (s.name ? `${s.name} (${s.label})` : `${s.label}, not named`)).join("; ") : detail.transcript.state === "stored" ? "the transcript labels none" : "none, without a transcript"}
        </Fact>
      </div>
    </Section>
  )
}

/** An episode or a circle that holds the review, as an outbound row. */
function HoldingRow({ href, title, icon, name, facts }: { href: string; title: string; icon: LucideIcon; name: string; facts: Array<string | undefined> }) {
  return (
    <li style={{ listStyle: "none", minWidth: 0 }}>
      <Link href={href} className={`${ROW_CLASS} miadi-press`} title={title} style={{ ...ROW, color: PALETTE.text, textDecoration: "none" }}>
        {glyph(icon, PALETTE.textDim)}
        <span style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minWidth: 0, padding: "3px 0" }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: PALETTE.accent, overflowWrap: "anywhere" }}>{name}</span>
          <span style={{ ...CLIP, fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>{dot(facts)}</span>
        </span>
        <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>{glyph(ArrowUpRight, PALETTE.accent)}</span>
      </Link>
    </li>
  )
}

function None({ children }: { children: React.ReactNode }) {
  return <p style={{ ...MUTED, display: "flex", gap: 8, alignItems: "flex-start" }}><span style={{ display: "inline-flex", paddingTop: 3 }}>{glyph(CircleMinus, PALETTE.faint, 14)}</span><span>{children}</span></p>
}

function Holding({ detail }: { detail: ReviewDetail }) {
  const { holders, circles } = detail
  return (
    <Section id="episodes" icon={BookOpen} title="Episodes and circles" count={`${plural(holders.length, "episode")}, ${plural(circles.length, "circle")}`}>
      {holders.length === 0 && <None>No episode you may see holds this review.</None>}
      <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        {holders.map((h) => (
          <HoldingRow key={`${h.episode}-${h.version}`} href={`/chronicle/${h.number ?? encodeURIComponent(h.episode)}`} title={h.episode} icon={BookOpen} name={h.number !== undefined ? `miadi-chronicle://${h.number}` : h.episode} facts={[h.version !== undefined ? `holds v${h.version}` : undefined, h.relation, h.episode.replace(/^\d{4}-\d{2}-\d{2}-episode-\d+-?/, "").replace(/-/g, " ")]} />
        ))}
        {circles.map((c) => (
          <HoldingRow key={c.ceremony} href={`/ceremony/${encodeURIComponent(c.ceremony)}`} title={c.intention ? `${c.intention} (miadi-ceremony://${c.ceremony})` : `miadi-ceremony://${c.ceremony}`} icon={Orbit} name={c.circle_name ?? "Talking circle"} facts={[day(c.at), `ceremony ${c.ceremony.slice(0, 8)}`, c.intention]} />
        ))}
      </ul>
      {holders.length > 0 && circles.length === 0 && <div style={{ marginTop: 8 }}><None>No circle you sit in holds a ceremony about it.</None></div>}
    </Section>
  )
}

function Records({ detail }: { detail: ReviewDetail }) {
  return (
    <Section id="records" icon={MessagesSquare} title="Who asked, who decided" count={detail.records.length}>
      {detail.records.length === 0 && <None>No connector record you may read names this review.</None>}
      <ol style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        {detail.records.map((r) => {
          const k = kindOf(r.kind)
          const s = recordGlyph(r)
          return (
            <li key={r.ref} id={anchor(r.ref)} className={ROW_CLASS} style={{ ...ROW, listStyle: "none", alignItems: "flex-start", scrollMarginTop: 72 }}>
              <span title={r.status} style={{ display: "inline-flex", paddingTop: 5 }}>{glyph(s.icon, s.color)}</span>
              <div style={{ flex: "1 1 auto", minWidth: 0, padding: "3px 0 5px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: PALETTE.textDim }}>{glyph(k.icon, PALETTE.textDim, 13)}{k.label}</div>
                <div title={r.title} style={{ display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13.5, lineHeight: 1.4, color: PALETTE.text, overflowWrap: "anywhere" }}>{shortIds(r.title)}</div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, marginTop: 2, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
                  asked by {r.asked_by}{r.asked_through ? ` through ${r.asked_through}` : ""} <span style={{ color: PALETTE.faint, whiteSpace: "nowrap" }}>{when(r.at)}</span>
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: r.standing === "stopped" && r.decision !== "decline" ? FAILED : PALETTE.text, overflowWrap: "anywhere" }}>{r.status}</div>
                {r.decided_by && (
                  <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
                    decided by {r.decided_by} {r.decided_at && <span style={{ color: PALETTE.faint, whiteSpace: "nowrap" }}>{when(r.decided_at)}</span>}
                  </div>
                )}
                {r.instructions && <blockquote style={{ margin: "4px 0 0", padding: "2px 10px", borderLeft: `2px solid ${PALETTE.border}`, fontSize: 13, color: PALETTE.textDim, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.instructions}</blockquote>}
              </div>
              <IconAction icon={ArrowUpRight} label={`Open the record ${r.ref} on the connector, which asks for your person token`} href={r.href} />
            </li>
          )
        })}
      </ol>
      {detail.records.length > 0 && <p style={{ ...MUTED, marginTop: 8 }}>An arrow opens the whole record on the connector, which asks for your person token.</p>}
    </Section>
  )
}

/** A record or a session as the card names it: its kind and the start of its id. */
function namer(ref: string): string {
  const [kind, id = ""] = ref.split(":")
  return `${kind === "session" ? "session" : kindOf(kind).label.toLowerCase()} ${id.slice(0, 8)}`
}

function Capabilities({ detail }: { detail: ReviewDetail }) {
  const c = detail.capabilities
  const unnamed = c.source_intents_with_session === 0
  const sessions =
    c.source_intents === 0
      ? "No source is registered for this review yet, so no capability comes from a session."
      : unnamed
        ? `${c.source_intents === 1 ? "Its registered source names no session" : `None of its ${c.source_intents} registered sources names a session`} yet, so no capability comes from a session. Most sources carry none today.`
        : detail.may.decide
          ? c.sessions.map((s) => `Session ${s.session.slice(0, 8)}: ${s.recorded ? `${s.capabilities} ${s.capabilities === 1 ? "capability" : "capabilities"} in its record` : "no inventory record on this host"}.`).join(" ")
          : `Its sources name ${plural(c.sessions.length, "session")}. What a session's record names is shown to the write tier.`
  return (
    <Section id="capabilities" icon={Package} title="Capabilities" count={c.items.length}>
      {c.items.length === 0 && <None>No decision on this review names a capability{unnamed ? "" : ", and neither does a session its sources name"}.</None>}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {c.items.map((item) => (
          <CapabilityRow key={item.address} chip={item} how={[...new Set(item.named_by.map((n) => n.how))]} note={`named by ${[...new Set(item.named_by.map((n) => namer(n.ref)))].join(", ")}`} />
        ))}
      </div>
      <p role="note" style={{ ...MUTED, marginTop: 8 }}>{sessions}</p>
    </Section>
  )
}

export function ReviewView({ id }: { id: string }) {
  const [state, setState] = useState<{ detail?: ReviewDetail; denied?: string; error?: string; missing?: boolean; busy: boolean }>({ busy: true })
  const [version, setVersion] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  // The request an address asked for (`#decisions`) opens once, on arrival; a later reading moves nobody.
  const [wantsDecisions, setWantsDecisions] = useState(false)
  const [first, setFirst] = useState<string | null>(null)
  // Requests decided on this visit stay on the page with their outcome, though they no longer wait.
  const [decided, setDecided] = useState<ReadonlyMap<string, Decision>>(new Map())
  const turn = useRef(0)

  useEffect(() => {
    const v = Number(new URLSearchParams(window.location.search).get("v"))
    if (Number.isInteger(v) && v >= 1) setVersion(v)
    setWantsDecisions(window.location.hash === "#decisions")
    setReady(true)
  }, [])

  const load = useCallback(async () => {
    const mine = ++turn.current
    setState((s) => ({ ...s, busy: true, error: undefined }))
    const answer = await readApi<ReviewDetail & { error?: string }>(`/api/reviews/${encodeURIComponent(id)}${version ? `?v=${version}` : ""}`)
    if (mine !== turn.current) return
    if (answer.denied) setState({ busy: false, denied: answer.status === 403 ? "Reading reviews here needs the read tier." : "Sign in at /me with your Miadi person token to read this review here." })
    else if (answer.status === 404) setState({ busy: false, missing: true })
    else if (answer.error || !answer.body?.review) setState((s) => ({ ...s, busy: false, error: answer.error ?? `HTTP ${answer.status}` }))
    else setState({ busy: false, detail: answer.body })
  }, [id, version])
  useEffect(() => {
    if (ready) void load()
  }, [ready, load])

  const detail = state.detail
  // An address that names a part of the page lands on it once the review is read.
  const landed = useRef(false)
  useEffect(() => {
    if (!detail || landed.current) return
    landed.current = true
    const hash = window.location.hash.slice(1)
    if (wantsDecisions) setFirst(detail.decisions[0]?.ref ?? null)
    else if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: smooth(), block: "start" })
  }, [detail, wantsDecisions])

  const chooseVersion = (v: number) => {
    setVersion(v)
    const latest = detail?.review.latest_version
    window.history.replaceState(null, "", v === latest ? window.location.pathname : `?v=${v}`)
  }
  const known = useMemo(() => new Set(detail?.records.map((r) => r.ref) ?? []), [detail])
  const goTo = (ref: string) => document.getElementById(anchor(ref))?.scrollIntoView({ behavior: smooth(), block: "start" })
  const later = () => setTimeout(load, 1500)
  const decisions = useMemo(
    () => [...decided.values(), ...(detail?.decisions ?? []).filter((d) => !decided.has(d.ref))].sort((a, b) => a.at.localeCompare(b.at)),
    [decided, detail],
  )
  const waiting = detail?.decisions.filter((d) => !decided.has(d.ref)).length ?? 0

  return (
    <main style={PAGE_STYLE}>
      <div style={{ ...COLUMN_STYLE, gap: 12 }}>
        <div>
          <Link href="/reviews" className="miadi-press" style={{ ...LINK, fontSize: 13.5 }}>{glyph(ArrowLeft, PALETTE.accent, 15)}All reviews</Link>
        </div>
        {state.denied && (
          <Denied why={state.denied} />
        )}
        {state.missing && <None>The review service holds no review {id.slice(0, 8)}.</None>}
        {state.error && (
          <section role="alert" style={{ display: "flex", alignItems: "flex-start", gap: 8, color: FAILED, overflowWrap: "anywhere" }}>
            {glyph(TriangleAlert, FAILED)}
            <span style={{ flex: "1 1 auto", minWidth: 0 }}>Could not read this review: {state.error}</span>
            <IconAction icon={RotateCcw} label="Read it again" onClick={() => void load()} />
          </section>
        )}
        {state.busy && !detail && !state.denied && <section role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: PALETTE.faint }}>{spinner(16)}Reading the review and what the factory holds about it…</section>}
        {detail && (
          <>
            <Head detail={detail} />
            {detail.notes.map((n) => <p key={n} style={{ ...MUTED, display: "flex", gap: 8, alignItems: "flex-start", overflowWrap: "anywhere" }}>{glyph(TriangleAlert, PALETTE.faint, 14)}{n}</p>)}
            {decisions.length > 0 && (
              <Section id="decisions" icon={Scale} title={!waiting ? "Decided on this visit" : detail.may.decide ? "Waiting for a decision" : "Your requests waiting for a decision"} count={waiting || decisions.length} tension={waiting > 0}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {decisions.map((d) => (
                    <DecisionRow key={`${d.ref}-${d.version}`} d={d} focused={d.ref === first} mayApprove={detail.may.decide} known={known} onGo={goTo} onDecided={() => { setDecided((all) => new Map(all).set(d.ref, d)); later() }} />
                  ))}
                </div>
              </Section>
            )}
            <Versions detail={detail} onVersion={chooseVersion} busy={state.busy} />
            <Section id="ask" icon={Send} title="Ask">
              <ReviewAsks detail={detail} onAsked={later} />
            </Section>
            <Transcript detail={detail} />
            <KindAndSpeakers detail={detail} />
            <Holding detail={detail} />
            <Records detail={detail} />
            <Capabilities detail={detail} />
          </>
        )}
      </div>
    </main>
  )
}
