"use client"

/**
 * Asking from a review's page. Each act is one connector tool, called as the signed-in person
 * (POST /api/reviews/<id>/requests): a new version, a version written by hand, the transcript, ready for Deep Diver,
 * a link to an episode. Each unfolds what it will do before it runs. All but the transcript wait for a write-tier
 * person's decision, taken on the same page. Deleting a review is not offered. jgwill/Miadi#961.
 */

import { useRef, useState } from "react"
import type React from "react"
import { Captions, CircleCheck, CircleDashed, CircleMinus, CirclePause, CircleX, Clock, FilePlus2, FileUp, Info, Link2, LoaderCircle, Lock, ShieldCheck, TriangleAlert, UserRound, Waves, type LucideIcon } from "lucide-react"
import type { ReviewAsk, ReviewDetail } from "@/lib/factory-reviews-view"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { ConfirmUnfold, FAILED, FIELD, Glyph, glyph, shortIds, when } from "@/components/research/pieces"
import { MUTED } from "./shared"

const ASKS: Array<{ id: ReviewAsk; label: string; icon: LucideIcon; verb: string }> = [
  { id: "new_version", label: "New version", icon: FilePlus2, verb: "Ask for a new version" },
  { id: "import_markdown", label: "Import a version", icon: FileUp, verb: "Ask to import" },
  { id: "transcript", label: "Get the transcript", icon: Captions, verb: "Get the transcript" },
  { id: "deep_diver", label: "Deep Diver", icon: Waves, verb: "Ask for Deep Diver" },
  { id: "link_episode", label: "Link to an episode", icon: Link2, verb: "Ask to link" },
]

interface Result {
  icon: LucideIcon
  text: string
  failed?: boolean
  spin?: boolean
}

/** What a person is told their ask was, once it is recorded. */
const RECORDED: Record<Exclude<ReviewAsk, "transcript">, string> = {
  new_version: "Your request for a new version",
  import_markdown: "Your request to import a version",
  deep_diver: "Your Deep Diver request",
  link_episode: "Your request to link it to an episode",
}

/** A transcript's state after an acquisition, as a glyph. */
const AFTER: Record<string, { icon: LucideIcon; failed?: boolean; spin?: boolean }> = {
  stored: { icon: CircleCheck },
  acquiring: { icon: LoaderCircle, spin: true },
  held: { icon: CirclePause },
  failed: { icon: CircleX, failed: true },
  absent: { icon: CircleMinus },
}

const LABEL: React.CSSProperties = { display: "block", fontSize: 13, color: PALETTE.faint, marginTop: 10, minWidth: 0 }
const INPUT: React.CSSProperties = { ...FIELD, marginTop: 4, minHeight: 42 }

