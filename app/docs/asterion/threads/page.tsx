import type React from "react"
import { Fragment } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Code, IssuePill, Section } from "../../mighty-eagle/_components/ui"
import { Arrow, Box, Dots, Figure, Flow, GuideIssues, GuideShell, TONE, type Tone } from "../_ui"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Threads"),
  description:
    "Threads in the Miadi factory, as decided on 2026-10-07: a thread is a concern a reader follows, kept by one source, with a wanted result and one of six states. A ceremony is a room whose turns form a discussion.",
}

/** First written 2026-10-06 as Mia's reading; rewritten to the model Guillaume decided on this date. */
const DECIDED_ON = "2026-10-07"

/** D12 as worded in the revised miadisabelle/asterion#20. */
const DEFINITION =
  "A thread is a concern someone opens and others can follow until it ends. It names a wanted result, carries a state, and one source keeps it. Its beats are what happened about it, in the order they happened. One beat can belong to several threads, and a thread can outlive the room where it was opened."

const SHORT_FORM = "A thread is what we follow. Its beats are what happened about it, in order."

/** D10, the first version, kept only as what was superseded. */
const FIRST_VERSION =
  "A thread is an ordered line of beats that a person can follow from where it opened to where it resolved."

const PIECES: { tone: Tone; glyph: string; name: string; table: string; says: string }[] = [
  {
    tone: "tension",
    glyph: "📈",
    name: "Tension",
    table: "tensions",
    says: "A chart. It says where things are now, what we want to exist, and the steps that get us there.",
  },
  {
    tone: "beat",
    glyph: "●",
    name: "Beat",
    table: "narrative_beats",
    says: "One moment that happened. A turn someone spoke. A step that got done. A commit.",
  },
  {
    tone: "thread",
    glyph: "🧵",
    name: "Thread",
    table: "narrative_threads",
    says: "A concern you follow. It wants something, it is in some state, and its beats tell you what happened about it.",
  },
]

const NOT_A_THREAD: { name: string; is: string }[] = [
  { name: "A tension", is: "holds a wanted outcome and a current reality as structure. A chart thread reads its wanted result from its first chart instead of copying it." },
  { name: "A ceremony", is: "is a room with an intention. It hosts discussions and several threads." },
  { name: "A discussion", is: "is the ordered turns of a room, open or paused. It refers to the threads it touches and never resolves them by itself." },
  { name: "A session", is: "is where an agent runs." },
  { name: "An announcement", is: "is a seat's notice before it touches a shared surface. It is a coordination record, and it can be a beat in the thread it serves." },
]

/** Three beats published to two concerns. */
const SHARED_BEATS: { beat: string; threads: ("A" | "B")[] }[] = [
  { beat: "Ada names the defect", threads: ["A"] },
  { beat: "the fix lands in a commit", threads: ["A", "B"] },
  { beat: "the release is published", threads: ["B"] },
]

/** D16: thread_type names the keeper. Codes are miadisabelle/asterion#20's. */
const KEEPERS: {
  code: string
  type: string
  tone: Tone
  status: string
  keptBy: string
  wanted: string
  state: string
}[] = [
  {
    code: "TT1",
    type: "chart",
    tone: "tension",
    status: "built",
    keptBy: "A chart memory: the first chart and the charts grown from it.",
    wanted: "The first chart's desired outcome.",
    state: "The first chart's status.",
  },
  {
    code: "TT5",
    type: "ledger",
    tone: "consent",
    status: "not built",
    keptBy: "A ceremony's thread ledger (miadi.ceremony-thread-ledger.v1).",
    wanted: "The thread's desired_result.",
    state: "The thread's state.",
  },
  {
    code: "TT3",
    type: "seat",
    tone: "beat",
    status: "not built",
    keptBy: "A seat: a row of its INDEX.md, or a branch it opens in a session.",
    wanted: "The concern the row names.",
    state: "The row's state word.",
  },
  {
    code: "TT4",
    type: "issue",
    tone: "muted",
    status: "open, Q3",
    keptBy: "An inquiry's GitHub issue, if Q3 says yes.",
    wanted: "The issue's Desired State.",
    state: "Open or closed.",
  },
]

const STATES = ["emerging", "active", "resolved", "deferred", "blocked", "superseded"]

