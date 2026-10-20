import type { Metadata } from "next"
import Link from "next/link"
import { CONTRACT_VERSION, CREATING_PHASES, ENTITY_TYPES } from "coaia-narrative/contract"
import coaiaPkg from "coaia-narrative/package.json"
import { Code, Section } from "../../mighty-eagle/_components/ui"
import { Arrow, Box, Figure, Flow, GuideIssues, GuideShell, TONE } from "../_ui"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Chart Bridge"),
  description:
    "coaia-narrative, the package jgwill/Miadi and Asterion both consume: chart memories written as JSONL, and the bridge that carries them into Asterion as tensions, beats and chart threads.",
}

/** Asterion-side facts, read from miadisabelle/asterion on this date. The package facts are imported live. */
const READ_ON = "2026-10-06"

/** `node scripts/coaia-sync.mjs list` in miadisabelle/asterion on READ_ON. */
const REGISTERED: { key: string; charts: number; isPrivate: boolean; way: string }[] = [
  { key: "coaia-agent", charts: 15, isPrivate: false, way: "registry sync, from git" },
  { key: "medicine-wheel", charts: 119, isPrivate: false, way: "registry sync, from a file" },
  { key: "mino-triage", charts: 174, isPrivate: true, way: "registry sync, from a file" },
  { key: "ep060", charts: 1, isPrivate: true, way: "the door, from its writer" },
]

/** What the one mapper turns each record into (miadisabelle/asterion app/lib/asterion/coaia-projection.mjs). */
const MAPPING: { record: string; row: string }[] = [
  { record: "a chart", row: "a tension" },
  { record: "an action step", row: "an action step" },
  { record: "a narrative beat", row: "a beat, held by its chart" },
  { record: "a chart family that carries beats", row: "a thread, type chart, its state read from the root chart" },
  { record: "every other entity and relation", row: "the graph" },
]

/** Where jgwill/Miadi already uses the package today. */
const MIADI_USES: { file: string; does: string; via: "writer" | "contract" }[] = [
  { file: "lib/stc/issue-charts.ts", does: "Writes one chart per GitHub issue.", via: "writer" },
  { file: "lib/stc/steer-charts.ts", does: "Writes the chart a steering bot keeps for a subject.", via: "writer" },
  { file: "lib/stc/chart-view.ts", does: "Reads a chart memory for the /stc-config panel.", via: "contract" },
  { file: "app/api/stc/chart-memory/route.ts", does: "Applies one edit from that panel.", via: "writer" },
]

const RULES = [
  "The memory file is the record. Asterion keeps a copy and writes nothing back.",
  "A chart that came from a memory file cannot be edited on Asterion's site. The edit goes to the file.",
  "Each project is fed one way only, the door or the registry sync, so two ways never overwrite each other.",
  "Sending the same file twice writes nothing.",
  "A memory from a private repository is a private project, shown only to signed-in writers.",
]