export function ReviewAsks({ detail, onAsked }: { detail: ReviewDetail; onAsked: () => void }) {
  const { review, versions, transcript, may, person } = detail
  const [open, setOpen] = useState<ReviewAsk | null>(null)
  const [version, setVersion] = useState<number>(detail.shown?.version ?? review.latest_version)
  const [episode, setEpisode] = useState("")
  const [relation, setRelation] = useState("")
  const [markdown, setMarkdown] = useState("")
  const [why, setWhy] = useState("")
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [fileName, setFileName] = useState("")
  const file = useRef<HTMLInputElement | null>(null)
  const buttons = useRef<Partial<Record<ReviewAsk, HTMLButtonElement | null>>>({})

  const choose = (id: ReviewAsk) => {
    setResult(null)
    setVersion(detail.shown?.version ?? review.latest_version)
    setOpen(open === id ? null : id)
  }
  /** Closing a plan gives the focus back to the act that opened it. */
  const close = (id: ReviewAsk) => {
    setOpen(null)
    buttons.current[id]?.focus()
  }

  const send = async (action: ReviewAsk) => {
    setBusy(true)
    setResult(null)
    try {
      const body: Record<string, unknown> = { action, ...(why.trim() ? { intention: why.trim() } : {}) }
      if (action === "import_markdown") body.markdown = markdown
      if (action === "deep_diver" || action === "link_episode") Object.assign(body, { version, ...(episode.trim() ? { episode: episode.trim() } : {}) })
      if (action === "link_episode" && relation.trim()) body.relation = relation.trim()
      const r = await fetch(`/api/reviews/${review.id}/requests`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      const answer = (await r.json().catch(() => ({}))) as { message?: string; error?: string; replayed?: boolean; transcript?: { state?: string; summary?: string }; record?: { at?: string; approval_state?: string } }
      if (!r.ok) {
        setResult({ icon: TriangleAlert, failed: true, text: answer.message ?? answer.error ?? `HTTP ${r.status}` })
        return
      }
      if (answer.transcript) {
        setResult({ ...(AFTER[answer.transcript.state ?? ""] ?? { icon: Info }), text: answer.transcript.summary ?? `Transcript: ${answer.transcript.state}` })
        close(action)
      } else if (answer.replayed) {
        // The plan stays open with what was written: none of it was added to the request that already waits.
        setResult({ icon: CircleDashed, text: `A request like this has waited since ${when(answer.record?.at)}. Nothing new was recorded, and what you just wrote was not added to it.` })
      } else if (action !== "transcript") {
        const standing = answer.record?.approval_state === "awaiting_approval" ? "It awaits a decision." : `It is ${String(answer.record?.approval_state ?? "recorded").replace(/_/g, " ")}.`
        setResult({ icon: CircleDashed, text: `${RECORDED[action]} is recorded. ${standing}` })
        close(action)
        setWhy("")
        if (action === "import_markdown") {
          setMarkdown("")
          setFileName("")
        }
      }
      onAsked()
    } catch (e) {
      setResult({ icon: TriangleAlert, failed: true, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  if (!may.ask) return <p style={MUTED}>Asking needs a signed-in person who may contribute.</p>
  const picked = ASKS.find((a) => a.id === open)
  const noVersion = review.latest_version < 1

  // The person's own requests of this kind that await a decision (`asked` is theirs alone, and only while one does),
  // and the one that already asks for exactly this, if any. One sent back is decided: asking again records a new one.
  const waiting = detail.records.filter((r) => r.asked !== undefined && r.ask === open)
  const written = episode.trim().replace(/^miadi-chronicle:(\/\/)?/i, "").replace(/\/+$/, "").replace(/^0+(?=\d)/, "")
  const same = waiting.find((r) =>
    open === "new_version"
      ? true
      : (open === "deep_diver" || open === "link_episode") && r.asked?.version === version && (r.asked?.episode ?? "") === written && (open === "deep_diver" || (r.asked?.relation ?? "") === relation.trim()),
  )

  // Why there is nothing to confirm: a transcript already held, an act this person or this review cannot take, or
  // the same request already waiting.
  const refusal: { icon: LucideIcon; text: string } | null =
    open === "transcript"
      ? transcript.state === "stored"
        ? { icon: CircleCheck, text: "A transcript is stored on this review: there is nothing to get." }
        : !may.transcript
          ? { icon: Lock, text: "Getting a transcript needs the write tier, or being the person who registered this video's source." }
          : !review.video_id
            ? { icon: Lock, text: "This review names no video." }
            : null
      : open === "import_markdown" && !review.video_url
        ? { icon: Lock, text: "This review names no video, so no version can be imported." }
        : (open === "deep_diver" || open === "link_episode") && noVersion
          ? { icon: Lock, text: "This review holds no version yet." }
          : same
            ? { icon: CircleDashed, text: `Exactly this has waited for a decision since ${when(same.at)}. There is nothing more to ask until it is decided.` }
            : null
  const missing = open === "import_markdown" && !markdown.trim() ? "Write the version, or choose its file, first." : open === "link_episode" && !episode.trim() ? "Name the episode first." : null

  const asYou = { icon: UserRound, text: <>Recorded in your name, {person.name}.</> }
  const waits = { icon: CircleDashed, text: may.decide ? "Nothing runs until it is approved. You may decide it on this page." : "Nothing runs until a write-tier person approves it." }
  const already = waiting.length
    ? [{ icon: Info, text: open === "import_markdown" ? `A version you asked to import waits since ${when(waiting[waiting.length - 1].at)}. The same text again records nothing new, even with another reason.` : `You have ${waiting.length === 1 ? "another request of this kind" : `${waiting.length} other requests of this kind`} waiting.` }]
    : []
  const lines: Array<{ icon: LucideIcon; text: React.ReactNode }> =
    open === "new_version"
      ? [{ icon: FilePlus2, text: `The review service writes a new version after version ${review.latest_version}. Earlier versions stay.` }, asYou, waits]
      : open === "import_markdown"
        ? [{ icon: FileUp, text: `Your text becomes version ${review.latest_version + 1}, stored as written. Earlier versions stay.` }, asYou, waits]
        : open === "transcript"
          ? [
              { icon: Captions, text: "The video's captions are stored on the review, or its audio is transcribed on this host when it has none." },
              { icon: Clock, text: "Runs now: no decision, and no model service is called." },
              { icon: ShieldCheck, text: <>Recorded in your name, {person.name}.</> },
            ]
          : open === "deep_diver"
            ? [{ icon: Waves, text: `Version ${version} is marked ready for Deep Diver, which queues its notebook${episode.trim() ? `, for episode ${episode.trim()}` : ""}.` }, asYou, waits]
            : [{ icon: Link2, text: `Version ${version} is filed in ${episode.trim() ? `episode ${episode.trim()}` : "the episode you name"}, and the two are related on the wheel.` }, asYou, waits]

  const versionField = (
    <label style={LABEL}>
      Version
      <select value={version} onChange={(e) => setVersion(Number(e.target.value))} style={INPUT}>
        {versions.map((v) => <option key={v.version} value={v.version}>v{v.version}{v.version === review.latest_version ? " · latest" : ""}{v.model ? ` · ${v.model}` : ""}</option>)}
      </select>
    </label>
  )
  const episodeField = (optional: boolean) => (
    <label style={LABEL}>
      Episode{optional ? " (optional)" : ""}
      <input value={episode} onChange={(e) => setEpisode(e.target.value)} inputMode="numeric" placeholder="Its number, e.g. 564" style={INPUT} />
    </label>
  )

  return (
    <div style={{ minWidth: 0 }}>
      <div role="group" aria-label="Ask" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {ASKS.map((a) => (
          <button key={a.id} ref={(el) => { buttons.current[a.id] = el }} type="button" className="miadi-press" aria-expanded={open === a.id} aria-label={open === a.id ? `Close: ${a.label}` : a.label} onClick={() => choose(a.id)} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13.5, padding: "6px 11px", minHeight: 38, borderRadius: 10, color: open === a.id ? PALETTE.accent : PALETTE.textDim, border: `1px solid ${open === a.id ? PALETTE.accent : PALETTE.borderMid}` }}>
            <Glyph icon={a.icon} color={open === a.id ? PALETTE.accent : PALETTE.textDim} size={15} />
            {a.label}
          </button>
        ))}
      </div>
      {picked && (
        <div style={{ minWidth: 0 }}>
          {(open === "deep_diver" || open === "link_episode") && !noVersion && versionField}
          {(open === "deep_diver" || open === "link_episode") && !noVersion && episodeField(open === "deep_diver")}
          {open === "link_episode" && !noVersion && (
            <label style={LABEL}>
              How the episode holds it (optional)
              <input value={relation} onChange={(e) => setRelation(e.target.value)} maxLength={80} placeholder="e.g. screenwalk review" style={INPUT} />
            </label>
          )}
          {open === "import_markdown" && review.video_url && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 10, minWidth: 0 }}>
                <input ref={file} type="file" hidden accept=".md,.markdown,.txt,text/markdown,text/plain" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFileName(f.name); void f.text().then(setMarkdown) } }} />
                <button type="button" className="miadi-press" aria-label="Choose a Markdown file" onClick={() => file.current?.click()} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13.5, padding: "6px 11px", minHeight: 38, borderRadius: 10, color: PALETTE.textDim, border: `1px solid ${PALETTE.borderMid}` }}>
                  <Glyph icon={FileUp} color={PALETTE.textDim} size={15} />
                  Choose a Markdown file
                </button>
                {fileName && <span style={{ ...MUTED, fontFamily: FONT_MONO, fontSize: 12, overflowWrap: "anywhere", minWidth: 0 }}>{fileName}</span>}
              </div>
              <label style={LABEL}>
                The version, in Markdown
                <textarea value={markdown} onChange={(e) => setMarkdown(e.target.value)} rows={10} placeholder="# Title…" style={{ ...FIELD, marginTop: 4, fontFamily: FONT_MONO, fontSize: 13 }} />
              </label>
              {markdown && <p style={{ ...MUTED, fontFamily: FONT_MONO, fontSize: 12, marginTop: 4 }}>{markdown.length.toLocaleString("en-US")} characters</p>}
            </>
          )}
          {!refusal && (
            <label style={LABEL}>
              Why (optional)
              <input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={2000} placeholder="Kept with the record" style={INPUT} />
            </label>
          )}
          {refusal ? (
            <div role="status" style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 10, fontSize: 13.5, color: PALETTE.textDim }}>{glyph(refusal.icon, PALETTE.textDim, 15)}<span>{refusal.text}</span></div>
          ) : (
            <>
              <ConfirmUnfold lines={[...lines, ...already]} verb={picked.verb} icon={picked.icon} busy={busy} disabled={Boolean(missing)} onConfirm={() => send(picked.id)} onCancel={() => close(picked.id)} />
              {missing && <p style={{ ...MUTED, display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>{glyph(Info, PALETTE.faint, 14)}{missing}</p>}
            </>
          )}
        </div>
      )}
      {result && (
        <div role="status" style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 10, padding: "10px 12px", borderRadius: 10, border: `1px solid ${result.failed ? FAILED : PALETTE.borderMid}`, fontSize: 13.5, color: result.failed ? FAILED : PALETTE.textDim, minWidth: 0 }}>
          <result.icon size={15} strokeWidth={1.9} aria-hidden className={result.spin ? "animate-spin motion-reduce:animate-none" : undefined} style={{ flex: "0 0 auto", marginTop: 2 }} />
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{shortIds(result.text)}</span>
        </div>
      )}
    </div>
  )
}