/** How a chart thread's state is read from its first chart (a0a7127). */
const CHART_STATES: { word: string; state: string }[] = [
  { word: "active", state: "active" },
  { word: "paused", state: "deferred" },
  { word: "resolved", state: "resolved" },
  { word: "any other word", state: "no state" },
]

const ROOM_MAPPING: { wheel: string; asterion: string; built: boolean }[] = [
  { wheel: "Circle", asterion: "Project", built: true },
  { wheel: "Talking circle (a ceremony)", asterion: "Room (table name open, Q8)", built: false },
  { wheel: "Its turns, in order", asterion: "One discussion", built: false },
  { wheel: "A turn", asterion: "A beat held by the discussion", built: false },
  { wheel: "Its closing record", asterion: "The room's closed-at time", built: false },
  { wheel: "A concern a turn names", asterion: "A thread", built: false },
]

const ADA_ROOM: { at: string; who: string; words: string; fate: "open" | "in" | "held" | "close"; why: string }[] = [
  { at: "10:00", who: "Ada", words: "opens a talking circle: “Name what the week taught us”", fate: "open", why: "Ada facilitates and said yes, so the room opens with one discussion." },
  { at: "10:05", who: "Ada", words: "“We begin by listening. Each of us says one thing.”", fate: "in", why: "Ada said yes. Bo witnessed it and is named. Cy witnessed it too, and is not named, because Cy has not said yes." },
  { at: "10:10", who: "Bo", words: "“The tests caught it before anyone saw it.”", fate: "in", why: "Bo said yes. If this turn named a concern, such as the defect the tests caught, that concern would be a thread of its own." },
  { at: "10:20", who: "Cy", words: "(not shown)", fate: "held", why: "Cy took back the yes. Cy's words stay out of the discussion." },
  { at: "11:00", who: "Ada", words: "closes the circle", fate: "close", why: "The room closes. Any thread opened in it keeps its own state and can go on in another room." },
]

const FATE: Record<(typeof ADA_ROOM)[number]["fate"], { mark: string; cls: string }> = {
  open: { mark: "▶", cls: "text-emerald-300" },
  in: { mark: "✓", cls: "text-emerald-300" },
  held: { mark: "✕", cls: "text-rose-300" },
  close: { mark: "■", cls: "text-neutral-300" },
}

const ROLES: { who: string; yesCarries: string }[] = [
  { who: "The facilitator", yesCarries: "the circle and its rooms" },
  { who: "Each speaker", yesCarries: "their own turns" },
  { who: "Each witness", yesCarries: "their name next to a turn" },
]

const NAMES: { called: string; now: string }[] = [
  { called: "Asterion's narrative thread", now: "thread" },
  { called: "An inquiry's GitHub issue and its comments", now: "issue (@miadi/inquiry-weave 0.16.4)" },
  { called: "A seat's notes in .mino/threads/", now: "announcement, a coordination record (D15)" },
  { called: "An agent session", now: "session" },
  { called: "Comments on an artifact or a doc", now: "comment thread" },
]

const OPEN_QUESTIONS: { code: string; title: string; body: string; issue: string }[] = [
  {
    code: "Q8",
    title: "What is the room's table called?",
    body: "Asterion has no table for a ceremony today. The recommendation is a table keyed like the other copies, holding the circle, the intention, the subject, the episode, a state and the opened and closed times, with narrative_discussions pointing at it. The name, ceremonies or rooms, is Guillaume's to choose.",
    issue: "miadisabelle/asterion#22",
  },
  {
    code: "Q3",
    title: "Does an inquiry's issue become a thread?",
    body: "Either an issue is a thread of type issue (TT4), or it stays an issue that a seat thread links to.",
    issue: "miadisabelle/asterion#20",
  },
]

const BUILT: { what: string; where: string }[] = [
  { what: "A thread carries a state, its keeper's word, opened and resolved times, and what it supersedes or split from (migration 002, A50).", where: "851a033" },
  { what: "A chart thread is type chart and reads its state and opening from its first chart (A51).", where: "a0a7127" },
  { what: "A thread the record no longer draws is kept and marked superseded, pointing at the thread that now holds its charts.", where: "cc8b31b" },
  { what: "Opening a chart thread shows its charts and their beats in the order they happened.", where: "89a2ef7" },
  { what: "A chart beat keeps the time it happened, not the time it was copied.", where: "1718b73" },
]

