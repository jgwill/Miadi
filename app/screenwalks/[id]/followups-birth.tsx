"use client"

// Blue's follow-through step on the walk's own page: the follow-up and unfinished items of the registration born as
// FollowUp records, each cited to its segment, through the portal's door (POST
// /api/screenwalks/registrations/<id>/followups, { seed: { purpose } }). The plan unfolds under its row before anything
// is written. The confirm sends what the plan was read at, the registration's revision and the log's last event, so a
// registration or a log that moved meanwhile is refused. jgwill/Miadi#1323, over the lifecycle of jgwill/Miadi#1241.
// It serves the walks registered before Guillaume's decision of 2026-12-21. A walk registered since bears its follow-ups
// itself, and this row shows there only for a birth that did not go through: those are born candidates (`asCandidates`).
import { useRouter } from "next/navigation"
import { useState, type ReactNode } from "react"
import { BookMarked, ChevronDown, ChevronUp, Circle, CircleDashed, Info, ListPlus, LoaderCircle, TriangleAlert, UserRound, X } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { useChronicleWords } from "./landing"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"

/** The items of one purpose list that have no FollowUp record yet. */
export type UnbornList = { list: string; label: string; purpose: "follow-up" | "unfinished"; segments: { id: string; label: string }[] }

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5 }}>
      {icon}
      <span style={{ display: "grid", gap: 4, minWidth: 0, overflowWrap: "anywhere" }}>{children}</span>
    </li>
  )
}

