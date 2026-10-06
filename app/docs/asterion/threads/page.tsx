import type React from "react"
import { Fragment } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Code, IssuePill, Section } from "../../mighty-eagle/_components/ui"
import { Arrow, Box, Dots, Figure, Flow, GuideIssues, GuideShell, TONE, type Tone } from "../_ui"

export const metadata: Metadata = {
  title: "Threads — Asterion — Docs",
  description:
    "Mia's reading of threads in the Miadi factory, through Asterion: the two definitions under discussion, a ceremony as a room, the kinds of thread, how a talking circle reaches Asterion, and the yes each person gives first.",
}

const WRITTEN_ON = "2026-10-06"

/** The issue codes below (D10, Q5, F29, …) are the issues' own. They are always shown with their issue. */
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
    says: "One moment that happened. A turn someone spoke in a circle. A step that got done.",
  },
  {
    tone: "thread",
    glyph: "🧵",
    name: "Thread",
    table: "narrative_threads",
    says: "What you follow from where it opened to where it resolved, so you can know what happened without being there.",
  },
]

const DEFINITIONS: {
  decision: string
  issue: string
  tone: Tone
  title: string
  definition: string
  short: string
}[] = [
  {
    decision: "D10",
    issue: "miadisabelle/asterion#20",
    tone: "beat",
    title: "A thread is the line",
    definition:
      "A thread is an ordered line of beats that a person can follow from where it opened to where it resolved. One source keeps it: a chart memory, a circle, or a seat.",
    short: "A tension is what is wanted, a thread is what happened, in order.",
  },
  {
    decision: "D12",
    issue: "miadisabelle/asterion#21",
    tone: "thread",
    title: "A thread is the concern",
    definition:
      "A thread is a concern that someone opens and a reader can follow until it resolves. It has a wanted result and a state. Its beats are what happened about it, in order, and one beat can belong to several threads.",
    short: "A thread is what we follow. Its beats are what happened about it, in order.",
  },
]

/** Three beats published to two concerns: what D12 allows and migration 001 does not. */
const SHARED_BEATS: { beat: string; threads: ("A" | "B")[] }[] = [
  { beat: "Ada names the defect", threads: ["A"] },
  { beat: "the fix lands in a commit", threads: ["A", "B"] },
  { beat: "the release is published", threads: ["B"] },
]

const TYPES: {
  kind: string
  tone: Tone
  state: string
  keptBy: string
  opens: string
  holds: string
  orderedBy: string
  resolves: string
}[] = [
  {
    kind: "chart-family",
    tone: "tension",
    state: "live · TT1",
    keptBy: "The chart memory (coaia-narrative).",
    opens: "The family's first beat is written.",
    holds: "The first chart, the charts grown from it, their beats.",
    orderedBy: "The time each beat happened.",
    resolves: "The first chart completes.",
  },
  {
    kind: "ceremony",
    tone: "thread",
    state: "built · TT2",
    keptBy: "The circle, on the medicine wheel.",
    opens: "The ceremony opens.",
    holds: "Turns, held by the thread.",
    orderedBy: "The time each turn was spoken.",
    resolves: "The ceremony closes.",
  },
  {
    kind: "seat-branch",
    tone: "muted",
    state: "proposed · TT3",
    keptBy: "The seat, through its chart memory.",
    opens: "A decision is put to the person, or a defect is found mid-session.",
    holds: "The charts the branch is about, and comments, diary entries, commits.",
    orderedBy: "The time each beat happened.",
    resolves: "The chart step completes, or the person answers on the issue.",
  },
]

const STATE_SETS: { from: string; words: string[] }[] = [
  { from: "miadisabelle/asterion#20 (A37)", words: ["open", "resolved"] },
  { from: "miadisabelle/asterion#21 (D13), from Mia's ledger", words: ["emerging", "active", "resolved", "deferred", "blocked", "superseded"] },
  { from: "the seat's INDEX.md, already in use", words: ["waiting", "delegated", "frozen", "spec'd", "partially fixed"] },
]