const NOT_BUILT: string[] = [
  "The room and discussion tables, and the ceremony mapper that writes them (A52, A48). The first consented ceremony copy waits for them.",
  "A beat held by several threads directly (A43). Chart beats already reach every thread of their chart.",
  "The ledger and seat mappers. The ledger's schema has to be published first (A53).",
  "ThreadType and the keeper table exported as data from @miadi/asterion (A36).",
]

/** What the 2026-10-06 version of this page flagged, and where each went. */
const FIRST_FLAGS: { flagged: string; now: string }[] = [
  { flagged: "A chart thread's page showed no beats.", now: "Resolved, 89a2ef7." },
  { flagged: "A chart beat showed the time it was copied.", now: "Resolved, 1718b73." },
  { flagged: "A beat could belong to one thread only.", now: "Narrowed: chart beats reach every thread of their chart. A join for directly held beats is A43." },
  { flagged: "Nothing linked a thread to an episode.", now: "Answered: the episode stays in metadata until a reader needs to filter by it." },
  { flagged: "What closes a chart thread?", now: "Answered: its first chart's status." },
  { flagged: "Is a circle's diary part of the thread?", now: "Stays out. The ceremony mapper reads no diary." },
  { flagged: "Does an agent's yes need a person's approval?", now: "An agent's yes counts like anyone's. Whether a person must approve it is Guillaume's to decide (miadisabelle/asterion#11)." },
  { flagged: "Whose turn is a turn someone else posted?", now: "The wheel keeps only the speaker. Showing the poster needs Miadi and the wheel to keep it." },
]

function DecisionChip({ code, label, issue }: { code: string; label: string; issue: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300 border border-emerald-500/40 rounded px-1.5 py-0.5">
        {code} · {label}
      </span>
      <IssuePill issue={issue} />
    </span>
  )
}

