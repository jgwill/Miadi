import Link from "next/link"

export const metadata = {
  title: "Assembly Signal Portal - Docs",
  description:
    "Mobile-ready guide to Miadi's manifest-backed Assembly Signal Portal",
}

const STATUS_ITEMS = [
  { label: "Feature", value: "Assembly Signal Portal" },
  { label: "Issue", value: "jgwill/Miadi#321" },
  { label: "Acceptance", value: "jgwill/Miadi#324" },
  { label: "Portal", value: "/assembly-signal" },
  { label: "API", value: "/api/assembly-signal" },
  { label: "Script", value: "pnpm signal:publish" },
]

const CORE_LOOP = [
  {
    step: "01",
    title: "Publish",
    text: "Any shell, agent, or operator writes one signal with persona, kind, source, and text.",
  },
  {
    step: "02",
    title: "Review",
    text: "The portal reads the manifest as the shared backlog and keeps the newest work visible.",
  },
  {
    step: "03",
    title: "Handle",
    text: "Signals can be marked handled one at a time or in a single batch without reordering history.",
  },
  {
    step: "04",
    title: "Speak",
    text: "Unhandled signals can be spoken through browser speech synthesis for a light audible review.",
  },
]

const PATTERN_MAP = [
  ["EchoThreads TTS Producer", "Miadi shell/API signal publisher"],
  ["messages.json manifest", ".miadi/assembly-signal/manifest.json"],
  ["listened state", "handled state"],
  ["audio surface", "browser speech synthesis"],
  ["socket fan-out", "simple refresh now, SSE later if needed"],
  ["persona voice map", "persona registry with voice hints"],
]

const USE_CASES = [
  {
    title: "Agent handoff",
    body: "A coding agent finishes a branch and leaves the next human action in the portal.",
  },
  {
    title: "Risk surfacing",
    body: "A script notices a failing check or missing environment variable and posts a risk signal.",
  },
  {
    title: "Operator note",
    body: "The human records a decision so later agents inherit the working context.",
  },
]

const ACCEPTANCE_TARGETS = [
  [
    "A2A messaging",
    "Persist trace/reply metadata and prove a real runtime adapter.",
  ],
  [
    "Live story monitoring",
    "Render deterministic signals before narrative remixing.",
  ],
  [
    "Narrative performance",
    "Speak signal backlog before generated audio.",
  ],
  [
    "GitHub event storytelling",
    "Convert selected GitHub events into terse signals before stories.",
  ],
]

const PUBLISH_COMMAND =
  'pnpm signal:publish -- --persona mia --kind handoff --text "Review the PR once checks finish."'

const API_COMMAND =
  'curl -X POST http://localhost:3335/api/assembly-signal -H \'Content-Type: application/json\' -d \'{"persona":"miette","kind":"request","text":"Capture the story of this release."}\''