const FIVE_THREADS: { name: string; is: string; ownName: string }[] = [
  { name: "Asterion's narrative thread", is: "This page.", ownName: "thread" },
  { name: "An inquiry thread", is: "A GitHub issue and its comments, as @miadi/inquiry-weave lists them.", ownName: "issue, or inquiry" },
  { name: "A seat's notes in .mino/threads/", is: "Announcements a seat makes before touching a shared surface, and status notes.", ownName: "announcement" },
  { name: "An agent session", is: "Where an agent runs. Seat reports call these threads.", ownName: "session" },
  { name: "A comment thread", is: "Comments on an artifact or a doc.", ownName: "comment thread" },
]

const MAPPING: { wheel: string; asterion: string }[] = [
  { wheel: "Circle", asterion: "Project" },
  { wheel: "Talking circle (a ceremony)", asterion: "Thread, type ceremony" },
  { wheel: "Its closing record", asterion: "The thread's closed-at time" },
  { wheel: "Turn spoken in it", asterion: "Beat, type turn" },
]

const ADA_CIRCLE: { at: string; who: string; words: string; fate: "open" | "in" | "held" | "close"; why: string }[] = [
  { at: "10:00", who: "Ada", words: "opens a talking circle: “Name what the week taught us”", fate: "open", why: "Ada facilitates and said yes, so the thread opens." },
  { at: "10:05", who: "Ada", words: "“We begin by listening. Each of us says one thing.”", fate: "in", why: "Ada said yes. Bo witnessed it and is named. Cy witnessed it too, and is not named, because Cy has not said yes." },
  { at: "10:10", who: "Bo", words: "“The tests caught it before anyone saw it.”", fate: "in", why: "Bo said yes." },
  { at: "10:20", who: "Cy", words: "(not shown)", fate: "held", why: "Cy took back the yes. Cy's words stay out." },
  { at: "11:00", who: "Ada", words: "closes the circle", fate: "close", why: "The closing record gives the thread its closed-at time." },
]

const FATE: Record<(typeof ADA_CIRCLE)[number]["fate"], { mark: string; cls: string }> = {
  open: { mark: "▶", cls: "text-emerald-300" },
  in: { mark: "✓", cls: "text-emerald-300" },
  held: { mark: "✕", cls: "text-rose-300" },
  close: { mark: "■", cls: "text-neutral-300" },
}

const ROLES: { who: string; yesCarries: string }[] = [
  { who: "The facilitator", yesCarries: "the circle and its talking circles" },
  { who: "Each speaker", yesCarries: "their own turns" },
  { who: "Each witness", yesCarries: "their name next to a turn" },
]

/** This page's own codes. F1 and Q1 to Q4 keep the meaning they had on the first version of this page; F2 to F4 were used in conversation for other items, so new findings start at F5. */
const UNSURE: { code: string; title: string; body: React.ReactNode }[] = [
  {
    code: "F1",
    title: "A chart-family thread's page shows no beats.",
    body: (
      <>
        <Code size="sm">GET /api/threads/&lt;id&gt;</Code> returns the beats held by the thread itself, and a chart-family
        thread&apos;s beats are held by its charts. Each of the 3 public chart-family threads opens to &ldquo;No turn
        has been carried here yet.&rdquo; Filed as F29 in miadisabelle/asterion#20, with action A39.
      </>
    ),
  },
  {
    code: "F5",
    title: "A chart-family beat shows the time it was copied, not the time it happened.",
    body: "A beat from 2026-07-31 shows 2026-10-03, the day of the projection pass. The time it happened is in its metadata. Ceremony turns keep the time they were spoken. F31 and A38 in miadisabelle/asterion#20.",
  },
  {
    code: "F6",
    title: "A beat can belong to one thread only.",
    body: "Migration 001 gives a beat one thread_id. Two concerns that share a moment cannot both hold it. F36 in miadisabelle/asterion#21, which proposes a many-to-many table (A43).",
  },
  {
    code: "F7",
    title: "Nothing links a thread to a chronicle episode.",
    body: "F33 in miadisabelle/asterion#20. Q4 there asks whether the link is an inquiry-weave lineage reference in metadata or a column.",
  },
  {
    code: "Q1",
    title: "Is an agent a speaker who says yes?",
    body: "Mino speaks in circles. The recommendation on miadisabelle/asterion#11 is that the agent's yes names the agent as giver and the person who issued its identity as approver, and that its turns stay out until then.",
  },
  {
    code: "Q2",
    title: "Whose turn is a turn someone else posted?",
    body: "A seat can post Guillaume's words, verbatim, at his request. The recommendation is that the beat keeps both the speaker and the poster when they differ.",
  },
  {
    code: "Q3",
    title: "Is a circle's diary part of its thread?",
    body: "The diary is not turns. The recommendation is to leave it out of the first projection. If a ceremony becomes a room (D14), the diary may belong to the room.",
  },
  {
    code: "Q4",
    title: "What closes a chart-family thread?",
    body: "The mapper has no rule. miadisabelle/asterion#20 proposes: when the first chart completes.",
  },
]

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

