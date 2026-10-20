import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Code, IssuePill, Section } from "../mighty-eagle/_components/ui"
import { Box, GuideShell } from "../asterion/_ui"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Forge Fire"),
  description:
    "The fire in the forge: a fire a firekeeper lights or banks, the reflection that named it on 2026-10-08, and the three phases it opens.",
}

const EPISODE = "2026-10-08-episode-354-the-fire-in-the-forge"
const CEREMONY = "b3aa485a-93aa-4398-a3a4-e9799a73b9bf"

/** What a person can do with the fire today, and where. */
const TEND: { where: string; what: string }[] = [
  { where: "The flame in the menu", what: "Lights or banks the fire, for whoever holds the fire. Everyone else sees whether it is lit." },
  { where: "/admin/forge-toggle", what: "The same, as a page, signed in at /me or with a token." },
  { where: "miadi_fire status | light | bank", what: "The same from a shell (scripts/fn_miadi.sh). firestatus, firelight and firebank are its short names." },
]

/** The reflection, in the order it happened. Every quote is verbatim; every page is Wilson (2008). */
const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: "A switch for the agents",
    body: (
      <>
        The first question was practical: when the forge is closed, Mino stops being steered in his tmux session{" "}
        <Code size="sm">stcbot</Code> by GitHub STC events. One check in <Code size="sm">steer()</Code> does it.
        Closing holds back the send and nothing else: the hook&apos;s records and the issue charts are still written.
      </>
    ),
  },
  {
    title: "Who may open and close it",
    body: (
      <>
        Admins and firekeepers, and anyone an admin gives it to. The permission stays inside Miadi: the
        community&apos;s role grants accept only the wheel&apos;s own permissions, so the firekeeper&apos;s hold is
        written in Miadi&apos;s code.
      </>
    ),
  },
  {
    title: "No sacred fire in the forge",
    body: (
      <>
        Guillaume found what the forge means: &ldquo;there&apos;s no sacred fire or we are not in ceremony&rdquo;. After a
        pause to reflect, his sentence settled it: &ldquo;we dont do anything when there&apos;s &lsquo;no sacred fire in
        the forge&rsquo;&rdquo;. The forge stays the place, with its routes and keys, because the CustomGPT specs and the
        MCP server call them. The fire is what it holds, lit or banked.
      </>
    ),
  },
  {
    title: "The ceremony is the event",
    body: (
      <>
        For the Minnecunju Elder Lionel Kinunwa, quoted by Wilson, a ceremony is not just the period at the end of the
        sentence (p. 60); it is the &ldquo;preparation that happens long before the event&rdquo; (p. 61). Guillaume:
        &ldquo;The ceremony in itself is the event. It doesn&apos;t mean that what happened before isn&apos;t ceremony,
        which is the whole purpose of this space here. You know, if we need to prepare, it&apos;s a different state that
        I want us to reflect on the platform.&rdquo;
      </>
    ),
  },
  {
    title: "One fire, many vantage points",
    body: (
      <>
        Lewis, in Wilson&apos;s composed conversation: we sit in great council around one fire and translate what each
        of us sees (p. 109). Each person describes the fire differently and none is wrong (p. 112). The image is about
        how a circle comes to know together; the forge&apos;s fire does not take its on and off from it.
      </>
    ),
  },
]

const PHASES: { n: string; title: string; what: string; issues: string[] }[] = [
  {
    n: "1",
    title: "The fire",
    what: "Lit or banked, tended by whoever holds the fire. This page, Episode 354, its talking circle and the foundations record why.",
    issues: ["jgwill/Miadi#747", "jgwill/Miadi#748"],
  },
  {
    n: "2",
    title: "The firekeeper's interface",
    what: "Only a firekeeper sees it. Simple, instructive and helpful, it leads from the flame to what the fire in the forge holds: its episodes, its circle, its citations, its questions.",
    issues: ["jgwill/Miadi#749"],
  },
  {
    n: "3",
    title: "The states the fire holds",
    what: "Who holds the fire; preparing beside being in ceremony; what waited while the fire was banked, on a stream an event broker carries; the wheel's state of being with or without a firekeeper; one record shared with @medicine-wheel/fire-keeper.",
    issues: ["jgwill/Miadi#750", "jgwill/Miadi#751", "jgwill/Miadi#752", "jgwill/Miadi#753"],
  },
]

