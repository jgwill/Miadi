// The parts of a registration that version 2 adds (Guillaume's ruling of 2026-11-21: screenwalk work is non-linear):
// what to read first above the lists, the typed links to other records, names as heard, topics with every placement
// the answers gave them, the moment index, the other readings, and each item's extra timeframes, owner, what it
// leaves open and where its routing stands. Server components; the acts are client controls in ./media.
// The signature they follow: skills/miadi-ui-signature/SKILL.md. jgwill/Miadi#1016.
import Link from "next/link"
import type { ReactNode } from "react"
import {
  ArrowDownToLine,
  ArrowRightFromLine,
  ArrowUpRight,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  BookOpen,
  ChevronRight,
  Eye,
  GitCompareArrows,
  Signpost,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CirclePause,
  CircleX,
  Circle,
  Clock,
  Crosshair,
  DoorOpen,
  Ear,
  FilePenLine,
  Megaphone,
  NotebookText,
  Repeat1,
  Repeat2,
  RotateCcw,
  Scale,
  ScanLine,
  TriangleAlert,
  Waypoints,
} from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import {
  COVERAGE_LABEL,
  RELATION_WORDS,
  beyondVideo,
  momentIndex,
  routingState,
  standingNotices,
  type CoverageLevel,
  type HeardName,
  type NoticeKind,
  type Placement,
  type PromptState,
  type PurposeKind,
  type PurposeSegment,
  type RegistrationRelation,
  type ScreenwalkRegistration,
} from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import { BODY, CARD, day, FACTS, ICON, ROW, ROW_CLASS, SOUTH_INK, registrationHref } from "../components"
import { SeekButton, SettleName } from "./media"

const shortName = (name: string) => name.replace(/\s*\(.*$/, "") || name
const LIST = { display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 } as const
const LINE = { alignItems: "flex-start", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 } as const
const WORDS = { color: PALETTE.text, flex: "1 1 180px", fontSize: 14, lineHeight: 1.5, minWidth: 0, overflowWrap: "anywhere", paddingTop: 6 } as const
const GLYPH_CELL = { alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34 } as const
const SUMMARY = { alignItems: "center", color: PALETTE.accent, cursor: "pointer", display: "flex", fontSize: 14, gap: 6, listStyle: "none", minHeight: 34 } as const
const SET = { color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 } as const

function Fact({ label, children, title }: { label: string; children: ReactNode; title?: string }) {
  return (
    <span title={title}>
      {label} <span style={{ color: PALETTE.textDim }}>{children}</span>
    </span>
  )
}

function Sub({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <h3 style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: "16px 0 6px" }}>{icon}{children}</h3>
}

const NOTICE_ICON: Record<NoticeKind, typeof Megaphone> = { correction: FilePenLine, caution: TriangleAlert, round: Scale, scope: Crosshair, coverage: ScanLine }
const NOTICE_WORDS: Record<NoticeKind, string> = { correction: "Correction", caution: "Caution", round: "Round", scope: "Scope", coverage: "Questioning" }

const COVERAGE_ICON: Record<CoverageLevel, typeof BatteryLow> = { thin: BatteryLow, partial: BatteryMedium, complete: BatteryFull }
const COVERAGE_SHORT: Record<CoverageLevel, string> = { thin: "Thin questioning", partial: "Partial questioning", complete: "Complete questioning" }

/** How far the questioning reaches: a glyph and its words, the definition in full or short (`note` then rides in `title`). Thin is said in the warning colour. */
export function CoverageGlyph({ level, short = false, note }: { level: CoverageLevel; short?: boolean; note?: string }) {
  const Icon = COVERAGE_ICON[level]
  const label = short ? COVERAGE_SHORT[level] : COVERAGE_LABEL[level]
  return (
    <span title={`${COVERAGE_LABEL[level]}${note ? `. ${note}` : ""}`} style={{ alignItems: "center", color: level === "thin" ? SOUTH_INK : PALETTE.textDim, display: "inline-flex", gap: 5 }}>
      <Icon aria-hidden size={16} strokeWidth={1.9} style={ICON} />
      <span>{label}</span>
    </span>
  )
}

