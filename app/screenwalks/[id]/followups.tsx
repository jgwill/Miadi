// The walk's follow-ups on its own page, grouped as the Portal presents them: Needs attention, In hand, Blocked, Done
// (with evidence), Declined or superseded. Read from the walk's follow-up log (jgwill/Miadi#1241). A walk registered
// from Guillaume's decision of 2026-12-21 on has its follow-ups from registration, all candidates, and one press
// promotes one. On a walk registered before, or where a birth is owed, the items not yet born are offered to whoever
// may act on the walk's portal records: Blue's follow-through step, jgwill/Miadi#1323. Server only.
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
  ClockAlert,
  Info,
  ScanText,
  TriangleAlert,
} from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { takeUpCovers, takeUpNow, takeUpStanding, takeUpUnavailable } from "@/lib/follow-up-take-up"
import { portalFile, readLog, staleDays } from "@/lib/screenwalk-portal"
import type { FoundRegistration } from "@/lib/screenwalk-registry"
import {
  FOLLOWUP_STALE,
  SCREENWALK_FOLLOWUP_FILE,
  TAKE_UP_LEAD,
  bornAtRegistration,
  followUpsOf,
  groupFollowUps,
  unbornSegments,
  type FollowUp,
  type FollowUpEvent,
  type FollowUpState,
} from "@/packages/episodic-memory-schema/src/screenwalk-portal"
import { BODY, FACTS, ICON, ROW, ROW_CLASS, SECTION, SOUTH_INK, SectionTitle, day } from "../components"
import { BirthFollowUps, type UnbornList } from "./followups-birth"
import { PromoteFollowUp } from "./followups-promote"
import { AskTakeUp, TakeUpCounts, TakeUpLine, TakeUpWatch } from "./followups-take-up"
import { itemAnchor } from "./nonlinear"

const LIST = { display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 } as const
const LINE = { alignItems: "flex-start", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 } as const
const GLYPH_CELL = { alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34 } as const
const WORDS = { color: PALETTE.text, flex: "1 1 180px", fontSize: 14, lineHeight: 1.5, minWidth: 0, overflowWrap: "anywhere", paddingTop: 6 } as const
const NOTE = { ...BODY, alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6 } as const

/** A FollowUp's state in words, for the line of facts and for a screen reader. */
const STATE_WORDS: Record<FollowUpState, string> = {
  candidate: "candidate: waits for a person to promote it",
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
  if (group === "done") return <CircleCheck {...props} color={empty ? PALETTE.faint : PALETTE.textDim} />
  return <Ban {...props} color={PALETTE.faint} />
}