export default function FireInTheForgePage() {
  return (
    <GuideShell trail={[{ label: "fire-in-the-forge" }]}>
      <header className="mb-10">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-400 mb-2">
          Episode 354 · 2026-10-08
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          The fire in the forge
        </h1>
        <p className="text-base md:text-lg text-neutral-300 leading-relaxed">
          When the fire is lit, agents are steered by what happens on GitHub. When it is banked, they are not, and what
          happens is still written down. A firekeeper lights it and banks it.
        </p>
        <p className="text-base text-neutral-400 leading-relaxed mt-3">
          The question under it is Michael Running Wolf&apos;s, as Guillaume reports it:{" "}
          <em>what is the role of a firekeeper in digital ceremonies?</em> Guillaume is a firekeeper, and the factory
          &ldquo;is meant to become a place for digital ceremonies for software factory&rdquo;.
        </p>
      </header>

      <Section eyebrow="Today" title="Tending the fire">
        <div className="grid gap-2">
          {TEND.map((t) => (
            <Box key={t.where} tone="source" title={<Code size="sm">{t.where}</Code>}>
              {t.what}
            </Box>
          ))}
        </div>
      </Section>

      <Section eyebrow="How it was named" title="The reflection, in order">
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Box tone={i < 2 ? "beat" : "consent"} title={`${i + 1}. ${s.title}`}>
                <p className="text-sm text-neutral-300 leading-relaxed">{s.body}</p>
              </Box>
            </li>
          ))}
        </ol>
      </Section>

      <Section eyebrow="Where it goes" title="Three phases">
        <div className="grid gap-3">
          {PHASES.map((p) => (
            <Box key={p.n} tone={p.n === "1" ? "thread" : "muted"} title={`Phase ${p.n} · ${p.title}`}>
              <p className="text-sm text-neutral-300 leading-relaxed mb-2">{p.what}</p>
              <div className="flex flex-wrap gap-2">
                {p.issues.map((ref) => (
                  <IssuePill key={ref} issue={ref} />
                ))}
              </div>
            </Box>
          ))}
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed mt-4">
          The same questions travel with Guillaume to Concordia and his proposal there.
        </p>
      </Section>

      <Section eyebrow="Records" title="Where to go from here">
        <ul className="space-y-2 text-sm text-neutral-300">
          <li>
            Episode 354: <Link className="underline" href={`/chronicle/${EPISODE}`}>{`/chronicle/${EPISODE}`}</Link>, with its synopsis and source ledger.
          </li>
          <li>
            The talking circle on the role of a firekeeper in digital ceremonies:{" "}
            <Link className="underline" href={`/ceremony/${CEREMONY}`}>{`/ceremony/${CEREMONY.slice(0, 8)}`}</Link>, open to the people it seats.
          </li>
          <li>
            Episode 103, the Relational Production Protocol, which separates a pre-production ceremony from the ceremony
            and asks for pause points: <Link className="underline" href="/chronicle/2026-06-28-episode-103-film-preprod-report-phase-2">Episode 103</Link>.
          </li>
          <li>
            The foundations: <Code size="sm">miadi-foundation:ritual-design-indigenous-research-paradigms/field.md</Code>,
            section &ldquo;The role of a firekeeper in digital ceremonies&rdquo;.
          </li>
          <li className="flex flex-wrap items-center gap-2">
            Upstream, the corrections the wheel&apos;s fire-keeper waits on:
            <IssuePill issue="jgwill/medicine-wheel#155" />
            <IssuePill issue="jgwill/medicine-wheel#154" />
          </li>
        </ul>
      </Section>
    </GuideShell>
  )
}