/** An item ref in words a reader can match on the page: `fu-5 in Follow-ups`, `question 1`, `reading 4`. */
export function refWords(ref: string, record?: Pick<ScreenwalkRegistration, "purposes">): string {
  const [part, rest, third] = ref.split("/")
  const n = Number(rest)
  const knowledge: Record<string, string> = { segments: "segment", aspects: "aspect", sources: "source", questions: "question", observations: "reading" }
  if (knowledge[part] && Number.isInteger(n) && rest !== undefined) return `${knowledge[part]} ${n + 1}`
  if (knowledge[part] && rest === undefined) return `the ${part === "observations" ? "readings" : part}`
  if (part === "segmentations" && third !== undefined) return `segment ${Number(third) + 1} of ${rest}`
  if (rest === undefined) return part
  const label = record?.purposes.find((l) => l.id === part)?.label
  return `${rest}${label ? ` in ${label}` : ""}`
}

/** The page anchor of an item: purpose items and knowledge items have one each. */
export function itemAnchor(ref: string): string {
  return `item-${ref.replace(/[^a-z0-9-]+/gi, "-")}`
}

const PROMPT_WORDS: Record<PromptState, string> = { answered: "answered", failed: "failed, no answer", "re-asked": "answered when asked again", truncated: "answer stops mid-way", repeats: "repeats another answer", "not-asked": "not asked" }

/** What came of one question set: a glyph and its words. */
export function PromptStateGlyph({ state, attempts }: { state: PromptState; attempts?: number }) {
  const props = { "aria-hidden": true as const, size: 15, strokeWidth: 1.9, style: ICON }
  const glyph =
    state === "answered" ? <CircleCheck {...props} color={PALETTE.textDim} /> : state === "failed" ? <CircleX {...props} color={SOUTH_INK} /> : state === "re-asked" ? <Repeat1 {...props} color={PALETTE.textDim} /> : state === "truncated" ? <CircleAlert {...props} color={SOUTH_INK} /> : state === "repeats" ? <Repeat2 {...props} color={SOUTH_INK} /> : <Circle {...props} color={PALETTE.faint} />
  const words = `${PROMPT_WORDS[state]}${attempts && attempts > 1 ? `, ${attempts} attempts` : ""}`
  return (
    <span title={words} style={{ alignItems: "center", color: state === "answered" || state === "re-asked" ? PALETTE.textDim : state === "not-asked" ? PALETTE.faint : SOUTH_INK, display: "inline-flex", fontSize: 12, gap: 4 }}>
      {glyph}
      <span>{words}</span>
    </span>
  )
}

/**
 * What concerns the whole record, above everything else: the standing notices (the whole record's first, then a
 * list's), what is asked again of the questioning, and how far the questioning reaches.
 */