/** Who bore the walk's follow-ups, said once: each actor and day with how many, and whether the registration brought them. */
function bornBy(list: FollowUp[], events: FollowUpEvent[]): string[] {
  const brought = new Map(events.filter((e) => e.event === "born").map((e) => [e.followup, e.data?.brought_by]))
  const n = new Map<string, number>()
  for (const f of list) {
    const by = brought.get(f.id)
    const k = `${f.born.by.name} on ${day(f.born.at)}${by === "registration" ? ", with the registration" : by === "amendment" ? ", with an amendment" : ""}`
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  return [...n].map(([k, c]) => `${c} by ${k}`)
}

/** What a group holds, where one number hides it: the candidates, the open ones, the stale ones. */
function within(items: (FollowUp & { stale?: boolean })[]): string {
  const n = (test: (f: FollowUp & { stale?: boolean }) => boolean) => items.filter(test).length
  const parts = [
    [n((f) => f.state === "candidate"), "candidate", "candidates"],
    [n((f) => f.state === "open" || f.state === "reopened"), "open", "open"],
    [n((f) => !!f.stale), "stale", "stale"],
  ] as const
  return parts.filter(([count]) => count > 0).map(([count, one, many]) => `${count} ${count === 1 ? one : many}`).join(", ")
}

/** Who promotes from this page, and in what capacity; null when the reader may not act. */
type Promoter = { walk: string; actor: string; capacity: { capacity: string; mandate_source: string }; agent: boolean } | null

/** What the take-up model needs to show on a row: whether it reads this walk, and who may correct it, a person only. */
type Taken = { ruler: string | null; capacity: { capacity: string; mandate_source: string }; reading: Set<string>; failed: Map<string, string> } | null

function FollowUpRow({ f, now, promoter, taken }: { f: FollowUp & { stale?: boolean }; now: number; promoter: Promoter; taken: Taken }) {
  const s = f.source
  // An agent promotes only what an agent can take, as the door checks again; on a walk the model does not read, any.
  const promotes = promoter && !(promoter.agent && taken && f.take_up.standing?.outcome !== "agent_now") ? promoter : null
  const quiet = Math.floor((now - Date.parse(f.last_event_at)) / 86_400_000)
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
      {taken && (
        <div style={{ minWidth: 0, paddingLeft: 23 }}>
          <TakeUpLine walk={f.screenwalk} id={f.id} takeUp={f.take_up} reading={taken.reading.has(f.id)} failed={taken.failed.has(f.id)} ruler={taken.ruler} capacity={taken.capacity} />
        </div>
      )}
      <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, marginTop: promotes && f.state === "candidate" ? (taken ? 4 : 8) : 0, minWidth: 0, paddingLeft: 23 }}>
        <p className="miadi-facts" style={{ ...FACTS, flex: "1 1 180px", minWidth: 0 }}>
          <span title={STATE_WORDS[f.state]}>{f.state === "candidate" ? "candidate" : f.state === "contributed" ? "contributed" : STATE_WORDS[f.state]}</span>
          {f.stale && (
            <span title="Open, unclaimed, and nothing recorded on it for longer than the stale interval" style={{ color: PALETTE.text }}>
              <ClockAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
              stale, {quiet} days with no event
            </span>
          )}
          {at && <span>at {at}</span>}
          {f.named_in_walk && <span>named in the walk: {f.named_in_walk.name}</span>}
          {f.confirmed && <span>promoted by {f.confirmed.by.name} on {day(f.confirmed.at)}</span>}
          {f.claimed_by && <span>claimed by {f.claimed_by.actor.name}</span>}
          {f.evidence.length > 0 && <span>evidence {f.evidence.length}</span>}
          {f.blocked_by.length > 0 && <span>blocked by {f.blocked_by.join(", ")}</span>}
        </p>
        {promotes && <PromoteFollowUp walk={promotes.walk} id={f.id} text={f.text} candidate={f.state === "candidate"} agent={promotes.agent} actor={promotes.actor} capacity={promotes.capacity} />}
      </div>
    </li>
  )
}

/**
 * The section. `mayAct` is whether the signed-in person may act on the walk's portal records (a steward, a reviewer or
 * the registrant, as the portal's door checks again on the write); `capacity` is what a birth from this page records,
 * `promoteCapacity` what a promotion does. `agent` is whether the reader is an agent: it corrects no answer of the
 * take-up model, and promotes only what the model says an agent can take.
 */
