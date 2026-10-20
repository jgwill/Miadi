import type { Metadata } from "next"
import Link from "next/link"
import { Code, IssuePill, Section } from "../mighty-eagle/_components/ui"
import { Arrow, Box, Figure, GuideIssues, GuideShell } from "./_ui"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Asterion"),
  description:
    "Asterion, miadisabelle/asterion: the website and database that show the Miadi factory's charts, events and threads, each record a copy that names where it came from.",
}

/** Measured signed-out against Asterion's API on 2026-10-06. */
const MEASURED_ON = "2026-10-06"

const DOMAINS = ["asterion.jgwill.com", "asterion.sanctuaireagentique.com", "asterion.tushell.com"]

const SURFACES: { route: string; what: string }[] = [
  { route: "/tensions", what: "Charts. Each one says where things are now, what should exist, and the steps between." },
  { route: "/threads", what: "Lines of story you can follow from the start to the end." },
  { route: "/events", what: "A log that only grows. Every thing that happened, in the order it happened." },
  { route: "/graph", what: "Things and the connections between them." },
  { route: "/bridge", what: "Where the charts come from, shown live as they arrive." },
  { route: "/layers · /projects · /docs", what: "The factory's layers, projects that span repositories, and Asterion's own docs." },
  { route: "/feed", what: "An RSS feed for each of the three addresses." },
]

const COUNTS: { n: string; label: string }[] = [
  { n: "135", label: "charts" },
  { n: "3", label: "threads" },
  { n: "2", label: "projects" },
  { n: "0", label: "circles" },
]

const PAGES: { href: string; label: string; desc: string; badge: string }[] = [
  {
    href: "/docs/asterion/coaia-narrative",
    label: "coaia-narrative",
    badge: "the bridge",
    desc: "The package jgwill/Miadi and Asterion both use. How a chart an agent writes becomes tensions, beats and chart threads on Asterion.",
  },
  {
    href: "/docs/asterion/threads",
    label: "Threads",
    badge: "Mia's reading",
    desc: "Threads across the Miadi factory, as decided on 2026-10-07: a concern a reader follows, kept by one source, in one of six states. A ceremony is a room whose turns form a discussion.",
  },
]

export default function AsterionDocsPage() {
  return (
    <GuideShell trail={[{ label: "asterion" }]}>
      <header className="mb-10">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-400 mb-2">
          miadisabelle/asterion · a guide in pages
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          Asterion
        </h1>
        <p className="text-base md:text-lg text-neutral-300 leading-relaxed">
          Asterion is a website with a database behind it. It shows the work of the Miadi factory: the goals
          people and agents are working toward, the things that happened, and the lines of story that connect
          them.
        </p>
        <p className="text-base text-neutral-400 leading-relaxed mt-3">
          It does not make up its own records. It keeps copies of records that live somewhere else, and every copy
          says where it came from.
        </p>
      </header>

      <Section eyebrow="Where it lives" title="One app, three addresses">
        <div className="grid gap-2 sm:grid-cols-3 mb-4">
          {DOMAINS.map((d) => (
            <a
              key={d}
              href={`https://${d}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 font-mono text-xs text-emerald-300 hover:border-emerald-500/60 break-all"
            >
              {d} ↗
            </a>
          ))}
        </div>
        <ul className="space-y-2 text-sm text-neutral-300 leading-relaxed">
          <li>
            The code is in <Code size="sm">miadisabelle/asterion</Code>. The app is in <Code size="sm">app/</Code>, a
            Next.js site on a Postgres database.
          </li>
          <li>
            The package <Code size="sm">@miadi/asterion</Code> on npm holds its types, so other code can read
            Asterion&apos;s records with the same shapes.
          </li>
          <li>
            It was born in this repository as <Code size="sm">packages/asterion</Code> and moved to its own home.
          </li>
        </ul>
      </Section>

      <Section eyebrow="How records get in" title="Arrows only point in">
        <Figure caption="Three sources feed Asterion. Asterion never writes back to a source. A change to a circle happens in Miadi, and the next pass carries it in.">
          <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3">
            <div className="flex flex-col gap-2 md:w-[40%]">
              <Link href="/docs/asterion/coaia-narrative" className="block hover:opacity-90">
                <Box tone="tension" title="coaia-narrative memories →">
                  Files of charts, written by agents. <span className="text-emerald-300">Live.</span>
                </Box>
              </Link>
              <Box tone="consent" title="The medicine wheel">
                Circles, talking circles, turns. <span className="text-amber-300">Built, waiting for consent.</span>
              </Box>
              <Box tone="source" title="Asterion's own pages">
                Events posted to <Code size="sm">/api/events</Code>.
              </Box>
            </div>
            <Arrow label="copied in, source named" />
            <Box tone="thread" title="Asterion" className="md:w-[22%] text-center">
              one database
            </Box>
            <Arrow label="shown as" />
            <Box tone="source" title="Pages" className="md:flex-1">
              charts, threads, events, a graph, a feed
            </Box>
          </div>
        </Figure>
      </Section>

      <Section eyebrow="What you can look at" title="The pages Asterion serves">
        <div className="overflow-x-auto rounded-lg border border-neutral-800">
          <table className="w-full text-left text-sm">
            <tbody>
              {SURFACES.map((s) => (
                <tr key={s.route} className="border-b border-neutral-800/60 last:border-b-0 align-top">
                  <td className="px-4 py-3 font-mono text-xs text-emerald-300 whitespace-nowrap">{s.route}</td>
                  <td className="px-4 py-3 text-neutral-300">{s.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section eyebrow={`Counted on ${MEASURED_ON}, signed out`} title="What is inside today">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
          {COUNTS.map((c) => (
            <div key={c.label} className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-center">
              <div className="font-mono text-3xl font-bold text-neutral-100">{c.n}</div>
              <div className="font-mono text-xs text-neutral-400 mt-1">{c.label}</div>
            </div>
          ))}
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed">
          A private project is shown only to a signed-in writer, so these are the numbers anyone can see. There are 17
          threads in all, and 3 of them are public. No circle
          is in yet: that waits for the people in it to say yes (<IssuePill issue="miadisabelle/asterion#11" />).
        </p>
      </Section>

      <Section eyebrow="Pages in this guide" title="One page per part of Asterion">
        <div className="space-y-3">
          {PAGES.map((p) => (
            <Link key={p.href} href={p.href} className="block group">
              <div className="rounded-xl border border-neutral-700 bg-neutral-900 p-5 transition-colors hover:border-emerald-500/60">
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="font-mono font-semibold text-base text-neutral-100 group-hover:text-emerald-300">
                    {p.label}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-amber-300 border border-amber-500/40 rounded-full px-2 py-0.5">
                    {p.badge}
                  </span>
                </div>
                <div className="text-sm text-neutral-400 mt-1 leading-relaxed">{p.desc}</div>
                <div className="font-mono text-xs text-neutral-500 mt-2">{p.href}</div>
              </div>
            </Link>
          ))}
        </div>
      </Section>

      <GuideIssues page="overview" />

      <footer className="border-t border-neutral-800 pt-6 font-mono text-xs text-neutral-400 leading-relaxed">
        Read from <Code size="sm">miadisabelle/asterion</Code> README.md and AGENTS.md, and counted from its API on{" "}
        {MEASURED_ON}.
      </footer>
    </GuideShell>
  )
}