export function ReadFirst({ record }: { record: ScreenwalkRegistration }) {
  const notices = standingNotices(record)
  const asked = record.resupply.filter((q) => !q.supplied)
  if (!notices.length && !asked.length && !record.coverage) return null
  return (
    <section aria-label="Read first" style={{ ...CARD, borderColor: notices.some((n) => n.kind === "correction" || n.kind === "caution") ? SOUTH_INK : PALETTE.border, display: "grid", gap: 8, gridTemplateColumns: "minmax(0, 1fr)", margin: "0 0 14px" }}>
      <h2 style={{ alignItems: "center", color: PALETTE.faint, display: "flex", fontSize: 12, fontWeight: 800, gap: 7, letterSpacing: "0.06em", margin: 0, textTransform: "uppercase" }}>
        <Megaphone aria-hidden size={14} strokeWidth={1.9} style={ICON} />
        Read first
      </h2>
      {record.coverage && (
        <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
          <CoverageGlyph level={record.coverage.level} />
          {record.coverage.note && <span style={{ ...BODY, fontSize: 14, paddingLeft: 21 }}>{record.coverage.note}</span>}
        </div>
      )}
      {notices.map((n) => {
        const Icon = NOTICE_ICON[n.kind]
        const warn = n.kind === "correction" || n.kind === "caution"
        // A notice whose words already open with its kind ("Correction by …", "CAUTION: …") is not labelled twice.
        const labelled = !new RegExp(`^${NOTICE_WORDS[n.kind]}s?\\b`, "i").test(n.text)
        // A long notice shows its opening and folds the rest, so the record's own content is not pushed a screen down.
        const long = n.text.length > 360
        const opening = long ? `${n.text.slice(0, n.text.lastIndexOf(" ", 300))} …` : n.text
        return (
          <div key={n.id} role="note" style={{ alignItems: "flex-start", display: "flex", gap: 8, minWidth: 0 }}>
            <Icon aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: warn ? SOUTH_INK : PALETTE.textDim, marginTop: 3 }} />
            <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
              <span style={{ color: PALETTE.text, fontSize: 14, lineHeight: 1.55, overflowWrap: "anywhere" }}>
                {(labelled || n.list) && (
                  <span style={{ color: warn ? SOUTH_INK : PALETTE.textDim, fontWeight: 700 }}>
                    {labelled ? NOTICE_WORDS[n.kind] : ""}
                    {n.list ? `${labelled ? " on" : "On"} the list ${record.purposes.find((l) => l.id === n.list)?.label ?? n.list}` : ""}:{" "}
                  </span>
                )}
                {opening}
              </span>
              {long && (
                <details style={{ minWidth: 0 }}>
                  <summary className="miadi-press screenwalk-summary" style={SUMMARY}>
                    <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                    Read the whole {NOTICE_WORDS[n.kind].toLowerCase()}
                  </summary>
                  <p style={{ ...BODY, fontSize: 14, margin: "4px 0 0", overflowWrap: "anywhere" }}>{n.text}</p>
                </details>
              )}
              <span className="miadi-facts" style={FACTS}>
                <Fact label="by">{shortName(n.by)}</Fact>
                <Fact label="on">{day(n.at)}</Fact>
              </span>
              {n.list && (
                <a href={`#purpose-${n.list}`} className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 13, gap: 6, minHeight: 34, textDecoration: "none" }}>
                  <ArrowDownToLine aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                  Go to the list
                </a>
              )}
            </span>
          </div>
        )
      })}
      {asked.map((q) => (
        <div key={q.id} style={{ alignItems: "flex-start", display: "flex", gap: 8, minWidth: 0 }}>
          <RotateCcw aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 3 }} />
          <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
            <span style={{ color: PALETTE.text, fontSize: 14, lineHeight: 1.55, overflowWrap: "anywhere" }}>
              <span style={{ color: PALETTE.textDim, fontWeight: 700 }}>{q.from ?? "Iggy"} to ask again: </span>
              {q.ask}
            </span>
            <span className="miadi-facts" style={FACTS}>
              {q.sets?.length ? <Fact label="in">{q.sets.join(", ")}</Fact> : null}
              <Fact label="requested by">{shortName(q.by)}</Fact>
              <Fact label="on">{day(q.at)}</Fact>
            </span>
          </span>
        </div>
      ))}
    </section>
  )
}

/** Where a relation's target opens: another registration here, an episode, an issue; null when it opens nowhere. */
function targetHref(target: string): string | null {
  const walk = /^miadi-screenwalk:(?:\/\/)?([0-9]{6,10}(?:-[0-9a-z]+)*)$/.exec(target)
  if (walk) return registrationHref(walk[1])
  const episode = /^miadi-chronicle:(?:\/\/)?0*(\d+)$/.exec(target)
  if (episode) return `/chronicle/${episode[1]}`
  const issue = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(target)
  if (issue) return `https://github.com/${issue[1]}/${issue[2]}/issues/${issue[3]}`
  return /^https?:\/\//.test(target) ? target : null
}