function ChartNode({ label, beats, child = false }: { label: string; beats: number; child?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${child ? "ml-6 md:ml-10" : ""}`}>
      {child && (
        <span aria-hidden="true" className="font-mono text-neutral-500">
          └
        </span>
      )}
      <div className={`flex-1 rounded-lg border-2 px-3 py-2 ${TONE.tension.box}`}>
        <div className={`font-mono text-xs font-bold ${TONE.tension.title}`}>{label}</div>
        <div className="mt-1 flex items-center gap-2">
          <Dots tone="beat" n={beats} />
          <span className="font-mono text-[11px] text-neutral-400">{beats} beats on this chart</span>
        </div>
      </div>
    </div>
  )
}

export default function AsterionThreadsPage() {
  return (
    <GuideShell trail={[{ href: "/docs/asterion", label: "asterion" }, { label: "threads" }]}>
      <header className="mb-10">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-400 mb-2">
          Decided {DECIDED_ON} · miadisabelle/asterion#20, miadisabelle/asterion#21, miadisabelle/asterion#22
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          Threads
        </h1>
        <p className="text-base md:text-lg text-neutral-300 leading-relaxed">
          A thread is a concern you can follow. Someone opens it because they want something. It is in some state.
          Its beats tell you what happened about it, in order, without you having been there.
        </p>
        <p className="text-base text-neutral-400 leading-relaxed mt-3">
          Guillaume decided this on {DECIDED_ON}. Asterion is planned to move into jgwill/Miadi, so this page is
          about threads across the whole Miadi factory, read through Asterion&apos;s code and its issues.
        </p>
      </header>

      <Section eyebrow="1 · The definition" title="A thread is a concern">
        <div className={`rounded-xl border-2 p-4 md:p-5 mb-4 ${TONE.thread.box}`}>
          <div className="mb-3">
            <DecisionChip code="D12" label={`taken ${DECIDED_ON}`} issue="miadisabelle/asterion#20" />
          </div>
          <p className="text-sm md:text-base text-neutral-100 leading-relaxed">{DEFINITION}</p>
          <p className="text-sm text-neutral-300 leading-relaxed mt-3 border-t border-neutral-700 pt-3">
            <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 block mb-1">short form</span>
            <em>{SHORT_FORM}</em>
          </p>
        </div>

        <div className="rounded-xl border border-dashed border-neutral-700 bg-neutral-950 p-4 mb-6">
          <div className="font-mono text-[10px] uppercase tracking-widest text-neutral-400 mb-2">
            D10 · the first version · superseded by D12
          </div>
          <p className="text-sm text-neutral-400 leading-relaxed line-through decoration-neutral-600">{FIRST_VERSION}</p>
          <p className="text-sm text-neutral-300 leading-relaxed mt-2">
            That sentence describes a discussion, the turns of a room in order. The first version of this page read
            threads the same way.
          </p>
        </div>

        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-3">
          The definition comes from Guillaume. On 2026-08-25, in Episode 339 (<Code size="sm">miadi-chronicle://339</Code>),
          he told Mia that what she was closing as a dialogue:
        </p>
        <blockquote className="border-l-2 border-emerald-500/60 pl-4 text-sm md:text-base text-neutral-200 italic leading-relaxed mb-3">
          &ldquo;feels more like a thread. We open a thread on something. It&apos;s like a channel, we talk about it
          there, and when it&apos;s resolved we close it.&rdquo;
        </blockquote>
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed">
          Mia rewrote her model that evening and kept a ledger of 16 threads, each with a wanted result and a state.
        </p>
      </Section>

      <Section eyebrow="2 · The pieces" title="Tensions, beats and threads">
        <div className="flex flex-col md:flex-row gap-3 mb-6">
          {PIECES.map((p) => (
            <Box key={p.name} tone={p.tone} title={`${p.glyph}  ${p.name}`} className="flex-1">
              <p>{p.says}</p>
              <div className="font-mono text-[11px] text-neutral-400 mt-2">table: {p.table}</div>
            </Box>
          ))}
        </div>
        <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">what a thread is not</div>
        <dl className="space-y-2 text-sm leading-relaxed">
          {NOT_A_THREAD.map((n) => (
            <div key={n.name} className="flex flex-col sm:flex-row sm:gap-3">
              <dt className="font-mono text-neutral-100 sm:w-40 shrink-0">{n.name}</dt>
              <dd className="text-neutral-300">{n.is}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section eyebrow="3 · One beat, several threads" title="A moment belongs to every concern it touched">
        <Figure caption="The commit belongs to both threads. A chart beat already reaches every thread its chart belongs to. A beat held directly, such as a turn or a ledger's evidence, still has one thread today, and a join that lets it have several is planned (A43).">
          <div className="grid grid-cols-2 gap-3 mb-4">
            {(["A", "B"] as const).map((t) => (
              <Box key={t} tone="thread" title={`🧵 Thread ${t}`}>
                {t === "A" ? "wanted: the defect is gone" : "wanted: the release is out"}
                <div className="font-mono text-[11px] text-neutral-400 mt-1">state: {t === "A" ? "resolved" : "active"}</div>
              </Box>
            ))}
          </div>
          <div className="space-y-2">
            {SHARED_BEATS.map((b) => (
              <div key={b.beat} className="grid grid-cols-2 gap-3">
                {(["A", "B"] as const).map((t) =>
                  b.threads.includes(t) ? (
                    <div key={t} className={`rounded-lg border px-3 py-2 text-sm ${TONE.beat.box} text-neutral-100`}>
                      ● {b.beat}
                    </div>
                  ) : (
                    <div key={t} className="rounded-lg border border-dashed border-neutral-800 px-3 py-2" aria-hidden="true" />
                  ),
                )}
              </div>
            ))}
          </div>
        </Figure>
      </Section>

      <Section eyebrow="4 · A ceremony" title="A ceremony is a room">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          A ceremony is not a thread. It is a <strong className="text-neutral-100">room</strong> with an intention. Its
          turns, in order, form a <strong className="text-neutral-100">discussion</strong>. The concerns the discussion
          touches are <strong className="text-neutral-100">threads</strong>. Each one ends in its own way.
        </p>
        <div className="flex flex-wrap gap-3 mb-4">
          <DecisionChip code="D14" label={`taken ${DECIDED_ON}`} issue="miadisabelle/asterion#22" />
        </div>
        <Figure caption="Closing a thread never closes the room. Closing the room leaves each thread resolved, deferred or still active, and a thread can go on in another ceremony. The discussion is its own table, narrative_discussions, open or paused, because a thread's states are not a discussion's.">
          <div className={`rounded-2xl border-2 p-3 md:p-4 ${TONE.consent.box}`}>
            <div className={`font-mono text-xs font-bold ${TONE.consent.title} mb-1`}>🏠 room · the ceremony</div>
            <div className="text-xs text-neutral-300 mb-3">has an intention · closes when the intention is integrated</div>
            <div className="flex flex-col md:flex-row gap-2 md:items-stretch">
              <div className={`rounded-xl border-2 p-3 md:flex-[1.3] ${TONE.beat.box}`}>
                <div className={`font-mono text-xs font-bold ${TONE.beat.title} mb-1`}>💬 discussion</div>
                <div className="text-xs text-neutral-300 mb-2">turns in order · open or paused</div>
                <div className="flex flex-wrap gap-1">
                  {["turn 1", "turn 2", "turn 3", "turn 4"].map((t) => (
                    <span key={t} className="font-mono text-[11px] rounded border border-sky-500/40 px-1.5 py-0.5 text-sky-200">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <Arrow label="refers to" />
              <div className="flex flex-col gap-2 md:flex-1">
                <Box tone="thread" title="🧵 a concern">resolved</Box>
                <Box tone="thread" title="🧵 another concern">still active, continues elsewhere</Box>
              </div>
            </div>
          </div>
        </Figure>
      </Section>

      <Section eyebrow="5 · The keepers" title="The type names who keeps the thread">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Every thread is kept by one source. <Code size="sm">thread_type</Code> says which one, and the keeper is
          where the thread&apos;s wanted result and state are read from.
        </p>
        <div className="mb-4">
          <DecisionChip code="D16" label={`taken ${DECIDED_ON}`} issue="miadisabelle/asterion#20" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 mb-4">
          {KEEPERS.map((k) => (
            <div key={k.type} className={`rounded-xl border-2 p-4 ${TONE[k.tone].box}`}>
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <span className={`font-mono text-sm font-bold ${TONE[k.tone].title}`}>
                  {k.type} <span className="text-neutral-400 font-normal text-xs">{k.code}</span>
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">{k.status}</span>
              </div>
              <dl className="space-y-2 text-sm">
                {(
                  [
                    ["kept by", k.keptBy],
                    ["wanted result read from", k.wanted],
                    ["state read from", k.state],
                  ] as const
                ).map(([label, v]) => (
                  <div key={label}>
                    <dt className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">{label}</dt>
                    <dd className="text-neutral-200 leading-relaxed">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed">
          The <Code size="sm">ceremony</Code> type built on 2026-10-06 is withdrawn, because a ceremony is a room. No
          ceremony had been copied into Asterion, so nothing needed moving.
        </p>
      </Section>

      <Section eyebrow="6 · States" title="Six states, and the keeper's own word">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          A thread is in one of six states. It also keeps when it opened, when it resolved, and which thread it
          supersedes or split from. The keeper&apos;s own word sits beside the state, so nothing the keeper wrote is
          lost: Mino&apos;s &ldquo;delegated&rdquo; or &ldquo;awaiting merge&rdquo; stays as written.
        </p>
        <div className="flex flex-wrap gap-3 mb-4">
          <DecisionChip code="D13" label={`taken ${DECIDED_ON}`} issue="miadisabelle/asterion#20" />
          <DecisionChip code="D17" label={`taken ${DECIDED_ON}`} issue="miadisabelle/asterion#20" />
        </div>
        <div className="flex flex-wrap gap-2 mb-6">
          {STATES.map((s) => (
            <span key={s} className={`font-mono text-xs rounded-full border px-3 py-1 ${TONE.thread.box} ${TONE.thread.title}`}>
              {s}
            </span>
          ))}
        </div>
        <Figure caption="A chart thread reads its state from its first chart, and keeps the chart's word in state_note. On 2026-10-07 the 3 public chart threads were 1 active and 2 superseded: their first charts now belong to the bigger family, so each points at the thread that holds it.">
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-x-2 gap-y-2">
            <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">first chart says</div>
            <div />
            <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">thread state</div>
            {CHART_STATES.map((c) => (
              <Fragment key={c.word}>
                <Box tone="tension" title={c.word} />
                <span aria-hidden="true" className="self-center text-xl text-neutral-400">
                  →
                </span>
                <Box tone={c.state === "no state" ? "muted" : "thread"} title={c.state} />
              </Fragment>
            ))}
          </div>
        </Figure>
      </Section>

      <Section eyebrow="7 · Keeper one, live" title="A chart thread">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Agents write charts into coaia-narrative memory files. A step in a chart can grow its own smaller chart. A
          chart and every chart grown from it make a family, and the first chart is the record. When a family carries
          at least one beat, Asterion makes one thread for it. How the files reach Asterion is on the{" "}
          <Link href="/docs/asterion/coaia-narrative" className="text-emerald-300 underline underline-offset-2">
            coaia-narrative
          </Link>{" "}
          page.
        </p>
        <Figure caption="One chart family as one thread. Asterion holds 17 of these, made from 96 charts. Opening one shows its charts and their beats, in the order they happened.">
          <div className={`rounded-2xl border-2 p-3 md:p-4 space-y-2 ${TONE.thread.box}`}>
            <div className={`font-mono text-xs font-bold ${TONE.thread.title} mb-1`}>🧵 thread · type chart · state from the first chart</div>
            <ChartNode label="📈 the first chart: its desired outcome is the thread's wanted result" beats={3} />
            <ChartNode label="📈 a chart grown from step 1" beats={2} child />
            <ChartNode label="📈 a chart grown from step 3" beats={0} child />
          </div>
        </Figure>
      </Section>

      <Section eyebrow="8 · A circle in Asterion" title="Ada's room">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          In Miadi, people gather in circles, and a circle holds talking circles. All of it lives on the medicine wheel.
          Asterion will copy a talking circle as a room. None of the room side is built yet, and the first ceremony copy
          waits for it.
        </p>
        <Figure caption="The medicine wheel keeps the record and Asterion keeps a copy, with every row naming the circle it came from. The wheel has no discussion record yet, so the mapper will write one discussion per ceremony. A turn can name a concern only once the wheel's beat has a field for it, or a ledger names it.">
          {/* Pairs stay side by side on a phone, so each row still reads as one mapping. */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-x-2 gap-y-2">
            <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">medicine wheel</div>
            <div />
            <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">Asterion</div>
            {ROOM_MAPPING.map((m) => (
              <Fragment key={m.wheel}>
                <Box tone="consent" title={m.wheel} />
                <span aria-hidden="true" className="self-center text-xl text-neutral-400">
                  →
                </span>
                <Box tone={m.built ? "thread" : "muted"} title={m.asterion}>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">
                    {m.built ? "built" : "planned"}
                  </span>
                </Box>
              </Fragment>
            ))}
          </div>
        </Figure>

        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Ada, Bo and Cy are made up. Their circle is the test circle Asterion&apos;s tests run on. Ada and Bo said yes.
          Cy said yes, then took it back.
        </p>
        <Figure caption="What the room holds after one pass. Its discussion has two turns, one stays out, and the room is closed. A second talking circle has a turn that names no speaker, and it stays out too, because nobody can say yes for it.">
          <ol className="relative border-l-2 border-violet-500/50 ml-2 space-y-4">
            {ADA_ROOM.map((t) => (
              <li key={t.at} className="ml-5">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[9px] mt-1 flex h-4 w-4 items-center justify-center rounded-full bg-neutral-950 font-mono text-xs ${FATE[t.fate].cls}`}
                >
                  {FATE[t.fate].mark}
                </span>
                <div className="font-mono text-xs text-neutral-400">
                  {t.at} · <span className="text-neutral-200">{t.who}</span>
                </div>
                <div className={`text-sm ${t.fate === "held" ? "text-neutral-400 italic" : "text-neutral-100"}`}>{t.words}</div>
                <div className={`text-xs mt-0.5 ${FATE[t.fate].cls}`}>{t.why}</div>
              </li>
            ))}
          </ol>
        </Figure>
      </Section>

      <Section eyebrow="9 · The yes" title="Nobody's words go in without their yes">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          A yes is a consent record on the medicine wheel. It says who gives it, that it is given to Asterion, which
          circle it covers, and what for: <Code size="sm">asterion-projection</Code>. Asterion only reads these records.
          It never writes one, and no agent writes one for a person. The room shape changes nothing here.
        </p>
        <Figure caption="Each person's yes carries only their own part. Taking a yes back keeps the row and empties its words. Nothing is deleted. On 2026-10-06 the wheel held 0 consent records, and Miadi has no page yet where a person gives one.">
          <Flow>
            <Box tone="source" title="A person" className="md:flex-1">
              in the circle
            </Box>
            <Arrow label="gives" />
            <Box tone="consent" title="A yes on the wheel" className="md:flex-[1.4]">
              who · to Asterion · this circle · for projection
            </Box>
            <Arrow label="lets in" />
            <div className="flex flex-col gap-2 md:flex-[1.6]">
              {ROLES.map((r) => (
                <Box key={r.who} tone="thread" title={r.who}>
                  {r.yesCarries}
                </Box>
              ))}
            </div>
          </Flow>
        </Figure>
      </Section>

      <Section eyebrow="10 · One word" title="Thread means the narrative thread">
        <div className="overflow-x-auto rounded-lg border border-neutral-800 mb-4">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-800 bg-neutral-900">
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">used to be called a thread</th>
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">its name now</th>
              </tr>
            </thead>
            <tbody>
              {NAMES.map((n) => (
                <tr key={n.called} className="border-b border-neutral-800/60 last:border-b-0 align-top">
                  <td className="px-4 py-2 text-neutral-200">{n.called}</td>
                  <td className="px-4 py-2 font-mono text-xs text-emerald-300">{n.now}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-3">
          <DecisionChip code="D11" label="taken 2026-10-06" issue="miadisabelle/asterion#20" />
          <DecisionChip code="D15" label={`taken ${DECIDED_ON}`} issue="miadisabelle/asterion#20" />
        </div>
      </Section>

      <Section eyebrow="11 · Still open" title="Two questions">
        <div className="space-y-3">
          {OPEN_QUESTIONS.map((q) => (
            <div key={q.code} className="rounded-xl border-2 border-amber-500/50 bg-amber-500/5 p-4">
              <div className="flex flex-wrap items-baseline gap-3 mb-2">
                <span className="font-mono text-xs font-bold text-amber-300">{q.code}</span>
                <span className="font-mono text-sm font-semibold text-neutral-100">{q.title}</span>
                <IssuePill issue={q.issue} />
              </div>
              <p className="text-sm text-neutral-300 leading-relaxed">{q.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section eyebrow={`12 · Where it stands on ${DECIDED_ON}`} title="Built, and still to build">
        <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">built in miadisabelle/asterion</div>
        <ul className="space-y-2 mb-6">
          {BUILT.map((b) => (
            <li key={b.where} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-sm">
              <span className="font-mono text-xs text-emerald-300 shrink-0">{b.where}</span>
              <span className="text-neutral-300 leading-relaxed">{b.what}</span>
            </li>
          ))}
        </ul>
        <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">not built yet</div>
        <ul className="space-y-2 text-sm text-neutral-300 leading-relaxed list-disc pl-5">
          {NOT_BUILT.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Section>

      <Section eyebrow="13 · The first version" title="What this page flagged on 2026-10-06">
        <div className="overflow-x-auto rounded-lg border border-neutral-800">
          <table className="w-full text-left text-sm">
            <tbody>
              {FIRST_FLAGS.map((f) => (
                <tr key={f.flagged} className="border-b border-neutral-800/60 last:border-b-0 align-top">
                  <td className="px-4 py-2 text-neutral-200 sm:w-2/5">{f.flagged}</td>
                  <td className="px-4 py-2 text-neutral-400">{f.now}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <GuideIssues page="threads" />

      <footer className="border-t border-neutral-800 pt-6 text-xs text-neutral-400 leading-relaxed">
        <p className="font-mono">
          Rewritten on {DECIDED_ON} from the revised miadisabelle/asterion#20 and the comments on
          miadisabelle/asterion#21, miadisabelle/asterion#22 and miadisabelle/asterion#11, and from miadisabelle/asterion
          commits 851a033, a0a7127 and cc8b31b. Thread counts read from Asterion&apos;s API on {DECIDED_ON}.
        </p>
      </footer>
    </GuideShell>
  )
}