/** The items a plan line names: each id with the walk's own words for it. */
function Items({ items }: { items: { id: string; label: string }[] }) {
  return (
    <ul style={{ display: "grid", gap: 2, listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((s) => (
        <li key={s.id} style={{ color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 8, lineHeight: 1.45, minWidth: 0 }}>
          <span style={{ color: PALETTE.faint, flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, minWidth: 40, paddingTop: 1 }}>{s.id}</span>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{s.label}</span>
        </li>
      ))}
    </ul>
  )
}

const iconProps = (color: string) => ({ "aria-hidden": true as const, size: 16, strokeWidth: 1.9, style: { ...ICON, color, marginTop: 3 } })

/** Birth the walk's follow-ups that are not born yet: the row, its plan, then the confirm. */
export function BirthFollowUps({ id, revision, lastSeq, lists, asCandidates = false, actor, capacity }: { id: string; revision: number; lastSeq: number; lists: UnbornList[]; asCandidates?: boolean; actor: string; capacity: { capacity: string; mandate_source: string } }) {
  const chronicle = useChronicleWords()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [owed, setOwed] = useState<string | null>(null)
  const [bornNote, setBornNote] = useState<string | null>(null)
  const ordered = [...lists].sort((a, b) => (a.purpose === b.purpose ? 0 : a.purpose === "follow-up" ? -1 : 1))
  const plain = ordered.filter((l) => l.purpose === "follow-up" && !asCandidates).flatMap((l) => l.segments)
  const inferred = ordered.filter((l) => l.purpose === "unfinished" || asCandidates).flatMap((l) => l.segments)
  const total = plain.length + inferred.length
  if (!total && !owed && !bornNote) return null

  async function birth() {
    setBusy(true)
    setError(null)
    setOwed(null)
    let seq = lastSeq
    const born: string[] = []
    const notLanded: string[] = []
    // The follow-up lists first, then the unfinished ones: each list is one act of the door.
    for (const l of ordered) {
      const res = await fetch(`/api/screenwalks/registrations/${encodeURIComponent(id)}/followups`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seed: { purpose: l.list }, capacity, expected_seq: seq, expected_revision: revision }),
      })
      const answer = (await res.json().catch(() => ({}))) as { message?: string; events?: { seq: number; followup: string }[]; landing?: { state: string; observed?: string } }
      if (!res.ok) {
        setBusy(false)
        const refused = answer.message ?? `Refused (HTTP ${res.status}).`
        setError(born.length ? `Born: ${born.join(", ")}. Then refused for “${l.label}”: ${refused}` : refused)
        router.refresh()
        return
      }
      for (const e of answer.events ?? []) born.push(e.followup)
      const last = answer.events?.[answer.events.length - 1]
      if (last) seq = last.seq
      if (answer.landing?.state === "owed") notLanded.push(answer.landing.observed ?? "see the server log")
    }
    setBusy(false)
    setBornNote(`Born ${born.length}: ${born.join(", ")}.`)
    if (notLanded.length) setOwed(`Not yet landed in the chronicle: ${notLanded.join("; ")}.`)
    setOpen(false)
    router.refresh()
  }

  if (!total || bornNote) {
    // After the birth the row has nothing left to offer: what was born is said in its place at once, before the
    // page's refresh brings the rows, and announced.
    return (
      <p role="status" aria-live="polite" style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6, margin: "0 0 10px" }}>
        {owed ? <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} /> : <ListPlus aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 2 }} />}
        <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{owed ? `${bornNote ?? ""} ${owed}` : bornNote}</span>
      </p>
    )
  }
  const words = `${total} ${total === 1 ? "follow-up" : "follow-ups"} not born yet`
  const Toggle = open ? ChevronUp : ChevronDown
  return (
    <div className="miadi-row" style={{ border: `1px solid ${open ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, display: "flex", flexDirection: "column", margin: "0 0 12px", minWidth: 0, transition: "border-color .15s" }}>
      <button
        type="button"
        className="miadi-press"
        aria-expanded={open}
        aria-label={open ? "Close the plan" : `Birth: ${words}. See the plan first`}
        title={open ? "Close the plan" : "See what will be born before anything is written"}
        disabled={busy}
        onClick={() => setOpen(!open)}
        style={{ alignItems: "center", border: "none", borderRadius: 10, boxSizing: "border-box", color: PALETTE.text, cursor: busy ? "default" : "pointer", display: "flex", gap: 8, minHeight: 40, outlineColor: PALETTE.accent, padding: "3px 3px 3px 10px", textAlign: "left", width: "100%" }}
      >
        <ListPlus aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13, whiteSpace: "nowrap" }}>birth</span>
        <span title={words} style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{words}</span>
        <span style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", width: 34 }}>
          <Toggle aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        </span>
      </button>
      {open && (
        <div style={{ borderTop: `1px solid ${PALETTE.border}`, display: "grid", gap: 10, padding: "10px 12px 12px" }}>
          <ul style={{ display: "grid", gap: 8, listStyle: "none", margin: 0, padding: 0 }}>
            {plain.length > 0 && (
              <Line icon={<Circle {...iconProps(PALETTE.text)} />}>
                <span>{plain.length} born open. The walk states each as a follow-up. Its segment, its timeframe and the owner the walk names are the citation.</span>
                <Items items={plain} />
              </Line>
            )}
            {inferred.length > 0 && (
              <Line icon={<CircleDashed {...iconProps(PALETTE.faint)} />}>
                <span>
                  {inferred.length} born as candidates.{" "}
                  {asCandidates ? "They were due with the registration and did not go through. Each becomes open only when a person promotes it." : "An unfinished item is inferred, not a commitment. It becomes open only when a person promotes it."}
                </span>
                <Items items={inferred} />
              </Line>
            )}
            <Line icon={<UserRound {...iconProps(PALETTE.textDim)} />}>
              <span>Recorded under your name, {actor}, in the capacity: {capacity.capacity}.</span>
            </Line>
            <Line icon={<BookMarked {...iconProps(PALETTE.textDim)} />}>
              <span>Each birth is appended to this walk&apos;s follow-up log, and the server {chronicle.commits}.</span>
            </Line>
            <Line icon={<Info {...iconProps(PALETTE.textDim)} />}>
              <span>The registration and its segments do not change. Claiming, routing and closing a follow-up are acts of their own.</span>
            </Line>
          </ul>
          {error && (
            <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
              <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 1 }} />
              <span>{error}</span>
            </p>
          )}
          <span style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              disabled={busy}
              onClick={birth}
              className="miadi-press"
              aria-label={`Birth ${total}`}
              style={{ alignItems: "center", background: busy ? "transparent" : PALETTE.accent, border: `1px solid ${busy ? PALETTE.muted2 : PALETTE.accent}`, borderRadius: 8, color: busy ? PALETTE.faint : "#151515", cursor: busy ? "default" : "pointer", display: "inline-flex", fontSize: 14, fontWeight: 650, gap: 6, minHeight: 40, outlineColor: PALETTE.accent, padding: "6px 12px" }}
            >
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <ListPlus aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Birth {total}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="miadi-press"
              aria-label="Close the plan"
              title="Close the plan"
              style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: busy ? PALETTE.faint : PALETTE.textDim, cursor: busy ? "default" : "pointer", display: "inline-flex", height: 40, justifyContent: "center", outlineColor: PALETTE.accent, width: 40 }}
            >
              <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            </button>
          </span>
        </div>
      )}
    </div>
  )
}