const RELATION_ICON: Record<RegistrationRelation["kind"], typeof Eye> = { reviews: Eye, continues: ArrowRightFromLine, correlates: GitCompareArrows, subject: BookOpen }

function RelationRow({ kind, words, target, label, note, title }: { kind: RegistrationRelation["kind"]; words: string; target: string; label?: string; note?: string; title: string }) {
  const href = targetHref(target)
  const Icon = RELATION_ICON[kind]
  const inner = (
    <>
      <Icon aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
      <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>{words}</span>
      <span style={{ color: href ? PALETTE.accent : PALETTE.textDim, flex: "1 1 auto", fontFamily: FONT_MONO, fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {target}
        {label ? <span style={{ color: PALETTE.faint, fontFamily: "inherit" }}> · {label}</span> : null}
      </span>
      <span style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", width: 34 }}>
        {href ? <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} /> : null}
      </span>
    </>
  )
  const full = `${title}${note ? `: ${note}` : ""}`
  if (!href) return <div className={ROW_CLASS} title={full} style={{ ...ROW, marginTop: 8 }}>{inner}</div>
  const outward = href.startsWith("http")
  return outward ? (
    <a href={href} target="_blank" rel="noreferrer" className={`miadi-press ${ROW_CLASS}`} title={full} style={{ ...ROW, color: PALETTE.text, marginTop: 8, textDecoration: "none" }}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={`miadi-press ${ROW_CLASS}`} title={full} style={{ ...ROW, color: PALETTE.text, marginTop: 8, textDecoration: "none" }}>
      {inner}
    </Link>
  )
}

/** The typed links of this registration, then those other registrations hold toward it. */
export function Relations({ record, inward }: { record: ScreenwalkRegistration; inward: { from: string; relation: RegistrationRelation; words: string }[] }) {
  if (!record.relations.length && !inward.length) return null
  return (
    <div role="group" aria-label="Relations">
      {record.relations.map((x) => (
        <RelationRow key={x.id} kind={x.kind} words={RELATION_WORDS[x.kind].out} target={x.target} label={x.label} note={x.note} title={`This walk ${RELATION_WORDS[x.kind].out} ${x.target}, recorded by ${x.by} on ${day(x.at)}`} />
      ))}
      {inward.map((x) => (
        <RelationRow key={`${x.from}-${x.relation.id}`} kind={x.relation.kind} words={x.words} target={`miadi-screenwalk:${x.from}`} note={x.relation.note} title={`miadi-screenwalk:${x.from} ${RELATION_WORDS[x.relation.kind].out} this walk`} />
      ))}
    </div>
  )
}

/** Another timeframe an answer gave: playable from here when it is a time this video has, its set beside it. */
export function PlacementChip({ p, video }: { p: Placement; video: ScreenwalkRegistration["video"] }) {
  const playable = p.start && !beyondVideo(video, p)
  return (
    <span title={p.note ?? undefined} style={{ alignItems: "center", display: "inline-flex", flexWrap: "wrap", gap: 4, minWidth: 0 }}>
      {playable ? (
        <SeekButton at={p.start!} end={p.end && p.end !== p.start ? p.end : undefined} />
      ) : (
        <span style={{ alignItems: "center", color: SOUTH_INK, display: "inline-flex", fontFamily: FONT_MONO, fontSize: 12, gap: 4, minHeight: 34 }}>
          <TriangleAlert aria-hidden size={14} strokeWidth={1.9} style={ICON} />
          {p.as_given ?? p.start}
          <span style={{ color: PALETTE.textDim }}>, not a time in this video</span>
        </span>
      )}
      <span style={SET}>{p.set}</span>
      {p.as_given && playable && <span style={SET}>given as “{p.as_given}”</span>}
    </span>
  )
}

/** The extra timeframes of an item, one line. Nothing when it has none. */
export function AlsoAt({ placements, video, indent = 23 }: { placements?: Placement[]; video: ScreenwalkRegistration["video"]; indent?: number }) {
  if (!placements?.length) return null
  return (
    <span style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0, paddingLeft: indent }}>
      <span style={{ color: PALETTE.faint, fontSize: 12 }}>also placed at</span>
      {placements.map((p, i) => (
        <PlacementChip key={i} p={p} video={video} />
      ))}
    </span>
  )
}

