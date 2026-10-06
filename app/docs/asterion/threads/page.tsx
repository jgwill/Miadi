import type React from "react"
import { Fragment } from "react"
import type { Metadata } from "next"
import { Code, IssuePill, Section } from "../../mighty-eagle/_components/ui"
import { Arrow, Box, Dots, Figure, Flow, GuideShell, TONE, type Tone } from "../_ui"

export const metadata: Metadata = {
  title: "Threads — Asterion — Docs",
  description:
    "Mia's reading of Asterion threads: a line of beats you can follow from start to end, the chart-family and ceremony kinds, how a Miadi talking circle becomes a thread, and the yes each person gives first.",
}

const WRITTEN_ON = "2026-10-06"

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
    says: "A line you can follow. It puts beats in order, from the start to the end, so you can read what happened without being there.",
  },
]

const MAPPING: { wheel: string; asterion: string }[] = [
  { wheel: "Circle", asterion: "Project" },
  { wheel: "Talking circle (a ceremony)", asterion: "Thread, type ceremony" },
  { wheel: "Its closing record", asterion: "The thread's closed-at time" },
  { wheel: "Turn spoken in it", asterion: "Beat, type turn" },
]

type TurnFate = "in" | "held"

const ADA_CIRCLE: { at: string; who: string; words: string; fate: TurnFate | "open" | "close"; why: string }[] = [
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

const LIVES: { kind: string; tone: Tone; state: string; opens: string; moves: string; closes: string }[] = [
  {
    kind: "ceremony",
    tone: "thread",
    state: "built",
    opens: "Someone opens a talking circle in Miadi.",
    moves: "Each turn spoken in it.",
    closes: "The circle's closing record.",
  },
  {
    kind: "chart-family",
    tone: "tension",
    state: "live",
    opens: "A chart's family gets its first beat.",
    moves: "More beats, and child charts made from its steps.",
    closes: "No rule is written yet.",
  },
  {
    kind: "seat-branch",
    tone: "muted",
    state: "proposed",
    opens: "A decision is put to William, or a defect is found mid-session.",
    moves: "Issue comments, circle diary entries, commits.",
    closes: "The chart step completes, or the person answers.",
  },
]

const UNSURE: { code: string; title: string; body: React.ReactNode }[] = [
  {
    code: "F1",
    title: "A chart-family thread's page shows no beats.",
    body: (
      <>
        <Code size="sm">GET /api/threads/&lt;id&gt;</Code> returns the beats whose <Code size="sm">thread_id</Code> is the
        thread. A chart-family thread's beats are held by its charts, not by the thread. A chart-family thread is made
        only when its charts carry beats, and the API answered 0 beats for one of the three on {WRITTEN_ON}.
      </>
    ),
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
    body: "The diary is not turns. The recommendation is to leave it out of the first projection.",
  },
  {
    code: "Q4",
    title: "What closes a chart-family thread?",
    body: "A ceremony has a closing record. A chart family has no closing rule in the mapper.",
  },
]

function Piece({ p }: { p: (typeof PIECES)[number] }) {
  return (
    <Box tone={p.tone} title={`${p.glyph}  ${p.name}`} className="flex-1">
      <p>{p.says}</p>
      <div className="font-mono text-[11px] text-neutral-400 mt-2">table: {p.table}</div>
    </Box>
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
        <div className="font-mono text-xs tracking-widest uppercase text-amber-300 mb-2">
          Mia&apos;s reading · {WRITTEN_ON} · open for Guillaume&apos;s corrections
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          Threads
        </h1>
        <p className="text-base md:text-lg text-neutral-300 leading-relaxed">
          A thread is a line of moments you can follow from the start to the end. You open one and read what
          happened, in order, without having been there.
        </p>
        <p className="text-base text-neutral-400 leading-relaxed mt-3">
          This page is what I understand a thread to be, read from Asterion&apos;s code and its issues. Where I am
          not sure, the last section says so.
        </p>
      </header>

      <Section eyebrow="1 · The three pieces" title="Tensions, beats and threads">
        <div className="flex flex-col md:flex-row gap-3 mb-6">
          {PIECES.map((p) => (
            <Piece key={p.name} p={p} />
          ))}
        </div>
        <Figure caption="Two ways a thread holds its beats. Until today a beat had to sit on a chart. Since migration 001 (2026-10-06) a beat can sit on the thread itself, which is how a turn spoken in a circle gets a place.">
          <div className="space-y-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">
                through charts
              </div>
              <Flow>
                <Box tone="thread" title="🧵 Thread" className="md:flex-1" />
                <Arrow label="ties together" />
                <Box tone="tension" title="📈 Charts" className="md:flex-1" />
                <Arrow label="each holds" />
                <Box tone="beat" title="● Beats" className="md:flex-1" />
              </Flow>
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">
                directly
              </div>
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

      <Section eyebrow="2 · Kind one, live" title="A chart family">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Agents write charts into coaia-narrative memory files. A step in a chart can grow its own smaller chart.
          A chart and every chart grown from it make a family. When a family carries at least one beat, Asterion
          makes one thread for it, named after the first chart.
        </p>
        <Figure caption="One chart family as one thread. Three of these are on asterion.jgwill.com today, all from the coaia-agent project.">
          <div className={`rounded-2xl border-2 p-3 md:p-4 space-y-2 ${TONE.thread.box}`}>
            <div className={`font-mono text-xs font-bold ${TONE.thread.title} mb-1`}>
              🧵 thread · type chart-family
            </div>
            <ChartNode label="📈 the first chart" beats={3} />
            <ChartNode label="📈 a chart grown from step 1" beats={2} child />
            <ChartNode label="📈 a chart grown from step 3" beats={0} child />
          </div>
        </Figure>
      </Section>

      <Section eyebrow="3 · Kind two, built today" title="A talking circle">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          In Miadi, people gather in circles. A circle holds talking circles, and in a talking circle each person
          speaks a turn. All of it lives on the medicine wheel. Asterion copies it like this:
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

      <Section eyebrow="4 · Walk one" title="Ada's circle">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          Ada, Bo and Cy are made up. Their circle is the test circle Asterion&apos;s tests run on. Ada and Bo said
          yes. Cy said yes, then took it back.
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
                <div className={`text-sm ${t.fate === "held" ? "text-neutral-500 italic" : "text-neutral-100"}`}>
                  {t.words}
                </div>
                <div className={`text-xs mt-0.5 ${FATE[t.fate].cls}`}>{t.why}</div>
              </li>
            ))}
          </ol>
        </Figure>
      </Section>

      <Section eyebrow="5 · The yes" title="Nobody's words go in without their yes">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          A yes is a consent record on the medicine wheel. It says who gives it, that it is given to Asterion,
          which circle it covers, and what for: <Code size="sm">asterion-projection</Code>. Asterion only reads
          these records. It never writes one, and no agent writes one for a person.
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

      <Section eyebrow="6 · A thread's life" title="Open, move, close">
        <div className="grid gap-3 md:grid-cols-3">
          {LIVES.map((l) => (
            <div key={l.kind} className={`rounded-xl border-2 p-4 ${TONE[l.tone].box}`}>
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <span className={`font-mono text-sm font-bold ${TONE[l.tone].title}`}>{l.kind}</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-400">{l.state}</span>
              </div>
              <dl className="space-y-2 text-sm">
                {(
                  [
                    ["opens", l.opens],
                    ["moves", l.moves],
                    ["closes", l.closes],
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
        <p className="text-sm text-neutral-400 leading-relaxed mt-4">
          The third kind is a proposal: a branch of a conversation with the Mino seat that opens and resolves inside
          one session (<IssuePill issue="miadisabelle/asterion#10" />).
        </p>
      </Section>

      <Section eyebrow={`7 · Where it stands on ${WRITTEN_ON}`} title="Built, and waiting for people">
        <ul className="space-y-2 text-sm md:text-base text-neutral-300 leading-relaxed list-disc pl-5">
          <li>3 chart-family threads are live.</li>
          <li>
            0 ceremony threads. The medicine wheel holds 33 talking circles and 101 turns, and 0 consent records.
          </li>
          <li>
            The first circle to go in is the one public circle. It waits for Mia&apos;s yes as facilitator and
            Guillaume&apos;s as member.
          </li>
          <li>Miadi has no page yet where a person gives that yes.</li>
        </ul>
      </Section>

      <Section eyebrow="8 · What I am not sure about" title="Findings and questions">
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

      <footer className="border-t border-neutral-800 pt-6 text-xs text-neutral-400 leading-relaxed space-y-2">
        <div className="flex flex-wrap gap-2">
          <IssuePill issue="miadisabelle/asterion#11" />
          <IssuePill issue="miadisabelle/asterion#10" />
        </div>
        <p className="font-mono">
          Read from miadisabelle/asterion: app/lib/asterion/circle-projection.mjs, app/lib/asterion/coaia-projection.mjs,
          app/db/migrations/001-beats-held-by-a-thread.sql, app/app/api/threads/[id]/route.ts,
          app/tests/fixtures/circle.json.
        </p>
      </footer>
    </GuideShell>
  )
}