export default function CoaiaNarrativeBridgePage() {
  const kinds = Object.values(ENTITY_TYPES)
  return (
    <GuideShell trail={[{ href: "/docs/asterion", label: "asterion" }, { label: "coaia-narrative" }]}>
      <header className="mb-10">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-400 mb-2">
          The bridge · coaia-narrative {coaiaPkg.version} → Asterion
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          coaia-narrative
        </h1>
        <p className="text-base md:text-lg text-neutral-300 leading-relaxed">
          coaia-narrative is the package agents use to write their charts. A chart says where things are now, what
          should exist, and the steps between. Each memory is one file, and each line of the file is one record.
        </p>
        <p className="text-base text-neutral-400 leading-relaxed mt-3">
          jgwill/Miadi depends on it (<Code size="sm">&quot;coaia-narrative&quot;: &quot;^0.22.0&quot;</Code> in{" "}
          <Code size="sm">package.json</Code>), and Asterion reads the same files. The bridge is how a chart an agent
          writes ends up on Asterion&apos;s pages. Since Asterion is planned to move into jgwill/Miadi, this bridge is
          also the first way the factory&apos;s threads reach a page.
        </p>
      </header>

      <Section eyebrow="1 · The package" title="Three doors into one file">
        <div className="grid gap-3 md:grid-cols-3 mb-4">
          <Box tone="source" title="MCP server">
            <Code size="sm">coaia-narrative</Code>. Agents call its tools to make charts, steps and beats.
          </Box>
          <Box tone="source" title="writer">
            <Code size="sm">coaia-narrative/writer</Code>. Another service writes with the same code the tools use.
          </Box>
          <Box tone="source" title="contract">
            <Code size="sm">coaia-narrative/contract</Code>. Reads a file and says what each line is. It touches no disk
            and no network.
          </Box>
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed">
          A person can read the same file with the <Code size="sm">cnarrative</Code> command.
        </p>
      </Section>

      <Section eyebrow={`2 · The record · contract v${CONTRACT_VERSION}`} title="What one memory file holds">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          These are the kinds of record the package writes. The list below is imported from the package jgwill/Miadi
          runs, so it changes when the package does.
        </p>
        <div className="flex flex-wrap gap-2 mb-6">
          {kinds.map((k) => (
            <span
              key={k}
              className={`font-mono text-xs rounded-full border px-3 py-1 ${
                k === ENTITY_TYPES.narrativeBeat
                  ? `${TONE.beat.box} ${TONE.beat.title}`
                  : k === ENTITY_TYPES.chart
                    ? `${TONE.tension.box} ${TONE.tension.title}`
                    : "border-neutral-700 text-neutral-300"
              }`}
            >
              {k}
            </span>
          ))}
        </div>
        <Figure caption={`One chart in a memory file. A step can grow its own smaller chart, and a beat records a moment on a chart. A chart moves through ${CREATING_PHASES.join(", ")}.`}>
          <div className={`rounded-2xl border-2 p-3 md:p-4 space-y-2 ${TONE.tension.box}`}>
            <div className={`font-mono text-xs font-bold ${TONE.tension.title}`}>📈 structural_tension_chart</div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Box tone="source" title="desired_outcome">what should exist</Box>
              <Box tone="source" title="current_reality">where things are now</Box>
            </div>
            <Box tone="source" title="action_step × n">the steps between, each of which can grow a smaller chart</Box>
            <Box tone="beat" title="narrative_beat × n">a moment that happened on this chart</Box>
          </div>
        </Figure>
      </Section>

      <Section eyebrow="3 · The bridge" title="From an agent's write to Asterion's pages">
        <Figure caption="The file is written first. Then one of three ways carries it, and one mapper in Asterion reads it through the package's contract. A post that fails is logged and dropped, so Asterion being down never costs a chart.">
          <Flow>
            <Box tone="source" title="An agent" className="md:flex-1">
              calls a tool
            </Box>
            <Arrow label="writes" />
            <Box tone="tension" title="memory file" className="md:flex-1">
              <Code size="sm">.jsonl</Code>, the record
            </Box>
            <Arrow label="carried by" />
            <div className="flex flex-col gap-2 md:flex-[1.6]">
              <Box tone="consent" title="the door">
                after each save, a POST to <Code size="sm">/api/ingest/coaia-narrative</Code>
              </Box>
              <Box tone="consent" title="the registry sync">
                reads the file from git on a timer
              </Box>
              <Box tone="consent" title="by hand">
                an import script, for one file
              </Box>
            </div>
            <Arrow label="read through the contract" />
            <Box tone="thread" title="Asterion" className="md:flex-1">
              one mapper, then rows
            </Box>
          </Flow>
        </Figure>
        <p className="text-sm text-neutral-400 leading-relaxed">
          The door is on when the agent&apos;s MCP server has three settings: <Code size="sm">COAIA_ASTERION_URL</Code>,{" "}
          <Code size="sm">COAIA_ASTERION_TOKEN</Code> and <Code size="sm">COAIA_ASTERION_PROJECT</Code>. With none of
          them set, the server writes the file and nothing else.
        </p>
      </Section>

      <Section eyebrow="4 · The mapping" title="What each record becomes">
        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-x-2 gap-y-2 mb-4">
          <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">memory file</div>
          <div />
          <div className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">Asterion</div>
          {MAPPING.map((m) => (
            <MappingRow key={m.record} record={m.record} row={m.row} />
          ))}
        </div>
        <p className="text-sm text-neutral-300 leading-relaxed">
          The fourth row is where threads start. A chart and the charts grown from its steps make a family, and when
          the family carries at least one beat it becomes a thread. This is the only kind of thread on Asterion today:{" "}
          <Link href="/docs/asterion/threads" className="text-emerald-300 underline underline-offset-2">
            Threads
          </Link>
          .
        </p>
      </Section>

      <Section eyebrow="5 · The rules" title="What the bridge keeps true">
        <ol className="space-y-2 text-sm md:text-base text-neutral-300 leading-relaxed list-decimal pl-5">
          {RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </Section>

      <Section eyebrow={`6 · Registered on ${READ_ON}`} title="The memories Asterion reads">
        <div className="overflow-x-auto rounded-lg border border-neutral-800 mb-3">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-800 bg-neutral-900">
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">project</th>
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">charts</th>
                <th className="px-4 py-2 font-mono text-xs uppercase tracking-wider text-neutral-400">carried by</th>
              </tr>
            </thead>
            <tbody>
              {REGISTERED.map((r) => (
                <tr key={r.key} className="border-b border-neutral-800/60 last:border-b-0">
                  <td className="px-4 py-2 font-mono text-xs text-neutral-200 whitespace-nowrap">
                    {r.key}
                    {r.isPrivate && <span className="ml-2 text-[10px] uppercase tracking-widest text-amber-300">private</span>}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-neutral-300">{r.charts}</td>
                  <td className="px-4 py-2 text-neutral-300">{r.way}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed">
          jgwill/Miadi&apos;s own issue charts are not on this list. That repository is private, and Asterion serves
          three public sites.
        </p>
      </Section>

      <Section eyebrow="7 · Toward one factory" title="Where Miadi already uses it">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          jgwill/Miadi writes and reads chart memories with this package today. Asterion reads the same files through
          the same contract. When Asterion moves into jgwill/Miadi, both sides of the bridge sit in one repository.
          What moves where is not decided yet.
        </p>
        <div className="overflow-x-auto rounded-lg border border-neutral-800">
          <table className="w-full text-left text-sm">
            <tbody>
              {MIADI_USES.map((u) => (
                <tr key={u.file} className="border-b border-neutral-800/60 last:border-b-0 align-top">
                  <td className="px-4 py-2 font-mono text-xs text-emerald-300 whitespace-nowrap">{u.file}</td>
                  <td className="px-4 py-2 text-neutral-300">{u.does}</td>
                  <td className="px-4 py-2 font-mono text-xs text-neutral-400">{u.via}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <GuideIssues page="coaia-narrative" />

      <footer className="border-t border-neutral-800 pt-6 font-mono text-xs text-neutral-400 leading-relaxed">
        Package facts are imported from coaia-narrative {coaiaPkg.version}. Asterion facts were read on {READ_ON} from
        miadisabelle/asterion: app/lib/asterion/coaia-projection.mjs, app/app/api/ingest/coaia-narrative/route.ts,
        scripts/coaia-sync.mjs, and from coaia-narrative src/asterion-bridge.ts.
      </footer>
    </GuideShell>
  )
}

function MappingRow({ record, row }: { record: string; row: string }) {
  return (
    <>
      <Box tone="tension" title={record} />
      <span aria-hidden="true" className="self-center text-xl text-neutral-400">
        →
      </span>
      <Box tone="thread" title={row} />
    </>
  )
}