/** Where a purpose segment stands in routing, as a glyph: awaiting a decision, held on purpose, or routed. */
export function RoutingGlyph({ segment, repeats }: { segment: PurposeSegment; repeats: boolean }) {
  const state = routingState(segment)
  if (repeats && state === "awaiting") {
    return (
      <span title="Repeats another item: decide on the item it repeats" style={{ ...GLYPH_CELL, color: PALETTE.faint }}>
        <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={ICON} />
        <span className="sr-only">repeats another item; decide on the item it repeats</span>
      </span>
    )
  }
  if (state === "held") {
    return (
      <span title={`Held, not routed now${segment.hold?.note ? `: ${segment.hold.note}` : ""} (${segment.hold?.by})`} style={GLYPH_CELL}>
        <CirclePause aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
        <span className="sr-only">held</span>
      </span>
    )
  }
  if (state === "awaiting") {
    return (
      <span title="Awaiting a routing decision" style={{ ...GLYPH_CELL, color: PALETTE.faint }}>
        <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={ICON} />
        <span className="sr-only">awaiting a routing decision</span>
      </span>
    )
  }
  const times = segment.routes.length
  return (
    <span title={`Routed ${times === 1 ? "once" : `${times} times`}`} style={{ ...GLYPH_CELL, color: PALETTE.textDim }}>
      <Signpost aria-hidden size={15} strokeWidth={1.9} style={ICON} />
      <span className="sr-only">routed {times === 1 ? "once" : `${times} times`}</span>
    </span>
  )
}

/** An item's owner and what it leaves open, as their own lines. */
export function SegmentFields({ segment, purpose, record, indent = 46 }: { segment: PurposeSegment; purpose: PurposeKind; record: ScreenwalkRegistration; indent?: number }) {
  // An owner is asked of a follow-up and what is left open of a stretch not finished: unknown is said, not left out.
  const wantsOwner = purpose === "follow-up"
  const wantsOpen = purpose === "unfinished" || !!segment.unfinished
  return (
    <>
      {(segment.owner || wantsOwner) && (
        <span className="miadi-facts" style={{ ...FACTS, paddingLeft: indent }}>
          <Fact label="belongs to" title={segment.owner?.by ? `as ${segment.owner.by} names it` : undefined}>
            {segment.owner ? `${segment.owner.name}${segment.owner.by ? ` (per ${segment.owner.by})` : ""}` : "not recorded"}
          </Fact>
        </span>
      )}
      {(segment.left_open || wantsOpen) && (
        <span style={{ ...BODY, alignItems: "flex-start", display: "flex", fontSize: 13, gap: 6, paddingLeft: indent }}>
          <DoorOpen aria-hidden size={14} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 3 }} />
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
            <span style={{ color: PALETTE.text }}>Left open: </span>
            {segment.left_open ?? <span style={{ color: PALETTE.faint }}>not recorded</span>}
          </span>
        </span>
      )}
      {segment.same_as && (
        <span style={{ ...BODY, alignItems: "center", display: "flex", fontSize: 13, gap: 6, paddingLeft: indent }}>
          <Repeat2 aria-hidden size={14} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint }} />
          <span>
            the same as{" "}
            <a href={`#${itemAnchor(segment.same_as)}`} className="miadi-press" style={{ color: PALETTE.accent, textDecoration: "none" }}>
              {refWords(segment.same_as, record)}
            </a>
          </span>
        </span>
      )}
    </>
  )
}

