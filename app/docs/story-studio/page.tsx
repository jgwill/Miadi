import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { storyCompleteness, validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { TERMINOLOGY } from "@miadi/ncp-story-studio/terminology"
import { FIXTURES } from "@miadi/ncp-story-studio/fixtures/catalog"
import studioManifest from "@miadi/ncp-story-studio/package.json"
import { Code, IssuePill, Pill, Section } from "../mighty-eagle/_components/ui"
import { canRead } from "@/app/ncp/lib/auth"
import { resolveStore } from "@/app/ncp/lib/store"
import {
  CAPABILITIES,
  DIALECTS,
  ISSUE_REFS,
  MODULES,
  PACKAGE_NAME,
  PERSONA_CARDS,
  PHASES,
  TRANSCRIBED_ON,
} from "./_data"
import { pageTitle } from "@/lib/page-title"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: pageTitle("Studio Docs"),
  description:
    "The Narrative Context Protocol story studio: what it holds right now, the modules it is made of, and what the next phases add.",
}

/** The version actually installed, not the one a document remembers. */
function installedVersion(): string {
  return (studioManifest as { version?: string }).version ?? "unknown"
}

interface LiveStory {
  id: string
  title: string
  genre?: string
  logline?: string
  family: string
  beats: number
  toned: number
  moments: number
  valid: boolean
  errors: number
  completeness: number
  guests: string[]
}

async function readLiveStories(): Promise<{ kind: string; writable: boolean; stories: LiveStory[] }> {
  const resolved = await resolveStore()
  const summaries = await resolved.store.list()
  const stories: LiveStory[] = []
  for (const summary of summaries) {
    const project = await resolved.store.get(summary.project_id)
    if (!project) continue
    const narrative = project.document.story.narratives[0]
    const validation = validateNcpDocument(project.document)
    const tags = (summary.meta?.tags ?? []).filter((tag): tag is string => typeof tag === "string")
    const personas = (project.meta as Record<string, unknown> | undefined)?.["personas"]
    stories.push({
      id: summary.project_id,
      title: summary.title,
      genre: summary.genre,
      logline: summary.logline,
      family: tags.find((tag) => tag.startsWith("family:"))?.slice("family:".length) ?? "yours",
      beats: narrative?.subtext.storybeats.length ?? 0,
      toned: narrative?.subtext.storybeats.filter((beat) => beat.tones !== undefined).length ?? 0,
      moments: narrative?.storytelling.moments.length ?? 0,
      valid: validation.valid,
      errors: validation.errors.length,
      completeness: storyCompleteness(project.document.story).overall,
      guests: Array.isArray(personas)
        ? personas
            .map((persona) =>
              typeof persona === "object" && persona !== null
                ? `${(persona as Record<string, string>).glyph} ${(persona as Record<string, string>).display}`
                : "",
            )
            .filter((label) => label.length > 0)
        : [],
    })
  }
  return { kind: resolved.store.kind, writable: resolved.writable, stories }
}

function StudioShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">story studio</span>
        </nav>
        {children}
      </div>
    </main>
  )
}

const PHASE_STATE: Record<string, { label: string; className: string }> = {
  built: { label: "built", className: "text-emerald-400 border-emerald-500/40" },
  next: { label: "next", className: "text-amber-400 border-amber-500/40" },
  later: { label: "later", className: "text-neutral-400 border-neutral-700" },
}

const FAMILY_LABEL: Record<string, string> = {
  miadi: "the studio's own",
  ncp: "protocol example",
  yours: "yours",
}