export function FollowUpsSection({ found, mayAct, agent, actor, capacity, promoteCapacity }: { found: FoundRegistration; mayAct: boolean; agent: boolean; actor: string; capacity: { capacity: string; mandate_source: string }; promoteCapacity: { capacity: string; mandate_source: string } }) {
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
  const now = new Date()
  const { groups, stale } = groupFollowUps(list, { now: now.toISOString(), staleDays: staleDays() })
  // From Guillaume's decision on, the registration bears its follow-ups itself: one still unborn is a birth owed.
  const byItself = bornAtRegistration(r)
  const promoter: Promoter = mayAct ? { walk: r.screenwalk, actor, capacity: promoteCapacity, agent } : null
  const covered = takeUpCovers(r)
  const taken: Taken = covered ? { ruler: mayAct && !agent ? actor : null, capacity: { capacity: "Correcting the take-up model's answer", mandate_source: "jgwill/Miadi#1323" }, ...takeUpNow(r.screenwalk, list.map((f) => f.id)) } : null
  const answered = covered ? takeUpStanding(found) : null
  const beingRead = !!taken && taken.reading.size > 0
  const unread = covered ? list.filter((f) => !f.take_up.standing).map((f) => f.id) : []
  // Why some have no answer, said once here: their rows only say that they were not read.
  const unavailable = unread.length ? takeUpUnavailable() : null
  const failures = new Map<string, string[]>()
  for (const id of unread) {
    const why = unavailable ?? taken?.failed.get(id)
    if (why) failures.set(why, [...(failures.get(why) ?? []), id])
  }
  const unborn: UnbornList[] = unbornSegments(events, r).map(({ list: l, segments }) => ({ list: l.id, label: l.label, purpose: l.purpose as UnbornList["purpose"], segments: segments.map((sg) => ({ id: sg.id, label: sg.label })) }))
  const waiting = unborn.reduce((n, l) => n + l.segments.length, 0)
  const json = `/api/screenwalks/registrations/${encodeURIComponent(r.screenwalk)}/followups`
  return (
    <section id="follow-ups" style={{ ...SECTION, scrollMarginTop: 80 }} aria-label="Follow-ups, by where each stands">
      <SectionTitle icon={<ClipboardList aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Follow-ups, by where each stands</SectionTitle>
      <p style={{ ...NOTE, margin: "0 0 10px" }}>
        <Info aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
        <span>
          {byItself
            ? "Each follow-up and unfinished item of this walk is born here with the registration, as a candidate cited to its segment. Once promoted, a candidate is open for someone to claim, and its row says who promoted it."
            : "Blue’s follow-through step. Each follow-up and unfinished item of this walk becomes a record here, cited to its segment. A stated follow-up is born open. An unfinished item is born a candidate, and waits for a person to promote it."}{" "}
          {byItself ? "" : "Claims, evidence and verification are kept in the walk’s follow-up log."}
          {"days" in stale && stale.days ? ` An open, unclaimed follow-up with no event for more than ${stale.days} days is flagged stale.` : ` The ${FOLLOWUP_STALE.confirmed_days}-day stale flag is not turned on for this server.`}
          {promoter && list.some((f) => f.state === "candidate" && (!agent || !covered || f.take_up.standing?.outcome === "agent_now")) ? ` Promote acts at once and records your name, ${actor}. This page has no button to take one back: a steward, or an agent for them, declines it with a reason through the registry.` : ""}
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
          {bornBy(list, events).map((b) => (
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
      {answered && (
        <>
          <p style={{ ...NOTE, margin: "0 0 4px" }}>
            <ScanText aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
            <span>
              The take-up model reads each one and says whether an agent can take it. <span style={{ color: PALETTE.text }}>{TAKE_UP_LEAD}</span>
              {taken?.ruler ? " The pen on a row shows why it answered so, and corrects it in your words." : agent ? " An agent promotes only what an agent can take." : ""}
            </span>
          </p>
          {!beingRead &&
            [...failures].map(([why, ids]) => (
              <p key={why} style={{ ...NOTE, margin: "0 0 4px" }}>
                <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
                <span>
                  Not read, {ids.join(", ")}: {why}.
                </span>
              </p>
            ))}
          <p className="miadi-facts" style={{ ...FACTS, margin: "0 0 10px" }}>
            <TakeUpCounts counts={answered} />
          </p>
        </>
      )}
      {beingRead && <TakeUpWatch />}
      {covered && mayAct && !takeUpUnavailable() && <AskTakeUp walk={r.screenwalk} unread={unread} reading={beingRead} />}
      <div style={{ height: 6 }} />
      {!unreadable && mayAct && <BirthFollowUps id={r.screenwalk} revision={r.revision} lastSeq={lastSeq} lists={unborn} asCandidates={byItself} actor={actor} capacity={capacity} />}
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
            <h3 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 14, fontWeight: 650, gap: 6, margin: "14px 0 6px" }}>
              <GroupGlyph group={g.key} />
              {g.label}
              {g.key === "needs-attention" && <span style={{ color: PALETTE.textDim, fontSize: 13, fontWeight: 400 }}>{within(g.items)}</span>}
            </h3>
            <ul style={LIST}>
              {g.items.map((f) => (
                <FollowUpRow key={f.id} f={f} now={now.getTime()} promoter={promoter} taken={taken} />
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