const STATE_WORDS: Record<HeardName["state"], string> = { unconfirmed: "not settled", confirmed: "likely name confirmed", corrected: "corrected", "as-heard": "the name as heard is right" }

/** Names as the questioning heard them, with the name each most likely is; a person settles each one. */
export function NamesAsHeard({ record, canSettle }: { record: ScreenwalkRegistration; canSettle: boolean }) {
  if (!record.names.length) return null
  return (
    <>
      <Sub icon={<Ear aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Names as heard</Sub>
      <p style={{ ...BODY, color: PALETTE.faint, fontSize: 13, marginBottom: 6 }}>
        A model that listens without a transcript writes names as it hears them. Each name keeps the words heard and the name it most likely is, until a person settles it.{" "}
        <Link href="/screenwalks/names" className="miadi-press" style={{ color: PALETTE.accent, textDecoration: "none" }}>
          Every name as heard, across the registry
        </Link>
        .
      </p>
      <ul id="names" style={{ ...LIST, scrollMarginTop: 80 }}>
        {record.names.map((n) => (
          <li key={n.id} style={LINE}>
            <span style={GLYPH_CELL} title={STATE_WORDS[n.state]}>
              {n.state === "unconfirmed" ? <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint }} /> : <CircleCheck aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />}
              <span className="sr-only">{STATE_WORDS[n.state]}</span>
            </span>
            <span style={{ ...WORDS, display: "grid", gap: 2 }}>
              <span>
                <span>“{n.heard}”</span>
                <span style={{ color: PALETTE.textDim }}> heard; </span>
                {n.confirmed ? (
                  <span>settled as {n.confirmed.name}</span>
                ) : n.likely ? (
                  <span>
                    likely <span style={{ color: PALETTE.text }}>{n.likely}</span>
                  </span>
                ) : (
                  <span style={{ color: PALETTE.textDim }}>no likely name read</span>
                )}
              </span>
              {n.note && <span style={{ color: PALETTE.textDim, fontSize: 13 }}>{n.note}</span>}
              <span className="miadi-facts" style={FACTS}>
                <span>{STATE_WORDS[n.state]}</span>
                {n.likely_by && !n.confirmed && <Fact label="likely name read by">{shortName(n.likely_by)}</Fact>}
                {n.confirmed && <Fact label="by">{shortName(n.confirmed.by)} on {day(n.confirmed.at)}</Fact>}
                {n.where?.length ? <Fact label="heard in">{n.where.map((w) => refWords(w, record)).join(", ")}</Fact> : null}
              </span>
            </span>
            {canSettle && n.state === "unconfirmed" && <SettleName id={record.screenwalk} revision={record.revision} name={n.id} heard={n.heard} likely={n.likely} />}
          </li>
        ))}
      </ul>
    </>
  )
}