export default async function StoryStudioDocsPage() {
  const version = installedVersion()
  const live = await readLiveStories()
  const { kind, writable } = live
  // A visitor sees the studio's own stories and the protocol examples; the
  // projects people bring are for those who may read the store (jgwill/Miadi#712).
  const reader = await canRead()
  const stories = reader ? live.stories : live.stories.filter((story) => story.family !== "yours")
  const terminologyTerms = TERMINOLOGY.sections.reduce((total, section) => total + section.entries.length, 0)
  const bundled = FIXTURES.length
  const toc = [
    ["what-it-is", "What it is"],
    ["live", "What it holds right now"],
    ["capabilities", "What you can do in it"],
    ["modules", "The modules it is made of"],
    ["dialects", "Three dialects, one reader"],
    ["voices", "Who answers"],
    ["writing", "How writing is gated"],
    ["phases", "The phases"],
  ] as const

  return (
    <StudioShell>
      <header className="mb-10">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Narrative Context Protocol
        </div>
        <h1 className="font-mono text-2xl md:text-4xl font-bold mb-4 text-balance">Story Studio</h1>
        <p className="text-neutral-300 leading-relaxed">
          A story held as structure rather than as a wall of prose: subtext — perspectives, players,
          dynamics, storypoints, storybeats — kept separate from the storytelling that expresses it. The
          studio reads that structure, writes it, validates it against the canonical schema, draws it, and
          lets reading positions answer about it.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Pill label="package" value={`${PACKAGE_NAME}@${version}`} />
          <Pill label="store" value={`${kind}${writable ? " · writable" : " · read-only"}`} />
          <Pill label="stories" value={`${stories.length} live · ${bundled} bundled`} />
          <Pill label="vocabulary" value={`${terminologyTerms} terms`} />
        </div>
        <div className="mt-4 flex flex-wrap gap-3 font-mono text-xs">
          <Link href="/ncp" className="text-emerald-400 hover:text-emerald-300 underline-offset-4 hover:underline">
            open the studio →
          </Link>
          <Link
            href="/ncp/terminology"
            className="text-emerald-400 hover:text-emerald-300 underline-offset-4 hover:underline"
          >
            the vocabulary →
          </Link>
          <IssuePill issue={ISSUE_REFS.studio} label="the work" />
        </div>
      </header>

      <nav className="mb-12 rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
        <p className="font-mono text-xs uppercase tracking-widest text-neutral-500 mb-2">On this page</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {toc.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="text-sm text-neutral-300 hover:text-emerald-400">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <Section id="what-it-is" eyebrow="the idea" title="Structure that survives the rewrite">
        <p className="text-neutral-300 leading-relaxed mb-4">
          The Narrative Context Protocol separates what a story <em>is</em> from how it is told, so the
          second can be rewritten a hundred times without losing the first. A beat carries a sequence
          inside its own series, a narrative function, and a three-axis tone — abstraction, spatial,
          temporal — and that signature is what the studio draws.
        </p>
        <p className="text-neutral-300 leading-relaxed">
          Everything here is a published module first and a page second. The surface at <Code>/ncp</Code>{" "}
          consumes <Code>{PACKAGE_NAME}</Code> from the registry the same way any other consumer would, so
          what runs here is what anyone else would install.
        </p>
      </Section>

      <Section id="live" eyebrow="right now" title="What the studio holds">
        <p className="text-neutral-400 text-sm mb-5">
          Read from the {kind} store as this page rendered — not a list someone typed into a document.
        </p>
        <ul className="space-y-3">
          {stories.map((story) => (
            <li key={story.id} className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  {reader ? (
                    <Link
                      href={`/ncp/studio/${story.id}`}
                      className="font-medium text-neutral-100 hover:text-emerald-400 underline-offset-4 hover:underline"
                    >
                      {story.title}
                    </Link>
                  ) : (
                    // The studio asks who is reading; a visitor gets the title, not a door (#712).
                    <span className="font-medium text-neutral-100">{story.title}</span>
                  )}
                  <p className="mt-1 font-mono text-xs text-neutral-500">
                    {story.id}
                    {story.genre ? ` · ${story.genre}` : ""} · {FAMILY_LABEL[story.family] ?? story.family}
                  </p>
                  {story.logline ? (
                    <p className="mt-2 text-sm text-neutral-400 max-w-2xl">{story.logline}</p>
                  ) : null}
                  {story.guests.length > 0 ? (
                    <p className="mt-2 text-xs text-neutral-400">
                      brings its own voices: {story.guests.join(" · ")}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs ${
                    story.valid ? "text-emerald-400 border-emerald-500/40" : "text-amber-400 border-amber-500/40"
                  }`}
                >
                  {story.valid ? "validates" : `${story.errors} reported`}
                </span>
              </div>
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs text-neutral-500">
                <div>
                  beats <span className="text-neutral-200">{story.beats}</span>
                </div>
                <div>
                  toned <span className="text-neutral-200">{story.toned}</span>
                </div>
                <div>
                  moments <span className="text-neutral-200">{story.moments}</span>
                </div>
                <div>
                  structure <span className="text-neutral-200">{Math.round(story.completeness * 100)}%</span>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="capabilities" eyebrow="in the room" title="What you can do in it">
        <div className="grid gap-3 sm:grid-cols-2">
          {CAPABILITIES.map((capability) => (
            <div key={capability.title} className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
              <p className="font-medium text-neutral-100">{capability.title}</p>
              <p className="mt-1 text-sm text-neutral-400 leading-relaxed">{capability.detail}</p>
              {capability.href ? (
                <Link
                  href={capability.href}
                  className="mt-2 inline-block font-mono text-xs text-emerald-400 hover:text-emerald-300"
                >
                  {capability.href} →
                </Link>
              ) : null}
            </div>
          ))}
        </div>
      </Section>

      <Section id="modules" eyebrow="the packaging" title="The modules it is made of">
        <p className="text-neutral-300 leading-relaxed mb-4">
          One package, nine entry points. A server route and a browser bundle each take only what they use:
          the schema, the graph geometry, the store contract and the agent layer carry no dependencies at
          all, React is needed only by the renderer, and a database driver only by the Postgres provider.
        </p>
        <div className="mb-5">
          <Code>pnpm add {PACKAGE_NAME}</Code>
        </div>
        <div className="space-y-2">
          {MODULES.map((module) => (
            <div key={module.subpath} className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-sm text-amber-300">
                  {PACKAGE_NAME}
                  {module.subpath}
                </span>
                <span className="font-mono text-xs text-neutral-500">needs {module.needs}</span>
              </div>
              <p className="mt-2 text-sm text-neutral-400 leading-relaxed">{module.purpose}</p>
              <p className="mt-1 font-mono text-xs text-neutral-600">used by {module.usedBy}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="dialects" eyebrow="reading what exists" title="Three dialects, one reader">
        <p className="text-neutral-300 leading-relaxed mb-4">
          NCP files in circulation are not shaped the same way, and none of the differences is a defect —
          they are what different tools wrote. The reader recognizes each and reports every adaptation it
          makes, so nothing is changed silently. Display labels like <Code>Story Goal</Code> are mapped to
          canonical identifiers through the protocol's own terminology; whatever cannot be mapped is
          declared in a <Code>custom_*</Code> field rather than dropped.
        </p>
        <div className="space-y-2">
          {DIALECTS.map((dialect) => (
            <div key={dialect.id} className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
              <p className="font-mono text-sm text-emerald-400">{dialect.id}</p>
              <p className="mt-1 text-sm text-neutral-400">{dialect.shape}</p>
              <p className="mt-1 font-mono text-xs text-neutral-600">{dialect.example}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="voices" eyebrow="reading positions" title="Who answers">
        <p className="text-neutral-300 leading-relaxed mb-4">
          Three voices are always in the room. A story that carries its own brings them too — declared
          beside the story, travelling in the project, never hard-coded into the agent layer.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {PERSONA_CARDS.map((persona) => (
            <div key={persona.name} className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
              <p className="text-neutral-100">
                <span className="mr-2 text-lg">{persona.glyph}</span>
                <span className="font-medium">{persona.name}</span>
              </p>
              <p className="mt-1 text-sm text-neutral-400">{persona.reads}</p>
              {persona.guestOf ? (
                <p className="mt-1 font-mono text-xs text-neutral-600">guest of {persona.guestOf}</p>
              ) : null}
            </div>
          ))}
        </div>
      </Section>

      <Section id="writing" eyebrow="what it costs" title="How writing is gated">
        <p className="text-neutral-300 leading-relaxed mb-3">
          Reading needs someone the studio recognises: a person signed in at <Code>/me</Code> whose
          role reads, or a browser enabled with a token (jgwill/Miadi#712). Writing — and asking a model for a real
          answer — needs a credential that reaches the write tier, because this port is publicly
          reachable and both spend something that is not the visitor's. Ordinarily there is nothing to
          enter: <strong>a person signed in at <Code>/me</Code> is recognised as they are</strong>. An
          admin writes; a role an admin has turned on under <em>Config → Reads the API</em> reads; any
          other role carries no API tier. The control says <em>editing as &lt;name&gt;</em>, and there is
          no token to forget.
        </p>
        <p className="text-neutral-300 leading-relaxed mb-3">
          The token field is the fallback, for a browser nobody is signed in to: <em>enable editing</em>,
          a token once, and it is held for a month in a cookie no script can read. The studio takes
          whichever of the two reaches further, so signing in never makes a browser less able than it was.
        </p>
        <p className="text-neutral-300 leading-relaxed">
          Without it, nothing breaks: the studio is a reading room, and the reading positions return the
          prompt they would have sent instead of an error. Saves are conditional on the version that was
          read, so a second writer is told rather than overwritten, and a story that arrived invalid stays
          editable — a save is refused only for the errors an edit introduces.
        </p>
      </Section>

      <Section id="phases" eyebrow="where it is going" title="The phases">
        <p className="text-neutral-300 leading-relaxed mb-5">
          Each phase states what will exist when it is done, and the later ones are deliberately later —
          a vocabulary settles before a second one is layered onto it.
        </p>
        <div className="space-y-3">
          {PHASES.map((phase) => {
            const state = PHASE_STATE[phase.state] ?? PHASE_STATE.later
            return (
              <div key={phase.id} className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-mono text-sm text-neutral-300">
                    <span className="text-neutral-500">{phase.id}</span> — {phase.title}
                  </p>
                  <span className={`rounded-full border px-2 py-0.5 font-mono text-xs ${state.className}`}>
                    {state.label}
                  </span>
                </div>
                <p className="mt-2 text-sm text-neutral-400 leading-relaxed">{phase.detail}</p>
                <ul className="mt-2 space-y-1">
                  {phase.steps.map((step) => (
                    <li key={step} className="text-sm text-neutral-500">
                      — {step}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <IssuePill issue={ISSUE_REFS.wampumFoundations} label="Wampum foundations" />
          <IssuePill issue={ISSUE_REFS.wampumBridge} label="the belt bridge" />
          <IssuePill issue={ISSUE_REFS.wampumPackage} label="the package slice" />
        </div>
      </Section>

      <footer className="mt-12 border-t border-neutral-800 pt-4 font-mono text-xs text-neutral-600">
        Written {TRANSCRIBED_ON}. The counts on this page are read from the live store and the installed
        package, so they are current whenever it is opened.
      </footer>
    </StudioShell>
  )
}
