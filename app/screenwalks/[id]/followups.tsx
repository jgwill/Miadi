// The walk's follow-ups on its own page, grouped as the Portal presents them: Needs attention, In hand, Blocked, Done
// (with evidence), Declined or superseded. Read from the walk's follow-up log (jgwill/Miadi#1241). The items of the
// follow-up and unfinished lists not yet born are offered to whoever may act on the walk's portal records: Blue's
// follow-through step, jgwill/Miadi#1323. Server only.
import type { ReactNode } from "react"
import {
  ArrowDownToLine,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  Braces,
  Circle,
  CircleAlert,
  CircleArrowRight,
  CircleArrowUp,
  CircleCheck,
  CircleDashed,
  CircleDotDashed,
  CircleEllipsis,
  CircleUser,
  ClipboardList,
  Info,
  TriangleAlert,
} from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { portalFile, readLog, staleDays } from "@/lib/screenwalk-portal"
import type { FoundRegistration } from "@/lib/screenwalk-registry"
import {
  FOLLOWUP_STALE,
  SCREENWALK_FOLLOWUP_FILE,
  followUpsOf,
  groupFollowUps,
  type FollowUp,
  type FollowUpEvent,
  type FollowUpState,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"
import { BODY, FACTS, ICON, ROW, ROW_CLASS, SECTION, SOUTH_INK, SectionTitle, day } from "../components"
import { BirthFollowUps, type UnbornList } from "./followups-birth"
import { itemAnchor } from "./nonlinear"

const LIST = { display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 } as const
const LINE = { alignItems: "flex-start", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 } as const
const GLYPH_CELL = { alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34 } as const
const WORDS = { color: PALETTE.text, flex: "1 1 180px", fontSize: 14, lineHeight: 1.5, minWidth: 0, overflowWrap: "anywhere", paddingTop: 6 } as const
const NOTE = { ...BODY, alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6 } as const

/** A FollowUp's state in words, for the line of facts and for a screen reader. */
const STATE_WORDS: Record<FollowUpState, string> = {
  candidate: "candidate: inferred, awaits a named confirmation",
  open: "open",
  reopened: "reopened",
  claimed: "claimed",
  in_progress: "in progress",
  contributed: "contributed: evidence exists, not completion",
  verified: "verified",
  done: "done",
  blocked: "blocked",
  declined: "declined",
  superseded: "superseded",
}

/** One glyph per state: a dashed ring for what awaits a decision, the completed ring for done, the south ink for blocked. */
function FollowUpGlyph({ state }: { state: FollowUpState }) {
  const props = { "aria-hidden": true as const, size: 15, strokeWidth: 1.9, style: ICON }
  const glyph: Record<FollowUpState, ReactNode> = {
    candidate: <CircleDashed {...props} color={PALETTE.faint} />,
    open: <Circle {...props} color={PALETTE.text} />,
    reopened: <CircleDotDashed {...props} color={PALETTE.text} />,
    claimed: <CircleUser {...props} color={PALETTE.textDim} />,
    in_progress: <CircleEllipsis {...props} color={PALETTE.textDim} />,
    contributed: <CircleArrowUp {...props} color={PALETTE.textDim} />,
    verified: <BadgeCheck {...props} color={PALETTE.textDim} />,
    done: <CircleCheck {...props} color={PALETTE.textDim} />,
    blocked: <CircleAlert {...props} color={SOUTH_INK} />,
    declined: <Ban {...props} color={PALETTE.faint} />,
    superseded: <CircleArrowRight {...props} color={PALETTE.faint} />,
  }
  return (
    <span title={STATE_WORDS[state]} style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto" }}>
      {glyph[state]}
    </span>
  )
}

/** One glyph per group, the glyph of the state that leads it. */
function GroupGlyph({ group, empty = false }: { group: string; empty?: boolean }) {
  const props = { "aria-hidden": true as const, size: 15, strokeWidth: 1.9, style: ICON }
  if (group === "needs-attention") return <Circle {...props} color={empty ? PALETTE.faint : PALETTE.text} />
  if (group === "in-hand") return <CircleUser {...props} color={empty ? PALETTE.faint : PALETTE.textDim} />
  // The south ink only where something is blocked: an empty group stays faint.
  if (group === "blocked") return <CircleAlert {...props} color={empty ? PALETTE.faint : SOUTH_INK} />
  if (group === "done") return <CircleCheck {...props} color={PALETTE.textDim} />
  return <Ban {...props} color={PALETTE.faint} />
}

/** Who bore the walk's follow-ups, said once: each actor and day with how many. */
function bornBy(list: FollowUp[]): string[] {
  const n = new Map<string, number>()
  for (const f of list) {
    const k = `${f.born.by.name} on ${day(f.born.at)}`
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  return [...n].map(([k, c]) => `${c} by ${k}`)
}

function FollowUpRow({ f }: { f: FollowUp }) {
  const s = f.source
  const anchor = s.kind === "segment" && s.purpose && s.segment ? itemAnchor(`${s.purpose}/${s.segment}`) : null
  const at = s.start ? (s.end && s.end !== s.start ? `${s.start}–${s.end}` : s.start) : null
  return (
    <li style={{ borderTop: `1px solid ${PALETTE.borderSubtle}`, display: "grid", gap: 4, minWidth: 0, paddingTop: 6 }}>
      <span style={LINE}>
        <span style={GLYPH_CELL}>
          <FollowUpGlyph state={f.state} />
        </span>
        <span style={{ alignItems: "center", color: PALETTE.faint, display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, minHeight: 34, minWidth: 44 }}>{f.id}</span>
        <span style={WORDS}>{f.text}</span>
        {anchor && (
          <a
            href={`#${anchor}`}
            className="miadi-press"
            aria-label={`Go to the segment ${f.id} cites, on this page`}
            title={`Go to the segment ${f.id} cites, on this page`}
            style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", width: 34 }}
          >
            <ArrowDownToLine aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          </a>
        )}
      </span>
      <p className="miadi-facts" style={{ ...FACTS, paddingLeft: 23 }}>
        <span title={STATE_WORDS[f.state]}>{f.state === "candidate" ? "candidate" : f.state === "contributed" ? "contributed" : STATE_WORDS[f.state]}</span>
        {at && <span>at {at}</span>}
        {f.named_in_walk && <span>named in the walk: {f.named_in_walk.name}</span>}
        {f.claimed_by && <span>claimed by {f.claimed_by.actor.name}</span>}
        {f.evidence.length > 0 && <span>evidence {f.evidence.length}</span>}
        {f.blocked_by.length > 0 && <span>blocked by {f.blocked_by.join(", ")}</span>}
      </p>
    </li>
  )
}

/**
 * The section. `mayAct` is whether the signed-in person may act on the walk's portal records (a steward, a reviewer or
 * the registrant, as the portal's door checks again on the write); `capacity` is what a birth from this page records.
 */
export function FollowUpsSection({ found, mayAct, actor, capacity }: { found: FoundRegistration; mayAct: boolean; actor: string; capacity: { capacity: string; mandate_source: string } }) {
  const r = found.record
  let events: FollowUpEvent[] = []
  let unreadable: string | null = null
  try {
    events = readLog<FollowUpEvent>(portalFile(found, SCREENWALK_FOLLOWUP_FILE))
  } catch (error) {
    unreadable = error instanceof Error ? error.message : String(error)
  }
  const list = followUpsOf(events, r.screenwalk)
  const lastSeq = events.length ? events[events.length - 1].seq : 0
  const { groups, stale } = groupFollowUps(list, { now: new Date().toISOString(), staleDays: staleDays() })
  const born = new Set(list.map((f) => f.id))
  const unborn: UnbornList[] = r.purposes
    .filter((l) => l.purpose === "follow-up" || l.purpose === "unfinished")
    .map((l) => ({ list: l.id, label: l.label, purpose: l.purpose as UnbornList["purpose"], segments: l.segments.filter((sg) => !born.has(sg.id)).map((sg) => ({ id: sg.id, label: sg.label })) }))
    .filter((l) => l.segments.length > 0)
  const waiting = unborn.reduce((n, l) => n + l.segments.length, 0)
  const json = `/api/screenwalks/registrations/${encodeURIComponent(r.screenwalk)}/followups`
  return (
    <section id="follow-ups" style={{ ...SECTION, scrollMarginTop: 80 }} aria-label="Follow-ups, by where each stands">
      <SectionTitle icon={<ClipboardList aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Follow-ups, by where each stands</SectionTitle>
      <p style={{ ...NOTE, margin: "0 0 10px" }}>
        <Info aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
        <span>
          Blue&apos;s follow-through step. Each follow-up and unfinished item of this walk becomes a record here, cited to its segment. A stated follow-up is born open. An unfinished item is born a candidate until someone confirms it by name. Claims, evidence and verification are kept in the walk&apos;s follow-up log.
          {"days" in stale && stale.days ? ` A follow-up open and unclaimed for ${stale.days} days is flagged stale.` : ` The stale flag is held until its interval is confirmed (${FOLLOWUP_STALE.proposed_days} days proposed).`}
        </span>
      </p>
      <p className="miadi-facts" style={{ ...FACTS, margin: "0 0 4px" }}>
        {groups.map((g) => (
          <span key={g.key} style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
            <GroupGlyph group={g.key} empty={!g.items.length} />
            {g.label.toLowerCase()} <span style={{ color: g.items.length ? (g.key === "blocked" ? SOUTH_INK : PALETTE.text) : PALETTE.faint }}>{g.items.length}</span>
          </span>
        ))}
        {waiting > 0 && !mayAct && (
          <span>
            not born yet <span style={{ color: PALETTE.text }}>{waiting}</span>
          </span>
        )}
      </p>
      {list.length > 0 && (
        <p className="miadi-facts" style={{ ...FACTS, margin: "0 0 10px" }}>
          {bornBy(list).map((b) => (
            <span key={b}>born: {b}</span>
          ))}
        </p>
      )}
      {unreadable && (
        <p role="alert" style={{ ...BODY, alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: "0 0 10px" }}>
          <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>The follow-up log cannot be read: {unreadable}</span>
        </p>
      )}
      <div style={{ height: 6 }} />
      {!unreadable && mayAct && <BirthFollowUps id={r.screenwalk} revision={r.revision} lastSeq={lastSeq} lists={unborn} actor={actor} capacity={capacity} />}
      {list.length === 0 && !unreadable && (waiting === 0 || !mayAct) && (
        <p style={{ ...BODY, margin: "0 0 10px" }}>
          {waiting > 0
            ? `No follow-up record yet. ${waiting} ${waiting === 1 ? "item" : "items"} of the follow-up and unfinished lists ${waiting === 1 ? "waits" : "wait"} to be born by a steward or the registrant.`
            : "No follow-up record, and this walk's purposes hold no follow-up or unfinished item."}
        </p>
      )}
      {groups
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <div key={g.key} style={{ marginBottom: 12 }}>
            <h3 style={{ alignItems: "center", color: g.key === "blocked" ? SOUTH_INK : PALETTE.text, display: "flex", fontSize: 14, fontWeight: 650, gap: 6, margin: "14px 0 6px" }}>
              <GroupGlyph group={g.key} />
              {g.label}
            </h3>
            <ul style={LIST}>
              {g.items.map((f) => (
                <FollowUpRow key={f.id} f={f} />
              ))}
            </ul>
          </div>
        ))}
      <a href={json} target="_blank" rel="noreferrer" className={`miadi-press ${ROW_CLASS}`} title="The same groups as JSON, what a sweep reads: GET on the portal's follow-up door" style={{ ...ROW, color: PALETTE.text, marginTop: 8, textDecoration: "none" }}>
        <Braces aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13, whiteSpace: "nowrap" }}>for an agent</span>
        <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>The same groups, as JSON</span>
        <span style={{ alignItems: "center", display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        </span>
      </a>
    </section>
  )
}