export default function AssemblySignalDocsPage() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-50">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-4 font-mono text-xs text-zinc-500">
          <Link href="/docs/miadi-agent" className="text-zinc-400 no-underline">
            docs
          </Link>
          <span> / </span>
          <span className="text-zinc-100">assembly-signal</span>
        </div>

        <section className="mb-8 rounded-lg border border-zinc-800 bg-zinc-900 p-5 sm:p-7">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-amber-400 font-mono text-lg font-bold text-zinc-950">
            AS
          </div>
          <h1 className="max-w-3xl font-mono text-3xl font-bold tracking-normal sm:text-4xl">
            Assembly Signal Portal
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-zinc-300">
            A small manifest-backed lane for useful agent presence in Miadi.
            It was inspired by the EchoThreads Assembly Voice Portal issues,
            but keeps the first Miadi implementation simple: publish a signal,
            review the backlog, mark it handled, and speak the open items when
            audio review helps.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {STATUS_ITEMS.map((item) => (
              <span
                key={item.label}
                className="rounded-full border border-zinc-700 px-3 py-1 font-mono text-[11px] text-zinc-400"
              >
                <strong className="mr-1 text-zinc-100">{item.label}</strong>
                {item.value}
              </span>
            ))}
          </div>
        </section>

        <Section eyebrow="Purpose" title="What this gives Miadi">
          <div className="grid gap-3 md:grid-cols-2">
            <InfoPanel
              label="Current reality"
              text="Signals from distributed work are scattered across logs, chats, Redis workflows, and GitHub comments."
            />
            <InfoPanel
              label="Desired outcome"
              text="Any process can leave a simple note in one shared portal that the operator can review on desktop or phone."
            />
          </div>
        </Section>

        <Section eyebrow="Core loop" title="One useful path">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_LOOP.map((item) => (
              <div
                key={item.step}
                className="rounded-lg border border-zinc-800 bg-zinc-900 p-4"
              >
                <div className="mb-3 font-mono text-xs text-amber-300">
                  {item.step}
                </div>
                <h3 className="mb-2 text-base font-semibold">{item.title}</h3>
                <p className="text-sm leading-6 text-zinc-400">{item.text}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="Use it today" title="Operator commands">
          <div className="space-y-3">
            <CodeBlock>{PUBLISH_COMMAND}</CodeBlock>
            <CodeBlock>{API_COMMAND}</CodeBlock>
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-sm leading-6 text-zinc-300">
              Open <code className="rounded bg-zinc-800 px-1.5 py-0.5">/assembly-signal</code>{" "}
              to publish from the browser, mark signals handled, or speak the
              unhandled backlog.
            </div>
          </div>
        </Section>

        <Section eyebrow="EchoThreads translation" title="Pattern map">
          <div className="overflow-hidden rounded-lg border border-zinc-800">
            {PATTERN_MAP.map(([source, miadi], index) => (
              <div
                key={source}
                className={`grid gap-2 p-4 text-sm sm:grid-cols-2 ${
                  index % 2 === 0 ? "bg-zinc-900" : "bg-zinc-900/60"
                }`}
              >
                <div className="font-mono text-zinc-400">{source}</div>
                <div className="text-zinc-100">{miadi}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="Mobile flow" title="Good phone-sized use cases">
          <div className="grid gap-3 md:grid-cols-3">
            {USE_CASES.map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-zinc-800 bg-zinc-900 p-4"
              >
                <h3 className="mb-2 text-base font-semibold">{item.title}</h3>
                <p className="text-sm leading-6 text-zinc-400">{item.body}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="Acceptance baseline" title="What stays gated">
          <div className="grid gap-3 sm:grid-cols-2">
            {ACCEPTANCE_TARGETS.map(([name, step]) => (
              <div
                key={name}
                className="rounded-lg border border-zinc-800 bg-zinc-900 p-4"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold">{name}</h3>
                  <span className="rounded-full bg-red-950 px-2 py-0.5 font-mono text-[10px] uppercase text-red-200">
                    unacceptable
                  </span>
                </div>
                <p className="text-sm leading-6 text-zinc-400">{step}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="References" title="Why this exists">
          <div className="space-y-3 text-sm leading-6 text-zinc-300">
            <ReferenceLink
              href="https://github.com/jgwill/EchoThreads/issues/439"
              label="EchoThreads #439"
              text="documents the Assembly Voice Portal pub/sub anatomy."
            />
            <ReferenceLink
              href="https://github.com/jgwill/EchoThreads/issues/440"
              label="EchoThreads #440"
              text="turns that anatomy into a RISE specification."
            />
            <ReferenceLink
              href="https://github.com/jgwill/Miadi/issues/321"
              label="Miadi #321"
              text="tracks the Miadi adaptation and PR relationship."
            />
            <ReferenceLink
              href="https://github.com/jgwill/Miadi/issues/324"
              label="Miadi #324"
              text="tracks acceptance gates for A2A, live story monitoring, narrative performance, and GitHub event storytelling."
            />
          </div>
        </Section>
      </div>
    </main>
  )
}

function Section({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="mb-9">
      <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-amber-300">
        {eyebrow}
      </div>
      <h2 className="mb-4 font-mono text-xl font-bold tracking-normal">
        {title}
      </h2>
      {children}
    </section>
  )
}

function InfoPanel({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="mb-2 font-mono text-xs text-emerald-300">{label}</div>
      <p className="text-sm leading-6 text-zinc-300">{text}</p>
    </div>
  )
}

function CodeBlock({ children }: { children: React.ReactNode }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-zinc-800 bg-black p-4 text-xs leading-6 text-zinc-100">
      <code>{children}</code>
    </pre>
  )
}

function ReferenceLink({
  href,
  label,
  text,
}: {
  href: string
  label: string
  text: string
}) {
  return (
    <p className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <a
        href={href}
        className="font-mono text-amber-300 underline-offset-4 hover:underline"
      >
        {label}
      </a>{" "}
      {text}
    </p>
  )
}