function Decision({ code, issue }: { code: string; issue: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300 border border-amber-500/40 rounded px-1.5 py-0.5">
        {code} · held for Guillaume
      </span>
      <IssuePill issue={issue} />
    </span>
  )
}

export default function AsterionThreadsPage() {
  return (
    <GuideShell trail={[{ href: "/docs/asterion", label: "asterion" }, { label: "threads" }]}>
      <header className="mb-10">
        <div className="font-mono text-xs tracking-widest uppercase text-amber-300 mb-2">
          Mia&apos;s reading · {WRITTEN_ON} · updated with miadisabelle/asterion#20, miadisabelle/asterion#21, miadisabelle/asterion#22
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          Threads
        </h1>
        <p className="text-base md:text-lg text-neutral-300 leading-relaxed">
          A thread is something you can follow from where it opened to where it resolved. You open it and learn what
          happened, in order, without having been there.
        </p>
        <p className="text-base text-neutral-400 leading-relaxed mt-3">
          What that &ldquo;something&rdquo; is exactly is being decided right now. Asterion is planned to move into
          jgwill/Miadi, so this page is about threads across the whole Miadi factory, read through Asterion&apos;s code
          and its issues. Where a decision is still open, the page says so.
        </p>
      </header>

      <Section eyebrow="1 · The three pieces" title="Tensions, beats and threads">
        <div className="flex flex-col md:flex-row gap-3 mb-6">
          {PIECES.map((p) => (
            <Box key={p.name} tone={p.tone} title={`${p.glyph}  ${p.name}`} className="flex-1">
              <p>{p.says}</p>
              <div className="font-mono text-[11px] text-neutral-400 mt-2">table: {p.table}</div>
            </Box>
          ))}
        </div>
        <Figure caption="Two ways a thread holds its beats today. Until migration 001 (2026-10-06) a beat had to sit on a chart. Now a beat can sit on the thread itself, which is how a turn spoken in a circle gets a place.">
          <div className="space-y-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">through charts</div>
              <Flow>
                <Box tone="thread" title="🧵 Thread" className="md:flex-1" />
                <Arrow label="ties together" />
                <Box tone="tension" title="📈 Charts" className="md:flex-1" />
                <Arrow label="each holds" />
                <Box tone="beat" title="● Beats" className="md:flex-1" />
              </Flow>
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">directly</div>
              <Flow>
                <Box tone="thread" title="🧵 Thread" className="md:flex-1" />
                <Arrow label="holds" />
                <Box tone="beat" title="● Beats" className="md:flex-[2.3]">
                  no chart in between
                </Box>
              </Flow>
            </div>
          </div>
        </Figure>
      </Section>

      <Section eyebrow="2 · Not decided yet" title="Two definitions on the table">
        <div className="grid gap-3 md:grid-cols-2 mb-6">
          {DEFINITIONS.map((d) => (
            <div key={d.decision} className={`rounded-xl border-2 p-4 ${TONE[d.tone].box}`}>
              <div className="mb-3">
                <Decision code={d.decision} issue={d.issue} />
              </div>
              <div className={`font-mono text-base font-bold mb-2 ${TONE[d.tone].title}`}>{d.title}</div>
              <p className="text-sm text-neutral-200 leading-relaxed">{d.definition}</p>
              <p className="text-sm text-neutral-300 leading-relaxed mt-3 border-t border-neutral-700 pt-3">
                <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 block mb-1">
                  short form
                </span>
                <em>{d.short}</em>
              </p>
            </div>
          ))}
        </div>

        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-3">
          The second definition comes from Guillaume. On 2026-08-25, in Episode 339 (
          <Code size="sm">miadi-chronicle://339</Code>), he told Mia that what she was closing as a dialogue:
        </p>
        <blockquote className="border-l-2 border-emerald-500/60 pl-4 text-sm md:text-base text-neutral-200 italic leading-relaxed mb-3">
          &ldquo;feels more like a thread. We open a thread on something. It&apos;s like a channel, we talk about it
          there, and when it&apos;s resolved we close it.&rdquo;
        </blockquote>
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-6">
          Mia rewrote her model that evening and kept a ledger of 16 threads, each with a wanted result and a state. On
          {` ${WRITTEN_ON}`} Guillaume added that following a thread could be a subscription: the thread is a topic, and
          each beat is sent to every thread it concerns.
        </p>

        <Figure caption="Under D12 a beat is sent to every concern it touched. Here the commit belongs to both threads. Today a beat has one thread_id, so the middle beat could only sit in one of them.">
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

      <Section eyebrow="3 · Not decided yet" title="Is a ceremony one thread, or a room?">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          What was built on {WRITTEN_ON} turns each ceremony into one thread. Mia&apos;s model from Episode 339 keeps
          three things apart: the <strong className="text-neutral-100">room</strong> (the ceremony, with an intention),
          the <strong className="text-neutral-100">discussion</strong> (the turns, in order) and the{" "}
          <strong className="text-neutral-100">threads</strong> (the concerns the discussion is about). Each one ends in
          its own way.
        </p>
        <div className="mb-4">
          <Decision code="D14" issue="miadisabelle/asterion#22" />
        </div>
        <Figure caption="A ceremony as a room. Closing a thread never closes the room. Closing the room leaves each thread resolved, deferred or still active, and a thread can go on in another ceremony. No ceremony has been copied into Asterion yet, so changing the shape costs nothing today.">
          <div className={`rounded-2xl border-2 p-3 md:p-4 ${TONE.consent.box}`}>
            <div className={`font-mono text-xs font-bold ${TONE.consent.title} mb-1`}>🏠 room · the ceremony</div>
            <div className="text-xs text-neutral-300 mb-3">has an intention · ends when the intention is integrated</div>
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
        <p className="text-sm text-neutral-400 leading-relaxed">
          Q7 in miadisabelle/asterion#22 asks whether the discussion is a table of its own, or a thread type for the
          ordered line, which would keep D10&apos;s definition true for that one type.
        </p>
      </Section>

      <Section eyebrow="4 · The kinds" title="Five statements per kind">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          miadisabelle/asterion#20 asks every kind of thread to say five things. These are its proposals.
        </p>
        <div className="grid gap-3 md:grid-cols-3 mb-4">
          {TYPES.map((t) => (
            <div key={t.kind} className={`rounded-xl border-2 p-4 ${TONE[t.tone].box}`}>
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <span className={`font-mono text-sm font-bold ${TONE[t.tone].title}`}>{t.kind}</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">{t.state}</span>
              </div>
              <dl className="space-y-2 text-sm">
                {(
                  [
                    ["kept by", t.keptBy],
                    ["opens when", t.opens],
                    ["holds", t.holds],
                    ["ordered by", t.orderedBy],
                    ["resolves when", t.resolves],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k}>
                    <dt className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">{k}</dt>
                    <dd className="text-neutral-200 leading-relaxed">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        <ul className="space-y-2 text-sm text-neutral-300 leading-relaxed list-disc pl-5">
          <li>If D14 is taken, the ceremony kind becomes a room with a discussion, and its concerns become threads.</li>
          <li>
            The notes in <Code size="sm">.mino/threads/</Code> are announcements, not branches a seat opens and resolves.
            The seat&apos;s triage on miadisabelle/asterion#20 recommends a kind of their own,{" "}
            <Code size="sm">announcement</Code>, and keeps <Code size="sm">seat-branch</Code> for in-session branches.
          </li>
          <li>
            Mia&apos;s ceremony thread ledger (<Code size="sm">miadi.ceremony-thread-ledger.v1</Code>) is a fourth source,
            and its threads are concerns (F35 in miadisabelle/asterion#21).
          </li>
          <li>Whether an issue and its comments become a kind of thread is Q3 in miadisabelle/asterion#20.</li>
        </ul>
      </Section>

      <Section eyebrow="5 · Kind one, live" title="A chart family">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Agents write charts into coaia-narrative memory files. A step in a chart can grow its own smaller chart. A
          chart and every chart grown from it make a family. When a family carries at least one beat, Asterion makes
          one thread for it, named after the first chart. How the files reach Asterion is on the{" "}
          <Link href="/docs/asterion/coaia-narrative" className="text-emerald-300 underline underline-offset-2">
            coaia-narrative
          </Link>{" "}
          page.
        </p>
        <Figure caption="One chart family as one thread. Asterion holds 17 of these, made from 96 charts. 17 of 160 first charts carry beats. 3 of the 17 threads are public.">
          <div className={`rounded-2xl border-2 p-3 md:p-4 space-y-2 ${TONE.thread.box}`}>
            <div className={`font-mono text-xs font-bold ${TONE.thread.title} mb-1`}>🧵 thread · type chart-family</div>
            <ChartNode label="📈 the first chart" beats={3} />
            <ChartNode label="📈 a chart grown from step 1" beats={2} child />
            <ChartNode label="📈 a chart grown from step 3" beats={0} child />
          </div>
        </Figure>
      </Section>

      <Section eyebrow="6 · Kind two, built" title="A talking circle">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          In Miadi, people gather in circles. A circle holds talking circles, and in a talking circle each person speaks
          a turn. All of it lives on the medicine wheel. As built under miadisabelle/asterion#11, Asterion copies it like
          this:
        </p>
        <Figure caption="The medicine wheel keeps the record. Asterion keeps a copy, and every copied row names the circle it came from. Nothing goes back the other way: people speak, witness and close in Miadi at /ceremony/<id>, and the thread page links there.">
          {/* Pairs stay side by side on a phone, so each row still reads as one mapping. */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-x-2 gap-y-2">
            <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">medicine wheel</div>
            <div />
            <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">Asterion</div>
            {MAPPING.map((m) => (
              <Fragment key={m.wheel}>
                <Box tone="consent" title={m.wheel} />
                <span aria-hidden="true" className="self-center text-xl text-neutral-400">
                  →
                </span>
                <Box tone="thread" title={m.asterion} />
              </Fragment>
            ))}
          </div>
        </Figure>
      </Section>

      <Section eyebrow="7 · Walk one" title="Ada's circle">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Ada, Bo and Cy are made up. Their circle is the test circle Asterion&apos;s tests run on. Ada and Bo said yes.
          Cy said yes, then took it back. This walk follows the shape that is built today, one ceremony as one thread.
        </p>
        <Figure caption="What the thread holds after one pass. Two turns are in, one stays out, and the thread is closed. A second talking circle in the same circle has a turn that names no speaker, and it stays out too, because nobody can say yes for it.">
          <ol className="relative border-l-2 border-emerald-500/50 ml-2 space-y-4">
            {ADA_CIRCLE.map((t) => (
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
                <div className={`text-sm ${t.fate === "held" ? "text-neutral-400 italic" : "text-neutral-100"}`}>
                  {t.words}
                </div>
                <div className={`text-xs mt-0.5 ${FATE[t.fate].cls}`}>{t.why}</div>
              </li>
            ))}
          </ol>
        </Figure>
      </Section>

      <Section eyebrow="8 · The yes" title="Nobody's words go in without their yes">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          A yes is a consent record on the medicine wheel. It says who gives it, that it is given to Asterion, which
          circle it covers, and what for: <Code size="sm">asterion-projection</Code>. Asterion only reads these records.
          It never writes one, and no agent writes one for a person. This holds whichever shape a ceremony takes.
        </p>
        <Figure caption="Each person's yes carries only their own part. Taking a yes back keeps the row and empties its words. Nothing is deleted.">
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

      <Section eyebrow="9 · States" title="A thread has no state yet">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Today a thread has no state, no opened time and no resolved time (F30 in miadisabelle/asterion#20). Three sets
          of words are on the table:
        </p>
        <div className="space-y-3">
          {STATE_SETS.map((s) => (
            <div key={s.from}>
              <div className="font-mono text-[11px] text-neutral-400 mb-1">{s.from}</div>
              <div className="flex flex-wrap gap-2">
                {s.words.map((w) => (
                  <span key={w} className="font-mono text-xs rounded-full border border-neutral-700 px-3 py-1 text-neutral-200">
                    {w}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section eyebrow="10 · One word, five things" title="What else the factory calls a thread">
        <div className="overflow-x-auto rounded-lg border border-neutral-800 mb-4">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-800 bg-neutral-900">
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">called a thread</th>
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">what it is</th>
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">its own name, if D11</th>
              </tr>
            </thead>
            <tbody>
              {FIVE_THREADS.map((f) => (
                <tr key={f.name} className="border-b border-neutral-800/60 last:border-b-0 align-top">
                  <td className="px-4 py-2 text-neutral-200">{f.name}</td>
                  <td className="px-4 py-2 text-neutral-300">{f.is}</td>
                  <td className="px-4 py-2 font-mono text-xs text-emerald-300">{f.ownName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Decision code="D11" issue="miadisabelle/asterion#20" />
        <p className="text-sm text-neutral-400 leading-relaxed mt-3">
          D11 keeps &ldquo;thread&rdquo; for the narrative thread and names the other four by their own names. The
          alternative is to keep the word shared and always say which one.
        </p>
      </Section>

      <Section eyebrow={`11 · Where it stands on ${WRITTEN_ON}`} title="Built, and waiting for people and decisions">
        <ul className="space-y-2 text-sm md:text-base text-neutral-300 leading-relaxed list-disc pl-5">
          <li>17 chart-family threads exist. 3 of them are public.</li>
          <li>0 ceremony threads. The medicine wheel holds 33 talking circles and 101 turns, and 0 consent records.</li>
          <li>
            The first circle to go in is the one public circle. It waits for Mia&apos;s yes as facilitator and
            Guillaume&apos;s as member. Miadi has no page yet where a person gives that yes.
          </li>
          <li>D10 to D14 are held for Guillaume. The shape of a ceremony can still change before its first copy.</li>
        </ul>
      </Section>

      <Section eyebrow="12 · What I am not sure about" title="Findings and questions">
        <div className="space-y-3">
          {UNSURE.map((u) => (
            <div key={u.code} className="rounded-xl border border-neutral-800 bg-neutral-900 p-4">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs font-bold text-amber-300 shrink-0">{u.code}</span>
                <span className="font-mono text-sm font-semibold text-neutral-100">{u.title}</span>
              </div>
              <div className="text-sm text-neutral-400 leading-relaxed mt-2">{u.body}</div>
            </div>
          ))}
        </div>
      </Section>

      <GuideIssues page="threads" />

      <footer className="border-t border-neutral-800 pt-6 text-xs text-neutral-400 leading-relaxed">
        <p className="font-mono">
          Read on {WRITTEN_ON} from miadisabelle/asterion#10, miadisabelle/asterion#11, miadisabelle/asterion#20, miadisabelle/asterion#21, miadisabelle/asterion#22 and the comments on miadisabelle/asterion#20, and
          from app/lib/asterion/circle-projection.mjs, app/lib/asterion/coaia-projection.mjs,
          app/db/migrations/001-beats-held-by-a-thread.sql, app/app/api/threads/[id]/route.ts and
          app/tests/fixtures/circle.json.
        </p>
      </footer>
    </GuideShell>
  )
}