/** Each topic with every timeframe the answers gave it, none chosen over the others. */
export function Topics({ record }: { record: ScreenwalkRegistration }) {
  if (!record.topics.length) return null
  return (
    <>
      <Sub icon={<Waypoints aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Topics, every place the answers put them</Sub>
      <p style={{ ...BODY, color: PALETTE.faint, fontSize: 13, marginBottom: 6 }}>
        Different question sets place one topic at different times. Every placement is kept with the set that gave it; none of them is chosen over the others until a person checks them.
      </p>
      <ul style={{ ...LIST, gap: 10 }}>
        {record.topics.map((t) => (
          <li key={t.id} style={{ ...CARD, display: "grid", gap: 6, gridTemplateColumns: "minmax(0, 1fr)", minWidth: 0, padding: "10px 12px" }}>
            <span style={{ color: PALETTE.text, fontSize: 15, overflowWrap: "anywhere" }}>{t.label}</span>
            {t.note && <span style={{ ...BODY, fontSize: 13 }}>{t.note}</span>}
            <ul style={LIST}>
              {t.placements.map((p, i) => (
                <li key={i} style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 }}>
                  <PlacementChip p={p} video={record.video} />
                  {p.ref && (
                    <a href={`#${itemAnchor(p.ref)}`} className="miadi-press" style={{ color: PALETTE.accent, fontSize: 12, textDecoration: "none" }}>
                      {refWords(p.ref, record)}
                    </a>
                  )}
                  {p.note && <span style={{ color: PALETTE.textDim, fontSize: 13, minWidth: 0, overflowWrap: "anywhere" }}>{p.note}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  )
}

const KIND_WORDS = { segment: "segment", purpose: "", topic: "topic", source: "source", question: "question", observation: "reading" } as const

/** Every timeframe the registration holds, in the order of the video, with everything that sits there. */
export function Moments({ record }: { record: ScreenwalkRegistration }) {
  const rows = momentIndex(record)
  if (!rows.length) return null
  const shared = rows.filter((m) => m.entries.length > 1).length
  return (
    <>
      <Sub icon={<Clock aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>The video by moment</Sub>
      <details style={{ ...CARD, padding: "8px 12px" }}>
        <summary className="miadi-press screenwalk-summary" style={SUMMARY}>
          <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {rows.length} timeframes, {shared} of them shared by several items
        </summary>
        <ol style={{ ...LIST, gap: 8, marginTop: 8 }}>
          {rows.map((m) => (
            <li key={`${m.start}-${m.end}`} style={{ borderTop: `1px solid ${PALETTE.borderSubtle}`, display: "grid", gap: 2, minWidth: 0, paddingTop: 6 }}>
              <SeekButton at={m.start} end={m.end !== m.start ? m.end : undefined} />
              <ul style={{ ...LIST, gap: 2, paddingLeft: 8 }}>
                {m.entries.map((e, i) => (
                  <li key={i} style={{ color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, minWidth: 0, overflowWrap: "anywhere" }}>
                    <span style={SET}>
                      {e.list ?? KIND_WORDS[e.kind]}
                      {e.ref ? ` ${e.ref.split("/").pop()}` : ""} · {e.set}
                    </span>{" "}
                    {e.words}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </details>
    </>
  )
}

/** The other readings of the video: concepts, values, factory sessions, cautions, correlations, each with its time when given. */
export function Readings({ record }: { record: ScreenwalkRegistration }) {
  const obs = record.knowledge.observations ?? []
  if (!obs.length) return null
  const kinds = [...new Set(obs.map((o) => o.kind))]
  return (
    <>
      <Sub icon={<NotebookText aria-hidden size={15} strokeWidth={1.9} style={ICON} />}>Other readings of the video</Sub>
      <details style={{ ...CARD, padding: "8px 12px" }}>
        <summary className="miadi-press screenwalk-summary" style={SUMMARY}>
          <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {obs.length} readings: {kinds.join(", ")}
        </summary>
        <ul style={{ ...LIST, gap: 8, marginTop: 8 }}>
          {obs.map((o, i) => (
            <li key={i} id={itemAnchor(`observations/${i}`)} style={{ display: "grid", gap: 2, minWidth: 0, scrollMarginTop: 80 }}>
              <span style={LINE}>
                <span style={{ ...SET, alignItems: "center", display: "inline-flex", minHeight: 34, minWidth: 88 }}>
                  {i + 1}. {o.kind}
                </span>
                {o.at && <SeekButton at={o.at} />}
                <span style={{ ...WORDS, color: o.kind === "caution" ? PALETTE.text : PALETTE.textDim }}>{o.text}</span>
              </span>
              <AlsoAt placements={o.placements} video={record.video} />
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}
